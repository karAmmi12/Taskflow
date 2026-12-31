import type { Request } from 'express';
import { limit } from '../limit.ts';
import type { AuthRequest } from '../handler.ts';

// La démo est ouverte à tous : ces limites protègent le serveur et la base, pas les données.
// Un même visiteur peut ouvrir plusieurs espaces, d'où des limites par adresse en plus de celles par espace.

const HOUR = 60 * 60 * 1000;
const real = (req: Request) => !(req as AuthRequest).demo;

export const spaceLimit = limit("Vous avez déjà ouvert 5 démonstrations aujourd'hui. Réessayez demain.", { windowMs: 24 * HOUR, limit: 5 });

const PDF_MESSAGE = 'La démo limite le nombre de PDF par heure. Réessayez plus tard, votre texte est enregistré.';
export const demoPdfLimits = [
    limit(PDF_MESSAGE, { windowMs: HOUR, limit: 20, skip: real }),
    limit(PDF_MESSAGE, { windowMs: HOUR, limit: 10, skip: real, keyGenerator: (req) => (req as unknown as AuthRequest).userId })
];

const WRITE_MESSAGE = 'La démo limite le nombre de modifications par heure. Réessayez plus tard.';
export const demoWriteLimits = [
    limit(WRITE_MESSAGE, { windowMs: HOUR, limit: 600, skip: (req) => real(req) || req.method === 'GET' }),
    limit(WRITE_MESSAGE, { windowMs: HOUR, limit: 100, skip: (req) => real(req) || req.method !== 'POST' })
];
