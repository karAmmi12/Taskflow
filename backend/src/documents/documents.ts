import { resolve } from 'node:path';
import type { GeneratedDocument } from '@prisma/client';
import { InputError } from '../input.ts';
import { getProfile } from '../profile.ts';
import { prisma } from '../prisma.ts';
import { newCv, newLetter, readCv, readLetter, type CvContent, type LetterContent } from './content.ts';
import { removeFile } from './files.ts';
import { cvHtml, letterHtml } from './html.ts';
import { toPdf } from './pdf.ts';

export type DocumentType = 'cv' | 'cover_letter';

const shown = { id: true, type: true, title: true, template: true, applicationId: true, createdAt: true, updatedAt: true } as const;

const find = async (userId: string, id: string) => {
    const document = await prisma.generatedDocument.findFirst({ where: { id, userId } });
    if (!document) throw new InputError("Ce document n'existe plus.", 404);
    return document;
};

const htmlOf = ({ type, template, content }: GeneratedDocument) =>
    (type === 'cv' ? cvHtml(template, content as CvContent) : letterHtml(content as LetterContent));

// Le document tel que l'éditeur le montre : son contenu et son aperçu.
const opened = (document: GeneratedDocument) => {
    if (!document.content) throw new InputError('Cet ancien document se télécharge, mais ne se modifie pas.', 409);
    const { id, type, title, template, applicationId, createdAt, updatedAt, content } = document;
    return { document: { id, type, title, template, applicationId, createdAt, updatedAt, content }, html: htmlOf(document) };
};

export const listDocuments = async (userId: string) => {
    const documents = await prisma.generatedDocument.findMany({
        where: { userId }, orderBy: { createdAt: 'desc' }, select: { ...shown, filePath: true }
    });
    return documents.map(({ filePath, ...document }) => ({ ...document, editable: filePath === null }));
};

export const openDocument = async (userId: string, id: string) => opened(await find(userId, id));

export const createDocument = async (userId: string, type: DocumentType, applicationId: string | null) => {
    const target = applicationId ? await prisma.application.findFirst({ where: { id: applicationId, userId } }) : null;
    if (applicationId && !target) throw new InputError("Cette candidature n'existe plus.", 404);
    const profile = await getProfile(userId);
    const [label, content] = type === 'cv' ? ['CV', newCv(profile, target)] : ['Lettre', newLetter(profile, target)];
    return opened(await prisma.generatedDocument.create({
        data: {
            userId, type, applicationId, content, userProfileId: profile.id,
            title: target ? `${label} ${target.company}` : label,
            template: type === 'cv' ? 'single' : null
        }
    }));
};

export const updateDocument = async (userId: string, id: string, change: { title?: string; template?: string }, content: unknown) => {
    const document = await find(userId, id);
    if (!document.content) return opened(document);
    const next = document.type === 'cv'
        ? readCv(document.content as CvContent, content)
        : readLetter(document.content as LetterContent, content);
    const { title, template } = change;
    return opened(await prisma.generatedDocument.update({
        where: { id }, data: { title, content: next, ...(document.type === 'cv' && { template }) }
    }));
};

// Un PDF d'avant 1.6 est un fichier ; les autres sont refaits depuis leur contenu.
// `demo` : la demande vient d'un espace de démonstration, dont les PDF sont limités.
export const pdfOf = async (userId: string, id: string, demo = false): Promise<{ title: string; file: string } | { title: string; pdf: Buffer }> => {
    const document = await find(userId, id);
    if (document.content) return { title: document.title, pdf: await toPdf(htmlOf(document), demo ? userId : undefined) };
    return { title: document.title, file: resolve(document.filePath ?? '') };
};

export const deleteDocument = async (userId: string, id: string) => {
    const { filePath } = await find(userId, id);
    await prisma.generatedDocument.delete({ where: { id } });
    if (filePath) await removeFile(filePath);
};
