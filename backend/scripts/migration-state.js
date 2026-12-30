const { PrismaClient } = require('@prisma/client');

// Migrations dont une base créée par `prisma db push` contient déjà les objets.
const BASELINE = [
    '20251009155250_init',
    '20251013135805_add_applications',
    '20251110000000_rattrapage_schema'
];

const readMigrationState = async () => {
    const prisma = new PrismaClient();
    try {
        const tables = (await prisma.$queryRaw`
            SELECT table_name::text AS name FROM information_schema.tables
            WHERE table_schema = current_schema()`).map((row) => row.name);
        const applied = tables.includes('_prisma_migrations')
            ? (await prisma.$queryRaw`
                SELECT migration_name AS name FROM _prisma_migrations
                WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`).map((row) => row.name)
            : [];
        const missing = BASELINE.filter((name) => !applied.includes(name));
        return {
            missing,
            // Le schéma complet est là, mais l'historique ne le sait pas.
            needsBaseline: tables.includes('JobOffer') && missing.length > 0
        };
    } catch (error) {
        // Base pas encore créée : `prisma migrate deploy` s'en charge.
        if (error.name === 'PrismaClientInitializationError' && /Database .* does not exist/.test(error.message)) {
            return { missing: [], needsBaseline: false };
        }
        throw error;
    } finally {
        await prisma.$disconnect();
    }
};

module.exports = { readMigrationState };
