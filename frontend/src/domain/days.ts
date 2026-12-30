// Un jour est un entier : le nombre de jours depuis 1970. Aucune heure, aucun fuseau.
export type Day = number;

const MS = 24 * 60 * 60 * 1000;

const localDay = (date: Date): Day => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS;

// L'API donne minuit UTC pour un jour choisi dans un calendrier, et l'heure exacte pour un clic.
export const dayOf = (iso: string): Day =>
  (/T00:00:00(\.000)?Z$/.test(iso) ? Date.parse(iso) / MS : localDay(new Date(iso)));

export const today = (): Day => localDay(new Date());

export const toIsoDate = (day: Day) => new Date(day * MS).toISOString().slice(0, 10);

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' });
  return (day: Day) => format.format(new Date(day * MS));
};
export const shortDate = formatter({ day: 'numeric', month: 'short' });
export const fullDate = formatter({ day: 'numeric', month: 'short', year: 'numeric' });
export const longDate = formatter({ weekday: 'long', day: 'numeric', month: 'long' });

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count > 1 ? many : one}`;

export const lateness = (day: Day, now: Day) =>
  (day >= now ? "aujourd'hui" : `en retard de ${plural(now - day, 'jour')}`);

export const relativeDay = (day: Day, now: Day) => {
  const gap = day - now;
  if (gap === 0) return "aujourd'hui";
  if (gap === -1) return 'hier';
  if (gap === 1) return 'demain';
  return gap < 0 ? `il y a ${-gap} jours` : `dans ${gap} jours`;
};
