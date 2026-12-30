import { chromium } from 'playwright-core';
import { InputError } from '../input.ts';

// Un Chromium par PDF, un PDF à la fois : la mémoire est rendue après chaque document.
const TIME_LIMIT = 20_000;
const MAX_WAITING = 5;

let last: Promise<unknown> = Promise.resolve();
let waiting = 0;

const print = async (html: string) => {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, timeout: TIME_LIMIT });
    // Fermer le navigateur fait échouer l'étape en cours, quelle qu'elle soit.
    const timer = setTimeout(() => browser.close(), TIME_LIMIT);
    try {
        const context = await browser.newContext({ offline: true, javaScriptEnabled: false });
        await context.route('**', (route) => route.abort());
        const page = await context.newPage();
        await page.setContent(html);
        await page.evaluate('document.fonts.ready.then(() => true)');
        return await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true });
    } finally {
        clearTimeout(timer);
        await browser.close();
    }
};

export const toPdf = async (html: string): Promise<Buffer> => {
    if (waiting >= MAX_WAITING) throw new InputError('Trop de PDF sont en cours. Réessayez dans un instant.', 503);
    waiting += 1;
    const turn = last.then(() => print(html)).finally(() => { waiting -= 1; });
    last = turn.catch(() => {});
    try {
        return await turn;
    } catch (error) {
        console.error('PDF impossible :', error);
        throw new InputError("Le PDF n'a pas pu être créé. Votre texte est enregistré, réessayez.", 503);
    }
};
