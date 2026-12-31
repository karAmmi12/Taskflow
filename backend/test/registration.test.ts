import { afterEach, expect, test, vi } from 'vitest';
import { query, run, urlFor } from './db.mjs';
import { api } from './helpers.ts';

afterEach(() => vi.unstubAllEnvs());

test.each([[undefined], ['false'], ['']])('les inscriptions sont fermées par défaut (REGISTRATION_OPEN=%s)', async (value) => {
    vi.stubEnv('REGISTRATION_OPEN', value);
    expect((await api().get('/api/auth/config')).body).toEqual({ registrationOpen: false, demoOpen: true });
    const response = await api().post('/api/auth/register')
        .send({ name: 'X', email: 'refuse@example.test', password: 'motdepasse-test' });
    expect(response.status).toBe(403);
    expect(await query('taskflow_test', `SELECT 1 FROM users WHERE email = 'refuse@example.test'`)).toEqual([]);
});

test('le propriétaire peut créer un compte en ligne de commande, inscriptions fermées', async () => {
    const result = run(process.execPath, ['scripts/create-user.ts', 'cli@example.test', 'Camille'], {
        env: { DATABASE_URL: urlFor('taskflow_test') }, input: 'motdepasse-test\n'
    });
    expect(result.status, result.output).toBe(0);
    expect(result.output).not.toContain('motdepasse-test');
    const login = await api().post('/api/auth/login').send({ email: 'cli@example.test', password: 'motdepasse-test' });
    expect(login.status).toBe(200);
});
