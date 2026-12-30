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

export const fillExample = async (send) => {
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
};
