import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../backend/package.json', import.meta.url));
const pg = require('pg');
const bcrypt = require('bcrypt');

const DATABASE_URL = 'postgresql://taskflow_local:taskflow_local@127.0.0.1:55432/taskflow_e2e';
const query = async (...args) => {
    const client = new pg.Client(DATABASE_URL);
    await client.connect();
    try {
        return await client.query(...args);
    } finally {
        await client.end();
    }
};

const password = 'motdepasse-test';
const hash = bcrypt.hashSync(password, 4);

// Ouvre la page avec un compte neuf déjà connecté. Posé en base : les inscriptions sont limitées par heure.
export const signIn = async (page) => {
    const [id, email] = [randomUUID(), `${randomUUID()}@example.test`];
    await query(`INSERT INTO users (id, email, password, name, "updatedAt") VALUES ($1, $2, $3, 'Camille', now())`, [id, email, hash]);
    // page.request partage ses cookies avec la page.
    const response = await page.request.post('/api/auth/login', { data: { email, password } });
    if (!response.ok()) throw new Error(`Connexion refusée : ${response.status()}`);
    return (await response.json()).user;
};

// Les offres viennent normalement des sites d'emploi : ici, elles sont posées en base.
export const addOffer = async (userId, title) => {
    const id = randomUUID();
    await query(`INSERT INTO "JobAlert" (id, title, "userId", "updatedAt") VALUES ($1, 'React', $2, now())`, [id, userId]);
    await query(`INSERT INTO "JobOffer" (id, "externalId", title, company, url, source, "publishedAt", "updatedAt", "alertId", "userId")
        VALUES ($1, $1, $2, 'Doctolib', $3, 'Adzuna', now(), now(), $1, $4)`, [id, title, `https://exemple.test/${id}`, userId]);
};

// Un compte rempli de la recherche fictive de backend/src/demo/example.ts.
export const example = async (page) => {
    const { id } = await signIn(page);
    execFileSync(process.execPath, ['scripts/fill-example.ts', id], {
        cwd: fileURLToPath(new URL('../backend', import.meta.url)), env: { ...process.env, DATABASE_URL }
    });
};
