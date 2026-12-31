import { rateLimit, type Options } from 'express-rate-limit';

// Une limite de débit, par adresse sauf `keyGenerator` contraire. Le compteur vit en mémoire : un redémarrage le remet à zéro.
export const limit = (message: string, options: Partial<Options>) =>
    rateLimit({ standardHeaders: true, legacyHeaders: false, message: { error: message }, ...options });
