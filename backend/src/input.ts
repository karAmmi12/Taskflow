// Lecture des données reçues : seuls les champs déclarés passent, les autres sont ignorés.

export class InputError extends Error {
    readonly status: number;

    constructor(message: string, status = 400) {
        super(message);
        this.status = status;
    }
}

type Field = (value: unknown) => unknown;

export const requiredText = (message: string): Field => (value) => {
    if (typeof value !== 'string' || value.trim() === '') throw new InputError(message);
    return value.trim();
};

export const optionalText: Field = (value) => {
    if (value === null) return null;
    if (typeof value !== 'string') throw new InputError('Texte invalide');
    return value.trim() || null;
};

export const oneOf = (label: string, values: string[]): Field => (value) => {
    if (typeof value !== 'string' || !values.includes(value)) {
        throw new InputError(`${label} invalide. Valeurs autorisées : ${values.join(', ')}`);
    }
    return value;
};

const toDate = (value: unknown) => {
    const date = typeof value === 'string' ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) throw new InputError('Date invalide');
    return date;
};
export const requiredDate: Field = toDate;
export const optionalDate: Field = (value) => (value === null || value === '' ? null : toDate(value));

export const boolean: Field = (value) => {
    if (typeof value !== 'boolean') throw new InputError('Valeur vrai/faux attendue');
    return value;
};

export const textList = (message: string): Field => (value) => {
    const items = Array.isArray(value)
        ? value.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
        : [];
    if (items.length === 0) throw new InputError(message);
    return items;
};

// Un champ absent est laissé de côté, sauf s'il figure dans `required`.
export const readInput = (fields: Record<string, Field>, body: unknown, required: string[] = []) => {
    const source = (body ?? {}) as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    for (const [name, read] of Object.entries(fields)) {
        if (source[name] !== undefined || required.includes(name)) data[name] = read(source[name]);
    }
    return data;
};
