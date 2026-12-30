// Comparaison de textes sans tenir compte des accents, de la casse ni de la ponctuation.

export const plain = (value: string | null) =>
    (value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ').trim();

export const words = (value: string | null) => plain(value).match(/[a-z0-9]+/g) ?? [];

// Mot entier : « java » n'est pas dans « javascript », mais « c++ » se retrouve bien.
export const mentions = (haystack: string | null, needle: string) => {
    const escaped = plain(needle).replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&').replace(/\s+/g, '\\s+');
    return escaped !== '' && new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9+#])`).test(plain(haystack));
};
