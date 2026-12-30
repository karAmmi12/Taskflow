import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('une tâche créée s’affiche aussitôt et se modifie sans perdre ses données', async ({ page, request }) => {
    const response = await request.post('/api/auth/register', {
        data: { name: 'Camille', email: `${randomUUID()}@example.test`, password: 'motdepasse-test' }
    });
    const { token, user } = await response.json();
    await page.addInitScript(([t, u]) => {
        localStorage.setItem('token', t);
        localStorage.setItem('user', u);
    }, [token, JSON.stringify(user)]);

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
