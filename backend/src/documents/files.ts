import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';

// Seuls les PDF d'avant 1.6 sont des fichiers.
export const removeFile = (path: string) =>
    unlink(resolve(path)).catch((error) => console.error('Fichier déjà absent :', error.code));
