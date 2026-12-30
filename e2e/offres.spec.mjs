import { expect, test } from '@playwright/test';
import { signIn } from './session.mjs';

const createAlert = async (page) => {
    await page.goto('/candidatures/alertes');
    await page.getByRole('button', { name: 'Créer une alerte' }).click();
    await page.getByLabel("Nom de l'alerte").fill('Postes React');
    await page.getByLabel('Mots-clés').fill('react');
    await page.getByRole('button', { name: "Créer l'alerte" }).click();
    await expect(page.getByRole('heading', { name: 'Postes React' })).toBeVisible();
    await expect(page.getByText('Jamais lancée.')).toBeVisible();
};

test('une alerte trouve des offres, et une offre écartée ne revient pas', async ({ page }) => {
    await signIn(page);
    await createAlert(page);
    await page.getByRole('button', { name: 'Rechercher maintenant' }).click();
    await expect(page.getByRole('status')).toContainText('nouvelles offres.');

    await page.getByRole('link', { name: 'Trier les offres' }).click();
    const title = page.getByRole('heading', { name: 'Développeuse ou développeur React' });
    const dismiss = page.getByRole('listitem').filter({ has: title }).getByRole('button', { name: 'Écarter' });
    await dismiss.click();
    await expect(title).toHaveCount(0);
    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(title).toBeVisible();
    await dismiss.click();
    await expect(title).toHaveCount(0);

    await page.getByRole('link', { name: 'Alertes' }).click();
    await page.getByRole('button', { name: 'Rechercher maintenant' }).click();
    await expect(page.getByRole('status')).toContainText('Aucune nouvelle offre.');
    await page.getByRole('button', { name: 'Mettre en pause' }).click();
    await expect(page.getByText('En pause')).toBeVisible();

    await page.getByRole('button', { name: 'Supprimer' }).click();
    await page.getByRole('group').getByRole('button', { name: 'Supprimer' }).click();
    await expect(page.getByRole('heading', { name: 'Postes React' })).toHaveCount(0);
});

test('une source en panne est affichée, pas confondue avec « aucune offre »', async ({ page }) => {
    await signIn(page);
    await createAlert(page);
    await page.route('**/api/job-alerts', async (route) => {
        const response = await route.fetch();
        const body = await response.json();
        body.jobAlerts[0].lastReport = {
            at: new Date().toISOString(), newOffers: 0, sources: [{ source: 'Adzuna', found: 0, error: 'Le site ne répond pas' }]
        };
        await route.fulfill({ response, json: body });
    });
    await page.getByRole('button', { name: 'Rechercher maintenant' }).click();
    await expect(page.getByRole('status')).toContainText("Aucun site n'a pu répondre.");
    await expect(page.getByRole('status')).toContainText('Adzuna : Le site ne répond pas');
    await page.goto('/');
    await expect(page.getByText('Dernière recherche incomplète. Adzuna : Le site ne répond pas.')).toBeVisible();
});
