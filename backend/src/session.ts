// La session : un jeton signé dans un cookie que le JavaScript de la page ne peut pas lire.

import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { demoWriteLimits } from './demo/limits.ts';

const NAME = 'session';
const DAYS = 7;

// « lax » : un autre site ne peut pas agir au nom de l'utilisateur. « secure » dès que la page est en HTTPS.
const options = (req: Request) => ({ httpOnly: true, sameSite: 'lax' as const, secure: req.secure, path: '/api' });

type Session = { userId: string; demo: boolean };

// `demoUntil` : la session d'une démonstration s'arrête avec elle, même si l'effacement passe un peu après.
export const openSession = (req: Request, res: Response, userId: string, demoUntil?: Date) => {
    const end = demoUntil?.getTime() ?? Date.now() + DAYS * 24 * 60 * 60 * 1000;
    const token = jwt.sign({ userId, demo: demoUntil !== undefined, exp: Math.floor(end / 1000) }, process.env.JWT_SECRET!);
    res.cookie(NAME, token, { ...options(req), maxAge: end - Date.now() });
};

export const closeSession = (req: Request, res: Response) => {
    res.clearCookie(NAME, options(req));
};

export const readSession = (req: Request): Session | null => {
    const token = req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${NAME}=([^;]+)`))?.[1];
    if (!token) return null;
    try {
        const { userId, demo = false } = jwt.verify(token, process.env.JWT_SECRET!) as Partial<Session> & { userId: string };
        return { userId, demo };
    } catch {
        return null; // Expiré ou modifié
    }
};

const identify = (req: Request & Partial<Session>, res: Response, next: NextFunction) => {
    const session = readSession(req);
    if (!session) {
        res.status(401).json({ error: 'Connectez-vous pour continuer' });
        return;
    }
    Object.assign(req, session);
    next();
};

export const requireSession = [identify, ...demoWriteLimits];
