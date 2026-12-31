import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { toPdf } from '../src/documents/pdf.ts';
import { download, newUser, readPdf } from './helpers.ts';

// Un texte saisi peut-il faire sortir le moteur de rendu ? Deux pièges : un serveur qui note chaque visite, et un fichier secret.
const SECRET = 'CONTENU-DU-FICHIER-SECRET';
const temp = mkdtempSync(join(tmpdir(), 'taskflow-'));
const secret = pathToFileURL(join(temp, 'secret.txt')).href;
let visits: string[] = [];
const server = createServer((req, res) => {
    visits.push(req.url!);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.end('VISITE');
});
let trap = '';
beforeAll(async () => {
    writeFileSync(join(temp, 'secret.txt'), SECRET);
    await new Promise<void>((ready) => { server.listen(0, '127.0.0.1', ready); });
    trap = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
    server.close();
    rmSync(temp, { recursive: true, force: true });
});
beforeEach(() => { visits = []; });

const attacks = () => [
    `<img src="${trap}/img">`,
    `<link rel="stylesheet" href="${trap}/css"><link rel="preload" as="image" href="${trap}/preload">`,
    `<style>@import "${trap}/import";body{background:url(${trap}/background)}</style>`,
    `<iframe src="${trap}/iframe"></iframe>`,
    `<object data="${trap}/object"></object><embed src="${trap}/embed">`,
    `<svg><image href="${trap}/svg"/></svg><video src="${trap}/video" autoplay></video>`,
    `<script>fetch("${trap}/script")</script><img src="x" onerror="fetch('${trap}/onerror')">`,
    `<iframe src="${secret}"></iframe><object data="${secret}"></object><embed src="${secret}">`,
    `<iframe srcdoc="<img src='${trap}/srcdoc'>"></iframe>`
];
const redirect = (target: string) => `<meta http-equiv="refresh" content="0;url=${target}">`;

test('témoin : sans protection, les pièges fonctionnent', async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        // Ouverte comme un fichier : c'est ce que ferait un moteur qui écrirait le HTML sur le disque.
        writeFileSync(join(temp, 'page.html'), attacks().join('\n'));
        await page.goto(pathToFileURL(join(temp, 'page.html')).href);
        await page.waitForTimeout(500);
        for (const kind of ['img', 'css', 'preload', 'import', 'background', 'iframe', 'object', 'embed', 'svg', 'script', 'onerror', 'srcdoc']) {
            expect(visits).toContain(`/${kind}`);
        }
        expect((await readPdf(await page.pdf())).text).toContain(SECRET);
    } finally {
        await browser.close();
    }
});

test('même si une balise passait, le moteur ne joint rien et ne lit aucun fichier', async () => {
    const { text } = await readPdf(await toPdf(`<p>avant</p>${attacks().join('\n')}<p>après</p>`));
    expect(text).toContain('avant');
    expect(text).toContain('après');
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain('VISITE');
    // Une redirection remplacerait la page entière.
    for (const target of [`${trap}/redirect`, secret]) {
        const pdf = await toPdf(`<p>page</p>${redirect(target)}`).then(readPdf, () => ({ text: '' }));
        expect(pdf.text).not.toContain(SECRET);
        expect(pdf.text).not.toContain('VISITE');
    }
    expect(visits).toEqual([]);
});

test('dans un document, le texte saisi reste du texte, dans tous les champs', async () => {
    const user = await newUser();
    for (const type of ['cv', 'cover_letter']) await user.post('documents', { type });
    const hostile = `"'></p></style></title>${attacks().join('')}${redirect(trap)}`;
    const { body: { documents } } = await user.get('documents');
    const idOf = (type: string) => documents.find((item: { type: string }) => item.type === type).id as string;
    const entry = (...names: string[]) => [Object.fromEntries(names.map((name) => [name, hostile]))];

    const [cv, letter] = [idOf('cv'), idOf('cover_letter')];
    const texts = (...names: string[]) => Object.fromEntries(names.map((name) => [name, hostile]));
    const cvContent = {
        ...texts('name', 'email', 'phone', 'address', 'headline', 'github', 'summary'),
        linkedin: `${trap}/lien"><img src="${trap}/attribut">`, website: secret,
        experiences: entry('title', 'company', 'startDate', 'endDate', 'description'),
        education: entry('degree', 'institution', 'year', 'description'), languages: entry('language', 'level', 'comment'),
        skills: [hostile], hobbies: [hostile]
    };
    const cases = [
        { id: cv, change: { template: 'single', content: cvContent } },
        { id: cv, change: { template: 'double', content: cvContent } },
        { id: letter, change: { content: texts('name', 'email', 'phone', 'address', 'company', 'date', 'subject', 'body') } }
    ];
    for (const { id, change } of cases) {
        const { status, body } = await user.put(`documents/${id}`, change);
        expect(status).toBe(200);
        // Aucune balise ne vient du texte saisi, dans l'aperçu non plus.
        expect(body.html).not.toMatch(/<(img|iframe|object|embed|link|script|svg|video)\b/i);
        expect(body.html.match(/<(style|meta|title)\b/gi)).toHaveLength(4);
        const { text } = await readPdf((await download(user, id)).body);
        expect(text.replace(/\s/g, '')).toContain('<iframesrc=');
        expect(text).not.toContain(SECRET);
    }
    expect(visits).toEqual([]);
});

test('un PDF ne laisse rien dans le dossier temporaire', async () => {
    // Un dossier à part : d'autres tests créent des PDF au même moment.
    const [own, before] = [mkdtempSync(join(temp, 'tmp-')), process.env.TMPDIR];
    process.env.TMPDIR = own;
    try {
        const pdf = toPdf('<p>x</p>');
        await expect.poll(() => readdirSync(own).length).toBeGreaterThan(0);
        await pdf;
        expect(readdirSync(own)).toEqual([]);
    } finally {
        process.env.TMPDIR = before;
    }
});
