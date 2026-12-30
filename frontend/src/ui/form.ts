// Lit un formulaire : un champ laissé vide devient null.
export const readForm = (form: HTMLFormElement): Record<string, string | null> =>
  Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, String(value).trim() || null]));

// « React, Node.js » devient une liste.
export const splitList = (value: string | null) => (value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
