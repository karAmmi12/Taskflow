import express from 'express';
import { getConfig, register, login, logout, getProfile } from '../controllers/authController.ts';
import { limit } from '../limit.ts';
import { requireSession } from '../session.ts';

const router = express.Router();

const message = 'Trop de tentatives. Réessayez plus tard.';
// Seuls les échecs de connexion comptent.
const loginLimit = limit(message, { windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true });
const registerLimit = limit(message, { windowMs: 60 * 60 * 1000, limit: 20 });

router.get('/config', getConfig);
router.post('/register', registerLimit, register);
router.post('/login', loginLimit, login);
router.post('/logout', logout);
router.get('/profile', requireSession, getProfile);

export default router;
