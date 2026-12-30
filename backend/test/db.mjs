import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export const backendDir = fileURLToPath(new URL('..', import.meta.url));
export const CONTAINER = 'taskflow-local-postgres-1';

// Adresse fixe : les tests ne peuvent viser que la base Docker locale.
export const urlFor = (db) => `postgresql://taskflow_local:taskflow_local@127.0.0.1:55432/${db}`;

/** @returns {Promise<any>} */
export const query = async (db, sql, values) => {
    const client = new pg.Client({ connectionString: urlFor(db) });
    await client.connect();
    try {
        return (await client.query(sql, values)).rows;
    } finally {
        await client.end();
    }
};

export const dropDb = (db) => query('postgres', `DROP DATABASE IF EXISTS "${db}" WITH (FORCE)`);

export const freshDb = async (db) => {
    await dropDb(db);
    await query('postgres', `CREATE DATABASE "${db}"`);
};

export const run = (command, args, options = {}) => {
    const result = spawnSync(command, args, {
        cwd: backendDir, encoding: 'utf8', ...options, env: { ...process.env, ...options.env }
    });
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
};

export const node = (db, ...args) => run(process.execPath, args, { env: { DATABASE_URL: urlFor(db) } });
export const prisma = (db, ...args) => node(db, 'node_modules/prisma/build/index.js', ...args);
