import { fetchJson, SourceError } from './source.ts';
import { words } from './words.ts';

// Traduit un lieu écrit librement en codes officiels, avec le service public geo.api.gouv.fr.

export type Place = { commune: string } | { department: string } | { region: string } | null;

const API = 'https://geo.api.gouv.fr';
const known = new Map<string, Place>();

const same = (a: string, b: string) => words(a).join(' ') === words(b).join(' ');

const lookUp = async (location: string): Promise<Place> => {
    const get = (path: string, params: Record<string, string>) =>
        fetchJson(`${API}/${path}?${new URLSearchParams({ limit: '1', ...params })}`).catch(() => {
            throw new SourceError('Le service public qui reconnaît les lieux ne répond pas');
        });
    // Paris n'a qu'une commune ; France Travail la cherche par son département.
    const commune = ({ code, codeDepartement }: { code: string; codeDepartement: string }): Place =>
        codeDepartement === '75' ? { department: '75' } : { commune: code };

    const postcode = location.match(/\b\d{5}\b/)?.[0];
    if (postcode) {
        const [found] = await get('communes', { codePostal: postcode, fields: 'code,codeDepartement' });
        if (found) return commune(found);
    }
    // « Lyon 3e », « Lyon (69) » ou « Lyon, France » désignent Lyon.
    const name = location.replace(/\(.*?\)|,.*$|\b\d+(er|e|ème|eme)?\b/gi, ' ').trim();
    if (name) {
        const [[region], [department], [city]] = await Promise.all([
            get('regions', { nom: name }),
            get('departements', { nom: name }),
            get('communes', { nom: name, boost: 'population', fields: 'nom,code,codeDepartement,population' })
        ]);
        if (region && same(region.nom, name)) return { region: region.code };
        const isCity = city && same(city.nom, name);
        // « Vienne » ou « Paris » : une grande ville passe avant le département du même nom.
        if (department && same(department.nom, name) && !(isCity && city.population > 20_000)) return { department: department.code };
        if (isCity) return commune(city);
    }
    throw new SourceError(`Lieu non reconnu : « ${location} »`);
};

export const findPlace = async (location: string | null): Promise<Place> => {
    if (!location?.trim() || same(location, 'France')) return null;
    const key = words(location).join(' ');
    if (known.has(key)) return known.get(key)!;
    const place = await lookUp(location);
    if (known.size >= 1000) known.clear();
    known.set(key, place);
    return place;
};
