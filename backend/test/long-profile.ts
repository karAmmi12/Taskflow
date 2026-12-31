import type { CvContent } from '../src/documents/content.ts';

// Quinze ans de parcours inventés, pour remplir deux pages.
const job = (title: string, company: string, startDate: string, endDate: string, intro: string, ...points: string[]) =>
    ({ title, company, startDate, endDate, description: [intro, ...points.map((point) => `- ${point}`)].join('\n') });

export const LONG_CV: CvContent = {
    name: 'Camille Exemple', email: 'camille@example.test', phone: '06 00 00 00 00', address: 'Nantes',
    linkedin: 'https://www.linkedin.com/in/camille-exemple', github: 'https://github.com/camille-exemple', website: 'https://camille.example.test',
    headline: 'Responsable technique web',
    summary: "Quinze ans de développement web, dont six à encadrer. Je reprends des outils que plus personne n'ose toucher et je les rends simples à faire évoluer, sans arrêter le service.",
    experiences: [
        job('Responsable technique', 'Atelier des Marées, Nantes', 'mars 2022', "aujourd'hui", 'Équipe de six personnes, outil de réservation utilisé par 140 clubs de voile.',
            'Refonte du parcours de réservation en React et TypeScript : de sept écrans à trois', "Passage de l'API de PHP à Node.js, module par module, sans interruption",
            'Recrutement et accompagnement de trois personnes en début de carrière', 'Mise en place des tests de bout en bout, lancés à chaque livraison'),
        job('Développeuse full stack senior', 'Studio Papier Peint, Rennes', 'sept. 2018', 'févr. 2022', "Sites et outils internes pour des musées et des maisons d'édition.",
            'Bibliothèque de composants accessibles, reprise sur neuf projets', "Temps d'affichage de la billetterie divisé par deux", "Audit d'accessibilité de douze sites, puis correction avec les équipes"),
        job('Développeuse full stack', 'Coopérative du Lin, Brest', 'janv. 2016', 'août 2018', 'Catalogue en ligne et suivi des commandes pour 60 producteurs.',
            'Synchronisation des stocks avec les caisses des magasins', 'Tableau de bord des ventes, consulté chaque matin par les producteurs', 'Reprise des données de trois anciens logiciels'),
        job('Développeuse front-end', 'Imprimerie du Phare, Quimper', 'oct. 2013', 'déc. 2015', 'Éditeur de cartes et de faire-part dans le navigateur.',
            'Aperçu fidèle avant impression, sur ordinateur et sur tablette', 'Réduction des erreurs de commande signalées au service client'),
        job('Intégratrice web', 'Agence Trois Ponts, Lorient', 'sept. 2011', 'sept. 2013', 'Sites de communes, de festivals et de petites entreprises.',
            "Une trentaine de sites livrés, de la maquette à la mise en ligne", 'Formation des équipes municipales à la mise à jour de leurs pages'),
        job('Stagiaire développeuse', 'Bibliothèque de la Rade, Brest', 'févr. 2011', 'juil. 2011', 'Recherche en ligne dans le fonds local.', 'Moteur de recherche tolérant aux fautes de frappe')
    ],
    education: [
        { degree: 'Master informatique, parcours web', institution: 'Université de la Rade, Brest', year: '2011', description: 'Mention bien' },
        { degree: 'Licence informatique', institution: 'Université de la Rade, Brest', year: '2009', description: '' },
        { degree: 'Certificat accessibilité numérique', institution: 'École des Quais, Nantes', year: '2019', description: '' }
    ],
    skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Playwright', 'Accessibilité', 'Docker', 'Git', 'PHP', 'Animation d’équipe'].map((name) => ({ name })),
    languages: [
        { language: 'Français', level: 'Natif', comment: '' }, { language: 'Anglais', level: 'Avancé', comment: 'réunions et documentation' },
        { language: 'Breton', level: 'Débutant', comment: '' }
    ],
    hobbies: ['Voile légère', 'Reliure', 'Chant choral']
};
