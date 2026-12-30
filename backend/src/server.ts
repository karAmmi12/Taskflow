// En premier : d'autres modules lisent leur configuration au chargement.
import 'dotenv/config';
import cron from 'node-cron';
import app from './app.ts';
import { collectDueAlerts } from './offers/collect.ts';
import { prisma } from './prisma.ts';

if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET est requis pour démarrer.');
    process.exit(1);
}

const port = Number(process.env.PORT) || 5000;
const server = app.listen(port, process.env.HOST || '0.0.0.0', () => {
    console.log(`API démarrée sur le port ${port}`);
});

// Chaque heure, les alertes arrivées à échéance selon leur fréquence.
const schedule = cron.schedule('0 * * * *', async () => {
    try {
        await collectDueAlerts();
    } catch (error) {
        console.error('Collecte automatique impossible :', error);
    }
}, { noOverlap: true });

for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
        schedule.stop();
        server.close(() => prisma.$disconnect().finally(() => process.exit(0)));
        server.closeIdleConnections();
    });
}
