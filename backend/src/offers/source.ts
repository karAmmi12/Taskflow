// Une source d'offres : Adzuna, France Travail, ou des offres en mémoire pour les tests et la démo.
//
// Un adapter traduit la recherche dans le langage du site, puis la réponse en offres
// normalisées. S'il ne peut pas répondre, il lève SourceError : une liste vide veut
// toujours dire « aucune offre », jamais « panne ».

export type Search = {
    keywords: string[];
    location: string | null;
    contract: string | null;
};

export type Offer = {
    externalId: string;
    title: string;
    company: string | null;
    location: string | null;
    salary: string | null;
    contract: string | null;
    description: string | null;
    url: string;
    publishedAt: Date;
};

export type Source = {
    name: string;
    search(search: Search): Promise<Offer[]>;
};

// Le message est montré à l'utilisateur : ni adresse complète, ni identifiant, ni réponse brute.
export class SourceError extends Error {}

export const RADIUS_KM = 20;
export const PAGE_SIZE = 50;

// Appelle un site et lit sa réponse JSON. Renvoie null pour une réponse vide.
export const fetchJson = async (url: string | URL, init: RequestInit = {}): Promise<any> => {
    let response: Response;
    try {
        response = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
    } catch {
        throw new SourceError('Le site ne répond pas');
    }
    if (response.status === 204) return null;
    if ([401, 403, 410].includes(response.status)) throw new SourceError('Le site refuse les identifiants');
    if (response.status === 429) throw new SourceError("Trop de recherches, la limite du site est atteinte");
    if (!response.ok) throw new SourceError(`Le site a répondu par une erreur (${response.status})`);
    try {
        return await response.json();
    } catch {
        throw new SourceError('La réponse du site est illisible');
    }
};

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

// Écarte une annonce inutilisable : sans identifiant, titre, lien web ou date.
export const readOffer = (raw: Record<keyof Offer, unknown>): Offer[] => {
    const [externalId, title, url] = [text(raw.externalId), text(raw.title), text(raw.url)];
    const publishedAt = new Date(String(raw.publishedAt));
    if (!externalId || !title || !url || !/^https?:\/\//i.test(url) || Number.isNaN(publishedAt.getTime())) return [];
    return [{
        externalId, title, url, publishedAt,
        company: text(raw.company),
        location: text(raw.location),
        salary: text(raw.salary),
        contract: isInternship(title) ? 'Stage' : text(raw.contract),
        description: text(raw.description)
    }];
};

export const isInternship = (value: string | null) => /\b(stage|stagiaire|intern|internship)\b/i.test(value ?? '');

// Certains choix de l'alerte ne sont pas des contrats pour les sites : ils se cherchent comme des mots.
const AS_KEYWORD: Record<string, string> = { Stage: 'stage', Alternance: 'alternance', 'Télétravail': 'télétravail' };
export const keywordsOf = ({ keywords, contract }: Search) => {
    const extra = contract ? AS_KEYWORD[contract] : undefined;
    return extra && !keywords.some((word) => word.toLowerCase() === extra) ? [...keywords, extra] : keywords;
};
