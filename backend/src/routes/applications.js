import express from 'express';
import {
    getApplications,
    createApplication,
    updateApplication,
    deleteApplication,
    getApplicationStats
} from '../controllers/applicationController.js';

import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// Toutes les routes nécessitent une authentification
router.use(authMiddleware);

router.get('/', getApplications);
router.get('/stats', getApplicationStats);
router.post('/', createApplication);
router.put('/:id', updateApplication);
router.delete('/:id', deleteApplication);

export default router;
