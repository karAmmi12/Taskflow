import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApplications, useChange, useDocuments, useTasks } from '../api/queries';
import type { Application } from '../api/types';
import { today } from '../domain/days';
import { isOngoing, threadOf } from '../domain/thread';
import DocumentList from '../dossier/DocumentList';
import NewDocument from '../dossier/NewDocument';
import TaskForm from '../tasks/TaskForm';
import TaskList from '../tasks/TaskList';
import { Axis, Line } from '../today/Threads';
import ConfirmButton from '../ui/ConfirmButton';
import Loaded from '../ui/Loaded';
import Page from '../ui/Page';
import Section from '../ui/Section';
import { linkClass } from '../ui/link';
import StepChanger from './StepChanger';
import Timeline from './Timeline';

const webLink = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

const Details = ({ application }: { application: Application }) => {
  const { type, location, salary, jobUrl, contactName, contactEmail, contactPhone } = application;
  const rows: [string, ReactNode][] = [
    ['Type', type === 'stage' ? 'Stage ou alternance' : 'Emploi'],
    ['Lieu', location],
    ['Salaire', salary],
    ['Annonce', webLink(jobUrl) && <a href={jobUrl!} target="_blank" rel="noreferrer" className={linkClass}>Ouvrir l'annonce</a>],
    ['Contact', contactName],
    ['E-mail', contactEmail && <a href={`mailto:${contactEmail}`} className={`${linkClass} break-all`}>{contactEmail}</a>],
    ['Téléphone', contactPhone && <a href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`} className={linkClass}>{contactPhone}</a>],
  ];
  return (
    <dl className="border-b border-line">
      {rows.filter(([, value]) => value).map(([label, value]) => (
        <div key={label} className="flex gap-6 border-t border-line py-3">
          <dt className="w-28 shrink-0 text-soft">{label}</dt>
          <dd className="min-w-0">{value}</dd>
        </div>
      ))}
    </dl>
  );
};

const Sheet = ({ application }: { application: Application }) => {
  const navigate = useNavigate();
  const change = useChange('applications', 'tasks', 'offers', 'documents');
  const now = today();
  const thread = threadOf(application, now);
  const edit = <Link to={`/candidatures/${application.id}/modifier`} className={linkClass}>Modifier</Link>;

  return (
    <Page title={application.title} intro={application.company}>
      <StepChanger application={application} />

      {isOngoing(application) && (thread.sent || thread.marks.length > 0) && (
        <div className="mt-10">
          <p className="mb-3 text-lg font-semibold">{thread.status}</p>
          <div aria-hidden className="text-sm text-soft"><Axis now={now} /></div>
          <Line thread={thread} now={now} />
        </div>
      )}

      <Section title="Le fil"><Timeline application={application} /></Section>

      <Section title="Tâches">
        <Loaded query={useTasks()}>
          {(tasks) => <TaskList tasks={tasks.filter(({ applicationId }) => applicationId === application.id)} empty="Aucune tâche pour cette candidature." />}
        </Loaded>
        <TaskForm applicationId={application.id} />
      </Section>

      <Section title="Documents">
        <Loaded query={useDocuments()}>
          {(documents) => (
            <DocumentList documents={documents.filter(({ applicationId }) => applicationId === application.id)} empty="Aucun document pour cette candidature." />
          )}
        </Loaded>
        <NewDocument applicationId={application.id} />
      </Section>

      <Section title="Informations" aside={edit}><Details application={application} /></Section>

      <Section title="Notes" aside={edit}>
        <div className="border-t border-line pt-4">
          <p className="max-w-[70ch] whitespace-pre-line">{application.notes ?? <span className="text-soft">Aucune note.</span>}</p>
        </div>
      </Section>

      {application.description && (
        <Section title="Texte de l'annonce">
          <div className="border-t border-line pt-4"><p className="max-w-[70ch] whitespace-pre-line">{application.description}</p></div>
        </Section>
      )}

      <div className="mt-14 border-t border-line pt-4">
        <ConfirmButton
          label="Supprimer la candidature" question="Son fil sera perdu. Ses tâches et ses documents seront gardés." disabled={change.isPending}
          onConfirm={() => change.mutate({
            method: 'del', path: `applications/${application.id}`, leave: () => navigate('/candidatures', { replace: true }),
          })}
        />
        {change.isError && <p role="alert">Rien n'a été supprimé. {change.error.message}</p>}
      </div>
    </Page>
  );
};

const ApplicationPage = () => {
  const { id } = useParams();
  return (
    <Loaded query={useApplications()}>
      {(all) => {
        const application = all.find((item) => item.id === id);
        if (application) return <Sheet key={application.id} application={application} />;
        return <Page title="Candidature introuvable" intro={<Link to="/candidatures" className={linkClass}>Voir toutes les candidatures</Link>}>{null}</Page>;
      }}
    </Loaded>
  );
};

export default ApplicationPage;
