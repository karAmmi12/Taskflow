import express from 'express';
import {
    getProfile,
    updateProfile
} from '../controllers/profileController.js';

import { requireSession } from '../session.ts';

const router = express.Router();

// Toutes les routes nécessitent une authentification
router.use(requireSession);

router.get('/', getProfile);
router.put('/', updateProfile);

export default router;
