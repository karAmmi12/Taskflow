import { expect, test } from '@playwright/test';
import { signIn } from './session.mjs';

test('le profil s’enregistre en entier et se retrouve après un rechargement', async ({ page }) => {
    await signIn(page);
    await page.goto('/dossier');
    await page.getByLabel('Présentation').fill('Bonjour');
    await page.getByLabel('Compétences').fill('React, , Node.js');
    await page.getByRole('button', { name: 'Ajouter une expérience' }).click();
    await page.getByLabel('Poste').fill('Développeuse');
    await page.getByLabel('Entreprise').fill('Alan');
    await page.getByRole('button', { name: 'Ajouter une langue' }).click();
    await page.getByLabel('Langue', { exact: true }).fill('Anglais');
    await page.getByLabel('Niveau').selectOption('Avancé');
    await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
    await expect(page.getByText('Enregistré.')).toBeVisible();
    await page.getByLabel('Présentation').fill('Bonjour !');
    await expect(page.getByText('Enregistré.')).toHaveCount(0);

    await page.reload();
    await expect(page.getByLabel('Présentation')).toHaveValue('Bonjour');
    await expect(page.getByLabel('Compétences')).toHaveValue('React, Node.js');
    await expect(page.getByLabel('Poste')).toHaveValue('Développeuse');
    await expect(page.getByLabel('Niveau')).toHaveValue('Avancé');
    await page.getByRole('button', { name: 'Retirer : Développeuse' }).click();
    await expect(page.getByLabel('Poste')).toHaveCount(0);
});

test('un échec de création de document est dit dans la page', async ({ page }) => {
    await signIn(page);
    await page.route('**/api/documents/cv', (route) => route.fulfill({ status: 500, json: { error: 'Erreur lors de la génération du CV' } }));
    await page.goto('/dossier/documents');
    await page.getByRole('button', { name: 'Créer le CV' }).click();
    await expect(page.getByRole('alert')).toHaveText('Erreur lors de la génération du CV');
});
