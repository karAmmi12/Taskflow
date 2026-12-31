// Crée un compte rempli d'exemples dans la base locale de `npm run dev`.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const { DB_NAME = 'taskflow_dev' } = process.env;
const { status } = spawnSync(process.execPath, ['scripts/fill-example.ts'], {
    cwd: fileURLToPath(new URL('../backend', import.meta.url)), stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: `postgresql://taskflow_local:taskflow_local@127.0.0.1:55432/${DB_NAME}` }
});
if (status !== 0) console.error("Le compte n'a pas été créé. Lancez d'abord : npm run dev");
process.exitCode = status ?? 1;
