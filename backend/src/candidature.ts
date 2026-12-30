// Une candidature, de l'offre repérée jusqu'à sa fin.
//
// Ce module est le seul à écrire les étapes et les événements. Il garantit que :
// - `step` est toujours l'étape du dernier événement de type « step » ;
// - chaque changement d'étape laisse un événement ;
// - une date inconnue reste inconnue, elle n'est jamais remplacée par une date plausible.

import type { ApplicationEvent, Certainty, EventKind, JobOffer, Prisma, Step } from '@prisma/client';
import { InputError } from './input.ts';
import { isInternship } from './offers/source.ts';
import { prisma } from './prisma.ts';

type Tx = Prisma.TransactionClient;
type Loaded = Prisma.ApplicationGetPayload<{ include: { events: true } }>;

// Champs descriptifs, sans effet sur les événements.
export type Details = Partial<Record<
    'title' | 'company' | 'type' | 'description' | 'notes' | 'contactName' | 'contactEmail' | 'contactPhone'
    | 'jobUrl' | 'salary' | 'location', string | null>>;

// Pour les dates : absente = ne rien changer, null = inconnue (envoi) ou annulée (entretien, relance prévus).
export type Progress = {
    step?: Step;
    sentOn?: Date | null;
    interviewOn?: Date | null;
    followUpOn?: Date | null;
};

const EARLY: Step[] = ['spotted', 'preparing'];
// Ces étapes supposent un envoi, même si sa date a été oubliée.
const AFTER_SENDING: Step[] = ['interview', 'proposal', 'accepted', 'rejected'];

const DAY = 24 * 60 * 60 * 1000;
const sameDay = (a: Date | null, b: Date | null) =>
    a === b || (a !== null && b !== null && a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10));

// Un jour de marge : « aujourd'hui » commence plus tôt à l'est de Londres.
const assertPast = (date: Date | null) => {
    if (date && date.getTime() > Date.now() + DAY) throw new InputError('Cette date est dans le futur');
};

const dated = (date: Date | null): { date: Date | null; certainty: Certainty } =>
    ({ date, certainty: date ? 'exact' : 'unknown' });

const withEvents = { events: { orderBy: { seq: 'asc' } } } satisfies Prisma.ApplicationInclude;

const last = (events: ApplicationEvent[], match: (event: ApplicationEvent) => boolean) => events.filter(match).at(-1);
const planned = (events: ApplicationEvent[], kind: EventKind) => last(events, (e) => e.kind === kind && !e.done);
// L'envoi en cours : le premier « envoyée » depuis le dernier passage par une étape antérieure.
// Revenir d'« entretien » à « envoyée » ne change donc pas la date d'envoi.
const sending = <E extends { step: Step | null }>(events: E[]) =>
    events.slice(events.findLastIndex((e) => e.step !== null && EARLY.includes(e.step)) + 1).find((e) => e.step === 'sent');

// Ce que voit l'interface. Les anciennes colonnes n'en font pas partie.
const present = ({ status, applicationDate, interviewDate, followUpDate, events, ...application }: Loaded) => {
    const sent = sending(events);
    return {
        ...application,
        events: events.map(({ applicationId, ...event }) => event),
        sentOn: sent?.date ?? null,
        sentCertainty: sent?.certainty ?? null,
        interviewOn: planned(events, 'interview')?.date ?? null,
        followUpOn: planned(events, 'follow_up')?.date ?? null
    };
};

const notFound = () => new InputError('Candidature non trouvée', 404);

// Lit la candidature en la verrouillant : deux clics rapides ne créent pas deux événements.
const lock = async (tx: Tx, userId: string, id: string) => {
    await tx.$queryRaw`SELECT 1 FROM "Application" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
    const application = await tx.application.findFirst({ where: { id, userId }, include: withEvents });
    if (!application) throw notFound();
    return application;
};

const addStep = async (tx: Tx, applicationId: string, step: Step, date: Date | null) => {
    assertPast(date);
    await tx.applicationEvent.create({ data: { applicationId, kind: 'step', step, done: true, ...dated(date) } });
    await tx.application.update({ where: { id: applicationId }, data: { step } });
};

// Seul le dernier changement s'annule : retirer une étape du milieu rendrait l'historique incohérent.
const undoStep = async (tx: Tx, applicationId: string, events: ApplicationEvent[], event: ApplicationEvent) => {
    const [previous, latest] = events.filter((e) => e.kind === 'step').slice(-2);
    if (!latest) throw new InputError('Une candidature garde au moins une étape');
    if (latest.id !== event.id) throw new InputError("Seul le dernier changement d'étape peut être annulé");
    await tx.applicationEvent.delete({ where: { id: event.id } });
    await tx.application.update({ where: { id: applicationId }, data: { step: previous.step! } });
};

const setPlanned = async (tx: Tx, application: Loaded, kind: EventKind, date: Date | null | undefined) => {
    if (date === undefined) return;
    const current = planned(application.events, kind);
    if (sameDay(current?.date ?? null, date)) return;
    if (current && date) await tx.applicationEvent.update({ where: { id: current.id }, data: dated(date) });
    else if (current) await tx.applicationEvent.delete({ where: { id: current.id } });
    else await tx.applicationEvent.create({ data: { applicationId: application.id, kind, done: false, ...dated(date) } });
};

const reload = async (tx: Tx, id: string) =>
    present(await tx.application.findUniqueOrThrow({ where: { id }, include: withEvents }));

export const listCandidatures = async (
    userId: string, { step, type, search }: { step?: Step; type?: string; search?: string }
) => {
    const contains = { contains: search, mode: 'insensitive' as const };
    const rows = await prisma.application.findMany({
        where: { userId, step, type, ...(search && { OR: [{ title: contains }, { company: contains }] }) },
        include: withEvents,
        orderBy: { createdAt: 'desc' }
    });
    return rows.map(present);
};

export const getCandidature = async (userId: string, id: string) => {
    const application = await prisma.application.findFirst({ where: { id, userId }, include: withEvents });
    if (!application) throw notFound();
    return present(application);
};

const insert = async (
    tx: Tx, userId: string, details: Details, { step = 'sent', sentOn, interviewOn, followUpOn }: Progress
) => {
    const application = await tx.application.create({
        data: { ...(details as Details & { title: string; company: string; type: string }), userId, step },
        include: withEvents
    });
    if (step === 'sent') {
        await addStep(tx, application.id, 'sent', sentOn ?? null);
    } else if (EARLY.includes(step)) {
        await addStep(tx, application.id, step, new Date());
    } else {
        // Saisie après coup : on sait où en est la candidature, pas quand elle y est arrivée.
        if (AFTER_SENDING.includes(step) || sentOn) await addStep(tx, application.id, 'sent', sentOn ?? null);
        await addStep(tx, application.id, step, null);
    }
    await setPlanned(tx, application, 'interview', interviewOn);
    await setPlanned(tx, application, 'follow_up', followUpOn);
    return application.id;
};

export const createCandidature = (userId: string, details: Details, progress: Progress) =>
    prisma.$transaction(async (tx) => reload(tx, await insert(tx, userId, details, progress)));

export const updateCandidature = (userId: string, id: string, details: Details, progress: Progress) =>
    prisma.$transaction(async (tx) => {
        const application = await lock(tx, userId, id);
        const { step = application.step, sentOn, interviewOn, followUpOn } = progress;
        await tx.application.update({ where: { id }, data: details as Prisma.ApplicationUpdateInput });

        const sent = sending(application.events);
        if (sent && sentOn !== undefined && !sameDay(sent.date, sentOn)) {
            assertPast(sentOn);
            await tx.applicationEvent.update({ where: { id: sent.id }, data: dated(sentOn) });
        }
        if (step !== application.step) {
            if (!sent && step !== 'sent' && (AFTER_SENDING.includes(step) || (step === 'closed' && sentOn))) {
                await addStep(tx, id, 'sent', sentOn ?? null);
            }
            await addStep(tx, id, step, step === 'sent' && !sent && sentOn ? sentOn : new Date());
        }
        await setPlanned(tx, application, 'interview', interviewOn);
        await setPlanned(tx, application, 'follow_up', followUpOn);
        return reload(tx, id);
    });

// Ne supprime ni l'offre, qui redevient à trier, ni les tâches, qui deviennent libres.
export const deleteCandidature = async (userId: string, id: string) => {
    const { count } = await prisma.application.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
};

const assertEvent = (kind: EventKind, date: Date | null, done: boolean) => {
    if (done) {
        assertPast(date);
        return;
    }
    if (kind === 'step' || kind === 'reply') throw new InputError('Cet événement ne peut pas être seulement prévu');
    if (!date) throw new InputError('Un événement prévu demande une date');
};

// Événements ajoutés à la main : relance, entretien, réponse reçue.
export const addEvent = (
    userId: string, id: string, { kind, date, done }: { kind: Exclude<EventKind, 'step'>; date: Date | null; done: boolean }
) =>
    prisma.$transaction(async (tx) => {
        await lock(tx, userId, id);
        assertEvent(kind, date, done);
        await tx.applicationEvent.create({ data: { applicationId: id, kind, done, ...dated(date) } });
        return reload(tx, id);
    });

export const updateEvent = (
    userId: string, id: string, eventId: string, change: { date?: Date | null; done?: boolean }
) =>
    prisma.$transaction(async (tx) => {
        const event = (await lock(tx, userId, id)).events.find((e) => e.id === eventId);
        if (!event) throw new InputError('Événement non trouvé', 404);
        const done = change.done ?? event.done;
        const date = change.date === undefined ? event.date : change.date;
        assertEvent(event.kind, date, done);
        await tx.applicationEvent.update({
            where: { id: eventId },
            // Renvoyer la date la confirme.
            data: { done, ...(change.date !== undefined && dated(change.date)) }
        });
        return reload(tx, id);
    });

// Supprimer le dernier changement d'étape ramène à l'étape précédente.
export const deleteEvent = (userId: string, id: string, eventId: string) =>
    prisma.$transaction(async (tx) => {
        const { events } = await lock(tx, userId, id);
        const event = events.find((e) => e.id === eventId);
        if (!event) throw new InputError('Événement non trouvé', 404);
        if (event.kind === 'step') await undoStep(tx, id, events, event);
        else await tx.applicationEvent.delete({ where: { id: eventId } });
        return reload(tx, id);
    });

// --- Depuis une offre ---

// Pour une offre chargée avec `choiceInclude` : simplement gardée, ou déjà envoyée ?
export const choiceInclude = {
    application: { select: { events: { where: { kind: 'step' }, select: { step: true }, orderBy: { seq: 'asc' } } } }
} satisfies Prisma.JobOfferInclude;
type Chosen = Prisma.JobOfferGetPayload<{ include: typeof choiceInclude }>;
export const choiceOf = ({ application }: Pick<Chosen, 'application'>) => {
    if (!application) return null;
    return sending(application.events) ? 'sent' : 'kept';
};

const lockOffer = async (tx: Tx, userId: string, offerId: string) => {
    await tx.$queryRaw`SELECT 1 FROM "JobOffer" WHERE id = ${offerId} AND "userId" = ${userId} FOR UPDATE`;
    const offer = await tx.jobOffer.findFirst({ where: { id: offerId, userId } });
    if (!offer) throw new InputError('Offre non trouvée', 404);
    return offer;
};

const detailsFrom = (offer: JobOffer): Details => ({
    title: offer.title,
    company: offer.company,
    type: isInternship(offer.contract) || isInternship(offer.title) ? 'stage' : 'emploi',
    description: offer.description,
    jobUrl: offer.url.trim() || null,
    salary: offer.salary,
    location: offer.location
});

// Garde l'offre (« repérée ») ou note qu'on y a répondu (« envoyée »).
export const pursueOffer = (userId: string, offerId: string, step: 'spotted' | 'sent') =>
    prisma.$transaction(async (tx) => {
        const offer = await lockOffer(tx, userId, offerId);
        // La même annonce a pu être saisie à la main, ou gardée depuis une autre source.
        const url = offer.url.trim();
        const existing = offer.applicationId
            ?? (url && (await tx.application.findFirst({ where: { userId, jobUrl: url }, orderBy: { createdAt: 'asc' } }))?.id);
        if (existing) {
            const application = await lock(tx, userId, existing);
            await tx.jobOffer.update({ where: { id: offerId }, data: { applicationId: existing } });
            if (step === 'sent' && !sending(application.events)) await addStep(tx, application.id, 'sent', new Date());
            return;
        }
        const applicationId = await insert(tx, userId, detailsFrom(offer), { step, sentOn: new Date() });
        await tx.application.update({ where: { id: applicationId }, data: { fromOffer: true } });
        await tx.jobOffer.update({ where: { id: offerId }, data: { applicationId } });
    });

// Revient sur le dernier choix fait depuis l'offre, sans jamais jeter un travail commencé.
export const releaseOffer = (userId: string, offerId: string) =>
    prisma.$transaction(async (tx) => {
        const offer = await lockOffer(tx, userId, offerId);
        if (!offer.applicationId) return;
        const { id, events, fromOffer, notes, contactName, contactEmail, contactPhone } = await lock(tx, userId, offer.applicationId);

        const steps = events.filter((e) => e.kind === 'step');
        if (steps.length > 1 && steps.at(-1)!.step === 'sent') {
            await undoStep(tx, id, events, steps.at(-1)!);
            return;
        }
        // Saisie à la main : on détache l'offre, la candidature ne nous appartient pas.
        if (!fromOffer) {
            await tx.jobOffer.update({ where: { id: offerId }, data: { applicationId: null } });
            return;
        }
        const untouched = events.length === 1 && !notes && !contactName && !contactEmail && !contactPhone
            && await tx.task.count({ where: { applicationId: id } }) === 0
            && await tx.jobOffer.count({ where: { applicationId: id } }) === 1;
        if (!untouched) {
            throw new InputError('Cette candidature est déjà commencée. Supprimez-la depuis la page Candidatures.', 409);
        }
        await tx.application.delete({ where: { id } });
    });
