import { Link } from 'react-router-dom';
import GuestPage from '../session/GuestPage';
import { linkClass } from './link';

const NotFound = () => (
  <GuestPage title="Page introuvable">
    <p className="mt-4 text-soft">L'adresse est peut-être incomplète, ou la page a changé de place.</p>
    <p className="mt-8"><Link to="/" className={linkClass}>Aller à aujourd'hui</Link></p>
  </GuestPage>
);

export default NotFound;
