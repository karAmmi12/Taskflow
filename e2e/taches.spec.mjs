import { expect, test } from '@playwright/test';
import { signIn } from './session.mjs';

test('une tâche se crée, se modifie sans perdre ses données et se termine', async ({ page }) => {
    await signIn(page);
    await page.request.post('/api/tasks', { data: { title: 'Ancienne', priority: 'high', tags: ['cv'], status: 'in_progress' } });
    await page.goto('/taches');
    await expect(page.getByText('priorité haute, cv')).toBeVisible();
    await page.getByLabel('Nouvelle tâche').fill('Préparer Doctolib');
    await page.getByRole('button', { name: 'Ajouter la tâche' }).click();
    await expect(page.getByText('Préparer Doctolib')).toBeVisible();

    await page.getByRole('button', { name: 'Modifier : Ancienne' }).click();
    await page.getByLabel('Détails').fill('Relire l’annonce');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    const row = page.getByRole('listitem').filter({ hasText: 'Ancienne' });
    await expect(row).toContainText('Relire l’annonce');
    await expect(row).toContainText('priorité haute, cv');

    await row.getByRole('button', { name: 'Terminée' }).click();
    await expect(page.getByText('Terminées (1)')).toBeVisible();
    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(page.getByText('Terminées (1)')).toHaveCount(0);
    const { tasks } = await (await page.request.get('/api/tasks')).json();
    expect(tasks.find(({ title }) => title === 'Ancienne').status).toBe('in_progress');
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
