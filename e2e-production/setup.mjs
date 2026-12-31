import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const PROJECT = 'taskflow-essai';

// Construit et démarre docker-compose.yml, puis efface cet essai et sa base.
export default () => {
    const temp = mkdtempSync(join(tmpdir(), 'taskflow-'));
    const file = join(temp, 'env');
    // Secrets sans valeur, clés d'offres inventées : la démo ne doit pas s'en servir.
    writeFileSync(file, `SITE_ADDRESS=localhost
HTTP_PORT=127.0.0.1:8081
HTTPS_PORT=127.0.0.1:8443
VERSION=essai
POSTGRES_PASSWORD=essai
JWT_SECRET=essai
DEMO_OPEN=true
ADZUNA_APP_ID=faux
ADZUNA_APP_KEY=faux
`);
    const compose = (...args) => execFileSync('docker', ['compose', '-p', PROJECT, '--env-file', file, ...args], { stdio: 'inherit' });
    const clean = () => {
        compose('down', '--volumes', '--timeout', '5');
        rmSync(temp, { recursive: true, force: true });
    };
    try {
        compose('up', '-d', '--build', '--wait', '--wait-timeout', '120', '--quiet-pull');
    } catch (error) {
        compose('logs', '--tail', '40');
        clean();
        throw error;
    }
    return clean;
};
