import type { FormEvent } from 'react';
import { useChange } from '../api/queries';
import type { Alert } from '../api/types';
import Button from '../ui/Button';
import Field from '../ui/Field';
import { readForm, splitList } from '../ui/form';

const CONTRACTS = ['CDI', 'CDD', 'Stage', 'Alternance', 'Freelance', 'Télétravail'];

const AlertForm = ({ alert, onDone }: { alert?: Alert; onDone: () => void }) => {
  const change = useChange('alerts');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { keywords, ...rest } = readForm(event.currentTarget);
    change.mutate(
      { method: alert ? 'put' : 'post', path: `job-alerts${alert ? `/${alert.id}` : ''}`, body: { ...rest, keywords: splitList(keywords) } },
      { onSuccess: onDone },
    );
  };

  return (
    <form onSubmit={submit} className="mt-4 grid max-w-3xl items-start gap-x-6 gap-y-5 pb-2 sm:grid-cols-2">
      <Field label="Nom de l'alerte" name="title" required defaultValue={alert?.title} />
      <Field label="Mots-clés" name="keywords" required defaultValue={alert?.keywords.join(', ')} hint="Séparés par des virgules. Une offre doit tous les contenir." />
      <Field optional label="Lieu" name="location" defaultValue={alert?.location ?? ''} hint="Ville, code postal, département ou région." />
      <Field label="Contrat" name="contract" as="select" defaultValue={alert?.contract ?? ''}>
        <option value="">Tous</option>
        {CONTRACTS.map((contract) => <option key={contract}>{contract}</option>)}
      </Field>
      <Field label="Entreprise préférée" name="company" defaultValue={alert?.company ?? ''} hint="Ses offres passent devant, les autres restent." />
      <Field label="Fréquence" name="frequency" as="select" defaultValue={alert?.frequency ?? 'daily'}>
        <option value="daily">Chaque jour</option>
        <option value="weekly">Chaque semaine</option>
      </Field>
      {change.isError && <p role="alert" className="sm:col-span-2">Rien n'a été enregistré. {change.error.message}</p>}
      <div className="flex gap-6 sm:col-span-2">
        <Button type="submit" disabled={change.isPending}>{alert ? 'Enregistrer' : "Créer l'alerte"}</Button>
        <Button quiet onClick={onDone}>Abandonner</Button>
      </div>
    </form>
  );
};

export default AlertForm;
