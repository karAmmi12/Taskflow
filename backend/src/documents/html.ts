import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Entry } from '../profile.ts';
import type { CvContent, LetterContent } from './content.ts';

// L'aperçu et le PDF viennent de ce même HTML. Polices incluses : rien à charger, donc le même résultat partout.

export const CV_TEMPLATES = ['single', 'double'];

const escape = (value: string) =>
    value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// Des graisses fixes : une police variable entrerait dans le PDF sous une forme (Type 3) que certains lecteurs gèrent mal.
const face = (family: string, name: string, weights: number[]) => weights.flatMap((weight) => ['latin-ext', 'latin'].map((subset) => {
    const file = fileURLToPath(import.meta.resolve(`@fontsource/${name}/files/${name}-${subset}-${weight}-normal.woff2`));
    const range = subset === 'latin' ? 'U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212' : 'U+0100-02BA,U+1E00-1EFF,U+20A0-20C0';
    return `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(file, 'base64')}) format("woff2");unicode-range:${range}}`;
})).join('');
const FONTS = { serif: face('CV Serif', 'source-serif-4', [400, 600]), sans: face('CV Sans', 'hanken-grotesk', [400, 500, 700]) };

// À l'écran, la marge de la feuille est un espace intérieur ; à l'impression, elle vaut pour chaque page.
const page = (title: string, font: keyof typeof FONTS, margin: string, css: string, body: string) => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>${escape(title)}</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:">
<style>${FONTS[font]}
@page{size:A4;margin:${margin}}
*{box-sizing:border-box;margin:0;padding:0}
html{background:#fff;color:#1b1f1d;font-variant-ligatures:none;-webkit-print-color-adjust:exact}
body{overflow-wrap:break-word}
@media screen{body{width:210mm;min-height:297mm;padding:${margin}}}
a{color:inherit;text-decoration:none}
ul{padding-left:1.5em}
h1,h2,h3{break-after:avoid;line-height:1.15}
p{orphans:2;widows:2}
.entry{break-inside:avoid}
.lines{white-space:pre-line}
${css}</style></head><body>${body}</body></html>`;

const link = (value: string) => {
    const shown = escape(value.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''));
    return /^https?:\/\//i.test(value.trim()) ? `<a href="${escape(value.trim())}" target="_blank">${shown}</a>` : shown;
};

// Une ligne commençant par un tiret ou une puce devient un élément de liste.
const prose = (value = '') => {
    const blocks: { list: boolean; lines: string[] }[] = [];
    for (const line of value.split('\n').map((item) => item.trim()).filter(Boolean)) {
        const bullet = /^[-–•*]\s+/;
        const isItem = bullet.test(line);
        if (blocks.at(-1)?.list !== isItem) blocks.push({ list: isItem, lines: [] });
        blocks.at(-1)!.lines.push(escape(line.replace(isItem ? bullet : '', '')));
    }
    return blocks.map(({ list, lines }) =>
        (list ? `<ul>${lines.map((line) => `<li>${line}</li>`).join('')}</ul>` : lines.map((line) => `<p>${line}</p>`).join(''))).join('');
};

const filled = (entries: Entry[], ...names: string[]) => entries.filter((entry) => names.some((name) => entry[name]?.trim()));
const section = (title: string, content: string) => (content ? `<section><h2>${title}</h2>${content}</section>` : '');
const period = ({ startDate, endDate }: Entry) => [startDate, endDate].filter(Boolean).map((date) => escape(date!)).join(' – ');

const entry = (title = '', place = '', when = '', details = '') => `<div class="entry"><div class="top"><div>
${title && `<h3>${escape(title)}</h3>`}${place && `<p class="place">${escape(place)}</p>`}</div>${when && `<p class="when">${when}</p>`}</div>${prose(details)}</div>`;

const parts = (cv: CvContent) => ({
    head: `<h1>${escape(cv.name)}</h1>${cv.headline && `<p class="headline">${escape(cv.headline)}</p>`}`,
    contact: [cv.email, cv.phone, cv.address, cv.linkedin, cv.github, cv.website].filter((item) => item.trim()).map((item) => `<li>${link(item)}</li>`).join(''),
    summary: section('Profil', prose(cv.summary)),
    experiences: section('Expérience', filled(cv.experiences, 'title', 'company').map((item) =>
        entry(item.title, item.company, period(item), item.description)).join('')),
    education: section('Formation', filled(cv.education, 'degree', 'institution').map((item) =>
        entry(item.degree, item.institution, escape(item.year ?? ''), item.description)).join('')),
    skills: cv.skills.map(({ name }) => escape(name)),
    languages: filled(cv.languages, 'language').map(({ language, level, comment }) =>
        escape(`${language}${level ? `, ${level.toLocaleLowerCase('fr')}` : ''}${comment ? ` (${comment})` : ''}`)),
    hobbies: cv.hobbies.map(escape)
});

const items = (values: string[]) => (values.length > 0 ? `<ul class="plain">${values.map((value) => `<li>${value}</li>`).join('')}</ul>` : '');
const sentence = (values: string[], separator = ', ') => (values.length > 0 ? `<p>${values.join(separator)}</p>` : '');

const single = (cv: CvContent) => {
    const { head, contact, summary, experiences, education, skills, languages, hobbies } = parts(cv);
    return page(`CV ${cv.name}`, 'serif', '17mm 21mm', `
body{font:400 10.5pt/1.42 "CV Serif",serif}
h1{font-size:27pt;font-weight:600;letter-spacing:-.015em}
.headline{font-size:14pt;margin-top:1mm}
.contact{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:0 6mm;margin-top:4mm;font-size:9.5pt}
section{margin-top:7mm}
h2{font-size:13pt;font-weight:600;padding-bottom:1.2mm;margin-bottom:2.5mm;border-bottom:.35mm solid #1b1f1d}
h3{font-size:11pt;font-weight:600}
.entry+.entry{margin-top:4mm}
.top{display:flex;justify-content:space-between;gap:8mm;margin-bottom:.8mm}
.when{flex:none;font-size:9.5pt;line-height:1.5}`,
    `<header>${head}<ul class="contact">${contact}</ul></header>${summary}${experiences}${education}
${section('Compétences', sentence(skills))}${section('Langues', sentence(languages, ' ; '))}${section("Centres d'intérêt", sentence(hobbies))}`);
};

const double = (cv: CvContent) => {
    const { head, contact, summary, experiences, education, skills, languages, hobbies } = parts(cv);
    // Le parcours vient d'abord dans le texte : un logiciel de tri le lit avant la colonne de gauche.
    return page(`CV ${cv.name}`, 'sans', '15mm 16mm', `
body{font:400 10.5pt/1.42 "CV Sans",sans-serif}
h1{font-size:31pt;font-weight:700;letter-spacing:-.03em;color:#11402f}
.headline{font-size:13.5pt;font-weight:500;margin-top:1mm}
header{padding-bottom:6mm;border-bottom:1.1mm solid #11402f}
.columns{display:grid;grid-template-columns:51mm 1fr;column-gap:9mm;padding-top:6mm}
main{grid-column:2;grid-row:1}
aside{grid-column:1;grid-row:1;font-size:9.6pt}
section+section{margin-top:7mm}
h2{font-size:12.5pt;font-weight:700;color:#11402f;margin-bottom:2mm}
h3{font-size:11pt;font-weight:700}
.entry+.entry{margin-top:4.5mm}
.top{display:flex;justify-content:space-between;gap:6mm;margin-bottom:.8mm}
.when{flex:none;font-size:9.6pt;line-height:1.6;color:#48574f}
.place{color:#48574f}
.plain{list-style:none;padding:0}
.plain li+li{margin-top:.9mm}`,
    `<header>${head}</header><div class="columns"><main>${summary}${experiences}${education}</main>
<aside>${section('Contact', contact && `<ul class="plain">${contact}</ul>`)}${section('Compétences', items(skills))}${section('Langues', items(languages))}${section("Centres d'intérêt", items(hobbies))}</aside></div>`);
};

export const cvHtml = (template: string | null, cv: CvContent) => (template === 'double' ? double(cv) : single(cv));

export const letterHtml = (letter: LetterContent) => page(`Lettre ${letter.name}`, 'serif', '22mm 24mm', `
body{font:400 11.2pt/1.5 "CV Serif",serif}
h1{font-size:15pt;font-weight:600}
.company{margin:12mm 0 0 55%}
.date{margin:8mm 0 0 55%}
h2{font-size:11.2pt;font-weight:600;margin:12mm 0 7mm}
.body{white-space:pre-line}
.sign{margin-top:10mm;break-inside:avoid}`,
`<header><h1>${escape(letter.name)}</h1>${[letter.address, letter.phone, letter.email].filter((item) => item.trim()).map((item) => `<p>${escape(item)}</p>`).join('')}</header>
${letter.company && `<p class="company">${escape(letter.company)}</p>`}${letter.date && `<p class="date">${escape(letter.date)}</p>`}
${letter.subject && `<h2>${escape(letter.subject)}</h2>`}
<div class="body">${escape(letter.body)}</div><p class="sign">${escape(letter.name)}</p>`);
