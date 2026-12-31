import { useState } from 'react';
import { Link } from 'react-router-dom';
import useSession from '../session/session';
import { useAlerts, useChange } from '../api/queries';
import type { Alert } from '../api/types';
import { dayOf, relativeDay, today } from '../domain/days';
import { failuresOf, summaryOf } from '../domain/offerReport';
import Button from '../ui/Button';
import ConfirmButton from '../ui/ConfirmButton';
import Loaded from '../ui/Loaded';
import { linkClass } from '../ui/link';
import AlertForm from './AlertForm';

const Row = ({ alert }: { alert: Alert }) => {
  const [editing, setEditing] = useState(false);
  const change = useChange('alerts', 'offers');
  const { lastReport: report } = alert;
  const criteria = [alert.keywords.join(' et '), alert.location, alert.contract, alert.company].filter(Boolean).join(', ');
  const searching = change.isPending && change.variables.method === 'post';

  return (
    <li className="border-t border-line py-5">
      <h2 className="text-lg font-semibold sm:text-xl">{alert.title}</h2>
      <p>{criteria}</p>
      <p className="text-soft">{alert.active ? (alert.frequency === 'weekly' ? 'Chaque semaine' : 'Chaque jour') : 'En pause'}</p>
      <div role="status" className="mt-2">
        {searching && <p>Recherche en cours…</p>}
        {!searching && (report
          ? <p>Dernière recherche {relativeDay(dayOf(report.at), today())}. {summaryOf(report)}{' '}
            {report.newOffers > 0 && <Link to="/candidatures/offres" className={linkClass}>Trier les offres</Link>}</p>
          : <p className="text-soft">Jamais lancée.</p>)}
        {!searching && failuresOf(report).map(({ source, error }) => <p key={source}>{source} : {error}.</p>)}
      </div>
      {change.isError && <p role="alert">{change.error.message}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Button disabled={change.isPending} onClick={() => change.mutate({ method: 'post', path: `job-offers/process/${alert.id}` })}>Rechercher maintenant</Button>
        <Button quiet disabled={change.isPending} onClick={() => change.mutate({ method: 'put', path: `job-alerts/${alert.id}`, body: { active: !alert.active } })}>
          {alert.active ? 'Mettre en pause' : 'Reprendre'}
        </Button>
        <Button quiet aria-expanded={editing} aria-label={`Modifier : ${alert.title}`} onClick={() => setEditing(!editing)}>Modifier</Button>
        <ConfirmButton
          label="Supprimer" question="Ses offres à trier seront supprimées aussi. Vos candidatures restent." disabled={change.isPending}
          onConfirm={() => change.mutate({ method: 'del', path: `job-alerts/${alert.id}` })}
        />
      </div>
      {editing && <AlertForm alert={alert} onDone={() => setEditing(false)} />}
    </li>
  );
};

const AlertsPage = () => {
  const [adding, setAdding] = useState(false);
  const demo = useSession((session) => Boolean(session.user?.demoExpiresAt));
  return (
    <>
      {demo && (
        <p className="mt-8 max-w-[60ch]">
          Dans la démo, une recherche ne trouve que des offres inventées. Avec un vrai compte, elle interroge Adzuna et France Travail. Essayez « react » ou « python ».
        </p>
      )}
      <div className="mt-8">
        {adding ? <AlertForm onDone={() => setAdding(false)} /> : <Button onClick={() => setAdding(true)}>Créer une alerte</Button>}
      </div>
      <Loaded query={useAlerts()}>
        {(alerts) => (alerts.length > 0
          ? <ul className="mt-8 border-b border-line">{alerts.map((alert) => <Row key={alert.id} alert={alert} />)}</ul>
          : <p className="mt-8 max-w-[60ch] text-soft">Une alerte cherche des offres pour vous, chaque jour ou chaque semaine.</p>)}
      </Loaded>
    </>
  );
};

export default AlertsPage;
