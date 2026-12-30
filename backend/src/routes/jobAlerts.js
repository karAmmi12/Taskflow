import express from 'express';
import {
    getJobAlerts,
    createJobAlert,
    updateJobAlert,
    deleteJobAlert,
    getJobAlertStats,
} from '../controllers/jobAlertController.js';

import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// Toutes les routes nécessitent une authentification
router.use(authMiddleware);

router.get('/', getJobAlerts);
router.get('/stats', getJobAlertStats);
router.post('/', createJobAlert);
router.put('/:id', updateJobAlert);
router.delete('/:id', deleteJobAlert);

export default router;
