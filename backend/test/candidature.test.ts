import { expect, test } from 'vitest';
import { query } from './db.mjs';
import { newUser } from './helpers.ts';

type User = Awaited<ReturnType<typeof newUser>>;
type Event = { id: string; kind: string; step: string | null; date: string | null; certainty: string; done: boolean };

const base = { title: 'Dév', company: 'Alan', type: 'emploi' };
const today = new Date().toISOString().slice(0, 10);
const create = async (user: User, data: object = {}) => {
    const response = await user.post('applications', { ...base, ...data });
    expect(response.status, response.text).toBe(201);
    return response.body.application;
};
// Les dates du jour sont remplacées par « today » pour rester lisibles.
const story = ({ events }: { events: Event[] }) => events.map((e) =>
    [e.step ?? e.kind, e.date === null ? 'inconnue' : e.date.slice(0, 10).replace(today, 'today'), e.certainty, e.done ? '' : 'prévu']
        .filter(Boolean).join(' '));

const addOffer = async (user: User, extra: Record<string, string> = {}) => {
    const alert = (await user.post('job-alerts', { title: 'React', keywords: ['react'] })).body.jobAlert;
    const id = crypto.randomUUID();
    await query('taskflow_test', `INSERT INTO "JobOffer" (id, "externalId", title, company, description, contract, url, source, "publishedAt", "updatedAt", "alertId", "userId")
        VALUES ($1, $1, $2, 'Doctolib', 'Le texte', $3, $4, 'Adzuna', now(), now(), $5, $6)`,
    [id, extra.title ?? 'Développeur', extra.contract ?? 'CDI', `https://exemple.test/${id}`, alert.id, user.id]);
    return { id, alertId: alert.id as string };
};
const choose = (user: User, id: string, choice: object) => user.put(`job-offers/${id}/status`, choice);

test('chaque changement d’étape laisse un événement daté', async () => {
    const user = await newUser();
    let app = await create(user, { step: 'spotted' });
    for (const step of ['preparing', 'sent', 'interview', 'interview', 'closed']) {
        app = (await user.put(`applications/${app.id}`, { step })).body.application;
    }
    expect(app.step).toBe('closed');
    expect(story(app)).toEqual(['spotted today exact', 'preparing today exact', 'sent today exact', 'interview today exact', 'closed today exact']);
});

test('une candidature saisie après coup n’invente aucune date', async () => {
    const user = await newUser();
    expect(story(await create(user, { step: 'interview' }))).toEqual(['sent inconnue unknown', 'interview inconnue unknown']);
    expect(story(await create(user, { step: 'rejected', sentOn: '2026-11-03' })))
        .toEqual(['sent 2026-11-03 exact', 'rejected inconnue unknown']);
    expect(story(await create(user, { step: 'closed' }))).toEqual(['closed inconnue unknown']);

    // Passer directement de « repérée » à « entretien » suppose un envoi, à une date oubliée.
    const { id } = await create(user, { step: 'spotted' });
    expect(story((await user.put(`applications/${id}`, { step: 'interview' })).body.application))
        .toEqual(['spotted today exact', 'sent inconnue unknown', 'interview today exact']);
});

test('les dates se corrigent sans ajouter d’événement', async () => {
    const user = await newUser();
    const { id } = await create(user, { sentOn: '2026-11-03', interviewOn: '2027-02-01T14:30:00Z', followUpOn: '2026-11-10' });
    const put = async (data: object) => (await user.put(`applications/${id}`, data)).body.application;

    expect(story(await put({ sentOn: '2026-11-04', followUpOn: null })))
        .toEqual(['sent 2026-11-04 exact', 'interview 2027-02-01 exact prévu']);
    // Le formulaire renvoie le jour sans l'heure : l'heure de l'entretien est gardée.
    expect((await put({ interviewOn: '2027-02-01' })).interviewOn).toBe('2027-02-01T14:30:00.000Z');
    expect(await put({ sentOn: null })).toMatchObject({ sentOn: null, sentCertainty: 'unknown' });
});

test('revenir en arrière ne fausse pas la date d’envoi', async () => {
    const user = await newUser();
    const { id } = await create(user, { sentOn: '2026-11-03' });
    await user.put(`applications/${id}`, { step: 'interview' });
    expect((await user.put(`applications/${id}`, { step: 'sent' })).body.application.sentOn).toMatch(/^2026-11-03/);
    expect((await user.put(`applications/${id}`, { step: 'preparing' })).body.application.sentOn).toBeNull();
});

test('annuler le dernier changement ramène à l’étape précédente', async () => {
    const user = await newUser();
    const { id } = await create(user, { sentOn: '2026-11-03' });
    const { events } = (await user.put(`applications/${id}`, { step: 'rejected' })).body.application;
    const [sent, rejected] = events as Event[];

    expect((await user.del(`applications/${id}/events/${sent.id}`)).status).toBe(400);
    const undone = (await user.del(`applications/${id}/events/${rejected.id}`)).body.application;
    expect(undone.step).toBe('sent');
    expect(story(undone)).toEqual(['sent 2026-11-03 exact']);
    expect((await user.del(`applications/${id}/events/${sent.id}`)).status).toBe(400);
});

test('relances, entretiens et réponses sont des événements, pas des étapes', async () => {
    const user = await newUser();
    const { id } = await create(user, { sentOn: '2026-11-03' });
    const path = `applications/${id}/events`;

    const { application } = (await user.post(path, { kind: 'follow_up', date: '2026-11-10', done: false })).body;
    const planned = application.events.at(-1);
    await user.put(`${path}/${planned.id}`, { done: true });
    const answered = (await user.post(path, { kind: 'reply', date: '2026-11-15', done: true })).body.application;
    expect(answered.step).toBe('sent');
    expect(story(answered)).toEqual(['sent 2026-11-03 exact', 'follow_up 2026-11-10 exact', 'reply 2026-11-15 exact']);

    for (const invalid of [
        { kind: 'step', date: '2026-11-10', done: true },
        { kind: 'interview', done: false },
        { kind: 'reply', date: '2026-11-10', done: false },
        { kind: 'follow_up', date: '2099-01-01', done: true },
        { kind: 'follow_up', date: '2026-11-10' }
    ]) expect((await user.post(path, invalid)).status, JSON.stringify(invalid)).toBe(400);
    expect((await user.post('applications', { ...base, sentOn: '2099-01-01' })).status).toBe(400);
});

test('personne ne touche aux candidatures d’un autre compte', async () => {
    const [owner, other] = [await newUser(), await newUser()];
    const { id, events } = await create(owner);
    const offer = await addOffer(owner);
    const attempts = [
        other.get(`applications/${id}`),
        other.del(`applications/${id}`),
        other.post(`applications/${id}/events`, { kind: 'reply', done: true }),
        other.put(`applications/${id}/events/${events[0].id}`, { date: '2026-01-01' }),
        other.del(`applications/${id}/events/${events[0].id}`),
        other.post('tasks', { title: 'X', applicationId: id }),
        choose(other, offer.id, { isSaved: true })
    ];
    for (const response of await Promise.all(attempts)) expect(response.status).toBe(404);
    expect(story((await owner.get(`applications/${id}`)).body.application)).toEqual(story({ events }));
});

test('garder une offre crée une candidature, y répondre la fait avancer', async () => {
    const user = await newUser();
    const { id, alertId } = await addOffer(user, { title: 'Stage React' });

    expect((await choose(user, id, { isSaved: true })).body.offer).toMatchObject({ isSaved: true, isApplied: false });
    expect((await choose(user, id, { isApplied: true })).body.offer).toMatchObject({ isSaved: false, isApplied: true });
    expect((await user.get('job-offers/stats')).body.stats).toMatchObject({ saved: 0, applied: 1 });

    const [app] = (await user.get('applications')).body.applications;
    expect(app).toMatchObject({ title: 'Stage React', type: 'stage', step: 'sent', description: 'Le texte' });
    expect(story(app)).toEqual(['spotted today exact', 'sent today exact']);

    // Supprimer l'alerte emporte ses offres, jamais la candidature.
    await user.del(`job-alerts/${alertId}`);
    expect((await user.get(`applications/${app.id}`)).body.application.description).toBe('Le texte');
});

test('revenir sur une offre ne jette jamais un travail commencé', async () => {
    const user = await newUser();
    const { id } = await addOffer(user);
    await choose(user, id, { isSaved: true });
    await choose(user, id, { isApplied: true });
    expect((await choose(user, id, { isApplied: false })).body.offer).toMatchObject({ isSaved: true, isApplied: false });

    const [app] = (await user.get('applications')).body.applications;
    await user.put(`applications/${app.id}`, { notes: 'Appeler Zoé' });
    expect((await choose(user, id, { isSaved: false })).status).toBe(409);

    await user.put(`applications/${app.id}`, { notes: '' });
    expect((await choose(user, id, { isSaved: false })).body.offer).toMatchObject({ isSaved: false, isApplied: false });
    expect((await user.get('applications')).body.count).toBe(0);
});

test('deux clics rapides ne créent ni doublon de candidature ni doublon d’étape', async () => {
    const user = await newUser();
    const { id } = await addOffer(user);
    await Promise.all([1, 2, 3].map(() => choose(user, id, { isApplied: true })));
    const { applications } = (await user.get('applications')).body;
    expect(applications.map(story)).toEqual([['sent today exact']]);

    await Promise.all([1, 2, 3].map(() => user.put(`applications/${applications[0].id}`, { step: 'interview' })));
    expect(story((await user.get(`applications/${applications[0].id}`)).body.application)).toEqual(['sent today exact', 'interview today exact']);
});

test('une tâche se rattache à une candidature et lui survit', async () => {
    const user = await newUser();
    const { id } = await create(user);
    const { task } = (await user.post('tasks', { title: 'Préparer', applicationId: id })).body;
    expect(task.applicationId).toBe(id);
    expect((await user.post('tasks', { title: 'Libre' })).body.task.applicationId).toBeNull();

    await user.del(`applications/${id}`);
    expect((await user.get(`tasks/${task.id}`)).body.task).toMatchObject({ title: 'Préparer', applicationId: null });
});
