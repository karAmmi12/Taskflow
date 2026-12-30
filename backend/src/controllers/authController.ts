import bcrypt from 'bcrypt';
import type { Request, Response } from 'express';
import { createAccount } from '../accounts.ts';
import { InputError } from '../input.ts';
import { prisma } from '../prisma.ts';
import { closeSession, openSession } from '../session.ts';

// Fermées tant que l'hébergeur ne les ouvre pas explicitement.
const registrationOpen = () => process.env.REGISTRATION_OPEN === 'true';

export const getConfig = (_req: Request, res: Response) => {
    res.json({ registrationOpen: registrationOpen() });
};

export const register = async (req: Request, res: Response) => {
    if (!registrationOpen()) {
        res.status(403).json({ error: 'Les inscriptions sont fermées' });
        return;
    }
    const user = await createAccount(req.body);
    openSession(req, res, user.id);
    res.status(201).json({ message: 'Utilisateur créé avec succès', user });
};

export const login = async (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
        throw new InputError('Tous les champs sont requis');
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
        throw new InputError('Email ou mot de passe incorrect');
    }
    openSession(req, res, user.id);
    res.json({ message: 'Connexion réussie', user: { id: user.id, email: user.email, name: user.name } });
};

export const logout = (req: Request, res: Response) => {
    closeSession(req, res);
    res.json({ message: 'Déconnexion réussie' });
};

export const getProfile = async (req: Request & { userId?: string }, res: Response) => {
    const user = await prisma.user.findUnique({
        where: { id: req.userId },
        select: { id: true, email: true, name: true, createdAt: true, _count: { select: { tasks: true } } }
    });
    if (!user) {
        res.status(404).json({ error: 'Utilisateur non trouvé' });
        return;
    }
    res.json({ user });
};
