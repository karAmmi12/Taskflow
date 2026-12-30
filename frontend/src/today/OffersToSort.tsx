import { Link } from 'react-router-dom';
import { useAlerts, useOffersToSort } from '../api/queries';
import { dayOf, plural, relativeDay, type Day } from '../domain/days';
import { failuresOf } from '../domain/offerReport';
import Button from '../ui/Button';
import Section from '../ui/Section';

const link = 'font-semibold underline underline-offset-4 decoration-line hover:decoration-ink';

const OffersToSort = ({ now }: { now: Day }) => {
  const offers = useOffersToSort(3);
  const alerts = useAlerts();
  const active = alerts.data?.filter((alert) => alert.active) ?? [];
  const failures = [...new Set(active.flatMap(({ lastReport }) => failuresOf(lastReport)).map(({ source, error }) => `${source} : ${error}`))];

  return (
    <Section title="Offres à trier" aside={<Link to="/job-alerts" className={link}>Gérer les alertes</Link>}>
      {offers.isPending && <p className="text-soft">Chargement…</p>}
      {offers.isError && (
        <p role="alert">Les offres n'ont pas pu être chargées. {offers.error.message} <Button quiet onClick={() => offers.refetch()}>Réessayer</Button></p>
      )}
      {offers.data?.total === 0 && (
        <p className="border-t border-line pt-4 text-soft">
          {alerts.data && active.length === 0 ? 'Aucune alerte active. Une alerte cherche des offres chaque jour ou chaque semaine.' : 'Tout est trié.'}
        </p>
      )}
      {offers.data && offers.data.total > 0 && (
        <>
          <ul className="border-b border-line">
            {offers.data.offers.map((offer) => (
              <li key={offer.id} className="border-t border-line py-3 sm:flex sm:items-baseline sm:gap-8">
                <p className="min-w-0 flex-1 font-semibold">{offer.title}</p>
                <p className="min-w-0 flex-1 text-soft">{offer.company}{offer.location && `, ${offer.location}`}</p>
                <p className="shrink-0 text-sm text-soft sm:w-44 sm:text-right">publiée {relativeDay(dayOf(offer.publishedAt), now)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4"><Link to="/job-offers" className={link}>Trier {offers.data.total === 1 ? "l'offre" : `les ${plural(offers.data.total, 'offre')}`}</Link></p>
        </>
      )}
      {failures.map((failure) => <p key={failure} className="mt-4">Dernière recherche incomplète. {failure}.</p>)}
    </Section>
  );
};

export default OffersToSort;
