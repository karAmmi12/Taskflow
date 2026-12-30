import { expect, test } from '@playwright/test';
import { fillExample } from '../scripts/example-data.mjs';
import { signIn } from './session.mjs';

const example = async (page) => {
    await signIn(page);
    await fillExample(async (method, path, data) => {
        const response = await page.request.fetch(`/api/${path}`, { method, data });
        expect(response.ok(), path).toBe(true);
        return response.json();
    });
};

test('l’écran dit quoi faire, et une action faite peut être annulée', async ({ page }) => {
    await example(page);
    await page.goto('/');
    const due = page.getByRole('region', { name: 'À faire' });
    await expect(due.locator('li')).toHaveCount(3);
    await expect(due.locator('li').first()).toContainText('Relancer Les Lampistes');

    await due.getByRole('button', { name: 'Relance envoyée' }).click();
    await expect(due.locator('li')).toHaveCount(2);
    await expect(due.getByRole('button', { name: 'Annuler' })).toBeFocused();
    await due.getByRole('button', { name: 'Annuler' }).click();
    await expect(due.locator('li')).toHaveCount(3);

    await expect(page.getByText('3 choses à faire. 5 candidatures attendent un signe, dont une sans date connue. Le plus long silence mesuré : 38 jours.')).toBeVisible();
    await expect(due.locator('li').first()).toContainText('en retard de 2 jours');

    const threads = page.getByRole('region', { name: 'Le silence, jour par jour' });
    await expect(threads.getByRole('listitem').filter({ hasText: 'Encres du Port', visible: true })).toContainText('38 jours de silence');
    await expect(threads).toContainText("Date d'envoi inconnue");
    await expect(threads).not.toContainText('Radio Garrigue');
});

for (const scheme of ['light', 'dark']) {
    test(`${scheme} : rien ne déborde, les textes sont lisibles`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await example(page);
        await page.goto('/');
        await expect(page.getByRole('link', { name: /Trier/ })).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

        // Contraste WCAG AA de chaque couleur de texte sur le fond, et chiffres de même largeur.
        const { ratios, widths } = await page.evaluate(() => {
            const channels = (color) => color.match(/[\d.]+/g).slice(0, 3).map(Number);
            const light = (color) => {
                const [r, g, b] = channels(color).map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
                return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            };
            const shell = document.querySelector('.shell');
            const background = light(getComputedStyle(shell).backgroundColor);
            const probe = document.createElement('span');
            probe.style.fontSize = '100px';
            shell.append(probe);
            const measure = (text) => { probe.textContent = text; return Math.round(probe.getBoundingClientRect().width); };
            const widths = [measure('1111'), measure('8888')];
            const ratios = ['ink', 'soft', 'due'].map((name) => {
                probe.style.color = `var(--${name})`;
                const text = light(getComputedStyle(probe).color);
                return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
            });
            probe.remove();
            return { ratios, widths };
        });
        ratios.forEach((ratio) => expect(ratio).toBeGreaterThan(4.5));
        expect(widths[0]).toBe(widths[1]);
        await page.screenshot({ path: test.info().outputPath('ecran.png') });
        await page.getByRole('heading', { name: 'Le silence, jour par jour' }).evaluate((title) => title.scrollIntoView());
        await page.screenshot({ path: test.info().outputPath('fils.png') });
        await page.screenshot({ path: test.info().outputPath('page.png'), fullPage: true });
    });
}

test('au défilement sur mobile, l’axe des dates ne recouvre aucune ligne', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Sur ordinateur, l’axe reste en haut comme un en-tête de tableau');
    await example(page);
    await page.goto('/');
    await expect(page.getByRole('link', { name: /Trier/ })).toBeVisible();
    const covered = await page.evaluate(async () => {
        const axis = document.querySelector('[data-axis]');
        const rows = [...axis.parentElement.querySelectorAll('li, p')];
        const found = new Set();
        for (let y = 0; y <= document.documentElement.scrollHeight; y += 20) {
            scrollTo(0, y);
            await new Promise(requestAnimationFrame);
            const { top, bottom } = axis.getBoundingClientRect();
            for (const row of rows) {
                const box = row.getBoundingClientRect();
                if (box.top < bottom - 1 && box.bottom > top + 1) found.add(row.textContent.slice(0, 40));
            }
        }
        return [...found];
    });
    expect(covered).toEqual([]);
});

test('le bouton de thème l’emporte sur l’appareil et reste après un rechargement', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await signIn(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Passer en mode sombre' }).click();
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.getByRole('button', { name: 'Passer en mode clair' })).toBeVisible();
});

test('un compte vide explique par où commencer, une panne se dit et se réessaie', async ({ page }) => {
    await signIn(page);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Ajouter une candidature' })).toBeVisible();
    await expect(page.getByText('Aucune alerte active.')).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('vide.png'), fullPage: true });

    await page.route('**/api/applications', (route) => route.fulfill({ status: 400, json: { error: 'Requête illisible' } }));
    await page.reload();
    await expect(page.getByRole('alert')).toContainText("n'ont pas pu être chargées");
    await page.unroute('**/api/applications');
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await expect(page.getByText("Rien à faire aujourd'hui.")).toBeVisible();
});
