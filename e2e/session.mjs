import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const pg = createRequire(new URL('../backend/package.json', import.meta.url))('pg');

// Ouvre la page avec un compte neuf déjà connecté.
export const signIn = async (page, request) => {
    const response = await request.post('/api/auth/register', {
        data: { name: 'Camille', email: `${randomUUID()}@example.test`, password: 'motdepasse-test' }
    });
    const { token, user } = await response.json();
    await page.addInitScript(([t, u]) => {
        localStorage.setItem('token', t);
        localStorage.setItem('user', u);
    }, [token, JSON.stringify(user)]);
    return user;
};

// Les offres viennent normalement des sites d'emploi : ici, elles sont posées en base.
export const addOffer = async (userId, title) => {
    const client = new pg.Client('postgresql://taskflow_local:taskflow_local@127.0.0.1:55432/taskflow_e2e');
    await client.connect();
    const id = randomUUID();
    await client.query(`INSERT INTO "JobAlert" (id, title, "userId", "updatedAt") VALUES ($1, 'React', $2, now())`, [id, userId]);
    await client.query(`INSERT INTO "JobOffer" (id, "externalId", title, company, url, source, "publishedAt", "updatedAt", "alertId", "userId")
        VALUES ($1, $1, $2, 'Doctolib', $3, 'Adzuna', now(), now(), $1, $4)`, [id, title, `https://exemple.test/${id}`, userId]);
    await client.end();
};
