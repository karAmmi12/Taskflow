import { expect, test } from '@playwright/test';
import { signIn } from './session.mjs';

test('une tâche créée s’affiche aussitôt et se modifie sans perdre ses données', async ({ page, request }) => {
    await signIn(page, request);
    await page.goto('/dashboard');
    await page.getByRole('button', { name: /nouvelle tâche/i }).click();
    await page.locator('[name=title]').fill('Préparer Doctolib');
    await page.locator('[name=description]').fill('Relire l’annonce');
    await page.locator('form button[type=submit]').click();
    await expect(page.getByText('Préparer Doctolib')).toBeVisible();

    await page.getByRole('button', { name: 'Modifier', exact: true }).click();
    await expect(page.locator('[name=title]')).toHaveValue('Préparer Doctolib');
    await expect(page.locator('[name=description]')).toHaveValue('Relire l’annonce');
});

test('inscriptions fermées : le lien disparaît et la page l’explique', async ({ page }) => {
    await page.route('**/api/auth/config', (route) => route.fulfill({ json: { registrationOpen: false } }));
    const config = page.waitForResponse('**/api/auth/config');
    await page.goto('/login');
    await config;
    await expect(page.locator('a[href="/register"]')).toHaveCount(0);
    await page.goto('/register');
    await expect(page.getByText('Les inscriptions sont fermées.')).toBeVisible();
    await expect(page.locator('form')).toHaveCount(0);
});
