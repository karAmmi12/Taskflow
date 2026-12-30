import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = fileURLToPath(import.meta.resolve('prisma/build/index.js'));

// Lance la CLI Prisma locale et renvoie son code de sortie.
export const prismaCli = (...args) =>
    spawnSync(process.execPath, [cli, ...args], { cwd: root, stdio: 'inherit', env: process.env }).status ?? 1;
