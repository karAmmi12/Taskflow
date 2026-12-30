import type { Offer, Source } from './source.ts';
import { mentions } from './words.ts';

const DAY = 24 * 60 * 60 * 1000;

// Source sans réseau : offres données pour les tests, fictives pour le travail en local et la démo.
export const memorySource = (offers: () => Offer[] = examples, name = 'Exemple'): Source => ({
    name,
    search: async ({ keywords }) =>
        offers().filter((offer) => keywords.some((word) => mentions(`${offer.title} ${offer.description}`, word)))
});

// Entreprises et annonces inventées. Les dates suivent le jour courant.
const examples = (): Offer[] => [
    ['Développeuse ou développeur React', 'Atelier Boréal', 'Lyon', 'CDI', '42 000 € à 48 000 €', 0, 'React, TypeScript et une équipe de quatre personnes. Produit de réservation pour les refuges de montagne.'],
    ['Développeur Node.js', 'Maison Tilleul', 'Paris', 'CDI', null, 1, 'Node.js, PostgreSQL. Une API utilisée par deux cents librairies indépendantes.'],
    ['Stage développement web', 'Coop du Canal', 'Nantes', 'Stage', '700 € par mois', 2, 'Six mois sur un outil de gestion de vergers. JavaScript, React, accessibilité.'],
    ['Alternance développeur full stack', 'Les Phares Réunis', 'Brest', 'Alternance', null, 3, 'React et Node.js, un an, au sein du pôle cartographie marine.'],
    ['Designer produit', 'Papeterie Mistral', 'Marseille', 'CDI', '38 000 €', 4, 'Recherche utilisateur, prototypes et système de design.'],
    ['Data analyst', 'Observatoire des Rivières', 'Toulouse', 'CDD', null, 6, 'Python, SQL et beaucoup de capteurs. Contrat de douze mois.'],
    ['Développeur mobile', 'Vélo Fantôme', 'Lille', 'Freelance', '400 € par jour', 8, 'React Native, mission de trois mois renouvelable.']
].map(([title, company, location, contract, salary, age, description], index) => ({
    externalId: `exemple_${index + 1}`,
    url: `https://exemple.test/offres/${index + 1}`,
    publishedAt: new Date(Date.now() - (age as number) * DAY),
    title, company, location, contract, salary, description
}) as Offer);
