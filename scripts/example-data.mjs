// Une recherche d'emploi fictive, datée par rapport au jour courant. Entreprises inventées.
// `send(method, path, data)` appelle l'API au nom du compte et renvoie la réponse.

const now = new Date();
export const day = (gap) =>
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + gap)).toISOString().slice(0, 10);

const APPLICATIONS = [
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

export const fillExample = async (send) => {
    await send('PUT', 'profiles', PROFILE);
    const date = (gap) => (typeof gap === 'number' ? day(gap) : gap);
    const ids = {};
    for (const { events = [], sentOn, interviewOn, followUpOn, type = 'emploi', ...rest } of APPLICATIONS) {
        const { application } = await send('POST', 'applications', {
            ...rest, type, sentOn: date(sentOn), interviewOn: date(interviewOn), followUpOn: date(followUpOn)
        });
        ids[rest.company] = application.id;
        for (const [kind, gap] of events) {
            await send('POST', `applications/${application.id}/events`, { kind, date: day(gap), done: true });
        }
    }
    await send('POST', 'tasks', { title: 'Adapter le CV au poste', dueDate: day(0), applicationId: ids['Serres du Vexin'] });
    await send('POST', 'tasks', { title: "Demander une recommandation à l'ancienne équipe", dueDate: day(5) });
    const { jobAlert } = await send('POST', 'job-alerts', { title: 'React', keywords: ['react', 'node.js'] });
    await send('POST', `job-offers/process/${jobAlert.id}`);
    await send('POST', 'documents', { type: 'cv', applicationId: ids['Serres du Vexin'] });
};
