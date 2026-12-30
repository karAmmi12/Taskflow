const { spawnSync } = require('child_process');
const path = require('path');

const root = path.join(__dirname, '..');
const cli = require.resolve('prisma/build/index.js');

// Lance la CLI Prisma locale et renvoie son code de sortie.
const prismaCli = (...args) =>
    spawnSync(process.execPath, [cli, ...args], { cwd: root, stdio: 'inherit', env: process.env }).status ?? 1;

module.exports = { prismaCli, root };
