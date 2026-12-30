// La session : un jeton signé dans un cookie que le JavaScript de la page ne peut pas lire.

import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

const NAME = 'session';
const DAYS = 7;

// « lax » : un autre site ne peut pas agir au nom de l'utilisateur. « secure » dès que la page est en HTTPS.
const options = (req: Request) => ({ httpOnly: true, sameSite: 'lax' as const, secure: req.secure, path: '/api' });

export const openSession = (req: Request, res: Response, userId: string) => {
    const token = jwt.sign({ userId }, process.env.JWT_SECRET!, { expiresIn: `${DAYS}d` });
    res.cookie(NAME, token, { ...options(req), maxAge: DAYS * 24 * 60 * 60 * 1000 });
};

export const closeSession = (req: Request, res: Response) => {
    res.clearCookie(NAME, options(req));
};

const readUserId = (req: Request) => {
    const token = req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${NAME}=([^;]+)`))?.[1];
    if (!token) return null;
    try {
        return (jwt.verify(token, process.env.JWT_SECRET!) as { userId: string }).userId;
    } catch {
        return null; // Expiré ou modifié
    }
};

export const requireSession = (req: Request & { userId?: string }, res: Response, next: NextFunction) => {
    const userId = readUserId(req);
    if (!userId) {
        res.status(401).json({ error: 'Connectez-vous pour continuer' });
        return;
    }
    req.userId = userId;
    next();
};
