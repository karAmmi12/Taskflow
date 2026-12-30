import { afterAll, beforeEach, expect, test } from 'vitest';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { backendDir, dropDb, freshDb, node, prisma, query, urlFor } from './db.mjs';

const DB = 'taskflow_migrations';
const temp = mkdtempSync(join(tmpdir(), 'taskflow-'));

beforeEach(() => freshDb(DB));
afterAll(async () => {
    await dropDb(DB);
    rmSync(temp, { recursive: true, force: true });
});

const differsFrom = (schema) =>
    prisma(DB, 'migrate', 'diff', '--exit-code', '--from-url', urlFor(DB), '--to-schema-datamodel', schema);

// Reproduit une base existante : les deux premières migrations, puis `db push`.
const applyFirstMigrations = () => {
    const dir = join(temp, 'prisma');
    rmSync(dir, { recursive: true, force: true });
    cpSync(join(backendDir, 'prisma/baseline/schema.prisma'), join(dir, 'schema.prisma'));
    for (const name of ['20251009155250_init', '20251013135805_add_applications', 'migration_lock.toml']) {
        cpSync(join(backendDir, 'prisma/migrations', name), join(dir, 'migrations', name), { recursive: true });
    }
    const result = prisma(DB, 'migrate', 'deploy', '--schema', join(dir, 'schema.prisma'));
    expect(result.status, result.output).toBe(0);
};
const pushOldSchema = () => {
    const result = prisma(DB, 'db', 'push', '--skip-generate', '--accept-data-loss', '--schema', 'prisma/baseline/schema.prisma');
    expect(result.status, result.output).toBe(0);
};

test('une base absente est créée avec le schéma complet', async () => {
    await dropDb(DB);
    const migrated = node(DB, 'scripts/migrate.js');
    expect(migrated.status, migrated.output).toBe(0);
    const diff = differsFrom('prisma/schema.prisma');
    expect(diff.status, diff.output).toBe(0);
});

test('le rattrapage garde les comptes et les tâches de l’ancienne table User', async () => {
    applyFirstMigrations();
    await query(DB, `INSERT INTO "User" (id, email, password, name, "updatedAt") VALUES ('u1', 'a@example.test', 'x', 'A', now())`);
    await query(DB, `INSERT INTO "Task" (id, title, "userId", "updatedAt") VALUES ('t1', 'Tâche', 'u1', now())`);

    const migrated = node(DB, 'scripts/migrate.js');
    expect(migrated.status, migrated.output).toBe(0);
    expect(await query(DB, 'SELECT id, email FROM users')).toEqual([{ id: 'u1', email: 'a@example.test' }]);
    expect(await query(DB, 'SELECT id, "userId" FROM "Task"')).toEqual([{ id: 't1', userId: 'u1' }]);
});

test.each([['avec', true], ['sans', false]])(
    'une base issue de db push, %s premières migrations, est reprise sans toucher aux données',
    async (_label, withFirstMigrations) => {
        if (withFirstMigrations) applyFirstMigrations();
        pushOldSchema();
        await query(DB, `INSERT INTO users (id, email, password, name, "updatedAt") VALUES ('u1', 'a@example.test', 'x', 'A', now())`);

        const refused = node(DB, 'scripts/migrate.js');
        expect(refused.status).toBe(1);
        expect(refused.output).toContain('db:baseline');

        const baseline = node(DB, 'scripts/baseline.js');
        expect(baseline.status, baseline.output).toBe(0);
        const migrated = node(DB, 'scripts/migrate.js');
        expect(migrated.status, migrated.output).toBe(0);
        expect(await query(DB, 'SELECT count(*)::int AS n FROM users')).toEqual([{ n: 1 }]);
    }
);

test('un schéma inattendu bloque le rétablissement de l’historique', async () => {
    pushOldSchema();
    await query(DB, 'ALTER TABLE "JobOffer" DROP COLUMN "salary"');
    const baseline = node(DB, 'scripts/baseline.js');
    expect(baseline.status).toBe(1);
    expect(await query(DB, `SELECT to_regclass('_prisma_migrations')::text AS name`)).toEqual([{ name: null }]);
});
