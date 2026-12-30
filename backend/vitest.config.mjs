import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['test/**/*.test.{mjs,ts}'],
        globalSetup: './test/global-setup.mjs',
        testTimeout: 60_000,
        hookTimeout: 60_000,
        // Aucune clé d'API : les tests ne contactent aucun service externe.
        env: {
            NODE_ENV: 'test',
            JWT_SECRET: 'secret-de-test-sans-valeur',
            REGISTRATION_OPEN: 'true',
            DATABASE_URL: 'postgresql://taskflow_local:taskflow_local@127.0.0.1:55432/taskflow_test',
            OFFER_SOURCE: 'memory',
            ADZUNA_APP_ID: '', ADZUNA_APP_KEY: '',
            FRANCE_TRAVAIL_CLIENT_ID: '', FRANCE_TRAVAIL_CLIENT_SECRET: '',
            HUGGINGFACE_API_KEY: ''
        }
    }
});
