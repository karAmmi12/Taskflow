import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { InputError } from './input.ts';
import { prisma } from './prisma.ts';
import applicationRoutes from './routes/applications.js';
import authRoutes from './routes/auth.js';
import demoRoutes from './routes/demo.ts';
import documentRoutes from './routes/documents.ts';
import jobAlertRoutes from './routes/jobAlerts.js';
import jobOfferRoutes from './routes/jobOffers.js';
import profileRoutes from './routes/profiles.ts';
import taskRoutes from './routes/tasks.js';

const app = express();
app.disable('x-powered-by');

// Nombre de proxys de confiance devant l'API ; sert à identifier le visiteur pour les limites de débit.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);

// Par défaut, seule l'interface servie sur la même adresse peut lire l'API.
const origins = (process.env.CORS_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean);
app.use(cors({ origin: origins.length > 0 ? origins : false, credentials: origins.length > 0 }));
app.use(express.json());

app.get('/health', async (_req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.json({ status: 'ok' });
    } catch (error) {
        console.error('Base de données injoignable :', error);
        res.status(500).json({ status: 'error' });
    }
});

app.use('/api/auth', authRoutes);
app.use('/api/demo', demoRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/job-alerts', jobAlertRoutes);
app.use('/api/job-offers', jobOfferRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/profiles', profileRoutes);

app.use((_req, res) => {
    res.status(404).json({ error: 'Route non trouvée' });
});

app.use((error: Error & { status?: number }, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
        next(error);
        return;
    }
    if (error instanceof InputError) {
        res.status(error.status).json({ error: error.message });
        return;
    }
    // Erreurs de lecture du corps : JSON invalide, trop volumineux…
    if (error.status && error.status < 500) {
        res.status(error.status).json({ error: 'Requête illisible' });
        return;
    }
    console.error(`${req.method} ${req.path} :`, error);
    res.status(500).json({ error: 'Erreur serveur' });
});

export default app;
