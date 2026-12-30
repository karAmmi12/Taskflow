import { useState } from 'react';
import { useChange } from '../api/queries';
import { lateness, toIsoDate, type Day } from '../domain/days';
import type { Due } from '../domain/due';
import Button from '../ui/Button';

const finish = (item: Due, now: Day) => (item.kind === 'task'
  ? { taskId: item.id, data: { status: 'done' as const } }
  : {
    applicationId: item.applicationId, eventId: item.id,
    // Une relance part le jour où on la confirme ; un entretien a eu lieu à la date prévue.
    data: { done: true, ...(item.kind === 'follow_up' && { date: toIsoDate(now) }) },
  });

const restore = (item: Due) => (item.kind === 'task'
  ? { taskId: item.id, data: { status: item.status } }
  : { applicationId: item.applicationId, eventId: item.id, data: { done: false, date: item.date } });

const DueList = ({ items, now }: { items: Due[]; now: Day }) => {
  const [last, setLast] = useState<Due | null>(null);
  const change = useChange();

  const complete = (item: Due) => change.mutate(finish(item, now), { onSuccess: () => setLast(item) });
  const undo = (item: Due) => change.mutate(restore(item), { onSuccess: () => setLast(null) });

  return (
    <div>
      {items.length > 0 && (
        <ul className="border-b border-line">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line py-4 sm:flex-nowrap">
              <div className="min-w-0 flex-1 basis-full sm:basis-0">
                <p className="text-lg font-semibold sm:text-xl tracking-tight">{item.title}</p>
                {item.detail && <p className="truncate text-soft">{item.detail}</p>}
              </div>
              <time dateTime={toIsoDate(item.day)} className="flex-1 font-semibold text-due sm:flex-none">
                {lateness(item.day, now)}
              </time>
              <Button className="sm:w-44" disabled={change.isPending} onClick={() => complete(item)}>{item.action}</Button>
            </li>
          ))}
        </ul>
      )}
      <div role="status" className="text-soft">
        {last && (
          <p className="mt-3">
            {last.title} : c'est noté.{' '}
            {/* Le bouton utilisé vient de disparaître : le clavier reprend ici. */}
            <Button key={last.id} quiet autoFocus disabled={change.isPending} onClick={() => undo(last)}>Annuler</Button>
          </p>
        )}
      </div>
      {change.isError && <p role="alert" className="mt-3">Rien n'a été enregistré. {change.error.message}</p>}
    </div>
  );
};

export default DueList;
