// Un espace de démonstration : un compte ordinaire, rempli d'une recherche fictive, effacé après 24 h.
// Personne n'en a le mot de passe ; on n'y entre que par la session ouverte à sa création.

import { randomBytes } from 'node:crypto';
import { deleteAccount } from '../accounts.ts';
import { InputError } from '../input.ts';
import { prisma } from '../prisma.ts';
import { fillExample } from './example.ts';

const LIFETIME = 24 * 60 * 60 * 1000;
export const MAX_SPACES = 50;

// Fermée tant que l'hébergeur ne l'ouvre pas explicitement.
export const demoOpen = () => process.env.DEMO_OPEN === 'true';

export const deleteExpiredSpaces = async () => {
    const expired = await prisma.user.findMany({ where: { demoExpiresAt: { lte: new Date() } }, select: { id: true } });
    for (const { id } of expired) await deleteAccount(id);
    return expired.length;
};

export const openSpace = async () => {
    await deleteExpiredSpaces();
    const user = await prisma.$transaction(async (tx) => {
        // Un visiteur à la fois ici : sinon, des demandes simultanées dépasseraient le maximum.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(1707)`;
        if (await tx.user.count({ where: { demoExpiresAt: { not: null } } }) >= MAX_SPACES) {
            throw new InputError('Toutes les démonstrations sont occupées. Réessayez dans quelques heures.', 503);
        }
        return tx.user.create({
            data: {
                name: 'Camille Exemple',
                email: `camille.${randomBytes(4).toString('hex')}@exemple.test`,
                password: '!', // N'est l'empreinte d'aucun mot de passe
                demoExpiresAt: new Date(Date.now() + LIFETIME)
            },
            select: { id: true, email: true, name: true, createdAt: true, demoExpiresAt: true }
        });
    });
    try {
        await fillExample(user.id);
    } catch (error) {
        await deleteAccount(user.id);
        throw error;
    }
    return user;
};
