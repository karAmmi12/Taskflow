import express from 'express';
import {
    getProfile,
    updateProfile
} from '../controllers/profileController.js';

import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// Toutes les routes nécessitent une authentification
router.use(authMiddleware);

router.get('/', getProfile);
router.put('/', updateProfile);

export default router;
