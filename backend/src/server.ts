// En premier : d'autres modules lisent leur configuration au chargement.
import 'dotenv/config';
import cron from 'node-cron';
import app from './app.ts';
import { deleteExpiredSpaces } from './demo/space.ts';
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

const every = (times: string, label: string, run: () => Promise<unknown>) => {
    const safely = async () => {
        try {
            await run();
        } catch (error) {
            console.error(`${label} impossible :`, error);
        }
    };
    return { job: cron.schedule(times, safely, { noOverlap: true }), safely };
};

// Chaque heure, les alertes arrivées à échéance selon leur fréquence.
const collecting = every('0 * * * *', 'Collecte automatique', () => collectDueAlerts());
// Toutes les dix minutes, et au démarrage : des espaces ont pu expirer pendant un arrêt.
const cleaning = every('*/10 * * * *', 'Effacement des démonstrations', () => deleteExpiredSpaces());
cleaning.safely();

for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
        collecting.job.stop();
        cleaning.job.stop();
        server.close(() => prisma.$disconnect().finally(() => process.exit(0)));
        server.closeIdleConnections();
    });
}
