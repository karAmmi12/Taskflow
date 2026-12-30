import { EventKind, Step } from '@prisma/client';
import type { Request, Response } from 'express';
import {
    addEvent, createCandidature, deleteCandidature, deleteEvent, getCandidature, listCandidatures,
    updateCandidature, updateEvent, type Details, type Progress
} from '../candidature.ts';
import { boolean, oneOf, optionalDate, optionalText, readInput, requiredText } from '../input.ts';
import { prisma } from '../prisma.ts';

// `userId` est posé par le middleware d'authentification.
type AuthRequest = Request<Record<string, string>> & { userId: string };
const handler = (run: (req: AuthRequest, res: Response) => Promise<void>) =>
    (req: Request, res: Response) => run(req as AuthRequest, res);

const step = oneOf('Étape', Object.values(Step));
const type = oneOf('Type', ['stage', 'emploi']);

const detailFields = {
    title: requiredText('Le titre du poste est requis'),
    company: requiredText("Le nom de l'entreprise est requis"),
    type,
    description: optionalText,
    notes: optionalText,
    contactName: optionalText,
    contactEmail: optionalText,
    contactPhone: optionalText,
    jobUrl: optionalText,
    salary: optionalText,
    location: optionalText
};
const progressFields = { step, sentOn: optionalDate, interviewOn: optionalDate, followUpOn: optionalDate };
const eventFields = {
    kind: oneOf('Événement', Object.values(EventKind).filter((kind) => kind !== 'step')),
    date: optionalDate,
    done: boolean
};

export const getApplications = handler(async (req, res) => {
    const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
    const filters = readInput({ step, type }, { step: text(req.query.step), type: text(req.query.type) });
    const applications = await listCandidatures(req.userId, { ...filters, search: text(req.query.search) });
    res.json({ applications, count: applications.length });
});

export const getApplication = handler(async (req, res) => {
    res.json({ application: await getCandidature(req.userId, req.params.id) });
});

export const createApplication = handler(async (req, res) => {
    const details = readInput(detailFields, req.body, ['title', 'company', 'type']) as Details;
    const progress = readInput(progressFields, req.body) as Progress;
    const application = await createCandidature(req.userId, details, progress);
    res.status(201).json({ message: 'Candidature créée avec succès', application });
});

export const updateApplication = handler(async (req, res) => {
    const details = readInput(detailFields, req.body) as Details;
    const progress = readInput(progressFields, req.body) as Progress;
    const application = await updateCandidature(req.userId, req.params.id, details, progress);
    res.json({ message: 'Candidature mise à jour avec succès', application });
});

export const deleteApplication = handler(async (req, res) => {
    await deleteCandidature(req.userId, req.params.id);
    res.json({ message: 'Candidature supprimée avec succès' });
});

export const createEvent = handler(async (req, res) => {
    const event = readInput(eventFields, { date: null, ...req.body }, ['kind', 'done']) as Parameters<typeof addEvent>[2];
    res.status(201).json({ application: await addEvent(req.userId, req.params.id, event) });
});

export const changeEvent = handler(async (req, res) => {
    const { date, done } = eventFields;
    const change = readInput({ date, done }, req.body) as Parameters<typeof updateEvent>[3];
    res.json({ application: await updateEvent(req.userId, req.params.id, req.params.eventId, change) });
});

export const removeEvent = handler(async (req, res) => {
    res.json({ application: await deleteEvent(req.userId, req.params.id, req.params.eventId) });
});

export const getApplicationStats = handler(async (req, res) => {
    const where = { userId: req.userId };
    const [bySteps, byTypes] = await Promise.all([
        prisma.application.groupBy({ by: ['step'], where, _count: true }),
        prisma.application.groupBy({ by: ['type'], where, _count: true })
    ]);
    const stats: Record<string, number> = Object.fromEntries(['total', 'stage', 'emploi', ...Object.values(Step)].map((key) => [key, 0]));
    for (const row of bySteps) {
        stats[row.step] = row._count;
        stats.total += row._count;
    }
    for (const row of byTypes) stats[row.type] = row._count;
    res.json({ stats });
});
