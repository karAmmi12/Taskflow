import { expect, test } from 'vitest';
import request from 'supertest';
import app from '../src/server.js';

const account = { name: 'Camille Test', email: 'camille@example.test', password: 'motdepasse-test' };

test('un compte créé peut se connecter et lire son profil', async () => {
    const created = await request(app).post('/api/auth/register').send(account);
    expect(created.status).toBe(201);
    expect(created.body.user).not.toHaveProperty('password');

    const login = await request(app).post('/api/auth/login').send(account);
    expect(login.status).toBe(200);

    const profile = await request(app).get('/api/auth/profile').set('Authorization', `Bearer ${login.body.token}`);
    expect(profile.body.user.email).toBe(account.email);
});

test('un mauvais mot de passe est refusé', async () => {
    const response = await request(app).post('/api/auth/login').send({ ...account, password: 'faux' });
    expect(response.status).toBe(400);
    expect(response.body).not.toHaveProperty('token');
});

test('les routes privées refusent une requête sans jeton', async () => {
    for (const path of ['auth/profile', 'tasks', 'applications', 'job-alerts', 'job-offers', 'documents', 'profiles']) {
        expect((await request(app).get(`/api/${path}`)).status, path).toBe(401);
    }
});
