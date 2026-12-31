import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { api } from '../api/client';
import { queryClient, useApplications, useDocument } from '../api/queries';
import type { CvContent, CvDocument, LetterContent, LetterDocument, OpenedDocument } from '../api/types';
import Button from '../ui/Button';
import Field from '../ui/Field';
import Loaded from '../ui/Loaded';
import Page from '../ui/Page';
import { splitList } from '../ui/form';
import { linkClass } from '../ui/link';
import EntryList from './EntryList';
import Preview from './Preview';
import { useAutosave } from './useAutosave';
import { usePdf } from './usePdf';

// Un champ de texte du contenu.
const bind = <C extends object>(content: C, set: (change: Partial<C>) => void) => (name: { [K in keyof C]: C[K] extends string ? K : never }[keyof C]) => ({
  value: content[name] as string,
  onChange: (event: { target: { value: string } }) => set({ [name]: event.target.value } as Partial<C>),
});

// Garde la frappe telle quelle : une virgule en cours de saisie ne doit pas disparaître.
const ListField = ({ label, values, onChange }: { label: string; values: string[]; onChange: (values: string[]) => void }) => {
  const [text, setText] = useState(values.join(', '));
  return (
    <Field
      label={label} hint="À séparer par des virgules." value={text}
      onChange={(event) => { setText(event.target.value); onChange(splitList(event.target.value)); }}
    />
  );
};

const CvFields = ({ content, set }: { content: CvContent; set: (change: Partial<CvContent>) => void }) => {
  const text = bind(content, set);
  return (
    <>
      <Field label="Titre du CV" {...text('headline')} />
      <Field label="Présentation" as="textarea" {...text('summary')} />
      <EntryList kind="experiences" entries={content.experiences} onChange={(experiences) => set({ experiences })} />
      <EntryList kind="education" entries={content.education} onChange={(education) => set({ education })} />
      <EntryList kind="languages" entries={content.languages} onChange={(languages) => set({ languages })} />
      <ListField label="Compétences" values={content.skills.map(({ name }) => name)} onChange={(names) => set({ skills: names.map((name) => ({ name })) })} />
      <ListField label="Centres d'intérêt" values={content.hobbies} onChange={(hobbies) => set({ hobbies })} />
      <Field label="Nom" {...text('name')} />
      <Field label="E-mail" {...text('email')} />
      <Field label="Téléphone" {...text('phone')} />
      <Field label="Adresse" {...text('address')} />
      <Field label="LinkedIn" {...text('linkedin')} />
      <Field label="GitHub" {...text('github')} />
      <Field label="Site web" {...text('website')} />
    </>
  );
};

const LetterFields = ({ content, set }: { content: LetterContent; set: (change: Partial<LetterContent>) => void }) => {
  const text = bind(content, set);
  return (
    <>
      <Field label="Destinataire" as="textarea" rows={2} {...text('company')} />
      <Field label="Lieu et date" {...text('date')} />
      <Field label="Objet" {...text('subject')} />
      <Field label="Texte de la lettre" as="textarea" rows={16} {...text('body')} />
      <Field label="Nom" {...text('name')} />
      <Field label="Adresse" {...text('address')} />
      <Field label="Téléphone" {...text('phone')} />
      <Field label="E-mail" {...text('email')} />
    </>
  );
};

type Draft = CvDocument | LetterDocument;

// L'API reçoit les compétences par leur nom.
const bodyOf = (draft: Draft) => (draft.type === 'cv'
  ? { title: draft.title.trim() || undefined, template: draft.template, content: { ...draft.content, skills: draft.content.skills.map(({ name }) => name) } }
  : { title: draft.title.trim() || undefined, content: draft.content });

const Editor = ({ opened }: { opened: OpenedDocument }) => {
  const [draft, setDraft] = useState<Draft>(opened.document);
  const [html, setHtml] = useState(opened.html);
  const { id } = draft;
  const application = useApplications().data?.find((item) => item.id === draft.applicationId);

  const { flush, error, pending } = useAutosave(
    draft,
    (next) => {
      // Rouvert avant la réponse, le document montre déjà ce texte.
      queryClient.setQueryData(['documents', id], { document: next, html });
      return api.put<OpenedDocument>(`documents/${id}`, bodyOf(next));
    },
    (result) => {
      setHtml(result.html);
      queryClient.setQueryData(['documents', id], result);
      queryClient.invalidateQueries({ queryKey: ['documents'], exact: true });
    },
  );
  const pdf = usePdf();
  // Le PDF part toujours du dernier texte.
  const download = useMutation({
    mutationFn: async () => {
      await flush();
      await pdf.mutateAsync({ id, title: draft.title.trim() || opened.document.title });
    },
  });

  return (
    <Page
      title={draft.title.trim() || opened.document.title}
      intro={application && <Link to={`/candidatures/${application.id}`} className={linkClass}>{application.company}, {application.title}</Link>}
    >
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button disabled={download.isPending} onClick={() => download.mutate()}>{download.isPending ? 'Création du PDF…' : 'Télécharger le PDF'}</Button>
        <a href="#apercu" className={`${linkClass} lg:hidden`}>Voir l'aperçu</a>
        <span role="status" className="text-soft">{!error && (pending ? 'Enregistrement…' : 'Enregistré.')}</span>
        {error && <p role="alert">Vos derniers changements ne sont pas enregistrés. {error.message} <Button quiet onClick={() => flush().catch(() => {})}>Réessayer</Button></p>}
        {pdf.isError && !error && <p role="alert" className="basis-full">{pdf.error.message}</p>}
      </div>
      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="grid content-start gap-5">
          <Field label="Nom du document" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          {draft.type === 'cv' && (
            <Field label="Modèle" as="select" value={draft.template} onChange={(event) => setDraft({ ...draft, template: event.target.value as CvDocument['template'] })}>
              <option value="single">Une colonne</option>
              <option value="double">Deux colonnes</option>
            </Field>
          )}
          {draft.type === 'cv'
            ? <CvFields content={draft.content} set={(change) => setDraft({ ...draft, content: { ...draft.content, ...change } })} />
            : <LetterFields content={draft.content} set={(change) => setDraft({ ...draft, content: { ...draft.content, ...change } })} />}
        </div>
        <section id="apercu" aria-label="Aperçu" tabIndex={0} className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto">
          <h2 className="mb-3 text-xl font-bold tracking-tight">Aperçu</h2>
          <Preview html={html} title={`Aperçu : ${draft.title}`} />
        </section>
      </div>
    </Page>
  );
};

const DocumentPage = () => {
  const { id = '' } = useParams();
  return <Loaded query={useDocument(id)}>{(opened) => <Editor key={id} opened={opened} />}</Loaded>;
};

export default DocumentPage;
