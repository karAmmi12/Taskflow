import { freshDb, node } from './db.mjs';

export default async () => {
    try {
        await freshDb('taskflow_test');
    } catch (error) {
        throw new Error(`Base de test injoignable (${error.message || error.code}). Lance d'abord : npm run db:up`);
    }
    const { status, output } = node('taskflow_test', 'scripts/migrate.js');
    if (status !== 0) throw new Error(output);
};
