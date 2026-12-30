import { findPlace } from './places.ts';
import { fetchJson, keywordsOf, PAGE_SIZE, RADIUS_KM, readOffer, SourceError, type Search, type Source } from './source.ts';

// Documentation : https://francetravail.io/produits-partages/catalogue/offres-emploi/documentation
const TOKEN_URL = 'https://authentification-partenaire.francetravail.io/connexion/oauth2/access_token?realm=/partenaire';
const SEARCH_URL = 'https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search';

const TYPE_CODES: Record<string, string> = { CDI: 'CDI', CDD: 'CDD', Freelance: 'LIB' };
const TYPE_NAMES: Record<string, string> = { CDI: 'CDI', CDD: 'CDD', MIS: 'Intérim', LIB: 'Freelance' };

export const franceTravail = (clientId: string, clientSecret: string): Source => {
    let token: { value: string; expiresAt: number } | null = null;

    const getToken = async () => {
        if (token && Date.now() < token.expiresAt) return token.value;
        const body = await fetchJson(TOKEN_URL, {
            method: 'POST',
            body: new URLSearchParams({
                grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret,
                scope: 'api_offresdemploiv2 o2dsoffre'
            })
        }).catch((error) => {
            // Des identifiants faux donnent ici une erreur 400.
            throw /\(400\)/.test(error.message) ? new SourceError('Le site refuse les identifiants') : error;
        });
        if (!body?.access_token) throw new SourceError('Le site refuse les identifiants');
        token = { value: body.access_token, expiresAt: Date.now() + (Number(body.expires_in) || 0) * 1000 - 60_000 };
        return token.value;
    };

    return {
        name: 'France Travail',
        async search(search: Search) {
            const place = await findPlace(search.location);
            const params = new URLSearchParams({
                // Tous les mots-clés sont exigés. Seuls certains caractères sont acceptés.
                motsCles: keywordsOf(search)
                    .map((word) => word.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-zA-Z0-9 @#$%^&+./"-]/g, ' ').trim())
                    .filter((word) => word.length >= 2).join(','),
                range: `0-${PAGE_SIZE - 1}`,
                sort: '1' // Les plus récentes d'abord
            });
            if (place && 'commune' in place) {
                params.set('commune', place.commune);
                params.set('distance', String(RADIUS_KM));
            }
            if (place && 'department' in place) params.set('departement', place.department);
            if (place && 'region' in place) params.set('region', place.region);
            if (search.contract && TYPE_CODES[search.contract]) params.set('typeContrat', TYPE_CODES[search.contract]);

            const headers = { Authorization: `Bearer ${await getToken()}`, Accept: 'application/json' };
            const body = await fetchJson(`${SEARCH_URL}?${params}`, { headers }).catch((error) => {
                token = null; // Peut-être révoqué : la prochaine recherche en demandera un autre.
                throw error;
            });
            return (body?.resultats ?? []).flatMap((job: any) => readOffer({
                externalId: job.id && `francetravail_${job.id}`,
                title: job.intitule,
                company: job.entreprise?.nom,
                location: job.lieuTravail?.libelle,
                salary: job.salaire?.libelle ?? job.salaire?.commentaire,
                contract: job.alternance ? 'Alternance' : TYPE_NAMES[job.typeContrat] ?? job.typeContratLibelle,
                description: job.description,
                url: job.origineOffre?.urlOrigine ?? `https://candidat.francetravail.fr/offres/recherche/detail/${job.id}`,
                publishedAt: job.dateCreation
            }));
        }
    };
};
