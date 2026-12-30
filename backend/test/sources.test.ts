import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { adzuna } from '../src/offers/adzuna.ts';
import { franceTravail } from '../src/offers/franceTravail.ts';
import { scoreOffer } from '../src/offers/score.ts';
import type { Offer } from '../src/offers/source.ts';

// Faux sites, aux formats des définitions officielles. Aucun appel réseau.
type Call = { url: URL; init?: RequestInit };
let calls: Call[];
let routes: Record<string, () => Response>;
const json = (body: unknown, status = 200) => () => Response.json(body, { status });

beforeEach(() => {
    calls = [];
    routes = {
        '/connexion/oauth2/access_token': json({ access_token: 'jeton', expires_in: 1499 }),
        '/regions': json([]), '/departements': json([]), '/communes': json([])
    };
    vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
        const url = new URL(input);
        calls.push({ url, init });
        const route = routes[url.pathname];
        if (!route) throw new TypeError(`fetch failed ${url}`);
        return route();
    });
});
afterEach(() => vi.unstubAllGlobals());

const FT = '/partenaire/offresdemploi/v2/offres/search';
const ADZUNA = '/v1/api/jobs/fr/search/1';
const search = { keywords: ['développeur', 'react'], location: null, contract: null };
const query = (path: string) => calls.find(({ url }) => url.pathname === path)!.url.searchParams;

test('France Travail : la recherche et la réponse sont traduites', async () => {
    routes['/communes'] = json([{ nom: 'Lyon', code: '69123', codeDepartement: '69', population: 519127 }]);
    routes[FT] = json({ resultats: [
        { id: '1', intitule: 'Dev React (H/F)', entreprise: { nom: 'Alan' }, lieuTravail: { libelle: '69 - LYON 03' }, typeContrat: 'MIS',
            typeContratLibelle: 'Intérim - 3 mois', salaire: { libelle: 'Annuel de 40000 Euros' }, description: 'Texte', dateCreation: '2026-12-29T08:15:42Z' },
        { id: '2', intitule: 'Développeur', typeContrat: 'CDD', alternance: true, dateCreation: '2026-12-29T08:15:42Z',
            origineOffre: { urlOrigine: 'https://partenaire.test/2' } },
        { id: '3', intitule: 'Saisonnier', typeContrat: 'SAI', typeContratLibelle: 'Contrat travail saisonnier', dateCreation: '2026-12-29T08:15:42Z' },
        { id: '4', intitule: 'Sans date' },
        { id: '5', intitule: 'Lien piégé', dateCreation: '2026-12-29T08:15:42Z', origineOffre: { urlOrigine: 'javascript:alert(1)' } }
    ] }, 206);

    const offers = await franceTravail('id', 'secret').search({ ...search, location: 'Lyon 3e', contract: 'CDI' });
    expect(Object.fromEntries(query(FT))).toEqual({
        motsCles: 'developpeur,react', range: '0-49', sort: '1', commune: '69123', distance: '20', typeContrat: 'CDI'
    });
    expect(offers.map(({ externalId, company, contract, url }) => [externalId, company, contract, url])).toEqual([
        ['francetravail_1', 'Alan', 'Intérim', 'https://candidat.francetravail.fr/offres/recherche/detail/1'],
        ['francetravail_2', null, 'Alternance', 'https://partenaire.test/2'],
        ['francetravail_3', null, 'Contrat travail saisonnier', 'https://candidat.francetravail.fr/offres/recherche/detail/3']
    ]);
});

test('France Travail : ville, département, région ou lieu inconnu', async () => {
    const source = franceTravail('id', 'secret');
    routes[FT] = () => new Response(null, { status: 204 });
    const place = async (location: string) => {
        calls = [];
        await source.search({ ...search, location });
        const { commune, departement, region } = Object.fromEntries(query(FT));
        return { commune, departement, region };
    };
    routes['/communes'] = json([{ nom: 'Paris', code: '75056', codeDepartement: '75', population: 2103778 }]);
    expect(await place('Paris')).toEqual({ departement: '75' });
    expect(await place('75011')).toEqual({ departement: '75' });
    expect(await place('France')).toEqual({});

    routes['/communes'] = json([{ nom: 'Vienne', code: '38544', codeDepartement: '38', population: 31778 }]);
    routes['/departements'] = json([{ nom: 'Vienne', code: '86' }]);
    expect(await place('Vienne')).toEqual({ commune: '38544' });

    routes['/regions'] = json([{ nom: 'Île-de-France', code: '11' }]);
    expect(await place('ile de france')).toEqual({ region: '11' });

    calls = [];
    await expect(source.search({ ...search, location: 'Atlantide' })).rejects.toThrow('Lieu non reconnu : « Atlantide »');
    expect(calls.some(({ url }) => url.pathname === FT)).toBe(false);
});

test('Adzuna : la recherche et la réponse sont traduites', async () => {
    const job = { title: 'Dev', redirect_url: 'https://adzuna.test/1', created: '2026-12-29T08:15:42Z' };
    routes[ADZUNA] = json({ results: [
        { ...job, id: 1, company: { display_name: 'Alan' }, location: { display_name: 'Lyon, Rhône' }, contract_type: 'permanent', salary_min: 40000, salary_max: 45000, salary_is_predicted: '1' },
        { ...job, id: 2, title: 'Stage React', contract_type: 'contract', salary_min: 30000, salary_max: 30000, salary_is_predicted: '0' }
    ] });
    const offers = await adzuna('id', 'cle').search({ ...search, location: 'Lyon', contract: 'Stage' });
    expect(Object.fromEntries(query(ADZUNA))).toEqual({
        app_id: 'id', app_key: 'cle', what_and: 'développeur react stage', results_per_page: '50', sort_by: 'date', where: 'Lyon', distance: '20'
    });
    expect(offers.map(({ contract }) => contract)).toEqual(['CDI', 'Stage']);
    expect(offers[0].salary!.replace(/\s/g, ' ')).toBe("40 000 € à 45 000 € (estimation d'Adzuna)");
    expect(offers[1].salary!.replace(/\s/g, ' ')).toBe('30 000 €');
});

test.each([
    [401, 'refuse les identifiants'], [410, 'refuse les identifiants'], [429, 'limite du site'], [500, 'erreur (500)']
])('une réponse %i est une panne, pas une liste vide, et ne révèle rien', async (status, message) => {
    routes[ADZUNA] = json({ detail: 'cle-tres-secrete' }, status);
    const error = await adzuna('id', 'cle-tres-secrete').search(search).catch((e) => e);
    expect(error.message).toContain(message);
    expect(JSON.stringify([error.message, error.stack, error.cause])).not.toContain('cle-tres-secrete');
});

test('une coupure réseau ou un jeton refusé est aussi une panne', async () => {
    await expect(adzuna('id', 'cle').search(search)).rejects.toThrow('Le site ne répond pas');
    routes['/connexion/oauth2/access_token'] = json({ error: 'invalid_client' }, 400);
    await expect(franceTravail('id', 'secret').search(search)).rejects.toThrow('Le site refuse les identifiants');
});

test('la note va de 0 à 100 et ignore ce que l’offre ne dit pas', () => {
    const offer: Offer = {
        externalId: '1', title: 'Développeur React', company: 'Alan', location: '69 - LYON 03', salary: null, contract: 'CDI',
        description: 'JavaScript', url: 'https://x.test', publishedAt: new Date()
    };
    const alert = { keywords: ['developpeur', 'React'], location: 'Lyon', contract: 'CDI', company: 'alan' };
    expect(scoreOffer(alert, offer)).toBe(100);
    expect(scoreOffer(alert, { ...offer, company: null, contract: null, location: null })).toBe(100);
    expect(scoreOffer(alert, { ...offer, contract: 'CDD' })).toBe(90);
    expect(scoreOffer({ ...alert, keywords: ['java'] }, offer)).toBe(50);
    const old = { ...offer, title: 'Boulanger', description: null, company: 'X', contract: 'CDD', location: null, publishedAt: new Date(0) };
    expect(scoreOffer(alert, old)).toBe(0);
});
