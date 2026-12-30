import { expect, test, vi } from 'vitest';
import { collectDueAlerts, collectOffers } from '../src/offers/collect.ts';
import { memorySource } from '../src/offers/memory.ts';
import { SourceError, type Offer, type Source } from '../src/offers/source.ts';
import { prisma } from '../src/prisma.ts';
import { newUser } from './helpers.ts';

type User = Awaited<ReturnType<typeof newUser>>;

const offer = (id: string, extra: Partial<Offer> = {}): Offer => ({
    externalId: id, title: `Développeur React ${id}`, company: 'Alan', location: 'Lyon', salary: null, contract: 'CDI',
    description: 'Texte', url: `https://exemple.test/${id}`, publishedAt: new Date(), ...extra
});
const source = (name: string, ...offers: Offer[]) => memorySource(() => offers, name);
const broken = (name: string): Source => ({ name, search: async () => { throw new SourceError('Le site ne répond pas'); } });

const newAlert = async (user: User, data: object = {}) => {
    const { id } = (await user.post('job-alerts', { title: 'React', keywords: ['react'], ...data })).body.jobAlert;
    return prisma.jobAlert.findUniqueOrThrow({ where: { id } });
};
const offersOf = async (user: User) => (await user.get('job-offers')).body.offers;

test('la même annonce arrive chez chaque compte, une seule fois', async () => {
    const [a, b] = [await newUser(), await newUser()];
    const site = source('Adzuna', offer('commune'));
    const alert = await newAlert(a);
    expect((await collectOffers(alert, [site])).newOffers).toBe(1);
    expect((await collectOffers(alert, [site])).newOffers).toBe(0);
    expect((await collectOffers(await newAlert(b), [site])).newOffers).toBe(1);
    expect(await offersOf(a)).toHaveLength(1);
    expect(await offersOf(b)).toHaveLength(1);
});

test('une annonce publiée sur deux sites n’est gardée qu’une fois, pas deux postes distincts', async () => {
    const user = await newUser();
    const report = await collectOffers(await newAlert(user), [
        source('France Travail', offer('ft', { title: 'Développeur React (H/F)', location: '69 - LYON 03' })),
        source('Adzuna',
            offer('double', { title: 'Développeur React', location: 'Lyon, Rhône' }),
            offer('nantes', { title: 'Développeur React', location: 'Nantes, Loire-Atlantique' }),
            offer('anonyme', { title: 'Développeur React', company: null }))
    ]);
    expect(report.newOffers).toBe(3);
    expect((await offersOf(user)).map((o: { externalId: string }) => o.externalId).sort()).toEqual(['anonyme', 'ft', 'nantes']);
});

test('une source en panne est signalée, les autres continuent', async () => {
    const user = await newUser();
    const alert = await newAlert(user);
    const report = await collectOffers(alert, [broken('France Travail'), source('Adzuna', offer('1'))]);
    expect(report.sources).toEqual([
        { source: 'France Travail', found: 0, error: 'Le site ne répond pas' }, { source: 'Adzuna', found: 1, error: null }
    ]);
    const [saved] = (await user.get('job-alerts')).body.jobAlerts;
    expect(saved.lastReport).toMatchObject({ newOffers: 1, sources: report.sources });
    expect(saved.lastCheck).not.toBeNull();
});

test('un contrat différent de celui demandé est écarté, un contrat inconnu non', async () => {
    const user = await newUser();
    await collectOffers(await newAlert(user, { contract: 'CDI' }), [
        source('Adzuna', offer('cdi'), offer('cdd', { contract: 'CDD' }), offer('inconnu', { contract: null }))
    ]);
    expect((await offersOf(user)).map((o: { externalId: string }) => o.externalId).sort()).toEqual(['cdi', 'inconnu']);
});

test('une offre supprimée ne revient pas à la collecte suivante', async () => {
    const user = await newUser();
    const [alert, site] = [await newAlert(user), source('Adzuna', offer('1'))];
    await collectOffers(alert, [site]);
    await user.del(`job-offers/${(await offersOf(user))[0].id}`);
    expect((await collectOffers(alert, [site])).newOffers).toBe(0);
    expect(await offersOf(user)).toEqual([]);
    expect((await user.get('job-offers/stats')).body.stats.total).toBe(0);
});

test('écarter une offre s’annule, et jamais celle d’un autre compte', async () => {
    const [user, other] = [await newUser(), await newUser()];
    await collectOffers(await newAlert(user), [source('Adzuna', offer('1'))]);
    const [{ id }] = await offersOf(user);
    await user.put(`job-offers/${id}/status`, { isDismissed: true });
    expect(await offersOf(user)).toEqual([]);
    expect((await other.put(`job-offers/${id}/status`, { isDismissed: false })).status).toBe(404);
    await user.put(`job-offers/${id}/status`, { isDismissed: false });
    expect(await offersOf(user)).toHaveLength(1);
});

test('le ménage retire les annonces disparues depuis un mois, jamais celles d’une candidature', async () => {
    const user = await newUser();
    const alert = await newAlert(user);
    await collectOffers(alert, [source('Adzuna', offer('disparue'), offer('suivie'), offer('en-ligne'))]);
    const followed = (await offersOf(user)).find((o: { externalId: string }) => o.externalId === 'suivie');
    await user.put(`job-offers/${followed.id}/status`, { isSaved: true });
    await prisma.$executeRaw`UPDATE "JobOffer" SET "updatedAt" = now() - interval '40 days' WHERE "userId" = ${user.id}`;

    await collectOffers(alert, [source('Adzuna', offer('en-ligne'))]);
    expect((await offersOf(user)).map((o: { externalId: string }) => o.externalId).sort()).toEqual(['en-ligne', 'suivie']);
});

test('les alertes suivent leur fréquence, et une panne est retentée', async () => {
    const user = await newUser();
    const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
    const make = async (title: string, frequency: string, lastCheck: Date | null, active = true) => {
        const { id } = await newAlert(user, { title, frequency });
        await prisma.jobAlert.update({ where: { id }, data: { lastCheck, active } });
    };
    await make('jamais', 'daily', null);
    await make('hier', 'daily', hoursAgo(24));
    await make('récente', 'daily', hoursAgo(5));
    await make('hebdo récente', 'weekly', hoursAgo(48));
    await make('hebdo due', 'weekly', hoursAgo(168));
    await make('inactive', 'daily', null, false);

    const asked: string[] = [];
    const spy = (inner: Source): Source => ({
        name: 'Espion',
        search: async (alert) => {
            const { title, userId } = alert as unknown as { title: string; userId: string };
            if (userId === user.id) asked.push(title);
            return inner.search(alert);
        }
    });
    const due = ['hebdo due', 'hier', 'jamais'];
    await collectDueAlerts([spy(broken('X'))]);
    expect(asked.splice(0).sort()).toEqual(due);
    await collectDueAlerts([spy(source('X'))]);
    expect(asked.splice(0).sort()).toEqual(due);
    await collectDueAlerts([spy(source('X'))]);
    expect(asked).toEqual([]);
});

test('sans source configurée, le rapport le dit et rien n’est marqué comme vérifié', async () => {
    const user = await newUser();
    const alert = await newAlert(user);
    expect((await collectOffers(alert, [])).sources).toEqual([]);
    expect((await user.get('job-alerts')).body.jobAlerts[0].lastCheck).toBeNull();
});

test('une erreur imprévue d’une source ne coupe pas la collecte', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = await newUser();
    const report = await collectOffers(await newAlert(user), [
        { name: 'Cassée', search: async () => { throw new TypeError('x is undefined'); } }, source('Adzuna', offer('1'))
    ]);
    expect(report.sources[0].error).toBe("La réponse du site n'a pas pu être lue");
    expect(report.newOffers).toBe(1);
    log.mockRestore();
});

test('la recherche par texte filtre les offres et les alertes', async () => {
    const user = await newUser();
    await collectOffers(await newAlert(user), [source('Adzuna', offer('1', { company: 'Doctolib' }), offer('2'))]);
    await newAlert(user, { title: 'Vue', location: 'Nantes', keywords: ['vue'] });
    expect((await user.get('job-offers?search=doctolib')).body.count).toBe(1);
    expect((await user.get('job-alerts?search=nantes')).body.count).toBe(1);
});

test('garder une offre déjà saisie à la main la rattache, sans jamais supprimer la candidature', async () => {
    const user = await newUser();
    const { id } = (await user.post('applications', {
        title: 'Dév', company: 'Alan', type: 'emploi', step: 'preparing', jobUrl: 'https://exemple.test/1'
    })).body.application;
    await collectOffers(await newAlert(user), [source('Adzuna', offer('1'))]);
    const [saved] = await offersOf(user);

    await user.put(`job-offers/${saved.id}/status`, { isSaved: true });
    expect((await user.get('applications')).body.applications.map((a: { id: string }) => a.id)).toEqual([id]);
    expect((await user.put(`job-offers/${saved.id}/status`, { isSaved: false })).body.offer.isSaved).toBe(false);
    expect((await user.get(`applications/${id}`)).body.application.step).toBe('preparing');
});
