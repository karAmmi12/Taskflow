// Applique les migrations. S'arrête sans rien modifier si l'historique doit d'abord être rétabli.
require('dotenv').config({ quiet: true });
const { readMigrationState } = require('./migration-state');
const { prismaCli } = require('./prisma-cli');

(async () => {
    const { needsBaseline } = await readMigrationState();
    if (needsBaseline) {
        console.error(
            "Cette base a été créée sans historique de migrations. Rien n'a été modifié.\n" +
            'Sauvegarde-la, puis lance : npm run db:baseline'
        );
        process.exit(1);
    }
    process.exit(prismaCli('migrate', 'deploy'));
})().catch((error) => {
    console.error('Migration impossible :', error.message);
    process.exit(1);
});
