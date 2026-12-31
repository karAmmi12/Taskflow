import { defineConfig } from '@playwright/test';

// La configuration de production, montée à part sur cette machine : autre nom, autres ports, autre base.
export default defineConfig({
    testDir: './e2e-production',
    globalSetup: './e2e-production/setup.mjs',
    workers: 1,
    timeout: 60_000,
    use: { baseURL: 'https://localhost:8443', ignoreHTTPSErrors: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', trace: 'retain-on-failure' }
});
