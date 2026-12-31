import express from 'express';
import { handler } from '../handler.ts';
import { getProfile, updateProfile } from '../profile.ts';
import { requireSession } from '../session.ts';

const router = express.Router();
router.use(requireSession);

router.get('/', handler(async (req, res) => {
    res.json({ profile: await getProfile(req.userId) });
}));
router.put('/', handler(async (req, res) => {
    res.json({ profile: await updateProfile(req.userId, req.body) });
}));

export default router;
