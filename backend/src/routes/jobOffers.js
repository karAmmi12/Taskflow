import express from 'express';
import {
    getJobOffers,
    updateJobOfferStatus,
    processAlert,
    getOfferStats,
    deleteJobOffer,
} from '../controllers/jobOfferController.js';

import { limit } from '../limit.ts';
import { requireSession } from '../session.ts';

const router = express.Router();

// Toutes les routes nécessitent une authentification
router.use(requireSession);

// Chaque recherche compte dans les quotas des sites d'emploi.
const collectLimit = limit('Trop de recherches. Réessayez dans quelques minutes.', {
    windowMs: 10 * 60 * 1000, limit: 20, keyGenerator: (req) => req.userId
});

router.get('/', getJobOffers);
router.get('/stats', getOfferStats);
router.put('/:id/status', updateJobOfferStatus);
router.post('/process/:alertId', collectLimit, processAlert);
router.delete('/:id', deleteJobOffer);

export default router;
