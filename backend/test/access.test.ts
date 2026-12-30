import { expect, test } from 'vitest';
import { api, newUser } from './helpers.ts';

const application = { title: 'Dév', company: 'Alan', type: 'emploi' };
const alert = { title: 'React', keywords: ['react'] };

test('le profil ne contient jamais le mot de passe, même haché', async () => {
    const user = await newUser();
    const responses = [
        await user.get('profiles'),
        await user.put('profiles', { summary: 'Bonjour' }),
        await user.get('profiles')
    ];
    for (const response of responses) {
        expect(response.status).toBe(200);
        expect(response.text).not.toMatch(/password|\$2[aby]\$/);
    }
    expect(responses[2].body.profile.summary).toBe('Bonjour');
});

test.each([
    ['applications', application, 'application', 'applications'],
    ['job-alerts', alert, 'jobAlert', 'jobAlerts']
])('%s : une mise à jour ne change ni le propriétaire ni les champs internes', async (path, data, one, many) => {
    const [owner, other] = [await newUser(), await newUser()];
    const { id, createdAt } = (await owner.post(path, data)).body[one];

    const updated = await owner.put(`${path}/${id}`, {
        title: 'Nouveau titre', userId: other.id, id: 'autre-id', createdAt: '2000-01-01T00:00:00.000Z'
    });
    expect(updated.status).toBe(200);
    expect(updated.body[one]).toMatchObject({ id, createdAt, userId: owner.id, title: 'Nouveau titre' });
    expect((await other.get(path)).body[many]).toEqual([]);

    expect((await other.put(`${path}/${id}`, { title: 'Volé' })).status).toBe(404);
});

test('une mise à jour de candidature garde les champs absents et refuse les valeurs invalides', async () => {
    const user = await newUser();
    const { id } = (await user.post('applications', { ...application, notes: 'à garder' })).body.application;

    const updated = await user.put(`applications/${id}`, { status: 'interview', interviewDate: '2027-01-15', location: ' ' });
    expect(updated.body.application).toMatchObject({
        title: 'Dév', notes: 'à garder', status: 'interview', interviewDate: '2027-01-15T00:00:00.000Z', location: null
    });
    for (const invalid of [{ status: 'inconnu' }, { type: 'autre' }, { title: ' ' }, { company: null }, { applicationDate: 'demain' }]) {
        expect((await user.put(`applications/${id}`, invalid)).status, JSON.stringify(invalid)).toBe(400);
    }
});

test('une mise à jour d’alerte refuse une liste de mots-clés vide', async () => {
    const user = await newUser();
    const { id } = (await user.post('job-alerts', alert)).body.jobAlert;
    expect((await user.put(`job-alerts/${id}`, { keywords: [' '] })).status).toBe(400);
    expect((await user.put(`job-alerts/${id}`, { active: false })).body.jobAlert).toMatchObject({ active: false, keywords: ['react'] });
});

test('aucun autre site n’est autorisé à lire l’API', async () => {
    const response = await api().get('/health').set('Origin', 'https://ailleurs.example');
    expect(response.headers).not.toHaveProperty('access-control-allow-origin');
});

test('un corps illisible reçoit une erreur courte, sans détail interne', async () => {
    const response = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Requête illisible' });
});
