// Lancé dans le conteneur de l'API : crée un PDF par le vrai chemin et regarde comment tourne le moteur de rendu.
import { readdirSync, readFileSync, readlinkSync } from 'node:fs';
const { toPdf } = await import('/app/src/documents/pdf.ts');

const own = readlinkSync('/proc/self/ns/user');
let renderer = null;
const watch = setInterval(() => {
    for (const pid of readdirSync('/proc').filter((name) => /^\d+$/.test(name))) {
        try {
            if (!readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('--type=renderer')) continue;
            const status = readFileSync(`/proc/${pid}/status`, 'utf8');
            const filters = Number(status.match(/^Seccomp_filters:\s*(\d+)/m)[1]);
            const isolated = readlinkSync(`/proc/${pid}/ns/user`) !== own && /^NSpid:(\s+\d+){2,}$/m.test(status);
            if (!renderer || filters > renderer.filters) renderer = { isolated, filters };
        } catch { /* Le processus s'est arrêté pendant la lecture. */ }
    }
}, 5);
const pdf = await toPdf('<p>texte</p>'.repeat(3000));
clearInterval(watch);
console.log(JSON.stringify({ pdf: pdf.subarray(0, 5).toString(), renderer, own: Number(readFileSync('/proc/self/status', 'utf8').match(/^Seccomp_filters:\s*(\d+)/m)[1]) }));
process.exit(0);
