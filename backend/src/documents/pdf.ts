import { chromium } from 'playwright-core';
import { InputError } from '../input.ts';

// Un Chromium par PDF, un PDF à la fois : la mémoire est rendue après chaque document.
const TIME_LIMIT = 20_000;
const MAX_WAITING = 5;
const MAX_DEMOS = 3; // Laisse toujours de la place aux vrais comptes

let last: Promise<unknown> = Promise.resolve();
let waiting = 0;
const demos = new Set<string>();

// Le moteur ne reçoit pas l'environnement du serveur, où se trouvent la base et les secrets.
const ENV = Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'LANG', 'FONTCONFIG_PATH']
    .flatMap((name) => (process.env[name] ? [[name, process.env[name]]] : [])));

// Le texte saisi est déjà échappé dans html.ts. Si une balise passait quand même, elle ne pourrait
// ni lancer de script, ni joindre le réseau, ni lire un fichier : test/isolation.test.ts le vérifie.
const print = async (html: string) => {
    const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH || undefined, timeout: TIME_LIMIT, env: ENV,
        // Sans bac à sable possible, Chromium refuse de démarrer : pas de PDF, plutôt qu'un PDF sans protection.
        chromiumSandbox: true,
        args: ['--host-resolver-rules=MAP * ~NOTFOUND']
    });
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

const BUSY = 'Trop de PDF sont en cours. Réessayez dans un instant.';

// `demo` : l'espace de démonstration qui demande. Un seul PDF à la fois pour chacun, trois pour tous.
export const toPdf = async (html: string, demo?: string): Promise<Buffer> => {
    if (demo && demos.has(demo)) throw new InputError('Un PDF est déjà en cours. Attendez sa fin.', 429);
    if (waiting >= MAX_WAITING || (demo && demos.size >= MAX_DEMOS)) throw new InputError(BUSY, 503);
    waiting += 1;
    if (demo) demos.add(demo);
    const turn = last.then(() => print(html)).finally(() => {
        waiting -= 1;
        if (demo) demos.delete(demo);
    });
    last = turn.catch(() => {});
    try {
        return await turn;
    } catch (error) {
        console.error('PDF impossible :', error);
        throw new InputError("Le PDF n'a pas pu être créé. Votre texte est enregistré, réessayez.", 503);
    }
};
