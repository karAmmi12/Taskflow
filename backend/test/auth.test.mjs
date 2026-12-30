import { expect, test } from 'vitest';
import request from 'supertest';
import app from '../src/app.ts';
import { sessionOf } from './helpers.ts';

const account = { name: 'Camille Test', email: 'camille@example.test', password: 'motdepasse-test' };

test('un compte créé peut se connecter et lire son profil', async () => {
    const created = await request(app).post('/api/auth/register').send(account);
    expect(created.status).toBe(201);
    expect(created.body.user).not.toHaveProperty('password');

    const login = await request(app).post('/api/auth/login').send(account);
    expect(login.status).toBe(200);

    const profile = await request(app).get('/api/auth/profile').set('Cookie', sessionOf(login.headers));
    expect(profile.body.user.email).toBe(account.email);
});

test('un mauvais mot de passe est refusé', async () => {
    const response = await request(app).post('/api/auth/login').send({ ...account, password: 'faux' });
    expect(response.status).toBe(400);
    expect(response.headers).not.toHaveProperty('set-cookie');
});

test('les routes privées refusent une requête sans jeton', async () => {
    for (const path of ['auth/profile', 'tasks', 'applications', 'job-alerts', 'job-offers', 'documents', 'profiles']) {
        expect((await request(app).get(`/api/${path}`)).status, path).toBe(401);
    }
});

test('la session est un cookie illisible par la page, réservé au même site', async () => {
    const direct = await request(app).post('/api/auth/login').send(account);
    const [cookie] = direct.headers['set-cookie'];
    expect(cookie).toMatch(/; Path=\/api;.*HttpOnly; SameSite=Lax$/);
    expect(cookie).not.toContain('Secure');
    expect(direct.text).not.toContain(sessionOf(direct.headers).split('=')[1]);

    app.set('trust proxy', 1);
    const https = await request(app).post('/api/auth/login').set('X-Forwarded-Proto', 'https').send(account);
    app.set('trust proxy', 0);
    expect(https.headers['set-cookie'][0]).toContain('; Secure');
});

test('un jeton modifié ou placé dans un en-tête est refusé, et la déconnexion efface le cookie', async () => {
    const session = sessionOf((await request(app).post('/api/auth/login').send(account)).headers);
    const profile = () => request(app).get('/api/auth/profile');
    expect((await profile().set('Cookie', `autre=1; ${session}`)).status).toBe(200);
    expect((await profile().set('Cookie', `${session.slice(0, -3)}abc`)).status).toBe(401);
    expect((await profile().set('Authorization', `Bearer ${session.split('=')[1]}`)).status).toBe(401);

    const [cleared] = (await request(app).post('/api/auth/logout').set('Cookie', session)).headers['set-cookie'];
    expect(cleared).toMatch(/^session=;.*Expires=Thu, 01 Jan 1970/);
});
