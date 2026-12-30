import { expect, test } from '@playwright/test';
import { addOffer, signIn } from './session.mjs';

test('une offre gardée devient une candidature, puis avance', async ({ page, request }) => {
    const user = await signIn(page, request);
    await addOffer(user.id, 'Développeur React');

    await page.goto('/job-offers');
    await page.getByTitle('Ajouter aux favoris').first().click();
    await expect(page.getByTitle('Retirer des favoris').first()).toBeVisible();

    await page.goto('/applications');
    await expect(page.getByRole('heading', { name: 'Repérées (1)' })).toBeVisible();

    await page.getByTitle('Modifier').click();
    await expect(page.locator('[name=sentOn]')).toHaveCount(0);
    await page.locator('form [name=step]').selectOption('sent');
    await page.locator('[name=sentOn]').fill('2026-11-03');
    await page.locator('form button[type=submit]').click();

    await expect(page.getByRole('heading', { name: 'Envoyées (1)' })).toBeVisible();
    await expect(page.getByText('Envoi : 3 nov. 2026')).toBeVisible();

    await page.goto('/job-offers');
    await expect(page.getByRole('heading', { name: 'Candidatures envoyées (1)' })).toBeVisible();
});

test('une date d’envoi oubliée est affichée comme inconnue', async ({ page, request }) => {
    await signIn(page, request);
    await page.goto('/applications');
    await page.getByRole('button', { name: /nouvelle candidature/i }).click();
    await page.locator('[name=title]').fill('Dév');
    await page.locator('[name=company]').fill('Alan');
    await page.locator('form [name=step]').selectOption('interview');
    await page.locator('[name=sentOn]').fill('');
    await page.locator('form button[type=submit]').click();
    await expect(page.getByRole('heading', { name: 'Entretiens (1)' })).toBeVisible();
    await expect(page.getByText('Envoi : date inconnue')).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('candidatures.png'), fullPage: true });
});
