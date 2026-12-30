// Résultat d'une collecte, tel que l'enregistre le serveur (src/offers/collect.ts).
export type Report = {
  at: string;
  newOffers: number;
  sources: { source: string; found: number; error: string | null }[];
};

export const failuresOf = (report: Report | null) => report?.sources.filter(({ error }) => error) ?? [];

export const summaryOf = ({ newOffers, sources }: Report) => {
  if (sources.length === 0) return "Aucun site d'offres n'est configuré.";
  if (sources.every(({ error }) => error)) return "Aucun site n'a pu répondre.";
  if (newOffers === 0) return 'Aucune nouvelle offre.';
  return newOffers === 1 ? '1 nouvelle offre.' : `${newOffers} nouvelles offres.`;
};
