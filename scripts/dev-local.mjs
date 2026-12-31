// Démarre l'API et l'interface sur cette machine, avec la base Docker isolée.
// Les fichiers .env ne décident ni de la base, ni du secret, ni des ports.
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { DB_NAME = 'taskflow_dev', API_PORT = '5050', WEB_PORT = '5173' } = process.env;

const env = {
    ...process.env,
    NODE_ENV: 'development',
    HOST: '127.0.0.1',
    PORT: API_PORT,
    REGISTRATION_OPEN: 'true',
    DEMO_OPEN: 'true',
    // Offres fictives, sans réseau. Pour les vrais sites : OFFER_SOURCE=real npm run dev, avec les clés dans backend/.env.
    OFFER_SOURCE: process.env.OFFER_SOURCE ?? 'memory',
    DATABASE_URL: `postgresql://taskflow_local:taskflow_local@127.0.0.1:55432/${DB_NAME}`,
    JWT_SECRET: 'secret-local-sans-valeur',
    VITE_API_URL: '/api',
    API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}`
};

const migration = spawnSync(process.execPath, ['scripts/migrate.js'], { cwd: `${root}backend`, env, stdio: 'inherit' });
if (migration.status !== 0) process.exit(migration.status ?? 1);

const children = [
    spawn(process.execPath, ['--watch-path=src', 'src/server.ts'], { cwd: `${root}backend`, env, stdio: 'inherit' }),
    spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', WEB_PORT, '--strictPort'],
        { cwd: `${root}frontend`, env, stdio: 'inherit' })
];

let stopping = false;
const stop = (code) => {
    if (stopping) return;
    stopping = true;
    children.forEach((child) => child.kill());
    process.exitCode = code;
};
children.forEach((child) => child.on('exit', (code) => stop(code ?? 0)));
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
