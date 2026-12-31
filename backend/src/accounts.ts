import bcrypt from 'bcrypt';
import { removeFile } from './documents/files.ts';
import { InputError, readInput, requiredText } from './input.ts';
import { prisma } from './prisma.ts';

const MIN_PASSWORD = 8;

const fields = {
    name: requiredText('Le nom est requis'),
    email: requiredText("L'adresse e-mail est requise"),
    password: (value: unknown) => {
        if (typeof value !== 'string' || value.length < MIN_PASSWORD) {
            throw new InputError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères`);
        }
        return value;
    }
};

// Utilisé par l'inscription et par scripts/create-user.ts.
export const createAccount = async (input: unknown) => {
    const { name, email, password } = readInput(fields, input, Object.keys(fields)) as Record<string, string>;
    if (await prisma.user.findUnique({ where: { email } })) throw new InputError('Email déjà utilisé');
    return prisma.user.create({
        data: { name, email, password: await bcrypt.hash(password, 10) },
        select: { id: true, email: true, name: true, createdAt: true }
    });
};

// Tout ce qui appartient au compte part avec lui : la base s'en charge, sauf pour les fichiers.
export const deleteAccount = async (userId: string) => {
    const files = await prisma.generatedDocument.findMany({ where: { userId, filePath: { not: null } }, select: { filePath: true } });
    await prisma.user.deleteMany({ where: { id: userId } });
    for (const { filePath } of files) await removeFile(filePath!);
};
