import { fetchJson, keywordsOf, PAGE_SIZE, RADIUS_KM, readOffer, type Search, type Source } from './source.ts';
import { words } from './words.ts';

// Documentation : https://developer.adzuna.com/activedocs
const SEARCH_URL = 'https://api.adzuna.com/v1/api/jobs/fr/search/1';

const CONTRACTS: Record<string, string> = { permanent: 'CDI', contract: 'CDD' };

const euros = (value: number) => `${Math.round(value).toLocaleString('fr-FR')} €`;
const salaryOf = (job: any) => {
    const [min, max] = [Number(job.salary_min), Number(job.salary_max)].map((n) => (n > 0 ? n : null));
    if (!min && !max) return null;
    const range = min && max && min !== max ? `${euros(min)} à ${euros(max)}` : euros((min ?? max)!);
    return String(job.salary_is_predicted) === '1' ? `${range} (estimation d'Adzuna)` : range;
};

export const adzuna = (appId: string, appKey: string): Source => ({
    name: 'Adzuna',
    async search(search: Search) {
        const params = new URLSearchParams({
            app_id: appId, app_key: appKey,
            what_and: [...keywordsOf(search), ...(search.contract === 'Freelance' ? ['freelance'] : [])].join(' '),
            results_per_page: String(PAGE_SIZE),
            sort_by: 'date'
        });
        if (search.location && words(search.location).join(' ') !== 'france') {
            params.set('where', search.location);
            params.set('distance', String(RADIUS_KM));
        }
        const body = await fetchJson(`${SEARCH_URL}?${params}`);
        return (body?.results ?? []).flatMap((job: any) => readOffer({
            externalId: job.id && `adzuna_${job.id}`,
            title: job.title,
            company: job.company?.display_name,
            location: job.location?.display_name,
            salary: salaryOf(job),
            contract: CONTRACTS[job.contract_type],
            description: job.description, // Limitée à 500 caractères par Adzuna
            url: job.redirect_url,
            publishedAt: job.created
        }));
    }
});
