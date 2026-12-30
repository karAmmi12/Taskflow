import { useDocuments } from '../api/queries';
import Loaded from '../ui/Loaded';
import DocumentList from './DocumentList';
import NewDocument from './NewDocument';

const DocumentsPage = () => (
  <>
    <p className="mt-8 max-w-[60ch] text-soft">
      Un CV part de votre profil, puis se modifie sans y toucher. Pour viser un poste, créez-le depuis la fiche de la candidature.
    </p>
    <div className="mb-8"><NewDocument /></div>
    <Loaded query={useDocuments()}>
      {(documents) => <DocumentList documents={documents} empty="Aucun document pour l'instant." showApplication />}
    </Loaded>
  </>
);

export default DocumentsPage;
