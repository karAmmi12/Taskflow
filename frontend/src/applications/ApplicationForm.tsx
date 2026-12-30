import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApplications, useChange } from '../api/queries';
import type { Application } from '../api/types';
import { today, toIsoDate } from '../domain/days';
import { isBeforeSending, STEPS, type Step } from '../domain/steps';
import Button from '../ui/Button';
import Field from '../ui/Field';
import Loaded from '../ui/Loaded';
import Page from '../ui/Page';
import { readForm } from '../ui/form';

const Form = ({ application }: { application?: Application }) => {
  const navigate = useNavigate();
  const change = useChange<{ application: Application }>('applications');
  const [step, setStep] = useState<Step>('sent');
  const wide = 'sm:col-span-2';

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    change.mutate(
      { method: application ? 'put' : 'post', path: `applications${application ? `/${application.id}` : ''}`, body: readForm(event.currentTarget) },
      { onSuccess: (data) => navigate(`/candidatures/${data.application.id}`, { replace: true }) },
    );
  };

  return (
    <form onSubmit={submit} className="mt-8 grid max-w-3xl gap-x-6 gap-y-5 sm:grid-cols-2">
      <Field label="Poste" name="title" required defaultValue={application?.title} />
      <Field label="Entreprise" name="company" required defaultValue={application?.company} />
      <Field label="Type" name="type" as="select" defaultValue={application?.type ?? 'emploi'}>
        <option value="emploi">Emploi</option>
        <option value="stage">Stage ou alternance</option>
      </Field>
      {!application && (
        <Field label="Étape" name="step" as="select" value={step} onChange={(event) => setStep(event.target.value as Step)}>
          {STEPS.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
        </Field>
      )}
      {!application && !isBeforeSending(step) && (
        <Field
          label="Date d'envoi" name="sentOn" type="date" className={wide} max={toIsoDate(today())}
          defaultValue={toIsoDate(today())} hint="Laissez vide si vous ne la connaissez plus."
        />
      )}
      <Field optional label="Lieu" name="location" defaultValue={application?.location ?? ''} />
      <Field optional label="Salaire" name="salary" defaultValue={application?.salary ?? ''} />
      <Field optional label="Lien de l'annonce" name="jobUrl" type="url" className={wide} defaultValue={application?.jobUrl ?? ''} />
      <Field optional label="Texte de l'annonce" name="description" as="textarea" rows={8} className={wide} defaultValue={application?.description ?? ''} />
      <Field optional label="Contact" name="contactName" defaultValue={application?.contactName ?? ''} />
      <Field optional label="E-mail du contact" name="contactEmail" type="email" defaultValue={application?.contactEmail ?? ''} />
      <Field optional label="Téléphone du contact" name="contactPhone" type="tel" defaultValue={application?.contactPhone ?? ''} />
      <Field optional label="Notes" name="notes" as="textarea" className={wide} defaultValue={application?.notes ?? ''} />
      {change.isError && <p role="alert" className={wide}>Rien n'a été enregistré. {change.error.message}</p>}
      <div className={`flex gap-6 ${wide}`}>
        <Button type="submit" disabled={change.isPending}>{application ? 'Enregistrer' : 'Ajouter la candidature'}</Button>
        <Button quiet onClick={() => navigate(application ? `/candidatures/${application.id}` : '/candidatures')}>Abandonner</Button>
      </div>
    </form>
  );
};

export const NewApplication = () => <Page title="Nouvelle candidature"><Form /></Page>;

export const EditApplication = () => {
  const { id } = useParams();
  return (
    <Page title="Modifier la candidature">
      <Loaded query={useApplications()}>
        {(all) => {
          const application = all.find((item) => item.id === id);
          return application ? <Form application={application} /> : <p className="mt-8">Cette candidature n'existe plus.</p>;
        }}
      </Loaded>
    </Page>
  );
};
