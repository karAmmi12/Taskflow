import { expect, test } from '@playwright/test';
import { addOffer, signIn } from './session.mjs';

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

test('une offre gardée devient une candidature, puis avance et revient en arrière', async ({ page }) => {
    const user = await signIn(page);
    await addOffer(user.id, 'Développeur React');

    await page.goto('/candidatures/offres');
    await page.getByRole('button', { name: 'Garder' }).click();
    await expect(page.getByText('Tout est trié.')).toBeVisible();
    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(page.getByRole('heading', { name: 'Développeur React' })).toBeVisible();
    await page.getByRole('button', { name: 'Garder' }).click();

    await page.getByRole('link', { name: 'Suivi' }).click();
    await expect(page.getByRole('heading', { name: 'Repérée (1)' })).toBeVisible();
    await page.getByRole('link', { name: /Doctolib/ }).click();

    const step = page.getByLabel('Étape', { exact: true });
    const thread = page.getByRole('region', { name: 'Le fil' }).getByRole('listitem');
    // Sauter deux étapes ajoute aussi l'envoi, à une date inconnue ; annuler retire tout.
    await step.selectOption('interview');
    await expect(thread).toHaveCount(3);
    await expect(thread.nth(1)).toContainText('date inconnue');
    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(thread).toHaveCount(1);
    await expect(step).toHaveValue('spotted');

    await page.getByRole('button', { name: 'Je la prépare' }).click();
    await page.getByRole('button', { name: 'Je l’ai envoyée' }).click();
    await expect(page.getByText("Envoyée aujourd'hui")).toBeVisible();

    await page.getByRole('button', { name: 'Modifier : Envoyée' }).click();
    await page.getByLabel('Date', { exact: false }).first().fill('2026-11-03');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(thread.filter({ hasText: 'Envoyée' })).toContainText('3 nov. 2026');
    await expect(page.getByText(/jours de silence/)).toBeVisible();
});

test('le fil reçoit une relance, un entretien et une tâche', async ({ page }) => {
    await signIn(page);
    await page.goto('/candidatures/nouvelle');
    await page.getByLabel('Poste').fill('Dév');
    await page.getByLabel('Entreprise').fill('Alan');
    await page.getByLabel('Étape').selectOption('interview');
    await page.getByLabel("Date d'envoi").fill('');
    await page.getByRole('button', { name: 'Ajouter la candidature' }).click();
    await expect(page.getByText('Dernière réponse : date inconnue')).toBeVisible();

    const thread = page.getByRole('region', { name: 'Le fil' });
    await thread.getByRole('button', { name: 'Ajouter' }).click();
    await expect(thread.getByRole('listitem').filter({ hasText: 'Relance à faire' })).toContainText("aujourd'hui");
    await thread.getByRole('button', { name: "C'est fait" }).click();
    await expect(thread.getByRole('listitem').filter({ hasText: 'Relance envoyée' })).toBeVisible();

    await thread.getByLabel('Ajouter').selectOption('reply');
    await thread.getByRole('button', { name: 'Ajouter' }).click();
    await expect(page.getByText("Réponse aujourd'hui")).toBeVisible();
    await thread.getByRole('button', { name: 'Modifier : Réponse reçue' }).click();
    await thread.getByRole('button', { name: 'Supprimer' }).click();
    await thread.getByRole('group', { name: 'Supprimer cet événement ?' }).getByRole('button', { name: 'Supprimer' }).click();
    await expect(thread.getByRole('listitem').filter({ hasText: 'Réponse reçue' })).toHaveCount(0);

    const tasks = page.getByRole('region', { name: 'Tâches' });
    await tasks.getByLabel('Nouvelle tâche').fill('Relire l’annonce');
    await tasks.getByLabel('Échéance').fill(today());
    await tasks.getByRole('button', { name: 'Ajouter la tâche' }).click();
    await expect(tasks.getByText('Relire l’annonce')).toBeVisible();
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'À faire' })).toContainText('Relire l’annonce');
});

test('modifier garde les autres champs, supprimer demande confirmation et garde les tâches', async ({ page }) => {
    await signIn(page);
    const { application } = await (await page.request.post('/api/applications', {
        data: { title: 'Dév', company: 'Alan', type: 'stage', step: 'sent', sentOn: null, notes: 'à garder', jobUrl: 'javascript:alert(1)' }
    })).json();
    await page.request.post('/api/tasks', { data: { title: 'Libre ensuite', applicationId: application.id } });

    await page.goto(`/candidatures/${application.id}`);
    await expect(page.getByRole('link', { name: "Ouvrir l'annonce" })).toHaveCount(0);
    await page.getByRole('link', { name: 'Modifier' }).first().click();
    await expect(page.getByLabel('Type')).toHaveValue('stage');
    await page.getByLabel("Lien de l'annonce").fill('https://exemple.test/1');
    await page.getByLabel('Lieu').fill('Lyon');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('à garder')).toBeVisible();
    await expect(page.getByText('Lyon')).toBeVisible();

    await page.getByRole('button', { name: 'Supprimer la candidature' }).click();
    await page.getByRole('button', { name: 'Garder' }).click();
    await page.getByRole('button', { name: 'Supprimer la candidature' }).click();
    await page.getByRole('button', { name: 'Supprimer la candidature' }).click();
    await expect(page.getByText('Aucune candidature.')).toBeVisible();
    await page.goto('/taches');
    await expect(page.getByText('Libre ensuite')).toBeVisible();
});

test('la liste se filtre par texte et par type', async ({ page }) => {
    await signIn(page);
    for (const [company, type] of [['Alan', 'emploi'], ['Doctolib', 'stage']]) {
        await page.request.post('/api/applications', { data: { title: 'Dév', company, type, step: 'sent' } });
    }
    await page.goto('/candidatures');
    await page.getByLabel('Entreprise ou poste').fill('docto');
    await expect(page.getByRole('link', { name: /Alan/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Doctolib/ })).toBeVisible();
    await page.getByLabel('Type').selectOption('emploi');
    await expect(page.getByText('Aucune candidature ne correspond.')).toBeVisible();
});
