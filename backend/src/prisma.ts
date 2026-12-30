import { PrismaClient } from '@prisma/client';

// Un seul client pour toute l'app, donc un seul groupe de connexions.
export const prisma = new PrismaClient();
