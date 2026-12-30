import express from 'express';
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

router.get('/', getJobOffers);
router.get('/stats', getOfferStats);
router.put('/:id/status', updateJobOfferStatus);
router.post('/process/:alertId', processAlert);
router.delete('/:id', deleteJobOffer);

export default router;
