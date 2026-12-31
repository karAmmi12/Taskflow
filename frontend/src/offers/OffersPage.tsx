import { useDeferredValue, useState } from 'react';
import { useChange, useOffersToSort } from '../api/queries';
import type { Offer } from '../api/types';
import { dayOf, relativeDay, today } from '../domain/days';
import Button from '../ui/Button';
import Field from '../ui/Field';
import Loaded from '../ui/Loaded';
import UndoLine from '../ui/UndoLine';
import { adLink, linkClass } from '../ui/link';

const LIMIT = 50;

const ACTIONS = {
  keep: { body: { isSaved: true }, undo: { isSaved: false }, text: 'gardée dans vos candidatures.' },
  sent: { body: { isApplied: true }, undo: { isApplied: false }, text: 'ajoutée aux candidatures envoyées.' },
  dismiss: { body: { isDismissed: true }, undo: { isDismissed: false }, text: 'écartée.' },
};
type Action = keyof typeof ACTIONS;

const OffersPage = () => {
  const [search, setSearch] = useState('');
  const offers = useOffersToSort(LIMIT, useDeferredValue(search.trim()));
  const change = useChange('offers', 'applications');
  const [last, setLast] = useState<{ offer: Offer; action: Action } | null>(null);

  const send = (offer: Offer, body: object, after: typeof last) =>
    change.mutate({ method: 'put', path: `job-offers/${offer.id}/status`, body }, { onSuccess: () => setLast(after) });
  const act = (offer: Offer, action: Action) => send(offer, ACTIONS[action].body, { offer, action });

  return (
    <>
      <Field label="Poste, entreprise ou lieu" type="search" className="mt-8 max-w-xl" value={search} onChange={(event) => setSearch(event.target.value)} />
      <UndoLine
        done={last && { key: last.offer.id + last.action, text: `${last.offer.title} : ${ACTIONS[last.action].text}`, undo: () => send(last.offer, ACTIONS[last.action].undo, null) }}
        disabled={change.isPending} error={change.error}
      />
      <Loaded query={offers}>
        {({ offers: list, total }) => (
          <>
            {total === 0 && <p role="status" className="mt-8 text-soft">{search.trim() ? 'Aucune offre ne correspond.' : 'Tout est trié. Les alertes ajouteront les prochaines offres ici.'}</p>}
            {total > list.length && <p className="mt-6 text-soft">Les {list.length} mieux notées sur {total}. Les suivantes arrivent à mesure du tri.</p>}
            {list.length > 0 && (
              <ul className="mt-6 border-b border-line">
                {list.map((offer) => (
                  <li key={offer.id} className="border-t border-line py-5">
                    <div className="flex items-baseline justify-between gap-6">
                      <h2 className="text-lg font-semibold sm:text-xl">{offer.title}</h2>
                      <span className="shrink-0 text-soft" title="Correspondance avec l'alerte, sur 100">{offer.matchScore} sur 100</span>
                    </div>
                    <p>{offer.company}{offer.location && `, ${offer.location}`}</p>
                    <p className="text-soft">
                      {[offer.contract, offer.salary, `publiée ${relativeDay(dayOf(offer.publishedAt), today())} sur ${offer.source}`].filter(Boolean).join(', ')}
                    </p>
                    {offer.description && (
                      <details className="mt-1">
                        <summary className="min-h-11 cursor-pointer py-2 text-soft">Lire l'annonce</summary>
                        <p className="max-w-[70ch] whitespace-pre-line pb-3">{offer.description}</p>
                      </details>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
                      <Button disabled={change.isPending} onClick={() => act(offer, 'keep')}>Garder</Button>
                      <Button disabled={change.isPending} onClick={() => act(offer, 'dismiss')}>Écarter</Button>
                      <Button quiet disabled={change.isPending} onClick={() => act(offer, 'sent')}>J'ai déjà postulé</Button>
                      {adLink(offer.url) && <a href={offer.url} target="_blank" rel="noreferrer" className={linkClass}>Ouvrir l'annonce</a>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Loaded>
    </>
  );
};

export default OffersPage;
