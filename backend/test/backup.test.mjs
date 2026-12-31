import { afterAll, beforeAll, expect, test } from 'vitest';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CONTAINER, dropDb, freshDb, node, query, run } from './db.mjs';

const SOURCE = 'taskflow_backup_source';
const COPY = 'taskflow_backup_copy';
const temp = mkdtempSync(join(tmpdir(), 'taskflow-'));
const storage = join(temp, 'storage');
const env = { DB_CONTAINER: CONTAINER, DB_NAME: SOURCE, STORAGE_DIR: storage };

const backup = (name) => {
    const dest = join(temp, name);
    const result = run('../scripts/backup.sh', [dest], { env });
    expect(result.status, result.output).toBe(0);
    return result.output.match(/^Sauvegarde terminée : (.+)$/m)[1];
};
const restore = (from, db, docs) => run('../scripts/restore.sh', [from, db, docs], { env });
// \restrict porte un jeton aléatoire, différent à chaque export.
const dump = (db) => {
    const { status, output } = run('docker', ['exec', CONTAINER, 'pg_dump', '-U', 'taskflow_local', '--no-owner', db]);
    expect(status, output).toBe(0);
    return output.replace(/^\\(un)?restrict .*$/gm, '');
};

beforeAll(async () => {
    await freshDb(SOURCE);
    await dropDb(COPY);
    expect(node(SOURCE, 'scripts/migrate.js').status).toBe(0);
    await query(SOURCE, `INSERT INTO users (id, email, password, name, "updatedAt") VALUES ('u1', 'a@example.test', 'x', 'Zoé d''Été', now())`);
    await query(SOURCE, `INSERT INTO "UserProfile" (id, "userId", skills, experiences, "updatedAt")
        VALUES ('p1', 'u1', ARRAY['{"id":"s1","name":"a,b"}'::jsonb], ARRAY['{"title":"Dév"}'::jsonb], now())`);
    mkdirSync(join(storage, 'documents'), { recursive: true });
    writeFileSync(join(storage, 'documents', 'cv été.pdf'), Buffer.from([0, 255, 10, 13]));
});
afterAll(async () => {
    await dropDb(SOURCE);
    await dropDb(COPY);
    rmSync(temp, { recursive: true, force: true });
});

test('une sauvegarde se restaure à l’identique, sans jamais écraser une base', () => {
    const saved = backup('ok');
    const docs = join(temp, 'restored');
    const first = restore(saved, COPY, docs);
    expect(first.status, first.output).toBe(0);

    expect(dump(COPY)).toBe(dump(SOURCE));
    expect(readFileSync(join(docs, 'documents', 'cv été.pdf'))).toEqual(Buffer.from([0, 255, 10, 13]));

    expect(restore(saved, COPY, join(temp, 'autre')).status).not.toBe(0);
    expect(dump(COPY)).toBe(dump(SOURCE));
});

test('une sauvegarde altérée est refusée avant toute écriture', () => {
    const saved = backup('altered');
    appendFileSync(join(saved, 'base.dump'), 'x');
    const docs = join(temp, 'jamais');
    const result = restore(saved, 'taskflow_never_created', docs);
    expect(result.status).not.toBe(0);
    expect(result.output).toContain('altéré');
    expect(existsSync(docs)).toBe(false);
});

test('une sauvegarde ne contient aucune donnée de démonstration, et la vraie base garde les siennes', async () => {
    const DEMO_COPY = 'taskflow_backup_sans_demo';
    await dropDb(DEMO_COPY);
    await query(SOURCE, `INSERT INTO users (id, email, password, name, "updatedAt", "demoExpiresAt") VALUES ('demo', 'camille@exemple.test', '!', 'TRACE-DE-DEMO', now(), now() + interval '1 day')`);
    await query(SOURCE, `INSERT INTO "Task" (id, title, "userId", "updatedAt") VALUES ('t-demo', 'TRACE-DE-DEMO', 'demo', now()), ('t-vraie', 'Vraie', 'u1', now())`);
    try {
        const saved = backup('demo');
        expect(restore(saved, DEMO_COPY, join(temp, 'sans-demo')).status).toBe(0);
        expect(dump(DEMO_COPY)).not.toContain('TRACE-DE-DEMO');
        expect(await query(DEMO_COPY, 'SELECT id FROM users')).toEqual([{ id: 'u1' }]);
        expect(await query(DEMO_COPY, 'SELECT id FROM "Task"')).toEqual([{ id: 't-vraie' }]);
        expect(await query(SOURCE, 'SELECT count(*)::int AS n FROM "Task"')).toEqual([{ n: 2 }]);
        // La copie de travail a disparu.
        expect(await query('postgres', `SELECT 1 FROM pg_database WHERE datname = '${SOURCE}_sauvegarde'`)).toEqual([]);
    } finally {
        await query(SOURCE, `DELETE FROM users WHERE id = 'demo'`);
        await query(SOURCE, 'DELETE FROM "Task"');
        await dropDb(DEMO_COPY);
    }
});

test('les vieilles sauvegardes ne partent que sur demande, et rien d’autre ne part avec elles', () => {
    const dest = join(temp, 'rotation');
    const aged = (name, days) => {
        mkdirSync(join(dest, name), { recursive: true });
        const when = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        utimesSync(join(dest, name), when, when);
    };
    aged('taskflow-20260101-030000', 20);
    aged('taskflow-20260110-030000', 10);
    aged('photos', 400);
    const names = () => readdirSync(dest).sort();
    backup('rotation');
    expect(names()).toHaveLength(4);
    const result = run('../scripts/backup.sh', [dest], { env: { ...env, KEEP_DAYS: '14' } });
    expect(result.status, result.output).toBe(0);
    expect(names()).not.toContain('taskflow-20260101-030000');
    expect(names()).toEqual(expect.arrayContaining(['photos', 'taskflow-20260110-030000']));
    expect(run('../scripts/backup.sh', [dest], { env: { ...env, KEEP_DAYS: '0' } }).status).not.toBe(0);
});
