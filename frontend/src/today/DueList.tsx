import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useChange } from '../api/queries';
import { lateness, toIsoDate, type Day } from '../domain/days';
import type { Due } from '../domain/due';
import Button from '../ui/Button';
import UndoLine from '../ui/UndoLine';

const pathOf = (item: Due) => (item.kind === 'task' ? `tasks/${item.id}` : `applications/${item.applicationId}/events/${item.id}`);

const finished = (item: Due, now: Day) => {
  if (item.kind === 'task') return { status: 'done' };
  // Une relance part le jour où on la confirme ; un entretien a eu lieu à la date prévue.
  return { done: true, ...(item.kind === 'follow_up' && { date: toIsoDate(now) }) };
};
const initial = (item: Due) => (item.kind === 'task' ? { status: item.status } : { done: false, date: item.date });

const DueList = ({ items, now }: { items: Due[]; now: Day }) => {
  const [last, setLast] = useState<Due | null>(null);
  const change = useChange('applications', 'tasks');

  const send = (item: Due, body: object, after: Due | null) =>
    change.mutate({ method: 'put', path: pathOf(item), body }, { onSuccess: () => setLast(after) });

  return (
    <div>
      {items.length > 0 && (
        <ul className="border-b border-line">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line py-4 sm:flex-nowrap">
              <div className="min-w-0 flex-1 basis-full sm:basis-0">
                <p className="text-lg font-semibold sm:text-xl tracking-tight">{item.kind === 'task' ? item.title : <Link to={`/candidatures/${item.applicationId}`} className="decoration-line underline-offset-4 hover:underline">{item.title}</Link>}</p>
                {item.detail && <p className="truncate text-soft">{item.detail}</p>}
              </div>
              <time dateTime={toIsoDate(item.day)} className="flex-1 font-semibold text-due sm:flex-none">
                {lateness(item.day, now)}
              </time>
              <Button className="sm:w-44" disabled={change.isPending} onClick={() => send(item, finished(item, now), item)}>{item.action}</Button>
            </li>
          ))}
        </ul>
      )}
      <UndoLine
        done={last && { key: last.id, text: `${last.title} : c'est noté.`, undo: () => send(last, initial(last), null) }}
        disabled={change.isPending}
        error={change.error}
      />
    </div>
  );
};

export default DueList;
