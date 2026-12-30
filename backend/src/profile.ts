import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { InputError, optionalText, readInput } from './input.ts';
import { prisma } from './prisma.ts';

// Le profil est la matière des CV. Chaque élément garde le même identifiant tant qu'il existe :
// un document, ou plus tard une preuve, peut dire de quelle expérience il parle.

export type Entry = { id?: string } & Record<string, string | undefined>;
export type Skill = { id?: string; name: string };

export const COLUMNS = {
    experiences: ['title', 'company', 'startDate', 'endDate', 'description'],
    education: ['degree', 'institution', 'year', 'description'],
    languages: ['language', 'level', 'comment']
};

const MAX_ITEMS = 100;
const MAX_TEXT = 10_000;

export const text = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    if (typeof value !== 'string') throw new InputError('Texte invalide');
    if (value.length > MAX_TEXT) throw new InputError('Texte trop long');
    return value;
};

const list = (value: unknown): unknown[] => {
    if (!Array.isArray(value)) throw new InputError('Liste attendue');
    if (value.length > MAX_ITEMS) throw new InputError('Liste trop longue');
    return value;
};

export const texts = (value: unknown) => list(value).map(text).map((item) => item.trim()).filter(Boolean);

// Un identifiant n'est repris que s'il était déjà là, et une seule fois.
export const entries = (columns: string[], known: Entry[]) => {
    const free = new Set(known.map(({ id }) => id));
    return (value: unknown): Entry[] => list(value).map((item) => {
        if (typeof item !== 'object' || item === null) throw new InputError('Élément invalide');
        const source = item as Record<string, unknown>;
        const id = typeof source.id === 'string' && free.delete(source.id) ? source.id : undefined;
        return { ...(id && { id }), ...Object.fromEntries(columns.map((name) => [name, text(source[name])])) };
    });
};

// Les compétences arrivent par leur nom : le même nom garde le même identifiant.
export const skills = (known: Skill[]) => (value: unknown): Skill[] => {
    const key = (name: string) => name.toLocaleLowerCase('fr');
    const ids = new Map(known.map(({ id, name }) => [key(name), id]));
    const names = new Map(texts(value).map((name) => [key(name), name]));
    return [...names].map(([at, name]) => ({ ...(ids.get(at) && { id: ids.get(at) }), name }));
};

const withId = <T extends { id?: string }>(items: T[]) => items.map((item) => ({ ...item, id: item.id ?? randomUUID() }));

const withUser = { user: { select: { name: true, email: true } } };

export const getProfile = (userId: string) =>
    prisma.userProfile.upsert({ where: { userId }, create: { userId }, update: {}, include: withUser });

export type Profile = Awaited<ReturnType<typeof getProfile>>;

export const updateProfile = async (userId: string, body: unknown) => {
    const profile = await getProfile(userId);
    const known = (name: keyof typeof COLUMNS) => entries(COLUMNS[name], profile[name] as Entry[]);
    const data = readInput({
        phone: optionalText, address: optionalText, linkedin: optionalText, github: optionalText, website: optionalText, summary: optionalText,
        hobbies: texts,
        skills: (value) => withId(skills(profile.skills as Skill[])(value)),
        experiences: (value) => withId(known('experiences')(value)),
        education: (value) => withId(known('education')(value)),
        languages: (value) => withId(known('languages')(value))
    }, body);
    return prisma.userProfile.update({ where: { userId }, data: data as Prisma.UserProfileUpdateInput, include: withUser });
};
