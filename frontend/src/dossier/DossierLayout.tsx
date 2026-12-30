import { Outlet } from 'react-router-dom';
import Page from '../ui/Page';
import Tabs from '../ui/Tabs';

const DossierLayout = () => (
  <Page title="Dossier">
    <Tabs label="Dossier" tabs={[{ to: '/dossier', label: 'Profil' }, { to: '/dossier/documents', label: 'Documents' }]} />
    <Outlet />
  </Page>
);

export default DossierLayout;
