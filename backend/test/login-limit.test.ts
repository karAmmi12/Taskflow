import { expect, test } from 'vitest';
import { api, newUser } from './helpers.ts';

// Fichier séparé : le compteur est propre à chaque instance de l'app.
test('les essais de connexion ratés sont limités, pas les réussis', async () => {
    const { email } = await newUser();
    const login = (password: string) => api().post('/api/auth/login').send({ email, password });

    for (let i = 0; i < 12; i++) expect((await login('motdepasse-test')).status).toBe(200);
    for (let i = 0; i < 10; i++) expect((await login('faux')).status).toBe(400);
    expect((await login('faux')).status).toBe(429);
    expect((await login('motdepasse-test')).status).toBe(429);
});
