import { expect, test } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { CvContent } from '../src/documents/content.ts';
import { cvHtml } from '../src/documents/html.ts';
import { toPdf } from '../src/documents/pdf.ts';
import { LONG_CV } from './long-profile.ts';

type Line = { page: number; x: number; y: number; size: number; text: string };

// Chaque morceau de texte, avec sa page, sa place (en points, depuis le bas) et sa taille.
const linesOf = async (template: string, cv: CvContent) => {
    const pdf = await getDocument({ data: new Uint8Array(await toPdf(cvHtml(template, cv))) }).promise;
    const lines: Line[] = [];
    for (let page = 1; page <= pdf.numPages; page += 1) {
        const { items } = await (await pdf.getPage(page)).getTextContent();
        for (const item of items) {
            if ('str' in item && item.str.trim()) {
                lines.push({ page, x: item.transform[4], y: item.transform[5], size: Math.hypot(item.transform[2], item.transform[3]), text: item.str });
            }
        }
    }
    return { pages: pdf.numPages, lines };
};

const TITLES = ['Profil', 'Expérience', 'Formation', 'Contact', 'Compétences', 'Langues', "Centres d'intérêt"];

// Repères au début et à la fin de chaque élément : les deux doivent être sur la même page.
const marked = (cv: CvContent, extra: number): CvContent => ({
    ...cv,
    summary: `${cv.summary}${'\nLigne de plus.'.repeat(extra)}`,
    experiences: cv.experiences.map((item, index) => ({ ...item, title: `DEBUT${index}`, description: `${item.description} FIN${index}` })),
    education: cv.education.map((item, index) => ({ ...item, degree: `DEBUT${index + 50}`, description: `FIN${index + 50}` }))
});

const problems = ({ lines }: { lines: Line[] }) => {
    const pageOf = (mark: string) => lines.find(({ text }) => new RegExp(`${mark}\\b`).test(text))?.page;
    const cut = [0, 1, 2, 3, 4, 5, 50, 51, 52].filter((index) => pageOf(`DEBUT${index}`) === undefined || pageOf(`DEBUT${index}`) !== pageOf(`FIN${index}`));
    // Un titre est seul si rien ne le suit dans sa colonne, sur sa page.
    const alone = lines.filter((title) => TITLES.includes(title.text.trim())
        && !lines.some(({ page, x, y }) => page === title.page && y < title.y - 2 && Math.abs(x - title.x) < 25));
    return { cut, alone: alone.map(({ text }) => text) };
};

test.each(['single', 'double'])('le CV long « %s » tient sur deux pages, texte principal à 10,5 pt au moins', async (template) => {
    const result = await linesOf(template, LONG_CV);
    expect(result.pages).toBe(2);
    const main = result.lines.find(({ text }) => text.includes('Refonte du parcours'));
    expect(main!.size).toBeGreaterThanOrEqual(10.45);
});

test.each(['single', 'double'])('« %s » : où que tombe la fin de page, rien n’est coupé et aucun titre ne reste seul', async (template) => {
    const breaks = new Set<string>();
    for (let extra = 0; extra < 40; extra += 1) {
        const result = await linesOf(template, marked(LONG_CV, extra));
        expect({ extra, ...problems(result) }).toEqual({ extra, cut: [], alone: [] });
        const last = result.lines.filter(({ page, text }) => page === 1 && /FIN\d+/.test(text)).at(-1);
        breaks.add(last?.text.match(/FIN\d+/)![0] ?? 'aucun');
    }
    // La fin de page est bien tombée à plusieurs endroits.
    expect(breaks.size).toBeGreaterThanOrEqual(3);
}, 60_000);
