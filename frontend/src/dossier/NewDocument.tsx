import { useNavigate } from 'react-router-dom';
import { useChange } from '../api/queries';
import type { OpenedDocument } from '../api/types';
import Button from '../ui/Button';

// Crée un document à partir du profil, puis l'ouvre dans l'éditeur.
const NewDocument = ({ applicationId }: { applicationId?: string }) => {
  const navigate = useNavigate();
  const change = useChange<OpenedDocument>('documents');
  const create = (type: 'cv' | 'cover_letter') => change.mutate(
    { method: 'post', path: 'documents', body: { type, applicationId } },
    { onSuccess: ({ document }) => navigate(`/dossier/documents/${document.id}`) },
  );
  return (
    <div className="mt-6 flex flex-wrap gap-x-4 gap-y-3">
      <Button disabled={change.isPending} onClick={() => create('cv')}>Créer un CV</Button>
      <Button disabled={change.isPending} onClick={() => create('cover_letter')}>Écrire une lettre</Button>
      {change.isError && <p role="alert" className="basis-full">Rien n'a été créé. {change.error.message}</p>}
    </div>
  );
};

export default NewDocument;
