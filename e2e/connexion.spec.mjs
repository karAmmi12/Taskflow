import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('créer un compte, puis se reconnecter', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    const email = `${randomUUID()}@example.test`;
    const password = 'motdepasse-test';

    await page.goto('/register');
    await page.locator('[name=name]').fill('Camille Test');
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.locator('[name=confirmPassword]').fill(password);
    await page.locator('button[type=submit]').click();
    await expect(page).toHaveURL(/\/home$/);

    // Repart d'une session vide.
    await page.evaluate(() => localStorage.clear());
    await page.goto('/home');
    await expect(page).toHaveURL(/\/login$/);

    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.locator('button[type=submit]').click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByText('Camille').filter({ visible: true }).first()).toBeVisible();

    for (const path of ['/dashboard', '/applications', '/job-alerts', '/job-offers', '/documents']) {
        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await expect(page.locator('h1').first()).toBeVisible();
    }
    expect(errors).toEqual([]);
});
