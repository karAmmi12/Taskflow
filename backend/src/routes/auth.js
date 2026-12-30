import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { getConfig, register, login, logout, getProfile } from '../controllers/authController.ts';
import { requireSession } from '../session.ts';

const router = express.Router();

const limit = (options) => rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Trop de tentatives. Réessayez plus tard.' },
    ...options
});
// Seuls les échecs de connexion comptent.
const loginLimit = limit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true });
const registerLimit = limit({ windowMs: 60 * 60 * 1000, limit: 20 });

router.get('/config', getConfig);
router.post('/register', registerLimit, register);
router.post('/login', loginLimit, login);
router.post('/logout', logout);
router.get('/profile', requireSession, getProfile);

export default router;
