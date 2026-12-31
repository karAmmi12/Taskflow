import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { signIn } from './session.mjs';

test('essayer la démo, télécharger un CV, puis tout quitter', async ({ page, baseURL }) => {
    const outside = [];
    page.on('request', (request) => {
        const url = request.url();
        if (!/^(blob|data|about):/.test(url) && !url.startsWith(baseURL)) outside.push(url);
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Essayer' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const notice = page.getByRole('complementary', { name: 'Démonstration' });
    await expect(notice).toContainText(/effacé demain à \d+ h \d\d/);
    await expect(page.getByRole('button', { name: 'Se déconnecter' })).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);

    // Aucun lien mort vers les annonces inventées, et une recherche ne trouve qu'elles.
    await page.goto('/candidatures/offres');
    await expect(page.getByRole('button', { name: 'Garder' }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: "Ouvrir l'annonce" })).toHaveCount(0);
    await page.goto('/candidatures/alertes');
    await page.getByRole('button', { name: 'Rechercher maintenant' }).click();
    await expect(page.getByText('Aucune nouvelle offre.')).toBeVisible();

    // Aucun champ ne demande une clé.
    await page.goto('/reglages');
    await expect(page.getByText("n'a pas de mot de passe")).toBeVisible();
    await expect(page.locator('main input')).toHaveCount(0);

    await page.goto('/dossier/documents');
    await page.getByRole('link', { name: /^Lettre Serres du Vexin/ }).click();
    await expect(page.frameLocator('iframe').getByText('140 clubs de voile')).toBeVisible();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger le PDF' }).click()]);
    expect(readFileSync(await file.path()).subarray(0, 5).toString()).toBe('%PDF-');

    await notice.getByRole('button', { name: 'Quitter la démo' }).click();
    await notice.getByRole('button', { name: 'Rester' }).click();
    await notice.getByRole('button', { name: 'Quitter la démo' }).click();
    await notice.getByRole('button', { name: 'Quitter la démo' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/candidatures');
    await expect(page).toHaveURL(/\/login$/);
    expect(outside).toEqual([]);
});

test('une démo expirée ramène à la connexion et le dit', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Essayer' }).click();
    await expect(page.getByRole('complementary', { name: 'Démonstration' })).toBeVisible();
    // Efface l'espace pour ne pas occuper une place, puis perd la session comme à l'expiration.
    await page.request.post('/api/auth/logout');
    await page.getByRole('link', { name: 'Dossier' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('status')).toContainText('Votre démonstration est terminée');
});

test('un refus de la démo se lit sous le bouton', async ({ page }) => {
    await page.route('**/api/demo', (route) => route.fulfill({ status: 503, json: { error: 'Toutes les démonstrations sont occupées. Réessayez dans quelques heures.' } }));
    await page.goto('/login');
    await page.getByRole('button', { name: 'Essayer' }).click();
    await expect(page.getByRole('region', { name: 'Découvrir sans compte' }).getByRole('alert')).toContainText('occupées');
});

test('un vrai compte ne voit rien de la démo', async ({ page }) => {
    await signIn(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Démonstration' })).toHaveCount(0);
});
