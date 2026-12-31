// Une recherche d'emploi fictive, datée par rapport au jour courant. Entreprises inventées.
// Sert à la démo, à `npm run example` et aux tests dans le navigateur.

import type { Step } from '@prisma/client';
import { addEvent, createCandidature } from '../candidature.ts';
import { createDocument, updateDocument } from '../documents/documents.ts';
import { collectOffers } from '../offers/collect.ts';
import { memorySource } from '../offers/memory.ts';
import { prisma } from '../prisma.ts';
import { updateProfile } from '../profile.ts';

// Le jour de Paris : à minuit passé, le serveur peut encore être à la veille.
const day = (gap: number) => {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());
    return new Date(Date.parse(today) + gap * 24 * 60 * 60 * 1000);
};

type Example = {
    company: string; title: string; type?: string; step: Step;
    sentOn?: number | null; interviewOn?: number; followUpOn?: number; events?: ['reply' | 'follow_up', number][];
};

const APPLICATIONS: Example[] = [
    { company: 'Moulin Vert', title: 'Développeuse ou développeur React', step: 'interview', sentOn: -26, interviewOn: 6, events: [['reply', -5]] },
    { company: 'Halle aux Grains', title: 'Stage développement web', type: 'stage', step: 'sent', sentOn: -3 },
    { company: 'Librairie Nomade', title: 'Développeur Node.js', step: 'interview', sentOn: -33, interviewOn: 0, events: [['reply', -8]] },
    { company: 'Les Lampistes', title: 'Alternance développeur full stack', type: 'stage', step: 'sent', sentOn: -9, followUpOn: -2 },
    { company: 'Institut des Brumes', title: 'Data analyst', step: 'sent', sentOn: -17, followUpOn: 4, events: [['follow_up', -10]] },
    { company: 'Encres du Port', title: 'Designer produit', step: 'sent', sentOn: -38, events: [['follow_up', -31], ['follow_up', -20]] },
    { company: 'Cycles Aurore', title: 'Développeur mobile', step: 'sent', sentOn: null },
    { company: 'Radio Garrigue', title: 'Intégrateur web', step: 'rejected', sentOn: -40 },
    { company: 'Serres du Vexin', title: 'Développeur front-end', step: 'preparing' },
    { company: 'Fonderie Lunaire', title: 'Développeuse TypeScript', step: 'spotted' },
    { company: 'Théâtre des Marées', title: 'Développeur web', step: 'spotted' }
];

// Personne inventée, comme ses entreprises et ses écoles.
export const PROFILE = {
    phone: '06 00 00 00 00', address: 'Nantes', linkedin: 'https://www.linkedin.com/in/camille-exemple',
    github: 'https://github.com/camille-exemple', website: '',
    summary: "Développeuse web depuis cinq ans, d'abord côté interface, aujourd'hui sur toute la chaîne. J'aime les produits que l'on comprend sans mode d'emploi et les équipes qui livrent souvent.",
    experiences: [
        {
            title: 'Développeuse full stack', company: 'Atelier des Marées, Nantes', startDate: 'mars 2023', endDate: "aujourd'hui",
            description: "Outil de réservation utilisé par 140 clubs de voile.\n- Refonte du parcours de réservation en React et TypeScript : de sept écrans à trois\n- Passage de l'API de PHP à Node.js, module par module, sans interruption\n- Mise en place des tests de bout en bout, lancés à chaque livraison"
        },
        {
            title: 'Développeuse front-end', company: 'Studio Papier Peint, Rennes', startDate: 'sept. 2020', endDate: 'févr. 2023',
            description: "Sites et outils internes pour des musées et des maisons d'édition.\n- Bibliothèque de composants accessibles, reprise sur neuf projets\n- Temps d'affichage de la billetterie divisé par deux"
        },
        {
            title: 'Alternante développeuse web', company: 'Coopérative du Lin, Brest', startDate: 'sept. 2018', endDate: 'août 2020',
            description: 'Catalogue en ligne et suivi des commandes pour 60 producteurs.'
        }
    ],
    education: [
        { degree: 'Master informatique, parcours web', institution: 'Université de la Rade, Brest', year: '2020', description: '' },
        { degree: 'Licence informatique', institution: 'Université de la Rade, Brest', year: '2018', description: '' }
    ],
    skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Playwright', 'Accessibilité', 'Docker', 'Git'],
    languages: [
        { language: 'Français', level: 'Natif', comment: '' }, { language: 'Anglais', level: 'Avancé', comment: 'réunions et documentation' },
        { language: 'Breton', level: 'Débutant', comment: '' }
    ],
    hobbies: ['Voile légère', 'Reliure', 'Chant choral']
};

// Écrite à la main, avec les seuls faits du profil ci-dessus.
const LETTER = `Madame, Monsieur,

Vous cherchez une personne pour reprendre l'interface de votre site. C'est le travail que je préfère : partir de ce que les gens viennent faire, puis retirer ce qui les ralentit.

À l'Atelier des Marées, j'ai refait le parcours de réservation de 140 clubs de voile. Il comptait sept écrans, il en compte trois. Je l'ai construit en React et TypeScript, avec des tests de bout en bout lancés à chaque livraison.

Avant cela, au Studio Papier Peint, j'ai créé une bibliothèque de composants accessibles, reprise sur neuf projets de musées et de maisons d'édition. J'y ai appris à livrer des interfaces que d'autres peuvent reprendre sans moi.

Je serais heureuse de vous montrer ces projets et de parler des vôtres.

Je vous prie d'agréer, Madame, Monsieur, mes salutations distinguées.`;

export const fillExample = async (userId: string) => {
    await updateProfile(userId, PROFILE);
    const date = (gap?: number | null) => (typeof gap === 'number' ? day(gap) : gap);
    const ids: Record<string, string> = {};
    for (const { events = [], sentOn, interviewOn, followUpOn, type = 'emploi', step, company, title } of APPLICATIONS) {
        const { id } = await createCandidature(userId, { company, title, type },
            { step, sentOn: date(sentOn), interviewOn: date(interviewOn), followUpOn: date(followUpOn) });
        ids[company] = id;
        for (const [kind, gap] of events) await addEvent(userId, id, { kind, date: day(gap), done: true });
    }
    const applicationId = ids['Serres du Vexin'];
    await prisma.task.create({ data: { userId, title: 'Adapter le CV au poste', dueDate: day(0), applicationId } });
    await prisma.task.create({ data: { userId, title: "Demander une recommandation à l'ancienne équipe", dueDate: day(5) } });
    await collectOffers(await prisma.jobAlert.create({ data: { userId, title: 'React', keywords: ['react', 'node.js'] } }), [memorySource()]);
    await createDocument(userId, 'cv', applicationId);
    const { document } = await createDocument(userId, 'cover_letter', applicationId);
    await updateDocument(userId, document.id, {}, { body: LETTER });
};
