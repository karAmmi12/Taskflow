import { expect, test } from '@playwright/test';
import { signIn } from './session.mjs';

const createAlert = async (page) => {
    await page.goto('/job-alerts');
    await page.getByRole('button', { name: /nouvelle alerte/i }).click();
    await page.locator('[name=title]').fill('Postes React');
    await page.getByPlaceholder('Ajouter un mot-clé...').fill('react');
    await page.locator('form button[type=submit]').click();
    await expect(page.getByRole('heading', { name: 'Postes React' })).toBeVisible();
};

test('une alerte trouve des offres, et une offre supprimée ne revient pas', async ({ page, request }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await signIn(page, request);
    await createAlert(page);
    await page.getByTitle('Rechercher des offres maintenant').click();
    await expect(page.getByRole('status')).toContainText('nouvelles offres.');

    await page.getByRole('link', { name: 'Voir les offres' }).click();
    const title = page.getByRole('heading', { name: 'Développeuse ou développeur React' });
    await expect(title).toBeVisible();
    await page.locator('div.rounded-lg', { has: title }).last().getByTitle('Supprimer').click();
    await expect(title).toHaveCount(0);

    await page.goto('/job-alerts');
    await page.getByTitle('Rechercher des offres maintenant').click();
    await expect(page.getByRole('status')).toContainText('Aucune nouvelle offre.');
});

test('une source en panne est affichée, pas confondue avec « aucune offre »', async ({ page, request }) => {
    await signIn(page, request);
    await createAlert(page);
    await page.route('**/api/job-offers/process/*', (route) => route.fulfill({ json: { result: {
        at: '2026-12-30T10:00:00Z', newOffers: 0, sources: [{ source: 'Adzuna', found: 0, error: 'Le site ne répond pas' }]
    } } }));
    await page.getByTitle('Rechercher des offres maintenant').click();
    await expect(page.getByRole('status')).toContainText("Aucun site n'a pu répondre.");
    await expect(page.getByRole('status')).toContainText('Adzuna : Le site ne répond pas');
});
