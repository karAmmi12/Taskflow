import { Link, Outlet } from 'react-router-dom';
import { useOffersToSort } from '../api/queries';
import Page from '../ui/Page';
import Tabs from '../ui/Tabs';
import { linkClass } from '../ui/link';

const ApplicationsLayout = () => {
  const total = useOffersToSort(1).data?.total;
  return (
    <Page title="Candidatures" intro={<Link to="/candidatures/nouvelle" className={linkClass}>Ajouter une candidature</Link>}>
      <Tabs
        label="Candidatures"
        tabs={[
          { to: '/candidatures', label: 'Suivi' },
          { to: '/candidatures/offres', label: total ? `Offres à trier (${total})` : 'Offres à trier' },
          { to: '/candidatures/alertes', label: 'Alertes' },
        ]}
      />
      <Outlet />
    </Page>
  );
};

export default ApplicationsLayout;
