import { Link } from 'react-router-dom';
import { useApplications, useChange } from '../api/queries';
import type { DocumentSummary } from '../api/types';
import { dayOf, fullDate } from '../domain/days';
import Button from '../ui/Button';
import ConfirmButton from '../ui/ConfirmButton';
import { linkClass } from '../ui/link';
import { usePdf } from './usePdf';

const Row = ({ document, showApplication }: { document: DocumentSummary; showApplication: boolean }) => {
  const change = useChange('documents');
  const pdf = usePdf();
  const application = useApplications().data?.find(({ id }) => id === document.applicationId);
  const { id, title, type, editable, createdAt } = document;
  const error = change.error ?? pdf.error;
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line py-3">
      <div className="min-w-0 flex-1 basis-56">
        {editable
          ? <Link to={`/dossier/documents/${id}`} className={`${linkClass} break-words`}>{title}</Link>
          : <span className="break-words font-semibold">{title}</span>}
        <p className="text-sm text-soft">
          {type === 'cv' ? 'CV' : 'Lettre'} du {fullDate(dayOf(createdAt))}{!editable && ', ancien format, non modifiable'}
        </p>
        {showApplication && application && (
          <Link to={`/candidatures/${application.id}`} className={`${linkClass} text-sm`}>{application.company}, {application.title}</Link>
        )}
      </div>
      <Button disabled={pdf.isPending} aria-label={`Télécharger le PDF : ${title}`} onClick={() => pdf.mutate({ id, title })}>
        {pdf.isPending ? 'Création du PDF…' : 'Télécharger'}
      </Button>
      <ConfirmButton
        label="Supprimer" question="Supprimer ce document ?" disabled={change.isPending}
        onConfirm={() => change.mutate({ method: 'del', path: `documents/${id}` })}
      />
      {error && <p role="alert" className="basis-full">{error.message}</p>}
    </li>
  );
};

type Props = { documents: DocumentSummary[]; empty: string; showApplication?: boolean };

const DocumentList = ({ documents, empty, showApplication = false }: Props) => (documents.length > 0
  ? <ul className="border-b border-line">{documents.map((document) => <Row key={document.id} document={document} showApplication={showApplication} />)}</ul>
  : <p className="border-t border-line pt-4 text-soft">{empty}</p>);

export default DocumentList;
