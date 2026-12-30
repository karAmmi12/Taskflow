import type { Offer, Search } from './source.ts';
import { mentions, words } from './words.ts';

const DAY = 24 * 60 * 60 * 1000;

// Note de 0 à 100. Seuls comptent les critères que l'alerte précise et que l'offre renseigne :
// une offre qui répond à tout obtient 100, une information absente ne la pénalise pas.
export const scoreOffer = (
    { keywords, location, contract, company }: Search & { company: string | null }, offer: Offer, now = Date.now()
) => {
    const criteria: { weight: number; match: number }[] = [];
    const add = (weight: number, match: number) => criteria.push({ weight, match });

    const found = keywords.map((word) => (mentions(offer.title, word) ? 1 : mentions(offer.description, word) ? 0.5 : 0) as number);
    add(50, found.reduce((sum, value) => sum + value, 0) / Math.max(found.length, 1));

    // La source a déjà limité le rayon : ailleurs que dans la ville demandée, l'offre reste proche.
    if (location && offer.location) {
        const asked = words(location).filter((word) => !/^\d+(er|e|eme)?$/.test(word)).join(' ');
        add(15, asked && mentions(offer.location, asked) ? 1 : 0.5);
    }
    if (company && offer.company) add(15, mentions(offer.company, company) ? 1 : 0);
    if (contract && offer.contract) add(10, contract === offer.contract ? 1 : 0);

    const days = (now - offer.publishedAt.getTime()) / DAY;
    add(10, days <= 2 ? 1 : days <= 7 ? 0.7 : days <= 30 ? 0.3 : 0);

    const total = criteria.reduce((sum, { weight }) => sum + weight, 0);
    return Math.round((criteria.reduce((sum, { weight, match }) => sum + weight * match, 0) / total) * 100);
};
