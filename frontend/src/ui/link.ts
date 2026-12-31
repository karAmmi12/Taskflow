export const linkClass = 'font-semibold underline underline-offset-4 decoration-line hover:decoration-ink';

// Le lien d'une annonce, s'il mène quelque part : les offres d'exemple n'ont pas de page.
export const adLink = (url: string | null) =>
  (url && /^https?:\/\//i.test(url) && !url.startsWith('https://exemple.test/') ? url : null);
