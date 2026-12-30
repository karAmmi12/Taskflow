import { afterAll, beforeAll, expect, test } from 'vitest';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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
    return join(dest, readdirSync(dest)[0]);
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
