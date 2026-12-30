import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { example, signIn } from './session.mjs';

const PAGES = {
    aujourdhui: '/', candidatures: '/candidatures', offres: '/candidatures/offres', alertes: '/candidatures/alertes',
    nouvelle: '/candidatures/nouvelle', taches: '/taches', profil: '/dossier', documents: '/dossier/documents',
    reglages: '/reglages', introuvable: '/nulle-part'
};

const check = async (page, name) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Chargement…')).toHaveCount(0);
    // Pas `innerWidth` : un navigateur mobile l'agrandit avec la page qui déborde.
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${name} déborde`).toBeLessThanOrEqual(page.viewportSize().width);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id} : ${nodes[0].html}`), name).toEqual([]);
    await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
};

for (const colorScheme of ['light', 'dark']) {
    test(`${colorScheme} : chaque écran est accessible et tient dans la page`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        for (const path of ['login', 'register']) {
            await page.goto(`/${path}`);
            await check(page, path);
        }
        await example(page);
        for (const [name, path] of Object.entries(PAGES)) {
            await page.goto(path);
            await check(page, name);
        }
        await page.goto('/dossier/documents');
        await page.getByRole('link', { name: 'CV Serres du Vexin' }).click();
        await expect(page.frameLocator('iframe').getByRole('heading', { name: 'Expérience' })).toBeVisible();
        await check(page, 'editeur');
        await page.goto('/candidatures');
        await page.getByRole('link', { name: /Institut des Brumes/ }).click();
        await page.getByRole('button', { name: 'Modifier : Relance à faire' }).click();
        await check(page, 'fiche');
        await page.getByRole('link', { name: 'Modifier' }).first().click();
        await check(page, 'modifier');
    });
}

test('les anciennes adresses mènent aux nouveaux écrans', async ({ page }) => {
    await signIn(page);
    const moved = {
        '/home': '/', '/dashboard': '/taches', '/applications': '/candidatures', '/job-offers': '/candidatures/offres',
        '/job-alerts': '/candidatures/alertes', '/documents': '/dossier/documents'
    };
    for (const [from, to] of Object.entries(moved)) {
        await page.goto(from);
        await expect(page).toHaveURL(new RegExp(`:\\d+${to}$`));
    }
});

test('au clavier : ouvrir une fiche, renoncer à supprimer, puis supprimer', async ({ page }) => {
    await signIn(page);
    await page.request.post('/api/applications', { data: { title: 'Dév', company: 'Alan', type: 'emploi', step: 'spotted' } });
    await page.goto('/candidatures');
    await page.getByRole('link', { name: /Alan/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();

    const remove = page.getByRole('button', { name: 'Supprimer la candidature' });
    await remove.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Garder' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(remove).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/candidatures$/);
    await expect(page.getByText('Aucune candidature.')).toBeVisible();
});
