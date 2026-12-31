import { afterAll, beforeEach, expect, test } from 'vitest';
import { dropDb, freshDb, node, prisma, query } from './db.mjs';

const DB = 'taskflow_conversion';
const migrate = () => node(DB, 'scripts/migrate.js');

// Base à l'ancien format, comme celle du serveur : db push puis historique rétabli.
beforeEach(async () => {
    await freshDb(DB);
    expect(prisma(DB, 'db', 'push', '--skip-generate', '--schema', 'prisma/baseline/schema.prisma').status).toBe(0);
    expect(node(DB, 'scripts/baseline.js').status).toBe(0);
    await query(DB, `INSERT INTO users (id, email, password, name, "updatedAt") VALUES
        ('u1', 'a@example.test', 'x', 'A', now()), ('u2', 'b@example.test', 'x', 'B', now())`);
    await query(DB, `INSERT INTO "JobAlert" (id, title, "userId", "updatedAt") VALUES ('al1', 'React', 'u1', now()), ('al2', 'Vue', 'u2', now())`);
});
afterAll(() => dropDb(DB));

const addApplication = (id: string, status: string, extra: { sent?: string; interview?: string; followUp?: string; url?: string } = {}) =>
    query(DB, `INSERT INTO "Application" (id, title, company, type, status, "applicationDate", "interviewDate", "followUpDate", "jobUrl", "createdAt", "updatedAt", "userId")
        VALUES ($1, 'Dév', 'Alan', 'emploi', $2, $3, $4, $5, $6, '2026-03-10 09:00', now(), 'u1')`,
    [id, status, extra.sent ?? '2026-03-02', extra.interview, extra.followUp, extra.url]);

const addOffer = (id: string, flags: string, extra: { url?: string; user?: string; title?: string; contract?: string; day?: number } = {}) =>
    query(DB, `INSERT INTO "JobOffer" (id, "externalId", title, company, contract, description, url, source, "publishedAt", "isSaved", "isApplied", "createdAt", "updatedAt", "alertId", "userId")
        VALUES ($1, $1, $2, 'Doctolib', $3, $4, $5, 'Adzuna', now(), $6, $7, $8, now(), $9, $10)`,
    [id, extra.title ?? 'Développeur', extra.contract, `Texte ${id}`, extra.url ?? `https://exemple.test/${id}`,
        flags.includes('saved'), flags.includes('applied'), `2026-04-0${extra.day ?? 1}`,
        extra.user === 'u2' ? 'al2' : 'al1', extra.user ?? 'u1']);

const eventsOf = async (id: string) =>
    (await query(DB, `SELECT kind::text, step::text, to_char(date, 'YYYY-MM-DD') AS date, certainty::text, done
        FROM "ApplicationEvent" WHERE "applicationId" = $1 ORDER BY seq`, [id]))
        .map((e: Record<string, unknown>) => [e.kind, e.step, e.date, e.certainty, e.done].join(' '));

test('les candidatures deviennent des étapes datées, sans date inventée', async () => {
    await addApplication('envoyee', 'applied', { followUp: '2026-03-12' });
    await addApplication('jour-saisie', 'applied', { sent: '2026-03-10 00:00' });
    await addApplication('entretien', 'interview', { interview: '2027-02-01 14:30' });
    await addApplication('refusee', 'rejected', { interview: '2026-03-20' });
    await addApplication('acceptee', 'accepted');

    const result = migrate();
    expect(result.status, result.output).toBe(0);

    expect(await eventsOf('envoyee')).toEqual(['step sent 2026-03-02 exact true', 'follow_up  2026-03-12 exact false']);
    expect(await eventsOf('jour-saisie')).toEqual(['step sent 2026-03-10 to_confirm true']);
    expect(await eventsOf('entretien')).toEqual([
        'step sent 2026-03-02 exact true', 'step interview  unknown true', 'interview  2027-02-01 exact false'
    ]);
    expect(await eventsOf('refusee')).toEqual([
        'step sent 2026-03-02 exact true', 'step rejected  unknown true', 'interview  2026-03-20 exact false'
    ]);
    expect(await query(DB, 'SELECT step::text FROM "Application" WHERE id = $1', ['acceptee'])).toEqual([{ step: 'accepted' }]);
    // Les anciennes colonnes restent là pour vérification.
    expect(await query(DB, 'SELECT status FROM "Application" WHERE id = $1', ['envoyee'])).toEqual([{ status: 'applied' }]);
});

test('chaque offre choisie mène à une seule candidature, les autres restent à trier', async () => {
    await addApplication('existante', 'applied', { url: 'https://exemple.test/commune ' });
    await addOffer('deja-saisie', 'applied', { url: 'https://exemple.test/commune' });
    await addOffer('sauvee', 'saved');
    await addOffer('postulee', 'saved applied', { title: 'Stagiaire React' });
    await addOffer('double-1', 'saved', { url: 'https://exemple.test/double', day: 1 });
    await addOffer('double-2', 'applied', { url: 'https://exemple.test/double', day: 2 });
    await addOffer('sans-url-1', 'saved', { url: '' });
    await addOffer('sans-url-2', 'saved', { url: '', contract: 'Stage' });
    await addOffer('autre-compte', 'saved', { url: 'https://exemple.test/commune', user: 'u2' });
    await addOffer('ignoree', '');
    await query(DB, `INSERT INTO "Task" (id, title, "userId", "updatedAt") VALUES ('t1', 'Libre', 'u1', now())`);

    const result = migrate();
    expect(result.status, result.output).toBe(0);

    const rows = await query(DB, `SELECT o.id, a.id AS app, a."userId", a.step::text, a.type, a.description
        FROM "JobOffer" o LEFT JOIN "Application" a ON a.id = o."applicationId"`);
    const by = Object.fromEntries(rows.map((row: { id: string }) => [row.id, row]));

    expect(rows).toHaveLength(9);
    expect(by['deja-saisie']).toMatchObject({ app: 'existante', step: 'sent', description: 'Texte deja-saisie' });
    expect(by['sauvee']).toMatchObject({ step: 'spotted', type: 'emploi', description: 'Texte sauvee' });
    expect(by['postulee']).toMatchObject({ step: 'sent', type: 'stage' });
    expect(by['double-1'].app).toBe(by['double-2'].app);
    expect(by['double-1'].step).toBe('sent');
    expect(by['sans-url-1'].app).not.toBe(by['sans-url-2'].app);
    expect(by['sans-url-2'].type).toBe('stage');
    expect(by['autre-compte']).toMatchObject({ userId: 'u2', step: 'spotted' });
    expect(by['ignoree'].app).toBeNull();

    // 1 existante + sauvee + postulee + double + 2 sans URL + autre-compte
    expect(await query(DB, 'SELECT count(*)::int AS n FROM "Application"')).toEqual([{ n: 7 }]);
    expect(await eventsOf(by['postulee'].app)).toEqual(['step sent  unknown true']);
    expect(await query(DB, 'SELECT id, "applicationId" FROM "Task"')).toEqual([{ id: 't1', applicationId: null }]);

    // L'étape de chaque candidature est celle de son dernier changement d'étape.
    expect(await query(DB, `SELECT a.id FROM "Application" a WHERE a.step IS DISTINCT FROM (
        SELECT e.step FROM "ApplicationEvent" e WHERE e."applicationId" = a.id AND e.kind = 'step' ORDER BY e.seq DESC LIMIT 1)`)).toEqual([]);
});

test('un ancien statut inconnu arrête tout sans rien modifier', async () => {
    await addApplication('bizarre', 'en_attente');
    const result = migrate();
    expect(result.status).toBe(1);
    expect(result.output).toContain('en_attente');
    expect(await query(DB, `SELECT to_regclass('"ApplicationEvent"')::text AS name`)).toEqual([{ name: null }]);
    expect(await query(DB, 'SELECT status FROM "Application"')).toEqual([{ status: 'en_attente' }]);
});

test('le profil reçoit ses identifiants et les anciens documents gardent leur fichier', async () => {
    await query(DB, `INSERT INTO "UserProfile" (id, "userId", experiences, languages, skills, "updatedAt") VALUES
        ('p1', 'u1', ARRAY['{"title":"Un","company":"A"}', '{"title":"Deux"}']::jsonb[], ARRAY['{"language":"Anglais"}']::jsonb[], ARRAY['React', 'Node.js'], now()),
        ('p2', 'u2', '{}', '{}', '{}', now())`);
    await query(DB, `INSERT INTO "GeneratedDocument" (id, type, filename, "filePath", "latexSource", template, "userId", "userProfileId", "updatedAt")
        VALUES ('d1', 'cv', 'CV_A.pdf', '/app/storage/documents/CV_A.pdf', 'source', 'modern', 'u1', 'p1', now())`);
    const result = migrate();
    expect(result.status, result.output).toBe(0);

    const [first, second] = await query(DB, 'SELECT experiences, education, languages, skills FROM "UserProfile" ORDER BY id');
    const id = expect.stringMatching(/^[0-9a-f-]{36}$/);
    expect(first).toEqual({
        experiences: [{ id, title: 'Un', company: 'A' }, { id, title: 'Deux' }], education: [],
        languages: [{ id, language: 'Anglais' }], skills: [{ id, name: 'React' }, { id, name: 'Node.js' }]
    });
    expect(first.experiences[0].id).not.toBe(first.experiences[1].id);
    expect(second).toEqual({ experiences: [], education: [], languages: [], skills: [] });
    expect(await query(DB, 'SELECT title, "filePath", "latexSource", content FROM "GeneratedDocument"'))
        .toEqual([{ title: 'CV_A', filePath: '/app/storage/documents/CV_A.pdf', latexSource: 'source', content: null }]);
});
