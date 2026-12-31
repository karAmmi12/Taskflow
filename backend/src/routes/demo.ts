import express, { type NextFunction, type Request, type Response } from 'express';
import { spaceLimit } from '../demo/limits.ts';
import { demoOpen, openSpace } from '../demo/space.ts';
import { InputError } from '../input.ts';
import { openSession, readSession } from '../session.ts';

const router = express.Router();

const check = (req: Request, _res: Response, next: NextFunction) => {
    if (!demoOpen()) throw new InputError("La démo n'est pas ouverte", 403);
    // Un formulaire posé sur un autre site ne sait pas envoyer du JSON : il ne peut donc pas remplacer la session du visiteur.
    if (!req.is('json')) throw new InputError('Requête illisible', 415);
    if (readSession(req)) throw new InputError('Déconnectez-vous avant d’essayer la démo', 409);
    next();
};

router.post('/', check, spaceLimit, async (req, res) => {
    const user = await openSpace();
    openSession(req, res, user.id, user.demoExpiresAt!);
    res.status(201).json({ user });
});

export default router;
