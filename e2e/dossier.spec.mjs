import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { example, signIn } from './session.mjs';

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

test('un CV créé depuis une candidature se modifie, s’aperçoit et se télécharge', async ({ page }) => {
    await example(page);
    await page.goto('/candidatures');
    await page.getByRole('link', { name: /Institut des Brumes/ }).click();
    await page.getByRole('button', { name: 'Créer un CV' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('CV Institut des Brumes');

    const sheet = page.frameLocator('iframe');
    await expect(sheet.getByText('Data analyst')).toBeVisible();
    await page.getByLabel('Titre du CV').fill('Analyste de données');
    await expect(sheet.getByText('Analyste de données')).toBeVisible();
    await page.getByLabel('Modèle').selectOption('double');
    await expect(sheet.getByRole('heading', { name: 'Contact' })).toBeVisible();

    // Télécharger sans attendre l'enregistrement prend quand même le dernier texte.
    await page.getByLabel('Titre du CV').fill('Dernière version');
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger le PDF' }).click()]);
    expect(file.suggestedFilename()).toBe('CV Institut des Brumes.pdf');
    expect(readFileSync(await file.path()).subarray(0, 5).toString()).toBe('%PDF-');
    await expect(sheet.getByText('Dernière version')).toBeVisible();

    await page.getByRole('link', { name: 'Institut des Brumes, Data analyst' }).click();
    await expect(page.getByRole('region', { name: 'Documents' }).getByRole('link', { name: 'CV Institut des Brumes' })).toBeVisible();
    await page.goto('/dossier');
    await expect(page.getByLabel('Poste').first()).toHaveValue('Développeuse full stack');
});

test('une lettre quittée aussitôt n’est pas perdue', async ({ page }) => {
    await signIn(page);
    await page.goto('/dossier/documents');
    await page.getByRole('button', { name: 'Écrire une lettre' }).click();
    await page.getByLabel('Texte de la lettre').fill('Bonjour,');
    await page.getByRole('link', { name: 'Dossier' }).click();
    await page.getByRole('link', { name: 'Documents' }).click();
    await page.getByRole('link', { name: 'Lettre' }).click();
    await expect(page.getByLabel('Texte de la lettre')).toHaveValue('Bonjour,');
    await page.reload();
    await expect(page.getByLabel('Texte de la lettre')).toHaveValue('Bonjour,');
});

test('un enregistrement ou un PDF impossible se dit dans la page, sans perdre le texte', async ({ page }) => {
    await signIn(page);
    await page.goto('/dossier/documents');
    await page.getByRole('button', { name: 'Écrire une lettre' }).click();
    await page.route('**/api/documents/*/pdf', (route) => route.fulfill({ status: 503, json: { error: "Le PDF n'a pas pu être créé." } }));
    await page.getByRole('button', { name: 'Télécharger le PDF' }).click();
    await expect(page.getByRole('alert')).toHaveText("Le PDF n'a pas pu être créé.");

    let broken = true;
    await page.route(/\/api\/documents\/[^/]+$/, (route) => (broken && route.request().method() === 'PUT' ? route.abort() : route.fallback()));
    await page.getByLabel('Objet').fill('Bonjour');
    const alert = page.getByRole('alert').filter({ hasText: 'ne sont pas enregistrés' });
    await expect(alert).toContainText('Le serveur ne répond pas.');
    broken = false;
    await alert.getByRole('button', { name: 'Réessayer' }).click();
    await expect(page.getByText('Enregistré.')).toBeVisible();
    await expect(page.getByLabel('Objet')).toHaveValue('Bonjour');
});
