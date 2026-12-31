import { randomUUID } from 'node:crypto';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import request from 'supertest';
import app from '../src/app.ts';

export { app };
export const api = () => request(app);

// Le cookie de session, tel que le navigateur le renvoie.
export const sessionOf = (headers: Record<string, unknown>) => (headers['set-cookie'] as string[])[0].split(';')[0];

const caller = (auth: Record<string, string>) => ({
    get: (path: string) => api().get(`/api/${path}`).set(auth),
    post: (path: string, data: object) => api().post(`/api/${path}`).set(auth).send(data),
    del: (path: string) => api().delete(`/api/${path}`).set(auth),
    put: (path: string, data: object) => api().put(`/api/${path}`).set(auth).send(data)
});

// Crée un compte et renvoie de quoi appeler l'API en son nom.
export const newUser = async () => {
    const email = `${randomUUID()}@example.test`;
    const { body, status, headers } = await api().post('/api/auth/register')
        .send({ name: 'Test', email, password: 'motdepasse-test' });
    if (status !== 201) throw new Error(`Inscription refusée : ${status}`);
    return { id: body.user.id as string, email, ...caller({ Cookie: sessionOf(headers) }) };
};

// Un visiteur de la démo, reconnu par son adresse.
export const askDemo = (ip: string) => api().post('/api/demo').set('X-Forwarded-For', ip).send({});
export const newDemo = async (ip: string) => {
    const { body, status, headers } = await askDemo(ip);
    if (status !== 201) throw new Error(`Démo refusée : ${status}`);
    return { id: body.user.id as string, email: body.user.email as string, ...caller({ Cookie: sessionOf(headers), 'X-Forwarded-For': ip }) };
};

export type Caller = ReturnType<typeof caller>;
export const download = (user: Caller, id: string) => user.get(`documents/${id}/pdf`).buffer(true).parse((res, done) => {
    const chunks: Buffer[] = [];
    res.on('data', (chunk) => chunks.push(chunk));
    res.on('end', () => done(null, Buffer.concat(chunks)));
});

export const readPdf = async (pdf: Buffer) => {
    const document = await getDocument({ data: new Uint8Array(pdf) }).promise;
    const pages = await Promise.all(Array.from({ length: document.numPages }, async (_, index) => {
        const { items } = await (await document.getPage(index + 1)).getTextContent();
        return items.map((item) => ('str' in item ? item.str : '')).join(' ');
    }));
    return { pages: pages.length, text: pages.join(' ').replace(/\s+/g, ' ') };
};
