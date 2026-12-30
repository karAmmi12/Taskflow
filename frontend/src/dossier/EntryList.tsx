import type { Entry } from '../api/types';
import Button from '../ui/Button';
import Field from '../ui/Field';

type Column = { name: string; label: string; required?: boolean; long?: boolean; hint?: string; options?: string[] };
export type EntryKind = 'experiences' | 'education' | 'languages';
type Props = { kind: EntryKind; entries: Entry[]; onChange: (entries: Entry[]) => void };

const KINDS: Record<EntryKind, { legend: string; add: string; columns: Column[] }> = {
  experiences: {
    legend: 'Expériences', add: 'Ajouter une expérience',
    columns: [
      { name: 'title', label: 'Poste', required: true }, { name: 'company', label: 'Entreprise', required: true },
      { name: 'startDate', label: 'Début' }, { name: 'endDate', label: 'Fin' },
      { name: 'description', label: 'Missions', long: true, hint: 'Une ligne commençant par un tiret devient une puce.' },
    ],
  },
  education: {
    legend: 'Formations', add: 'Ajouter une formation',
    columns: [
      { name: 'degree', label: 'Diplôme', required: true }, { name: 'institution', label: 'Établissement', required: true },
      { name: 'year', label: 'Année' }, { name: 'description', label: 'Mention ou spécialité' },
    ],
  },
  languages: {
    legend: 'Langues', add: 'Ajouter une langue',
    columns: [
      { name: 'language', label: 'Langue', required: true },
      { name: 'level', label: 'Niveau', options: ['Débutant', 'Intermédiaire', 'Avancé', 'Bilingue', 'Natif'] },
      { name: 'comment', label: 'Précision' },
    ],
  },
};

// Une liste d'éléments du profil ou d'un CV.
const EntryList = ({ kind, entries, onChange }: Props) => {
  const { legend, add, columns } = KINDS[kind];
  return (
    <fieldset className="mt-12">
      <legend className="text-xl font-bold tracking-tight sm:text-2xl">{legend}</legend>
      {entries.map((entry, index) => (
        <div key={index} className="mt-4 grid gap-x-6 gap-y-4 border-t border-line pt-4 sm:grid-cols-2">
          {columns.map(({ name, label, required, long, hint, options }) => {
            const shared = {
              label, required, hint, value: entry[name] ?? '',
              onChange: (event: { target: { value: string } }) =>
                onChange(entries.map((item, at) => (at === index ? { ...item, [name]: event.target.value } : item))),
            };
            if (long) return <Field key={name} as="textarea" rows={7} className="sm:col-span-2" {...shared} />;
            if (!options) return <Field key={name} {...shared} />;
            // Une ancienne valeur hors liste reste proposée plutôt que perdue.
            const values = [...new Set(['', ...options, shared.value])];
            return <Field key={name} as="select" {...shared}>{values.map((value) => <option key={value} value={value}>{value || 'Non précisé'}</option>)}</Field>;
          })}
          <div className="sm:col-span-2">
            <Button quiet aria-label={`Retirer : ${entry[columns[0].name] || legend}`} onClick={() => onChange(entries.filter((_, at) => at !== index))}>Retirer</Button>
          </div>
        </div>
      ))}
      <Button className="mt-4" onClick={() => onChange([...entries, {}])}>{add}</Button>
    </fieldset>
  );
};

export default EntryList;
