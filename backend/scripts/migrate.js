// Applique les migrations. S'arrête sans rien modifier si l'historique doit d'abord être rétabli.
import 'dotenv/config';
import { readMigrationState } from './migration-state.js';
import { prismaCli } from './prisma-cli.js';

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
