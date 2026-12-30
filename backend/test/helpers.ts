import { randomUUID } from 'node:crypto';
import request from 'supertest';
import app from '../src/app.ts';

export { app };
export const api = () => request(app);

// Crée un compte et renvoie de quoi appeler l'API en son nom.
export const newUser = async () => {
    const email = `${randomUUID()}@example.test`;
    const { body, status } = await api().post('/api/auth/register')
        .send({ name: 'Test', email, password: 'motdepasse-test' });
    if (status !== 201) throw new Error(`Inscription refusée : ${status}`);
    const auth = { Authorization: `Bearer ${body.token}` };
    return {
        id: body.user.id as string,
        email,
        get: (path: string) => api().get(`/api/${path}`).set(auth),
        post: (path: string, data: object) => api().post(`/api/${path}`).set(auth).send(data),
        del: (path: string) => api().delete(`/api/${path}`).set(auth),
        put: (path: string, data: object) => api().put(`/api/${path}`).set(auth).send(data)
    };
};
