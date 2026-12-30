import type { FormEvent } from 'react';
import { API_URL } from '../api/client';
import { useApplications, useChange, useDocuments } from '../api/queries';
import type { GeneratedDocument } from '../api/types';
import { dayOf, fullDate } from '../domain/days';
import { isOngoing } from '../domain/thread';
import Button from '../ui/Button';
import ConfirmButton from '../ui/ConfirmButton';
import Field from '../ui/Field';
import Loaded from '../ui/Loaded';
import Section from '../ui/Section';
import { readForm } from '../ui/form';
import { linkClass } from '../ui/link';

const Status = ({ change }: { change: ReturnType<typeof useChange> }) => (
  <>
    <span role="status">{change.isPending && 'Création en cours…'}{change.isSuccess && 'Document créé.'}</span>
    {change.isError && <p role="alert" className="basis-full">{change.error.message}</p>}
  </>
);

const CvForm = () => {
  const change = useChange('documents');
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { template, color } = readForm(event.currentTarget);
    change.mutate({ method: 'post', path: 'documents/cv', body: { templateId: template, options: { color, style: template } } });
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-x-6 gap-y-3 border-t border-line pt-4">
      <Field label="Modèle" name="template" as="select">
        <option value="modern">Moderne</option><option value="elegant">Élégant</option>
        <option value="creative">Créatif</option><option value="executive">Exécutif</option>
      </Field>
      <Field label="Couleur" name="color" as="select">
        <option value="blue">Bleu</option><option value="green">Vert</option><option value="red">Rouge</option><option value="purple">Violet</option>
        <option value="orange">Orange</option><option value="teal">Sarcelle</option><option value="navy">Marine</option><option value="indigo">Indigo</option>
      </Field>
      <Button type="submit" disabled={change.isPending}>Créer le CV</Button>
      <Status change={change} />
    </form>
  );
};

const LetterForm = () => {
  const change = useChange('documents');
  return (
    <Loaded query={useApplications()}>
      {(all) => {
        const ongoing = all.filter(isOngoing);
        if (ongoing.length === 0) return <p className="border-t border-line pt-4 text-soft">Ajoutez d'abord une candidature : la lettre s'adresse à une entreprise.</p>;
        const submit = (event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const { title, company, location } = ongoing.find(({ id }) => id === readForm(event.currentTarget).application)!;
          // Sans l'ancienne IA : elle enverrait le profil à un tiers sans le dire. Remplacée au palier 2.
          change.mutate({ method: 'post', path: 'documents/cover-letter', body: { jobOffer: { title, company, location: location ?? '' }, options: { useAI: false } } });
        };
        return (
          <form onSubmit={submit} className="flex flex-wrap items-end gap-x-6 gap-y-3 border-t border-line pt-4">
            <Field label="Candidature" name="application" as="select" className="min-w-0 max-w-full">
              {ongoing.map(({ id, company, title }) => <option key={id} value={id}>{company}, {title}</option>)}
            </Field>
            <Button type="submit" disabled={change.isPending}>Créer la lettre</Button>
            <Status change={change} />
          </form>
        );
      }}
    </Loaded>
  );
};

const Row = ({ document }: { document: GeneratedDocument }) => {
  const change = useChange('documents');
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line py-3">
      <span className="min-w-0 flex-1 basis-56">
        <a href={`${API_URL}/documents/download/${document.id}`} download={document.filename} className={linkClass}>
          {document.type === 'cv' ? 'CV' : 'Lettre'} du {fullDate(dayOf(document.createdAt))}
        </a>
        <span className="block truncate text-sm text-soft">{document.filename}</span>
      </span>
      <ConfirmButton label="Supprimer" question="Supprimer ce document ?" disabled={change.isPending} onConfirm={() => change.mutate({ method: 'del', path: `documents/${document.id}` })} />
      {change.isError && <p role="alert" className="basis-full">{change.error.message}</p>}
    </li>
  );
};

const DocumentsPage = () => (
  <>
    <Section title="Nouveau CV"><CvForm /></Section>
    <Section title="Nouvelle lettre"><LetterForm /></Section>
    <Section title="Vos documents">
      <Loaded query={useDocuments()}>
        {(documents) => (documents.length > 0
          ? <ul className="border-b border-line">{documents.map((document) => <Row key={document.id} document={document} />)}</ul>
          : <p className="border-t border-line pt-4 text-soft">Aucun document pour l'instant.</p>)}
      </Loaded>
    </Section>
  </>
);

export default DocumentsPage;
