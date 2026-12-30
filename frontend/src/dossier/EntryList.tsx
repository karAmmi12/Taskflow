import Button from '../ui/Button';
import Field from '../ui/Field';

export type Entry = Record<string, string>;
type Column = { name: string; label: string; required?: boolean; long?: boolean; options?: string[] };
type Props = { legend: string; add: string; columns: Column[]; entries: Entry[]; onChange: (entries: Entry[]) => void };

// Une liste d'éléments du profil : expériences, formations, langues.
const EntryList = ({ legend, add, columns, entries, onChange }: Props) => (
  <fieldset className="mt-12">
    <legend className="text-xl font-bold tracking-tight sm:text-2xl">{legend}</legend>
    {entries.map((entry, index) => (
      <div key={index} className="mt-4 grid gap-x-6 gap-y-4 border-t border-line pt-4 sm:grid-cols-2">
        {columns.map(({ name, label, required, long, options }) => {
          const shared = {
            label, required, value: entry[name] ?? '',
            onChange: (event: { target: { value: string } }) =>
              onChange(entries.map((item, at) => (at === index ? { ...item, [name]: event.target.value } : item))),
          };
          if (long) return <Field key={name} as="textarea" rows={4} className="sm:col-span-2" {...shared} />;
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

export default EntryList;
