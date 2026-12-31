import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { PROJECT } from './setup.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const name = (service) => `${PROJECT}-${service}-1`;
const inApi = (script) => docker('exec', name('api'), 'node', '-e', script).trim();
const sql = (db, text) => docker('exec', name('db'), 'psql', '-U', 'taskflow', '-d', db, '-Atc', text).trim();
const openDemo = (request, headers = {}) => request.post('/api/demo', { data: {}, headers });

test('seuls les ports web sont ouverts, et la base n’a aucun accès à Internet', () => {
    const published = (service) => Object.entries(JSON.parse(docker('inspect', name(service)))[0].NetworkSettings.Ports)
        .filter(([, hosts]) => hosts?.length).map(([port]) => port).sort();
    expect(published('web')).toEqual(['443/tcp', '80/tcp']);
    expect(published('api')).toEqual([]);
    expect(published('db')).toEqual([]);
    expect(docker('network', 'inspect', `${PROJECT}_donnees`, '--format', '{{.Internal}}').trim()).toBe('true');
    expect(Object.keys(JSON.parse(docker('inspect', name('db')))[0].NetworkSettings.Networks)).toEqual([`${PROJECT}_donnees`]);
});

test('l’API et le site tournent sans droit d’administrateur, sur un disque en lecture seule', () => {
    for (const service of ['api', 'web']) {
        const { HostConfig } = JSON.parse(docker('inspect', name(service)))[0];
        expect(HostConfig).toMatchObject({ ReadonlyRootfs: true, CapDrop: ['ALL'], Privileged: false });
        expect(docker('exec', name(service), 'id', '-u').trim()).toBe('1000');
    }
    const status = inApi(`console.log(require('fs').readFileSync('/proc/self/status', 'utf8'))`);
    expect(status).toMatch(/^CapEff:\s*0+$/m);
    expect(status).toMatch(/^CapBnd:\s*0+$/m);
    expect(status).toMatch(/^NoNewPrivs:\s*1$/m);
    // Ni le code, ni le reste du disque.
    for (const path of ['/app/src/x', '/app/node_modules/x', '/etc/x']) {
        expect(inApi(`try { require('fs').writeFileSync('${path}', ''); console.log('écrit') } catch (e) { console.log(e.code) }`)).toMatch(/^(EROFS|EACCES)$/);
    }
});

test('le moteur de rendu tourne dans son bac à sable', () => {
    const output = execFileSync('docker', ['exec', '-i', name('api'), 'node', '--input-type=module', '-'], {
        encoding: 'utf8', input: readFileSync(here('./renderer.mjs'))
    });
    const { pdf, renderer, own } = JSON.parse(output.trim().split('\n').at(-1));
    expect(pdf).toBe('%PDF-');
    expect(renderer.isolated).toBe(true);
    expect(renderer.filters).toBeGreaterThan(own);
});

test('HTTPS partout, avec une session protégée et les en-têtes de sécurité', async ({ request, page }) => {
    const plain = await request.get('http://localhost:8081/', { maxRedirects: 0 });
    expect(plain.status()).toBe(308);
    expect(plain.headers().location).toMatch(/^https:\/\/localhost/);

    const headers = (await request.get('/')).headers();
    expect(headers['strict-transport-security']).toContain('max-age');
    expect(headers['content-security-policy']).toContain("script-src 'self'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers.server).toBeUndefined();

    await openDemo(page.request);
    const [cookie] = await page.context().cookies();
    expect(cookie).toMatchObject({ name: 'session', secure: true, httpOnly: true, sameSite: 'Lax' });
    await page.request.post('/api/auth/logout');
});

test('les inscriptions sont fermées, et une adresse falsifiée ne contourne pas les limites', async ({ playwright }) => {
    const visitor = await playwright.request.newContext({ baseURL: 'https://localhost:8443', ignoreHTTPSErrors: true });
    const register = await visitor.post('/api/auth/register', { data: { name: 'x', email: 'x@example.test', password: 'motdepasse-test' } });
    expect(register.status()).toBe(403);
    const statuses = [];
    for (let i = 0; i < 12; i++) {
        const response = await visitor.post('/api/auth/login', { data: { email: 'x@example.test', password: 'faux' }, headers: { 'X-Forwarded-For': `203.0.113.${i}` } });
        statuses.push(response.status());
    }
    expect(statuses).toEqual([...Array(10).fill(400), 429, 429]);
    await visitor.dispose();
});

test('la démo de bout en bout : essayer, voir le CV, le télécharger, quitter', async ({ page }) => {
    const problems = [];
    // Sans session, l'API répond 401 ; et l'aperçu bloque le script que Playwright y place pour ses traces.
    const expected = /401|Blocked script execution in 'about:srcdoc'/;
    page.on('console', (message) => { if (message.type() === 'error' && !expected.test(message.text())) problems.push(message.text()); });
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/login');
    await expect(page.getByText("N'entrez pas de données personnelles.")).toBeVisible();
    await expect(page.getByRole('link', { name: 'Créer un compte' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Essayer' }).click();
    await expect(page.getByRole('complementary', { name: 'Démonstration' })).toBeVisible();

    await page.goto('/candidatures/alertes');
    await page.getByRole('button', { name: 'Rechercher maintenant' }).click();
    await expect(page.getByText('Aucune nouvelle offre.')).toBeVisible();

    await page.goto('/dossier/documents');
    await page.getByRole('link', { name: /^CV Serres du Vexin/ }).click();
    const sheet = page.frameLocator('iframe');
    await expect(sheet.getByText('Développeuse full stack')).toBeVisible();
    // La politique de sécurité laisse passer les polices de l'aperçu.
    expect(await page.locator('iframe').evaluate((frame) => frame.contentDocument.fonts.ready.then((fonts) => [...fonts].some(({ status }) => status === 'loaded')))).toBe(true);
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger le PDF' }).click()]);
    expect(readFileSync(await file.path()).subarray(0, 5).toString()).toBe('%PDF-');

    await page.getByRole('button', { name: 'Quitter la démo' }).click();
    await page.getByRole('button', { name: 'Quitter la démo' }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(problems).toEqual([]);
    expect(sql('taskflow', 'SELECT count(*) FROM users')).toBe('0');
});

test('un espace expiré pendant un arrêt est effacé au redémarrage, et une sauvegarde n’en contient jamais', async ({ playwright }) => {
    const visitor = await playwright.request.newContext({ baseURL: 'https://localhost:8443', ignoreHTTPSErrors: true });
    expect((await openDemo(visitor)).status()).toBe(201);
    await visitor.dispose();
    sql('taskflow', `INSERT INTO users (id, email, password, name, "updatedAt") VALUES ('vrai', 'vrai@example.test', 'x', 'Vrai', now())`);

    const temp = mkdtempSync(join(tmpdir(), 'taskflow-'));
    const env = { ...process.env, DB_CONTAINER: name('db'), DB_NAME: 'taskflow' };
    const saved = execFileSync(here('../scripts/backup.sh'), [temp], { env, encoding: 'utf8' }).match(/^Sauvegarde terminée : (.+)$/m)[1];
    execFileSync(here('../scripts/restore.sh'), [saved, 'essai_restaure'], { env });
    rmSync(temp, { recursive: true, force: true });
    expect(sql('essai_restaure', 'SELECT id FROM users')).toBe('vrai');
    expect(sql('essai_restaure', 'SELECT count(*) FROM "GeneratedDocument"')).toBe('0');
    expect(sql('taskflow', 'SELECT count(*) FROM users')).toBe('2');

    sql('taskflow', `UPDATE users SET "demoExpiresAt" = now() - interval '1 hour' WHERE "demoExpiresAt" IS NOT NULL`);
    docker('restart', name('api'));
    await expect.poll(() => sql('taskflow', 'SELECT id FROM users'), { timeout: 30_000 }).toBe('vrai');
    expect(sql('taskflow', 'SELECT count(*) FROM "Application"')).toBe('0');
});
