// Rétablit l'historique d'une base créée par `prisma db push`.
// N'écrit que dans _prisma_migrations, et seulement si le schéma réel est celui attendu.
require('dotenv').config({ quiet: true });
const { readMigrationState } = require('./migration-state');
const { prismaCli } = require('./prisma-cli');

(async () => {
    const { needsBaseline, missing } = await readMigrationState();
    if (!needsBaseline) {
        console.log('Rien à rétablir pour cette base.');
        return;
    }
    // Copie figée du schéma : schema.prisma continue d'évoluer après cette migration.
    const diff = prismaCli(
        'migrate', 'diff', '--exit-code',
        '--from-url', process.env.DATABASE_URL,
        '--to-schema-datamodel', 'prisma/baseline/schema.prisma'
    );
    if (diff !== 0) {
        console.error("Le schéma réel diffère de celui attendu (voir ci-dessus). Rien n'a été modifié.");
        process.exit(1);
    }
    for (const name of missing) {
        if (prismaCli('migrate', 'resolve', '--applied', name) !== 0) process.exit(1);
    }
    console.log('Historique rétabli.');
})().catch((error) => {
    console.error('Rétablissement impossible :', error.message);
    process.exit(1);
});
