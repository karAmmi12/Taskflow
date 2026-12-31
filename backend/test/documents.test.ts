import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PROFILE } from '../../scripts/example-data.mjs';
import { toPdf } from '../src/documents/pdf.ts';
import { prisma } from '../src/prisma.ts';
import { newUser } from './helpers.ts';

const temp = mkdtempSync(join(tmpdir(), 'taskflow-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

const read = async (pdf: Buffer) => {
    const document = await getDocument({ data: new Uint8Array(pdf) }).promise;
    const pages = await Promise.all(Array.from({ length: document.numPages }, async (_, index) => {
        const { items } = await (await document.getPage(index + 1)).getTextContent();
        return items.map((item) => ('str' in item ? item.str : '')).join(' ');
    }));
    return { pages: pages.length, text: pages.join(' ').replace(/\s+/g, ' ') };
};
const download = (user: Awaited<ReturnType<typeof newUser>>, id: string) => user.get(`documents/${id}/pdf`).buffer(true).parse((res, done) => {
    const chunks: Buffer[] = [];
    res.on('data', (chunk) => chunks.push(chunk));
    res.on('end', () => done(null, Buffer.concat(chunks)));
});

const withCv = async () => {
    const user = await newUser();
    await user.put('profiles', PROFILE);
    const { body: { application } } = await user.post('applications', { title: 'Développeuse React', company: 'Alan', type: 'emploi' });
    const { body } = await user.post('documents', { type: 'cv', applicationId: application.id });
    return { user, application, cv: body.document };
};

test('chaque élément du profil garde son identifiant d’un enregistrement à l’autre', async () => {
    const user = await newUser();
    const { body: { profile: first } } = await user.put('profiles', PROFILE);
    const [one, two, three] = first.experiences;
    expect(new Set([one.id, two.id, three.id, ...first.skills.map(({ id }: { id: string }) => id)]).size).toBe(3 + PROFILE.skills.length);

    const { body: { profile } } = await user.put('profiles', {
        experiences: [{ ...two, title: 'Renommée' }, { title: 'Nouvelle', company: 'X' }, one, { ...one, title: 'Copie' }, { id: 'inventé', title: 'Y' }],
        skills: ['react', 'Rust', 'React']
    });
    expect(profile.experiences[0]).toMatchObject({ id: two.id, title: 'Renommée' });
    expect(profile.experiences[2]).toEqual(one);
    const ids = profile.experiences.map(({ id }: { id: string }) => id);
    expect(new Set(ids).size).toBe(5);
    expect(ids).not.toContain('inventé');
    expect(profile.skills).toHaveLength(2);
    expect(profile.skills[0]).toEqual({ id: first.skills[1].id, name: 'React' });
    // Un champ absent n'est pas effacé.
    expect(profile.education).toEqual(first.education);
    expect(profile.address).toBe('Nantes');
    expect((await user.put('profiles', { experiences: 'non' })).status).toBe(400);
});

test('un CV est une copie du profil : le modifier ne change pas le profil', async () => {
    const { user, application, cv } = await withCv();
    expect(cv).toMatchObject({ title: 'CV Alan', template: 'single', applicationId: application.id });
    expect(cv.content).toMatchObject({ headline: 'Développeuse React', address: 'Nantes' });
    const { body: { profile } } = await user.get('profiles');
    expect(cv.content.experiences).toEqual(profile.experiences);

    const { body } = await user.put(`documents/${cv.id}`, {
        template: 'double', content: { headline: 'Autre titre', experiences: cv.content.experiences.slice(1), skills: ['React'] }
    });
    expect(body.document.content).toMatchObject({ headline: 'Autre titre', address: 'Nantes', experiences: cv.content.experiences.slice(1) });
    expect(body.document.content.skills).toEqual([profile.skills[1]]);
    expect(body.html).toContain('Autre titre');
    expect((await user.get('profiles')).body.profile).toEqual(profile);
    expect((await user.put(`documents/${cv.id}`, { template: 'modern' })).status).toBe(400);
});

test.each([['single', 'SourceSerif4'], ['double', 'HankenGrotesk']])('le PDF « %s » tient sur une page, avec un texte lisible par une machine', async (template, font) => {
    const { user, cv } = await withCv();
    await user.put(`documents/${cv.id}`, { template });
    const response = await download(user, cv.id);
    expect(response.status).toBe(200);
    expect(response.headers['content-disposition']).toContain('CV Alan.pdf');
    // La police prévue est dans le fichier, pas une police du système.
    expect(response.body.toString('latin1')).toContain(font);
    const { pages, text } = await read(response.body);
    expect(pages).toBe(1);
    for (const part of ['Développeuse full stack', 'Atelier des Marées, Nantes', 'Playwright', 'Accessibilité', 'Chant choral']) {
        expect(text).toContain(part);
    }
    // Le parcours se lit dans l'ordre, avant les compétences.
    const order = ['Profil', 'Expérience', 'Studio Papier Peint', 'Formation', 'Compétences', 'Langues'].map((part) => text.indexOf(part));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order).not.toContain(-1);
});

test('une lettre s’écrit à la main et garde ses paragraphes', async () => {
    const { user, application } = await withCv();
    const { body: { document: letter } } = await user.post('documents', { type: 'cover_letter', applicationId: application.id });
    expect(letter.content).toMatchObject({ company: 'Alan', subject: 'Candidature au poste : Développeuse React', body: '' });
    await user.put(`documents/${letter.id}`, { content: { body: 'Bonjour,\n\nJe vous écris <b>ici</b> & maintenant.' } });
    const { text } = await read((await download(user, letter.id)).body);
    expect(text).toContain('Je vous écris <b>ici</b> & maintenant.');
});

test('les documents d’un autre compte restent invisibles, et supprimer la candidature garde les siens', async () => {
    const { user, application, cv } = await withCv();
    const other = await newUser();
    for (const response of [
        await other.get(`documents/${cv.id}`), await other.get(`documents/${cv.id}/pdf`), await other.put(`documents/${cv.id}`, { title: 'x' }),
        await other.del(`documents/${cv.id}`), await other.post('documents', { type: 'cv', applicationId: application.id })
    ]) expect(response.status).toBe(404);
    expect((await other.get('documents')).body.documents).toEqual([]);

    await user.del(`applications/${application.id}`);
    const { body: { documents } } = await user.get('documents');
    expect(documents).toMatchObject([{ id: cv.id, applicationId: null, editable: true }]);
    expect(documents[0]).not.toHaveProperty('content');
});

test('un PDF d’avant reste téléchargeable, ne se modifie pas, et part avec son fichier', async () => {
    const user = await newUser();
    const filePath = join(temp, 'ancien.pdf');
    writeFileSync(filePath, '%PDF-ancien');
    const { id } = await prisma.generatedDocument.create({
        data: { id: randomUUID(), type: 'cv', title: 'CV_ancien', filename: 'ancien.pdf', filePath, userId: user.id }
    });
    expect((await user.get('documents')).body.documents).toMatchObject([{ title: 'CV_ancien', editable: false }]);
    expect((await download(user, id)).body.toString()).toBe('%PDF-ancien');
    expect((await user.get(`documents/${id}`)).status).toBe(409);
    expect((await user.put(`documents/${id}`, { title: 'x' })).status).toBe(409);

    rmSync(filePath);
    const missing = await user.get(`documents/${id}/pdf`);
    expect([missing.status, missing.body.error]).toEqual([404, "Le fichier de cet ancien document n'est plus sur le serveur."]);
    writeFileSync(filePath, '%PDF-ancien');
    expect((await user.del(`documents/${id}`)).status).toBe(200);
    expect(existsSync(filePath)).toBe(false);
});

test('le rendu n’appelle pas le réseau, et trop de demandes à la fois sont refusées', async () => {
    let calls = 0;
    const server = createServer((_req, res) => { calls += 1; res.end(); }).listen(0, '127.0.0.1');
    await new Promise((ready) => server.once('listening', ready));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const html = `<img src="${url}/a"><iframe src="${url}/b"></iframe><script>document.write('actif')</script><p>texte</p>`;

    const results = await Promise.allSettled(Array.from({ length: 6 }, () => toPdf(html)));
    server.close();
    expect(results.map(({ status }) => status)).toEqual([...Array(5).fill('fulfilled'), 'rejected']);
    expect((results[5] as PromiseRejectedResult).reason).toMatchObject({ status: 503 });
    const { text } = await read((results[0] as PromiseFulfilledResult<Buffer>).value);
    expect(text).toContain('texte');
    expect(text).not.toContain('actif');
    expect(calls).toBe(0);
});
