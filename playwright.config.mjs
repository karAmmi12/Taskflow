import { defineConfig, devices } from '@playwright/test';

// Ports et base distincts du développement : les deux peuvent tourner ensemble.
export default defineConfig({
    testDir: './e2e',
    use: { baseURL: 'http://127.0.0.1:5183', locale: 'fr-FR', timezoneId: 'Europe/Paris', trace: 'retain-on-failure' },
    projects: [
        { name: 'ordinateur', use: { ...devices['Desktop Chrome'] } },
        { name: 'mobile', use: { ...devices['Pixel 7'] } }
    ],
    webServer: {
        command: 'node scripts/dev-local.mjs',
        // Passe par le proxy : l'interface et l'API doivent répondre toutes les deux.
        url: 'http://127.0.0.1:5183/api/auth/profile',
        env: {
            DB_NAME: 'taskflow_e2e', API_PORT: '5060', WEB_PORT: '5183',
            ADZUNA_APP_ID: '', ADZUNA_APP_KEY: '',
            FRANCE_TRAVAIL_CLIENT_ID: '', FRANCE_TRAVAIL_CLIENT_SECRET: '',
            HUGGINGFACE_API_KEY: ''
        },
        gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 }
    }
});
