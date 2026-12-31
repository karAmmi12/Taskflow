// Collecte des offres d'une alerte : interroger les sources, dédoublonner pour ce compte, noter, enregistrer.

import type { JobAlert } from '@prisma/client';
import { prisma } from '../prisma.ts';
import { adzuna } from './adzuna.ts';
import { franceTravail } from './franceTravail.ts';
import { memorySource } from './memory.ts';
import { scoreOffer } from './score.ts';
import { SourceError, type Offer, type Source } from './source.ts';
import { words } from './words.ts';

export type SourceReport = { source: string; found: number; error: string | null };
export type Report = {
    at: string;
    newOffers: number;
    sources: SourceReport[]; // Vide si aucune source n'est configurée
};

const HOUR = 60 * 60 * 1000;
const MONTH = 30 * 24 * HOUR;

// France Travail d'abord : à annonce égale, son texte est complet, celui d'Adzuna est coupé.
export const configuredSources = (env = process.env): Source[] => {
    if (env.OFFER_SOURCE === 'memory') return [memorySource()];
    const sources: Source[] = [];
    if (env.FRANCE_TRAVAIL_CLIENT_ID && env.FRANCE_TRAVAIL_CLIENT_SECRET) {
        sources.push(franceTravail(env.FRANCE_TRAVAIL_CLIENT_ID, env.FRANCE_TRAVAIL_CLIENT_SECRET));
    }
    if (env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY) sources.push(adzuna(env.ADZUNA_APP_ID, env.ADZUNA_APP_KEY));
    return sources;
};
let defaultSources: Source[] | undefined;
export const getSources = () => (defaultSources ??= configuredSources());

const ask = async (source: Source, alert: JobAlert) => {
    try {
        const offers = await source.search(alert);
        return { offers, report: { source: source.name, found: offers.length, error: null } };
    } catch (error) {
        const known = error instanceof SourceError;
        if (!known) console.error(`${source.name} : réponse inattendue`, error);
        const message = known ? error.message : "La réponse du site n'a pas pu être lue";
        return { offers: [], report: { source: source.name, found: 0, error: message } };
    }
};

type Known = { source: string; title: string; company: string | null; location: string | null };

// Même annonce publiée par deux sources : même titre, même entreprise, et au moins un mot de lieu en commun.
const sameAd = (a: Known, b: Known) => {
    if (a.source === b.source || !a.company || !b.company) return false;
    const key = ({ title, company }: Known) => `${words(title.replace(/\(?\b[hf]\s*\/\s*[hf]\b\)?/gi, ' ')).join(' ')}|${words(company).join(' ')}`;
    if (key(a) !== key(b)) return false;
    const [here, there] = [a, b].map(({ location }) => words(location).filter((word) => word.length > 2 && !/^\d+$/.test(word)));
    return here.length === 0 || there.length === 0 || here.some((word) => there.includes(word));
};

const CONTRACTS = ['CDI', 'CDD', 'Stage', 'Alternance', 'Freelance', 'Intérim'];
// Un contrat connu et différent de celui demandé exclut l'offre ; un contrat absent, non.
const rightContract = (alert: JobAlert, offer: Offer) =>
    !alert.contract || !CONTRACTS.includes(alert.contract) || !offer.contract || !CONTRACTS.includes(offer.contract)
    || offer.contract === alert.contract;

const UNKNOWN_COMPANY = 'Entreprise non précisée';

const save = async (alert: JobAlert, found: (Offer & { source: string })[]) => {
    const { id: alertId, userId } = alert;
    const existing = await prisma.jobOffer.findMany({
        where: { userId },
        select: { id: true, source: true, externalId: true, title: true, company: true, location: true, matchScore: true, alertId: true }
    });
    const byKey = new Map(existing.map((offer) => [`${offer.source}|${offer.externalId}`, offer]));
    const kept: Known[] = existing.map((offer) => ({ ...offer, company: offer.company === UNKNOWN_COMPANY ? null : offer.company }));

    const fresh = [];
    for (const offer of found) {
        const matchScore = scoreOffer(alert, offer);
        const known = byKey.get(`${offer.source}|${offer.externalId}`);
        if (known) {
            // `updatedAt` retient aussi que l'annonce est toujours en ligne.
            const score = known.alertId === alertId ? matchScore : Math.max(known.matchScore, matchScore);
            await prisma.jobOffer.updateMany({ where: { id: known.id }, data: { matchScore: score, updatedAt: new Date() } });
        } else if (!kept.some((other) => sameAd(other, offer))) {
            kept.push(offer);
            fresh.push({ ...offer, company: offer.company ?? UNKNOWN_COMPANY, matchScore, alertId, userId });
        }
    }
    const { count } = await prisma.jobOffer.createMany({ data: fresh, skipDuplicates: true });

    // Les offres disparues des sources depuis un mois, sauf celles qui ont mené à une candidature.
    await prisma.jobOffer.deleteMany({
        where: { userId, applicationId: null, updatedAt: { lt: new Date(Date.now() - MONTH) } }
    });
    return count;
};

// Un espace de démonstration ne voit que les offres inventées, quelles que soient les sources du serveur.
const allowed = async ({ userId }: JobAlert, sources: Source[]) => {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { demoExpiresAt: true } });
    return user?.demoExpiresAt ? [memorySource()] : sources;
};

export const collectOffers = async (alert: JobAlert, sources: Source[] = getSources()): Promise<Report> => {
    const answers = await Promise.all((await allowed(alert, sources)).map((source) => ask(source, alert)));
    const found = answers.flatMap(({ offers, report }) =>
        offers.filter((offer) => rightContract(alert, offer)).map((offer) => ({ ...offer, source: report.source })));

    const report: Report = {
        at: new Date().toISOString(),
        newOffers: await save(alert, found),
        sources: answers.map((answer) => answer.report)
    };
    const answered = report.sources.some(({ error }) => error === null);
    // updateMany : l'alerte a pu être supprimée pendant la recherche.
    await prisma.jobAlert.updateMany({
        where: { id: alert.id },
        data: { lastReport: report, ...(answered && { lastCheck: new Date() }) }
    });
    return report;
};

// Une heure de moins que la fréquence : sinon, chaque passage repousserait le suivant.
const isDue = ({ lastCheck, frequency }: JobAlert) =>
    !lastCheck || Date.now() - lastCheck.getTime() >= (frequency === 'weekly' ? 7 * 24 - 1 : 24 - 1) * HOUR;

// Alertes actives arrivées à échéance. Une alerte en échec reste due et sera retentée au passage suivant.
export const collectDueAlerts = async (sources: Source[] = getSources()) => {
    if (sources.length === 0) return 0;
    const due = (await prisma.jobAlert.findMany({ where: { active: true, user: { demoExpiresAt: null } } })).filter(isDue);
    for (const alert of due) {
        try {
            await collectOffers(alert, sources);
        } catch (error) {
            console.error(`Collecte de l'alerte ${alert.id} impossible :`, error);
        }
    }
    return due.length;
};
