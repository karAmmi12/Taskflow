// En premier : d'autres modules lisent leur configuration au chargement.
import 'dotenv/config';
import app from './app.ts';
import { prisma } from './prisma.ts';

if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET est requis pour démarrer.');
    process.exit(1);
}

const port = Number(process.env.PORT) || 5000;
const server = app.listen(port, process.env.HOST || '0.0.0.0', () => {
    console.log(`API démarrée sur le port ${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
        server.close(() => prisma.$disconnect().finally(() => process.exit(0)));
        server.closeIdleConnections();
    });
}
