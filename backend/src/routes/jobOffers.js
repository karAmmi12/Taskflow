import express from 'express';
import { rateLimit } from 'express-rate-limit';
import {
    getJobOffers,
    updateJobOfferStatus,
    processAlert,
    getOfferStats,
    deleteJobOffer,
} from '../controllers/jobOfferController.js';

import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// Toutes les routes nécessitent une authentification
router.use(authMiddleware);

// Chaque recherche compte dans les quotas des sites d'emploi.
const collectLimit = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => req.userId,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Trop de recherches. Réessayez dans quelques minutes.' }
});

router.get('/', getJobOffers);
router.get('/stats', getOfferStats);
router.put('/:id/status', updateJobOfferStatus);
router.post('/process/:alertId', collectLimit, processAlert);
router.delete('/:id', deleteJobOffer);

export default router;
