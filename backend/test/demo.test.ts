import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { deleteExpiredSpaces, MAX_SPACES } from '../src/demo/space.ts';
import { collectDueAlerts } from '../src/offers/collect.ts';
import { prisma } from '../src/prisma.ts';
import { query } from './db.mjs';
import { api, askDemo, download, newDemo, newUser, sessionOf } from './helpers.ts';

const HOUR = 60 * 60 * 1000;
const clearSpaces = () => prisma.user.deleteMany({ where: { demoExpiresAt: { not: null } } });
beforeEach(clearSpaces);
afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});
const inHours = (hours: number) => vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + hours * HOUR });

// Combien de lignes de chaque table appartiennent au compte. Les tables viennent de la base : une nouvelle sera comptée aussi.
const rowsOf = async (userId: string) => {
    const tables = await query('taskflow_test', `SELECT table_name AS name FROM information_schema.columns
        WHERE table_schema = 'public' AND column_name = 'userId' ORDER BY 1`);
    const counts: Record<string, number> = {};
    for (const { name } of tables) {
        counts[name] = (await query('taskflow_test', `SELECT count(*)::int AS n FROM "${name}" WHERE "userId" = $1`, [userId]))[0].n;
    }
    counts.users = (await query('taskflow_test', 'SELECT count(*)::int AS n FROM users WHERE id = $1', [userId]))[0].n;
    return counts;
};

test('« Essayer » ouvre un espace rempli, même quand les inscriptions sont fermées', async () => {
    vi.stubEnv('REGISTRATION_OPEN', 'false');
    const demo = await newDemo('10.0.0.1');
    const { body: { user } } = await demo.get('auth/profile');
    expect(Date.parse(user.demoExpiresAt) - Date.now()).toBeGreaterThan(23.9 * HOUR);

    const counts = await rowsOf(demo.id);
    for (const table of ['Application', 'GeneratedDocument', 'JobAlert', 'JobOffer', 'Task', 'UserProfile']) expect(counts[table], table).toBeGreaterThan(0);
    const { body: { documents } } = await demo.get('documents');
    expect(documents.map(({ type }: { type: string }) => type).sort()).toEqual(['cover_letter', 'cv']);
    const letter = documents.find(({ type }: { type: string }) => type === 'cover_letter');
    expect((await demo.get(`documents/${letter.id}`)).body.html).toContain('Atelier des Marées');
});

test('la démo est fermée par défaut, et refuse une demande d’un autre site ou d’un compte déjà connecté', async () => {
    const user = await newUser();
    expect((await user.post('demo', {})).status).toBe(409);
    expect((await api().post('/api/demo').type('form').send('a=1')).status).toBe(415);
    vi.stubEnv('DEMO_OPEN', undefined);
    expect((await askDemo('10.0.0.2')).status).toBe(403);
    expect((await api().get('/api/auth/config')).body.demoOpen).toBe(false);
});

test('deux espaces ne se voient pas, et personne ne s’y connecte par mot de passe', async () => {
    const [one, two] = [await newDemo('10.0.0.3'), await newDemo('10.0.0.3')];
    const { body: { applications } } = await one.get('applications');
    const { body: { documents } } = await one.get('documents');
    for (const response of [
        await two.get(`applications/${applications[0].id}`), await two.del(`applications/${applications[0].id}`),
        await two.get(`documents/${documents[0].id}`), await two.get(`documents/${documents[0].id}/pdf`), await two.del(`documents/${documents[0].id}`)
    ]) expect(response.status).toBe(404);
    for (const password of ['!', '', 'exemple-local']) {
        expect((await api().post('/api/auth/login').send({ email: one.email, password })).status).toBe(400);
    }
});

test('après 24 h, l’espace est effacé en entier, base et fichiers, et lui seul', async () => {
    const temp = mkdtempSync(join(tmpdir(), 'taskflow-'));
    const demo = await newDemo('10.0.0.4');
    const real = await newUser();
    await real.post('applications', { title: 'Réelle', company: 'Alan', type: 'emploi' });
    const realRows = await rowsOf(real.id);
    const paths = [demo.id, real.id].map((id) => join(temp, `${id}.pdf`));
    for (const [index, userId] of [demo.id, real.id].entries()) {
        writeFileSync(paths[index], '%PDF-');
        await prisma.generatedDocument.create({ data: { id: randomUUID(), type: 'cv', title: 'Fichier', filePath: paths[index], userId } });
    }
    const events = () => query('taskflow_test', `SELECT count(*)::int AS n FROM "ApplicationEvent" e LEFT JOIN "Application" a ON a.id = e."applicationId" WHERE a."userId" = $1 OR a.id IS NULL`, [demo.id]);
    expect((await events())[0].n).toBeGreaterThan(0);

    inHours(23.9);
    expect(await deleteExpiredSpaces()).toBe(0);
    expect((await demo.get('applications')).status).toBe(200);

    inHours(0.2);
    // La session s'arrête à l'heure, avant même l'effacement.
    expect((await demo.get('applications')).status).toBe(401);
    expect(await deleteExpiredSpaces()).toBe(1);
    expect(Object.values(await rowsOf(demo.id)).every((count) => count === 0)).toBe(true);
    expect((await events())[0].n).toBe(0);
    expect(paths.map((path) => existsSync(path))).toEqual([false, true]);

    inHours(24 * 365);
    expect(await deleteExpiredSpaces()).toBe(0);
    vi.useRealTimers();
    expect(await rowsOf(real.id)).toEqual({ ...realRows, GeneratedDocument: 1 });
    rmSync(temp, { recursive: true, force: true });
});

test('quitter la démo l’efface aussitôt ; se déconnecter d’un vrai compte n’efface rien', async () => {
    const [demo, real] = [await newDemo('10.0.0.5'), await newUser()];
    expect((await demo.post('auth/logout', {})).status).toBe(200);
    await real.post('auth/logout', {});
    expect((await rowsOf(demo.id)).users).toBe(0);
    expect((await rowsOf(real.id)).users).toBe(1);
});

test('un visiteur ouvre cinq espaces par jour au plus', async () => {
    for (let i = 0; i < 5; i++) expect((await askDemo('10.0.0.6')).status).toBe(201);
    expect((await askDemo('10.0.0.6')).status).toBe(429);
    expect((await askDemo('10.0.0.7')).status).toBe(201);
});

test('le nombre d’espaces reste limité, même pour des demandes simultanées, et une place expirée se libère', async () => {
    await prisma.user.createMany({
        data: Array.from({ length: MAX_SPACES - 2 }, () => ({
            name: 'x', email: `${randomUUID()}@exemple.test`, password: '!', demoExpiresAt: new Date(Date.now() + HOUR)
        }))
    });
    const answers = await Promise.all(['1', '2', '3', '4'].map((end) => askDemo(`10.0.1.${end}`)));
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 201, 503, 503]);
    await prisma.user.updateMany({ where: { name: 'x' }, data: { demoExpiresAt: new Date(Date.now() - 1) } });
    expect((await askDemo('10.0.1.5')).status).toBe(201);
});

test('les PDF de la démo : un à la fois par espace, trois en tout, dix par heure ; les vrais comptes gardent leur place', async () => {
    const real = await newUser();
    const { body: { document: { id: realCv } } } = await real.post('documents', { type: 'cv' });
    const visitors = [];
    for (const end of [1, 2, 3, 4]) {
        const demo = await newDemo(`10.0.2.${end}`);
        visitors.push({ demo, id: (await demo.get('documents')).body.documents[0].id as string });
    }
    const [first, ...others] = visitors;
    const statuses = async (answers: Promise<{ status: number }>[]) => (await Promise.all(answers)).map(({ status }) => status);

    expect((await statuses([download(first.demo, first.id), download(first.demo, first.id)])).sort()).toEqual([200, 429]);
    const [own, ...demos] = await statuses([
        new Promise<void>((done) => setTimeout(done, 400)).then(() => download(real, realCv)),
        ...visitors.map(({ demo, id }) => download(demo, id))
    ]);
    expect(own).toBe(200);
    expect(demos.sort()).toEqual([200, 200, 200, 503]);

    // Les refus comptent aussi : `first` en est à trois demandes.
    for (let i = 0; i < 7; i++) expect((await download(first.demo, first.id)).status).toBe(200);
    const refused = await first.demo.get(`documents/${first.id}/pdf`);
    expect([refused.status, refused.body.error]).toEqual([429, expect.stringContaining('limite le nombre de PDF')]);
    expect((await download(others[0].demo, others[0].id)).status).toBe(200);
});

test('ouvrir plusieurs espaces ne contourne pas la limite de PDF : vingt par heure et par adresse', async () => {
    const spaces = [await newDemo('10.0.3.1'), await newDemo('10.0.3.1'), await newDemo('10.0.3.1')];
    // Un document inconnu compte aussi, sans lancer le moteur.
    const ask = async (index: number) => (await spaces[index].get('documents/inconnu/pdf')).status;
    for (let i = 0; i < 20; i++) expect(await ask(i < 10 ? 0 : 1)).toBe(404);
    expect(await ask(2)).toBe(429);
});

test('les créations d’un visiteur sont limitées, pas celles d’un vrai compte', async () => {
    const [demo, real] = [await newDemo('10.0.4.1'), await newUser()];
    const create = async (user: typeof demo) => (await user.post('tasks', { title: 'x' })).status;
    for (let i = 0; i < 100; i++) expect(await create(demo)).toBe(201);
    expect(await create(demo)).toBe(429);
    expect((await demo.get('tasks')).status).toBe(200);
    for (let i = 0; i < 101; i++) expect(await create(real)).toBe(201);
});

test('la démo n’appelle aucun site d’offres, même quand les clés du serveur sont là', async () => {
    // Clés inventées, et aucun appel réel : fetch est remplacé.
    vi.stubEnv('OFFER_SOURCE', '');
    vi.stubEnv('ADZUNA_APP_ID', 'faux');
    vi.stubEnv('ADZUNA_APP_KEY', 'faux');
    vi.stubEnv('FRANCE_TRAVAIL_CLIENT_ID', 'faux');
    vi.stubEnv('FRANCE_TRAVAIL_CLIENT_SECRET', 'faux');
    vi.resetModules();
    const { default: app } = await import('../src/app.ts');
    const { default: request } = await import('supertest');
    const calls = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('réseau coupé'));

    const run = async (cookie: string) => {
        const { body: { jobAlert } } = await request(app).post('/api/job-alerts').set('Cookie', cookie).send({ title: 'x', keywords: ['react'] });
        return (await request(app).post(`/api/job-offers/process/${jobAlert.id}`).set('Cookie', cookie)).body.result;
    };
    const demo = await request(app).post('/api/demo').send({});
    const report = await run(sessionOf(demo.headers));
    expect(report.sources).toMatchObject([{ source: 'Exemple', error: null }]);
    expect(calls).not.toHaveBeenCalled();

    // Témoin : pour un vrai compte, les mêmes clés servent bien.
    const real = await request(app).post('/api/auth/register').send({ name: 'x', email: `${randomUUID()}@example.test`, password: 'motdepasse-test' });
    await run(sessionOf(real.headers));
    expect(calls).toHaveBeenCalled();
});

test('la collecte automatique ignore les démonstrations', async () => {
    const demo = await newDemo('10.0.5.1');
    const { body: { jobAlert } } = await demo.post('job-alerts', { title: 'x', keywords: ['react'] });
    const search = vi.fn().mockResolvedValue([]);
    await collectDueAlerts([{ name: 'Site', search }]);
    expect((await prisma.jobAlert.findUniqueOrThrow({ where: { id: jobAlert.id } })).lastCheck).toBeNull();
});
