import { useState, type FormEvent } from 'react';
import { useChange } from '../api/queries';
import type { Application, ApplicationEvent } from '../api/types';
import { dayOf, fullDate, relativeDay, today, toIsoDate, type Day } from '../domain/days';
import { stepLabel } from '../domain/steps';
import { timeline } from '../domain/thread';
import Button from '../ui/Button';
import ConfirmButton from '../ui/ConfirmButton';
import Field from '../ui/Field';

const labelOf = ({ kind, step, done }: ApplicationEvent) => {
  if (kind === 'step') return stepLabel(step!);
  if (kind === 'follow_up') return done ? 'Relance envoyée' : 'Relance à faire';
  if (kind === 'interview') return done ? 'Entretien passé' : 'Entretien prévu';
  return 'Réponse reçue';
};

const Row = ({ application, event, now, removable }: { application: Application; event: ApplicationEvent; now: Day; removable: boolean }) => {
  const [editing, setEditing] = useState(false);
  const change = useChange('applications');
  const path = `applications/${application.id}/events/${event.id}`;
  const day = event.date ? dayOf(event.date) : null;
  const due = !event.done && day !== null && day <= now;

  const finish = () => change.mutate({ method: 'put', path, body: { done: true, ...(event.kind === 'follow_up' && { date: toIsoDate(now) }) } });
  const save = (submitted: FormEvent<HTMLFormElement>) => {
    submitted.preventDefault();
    const date = new FormData(submitted.currentTarget).get('date') || null;
    change.mutate({ method: 'put', path, body: { date } }, { onSuccess: () => setEditing(false) });
  };

  return (
    <li className="border-t border-line py-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <div className="min-w-0 flex-1 sm:flex sm:gap-6">
          <span className="block font-semibold sm:w-40">{labelOf(event)}</span>
          <span className={`block ${due ? 'font-semibold text-due' : 'text-soft'}`}>
            {day === null ? 'date inconnue' : `${fullDate(day)}, ${relativeDay(day, now)}`}
            {event.certainty === 'to_confirm' && ' (date à confirmer)'}
          </span>
        </div>
        {!event.done && <Button disabled={change.isPending} onClick={finish}>C'est fait</Button>}
        <Button quiet aria-expanded={editing} aria-label={`Modifier : ${labelOf(event)}`} onClick={() => setEditing(!editing)}>Modifier</Button>
      </div>
      {editing && (
        <form onSubmit={save} className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3 pb-2">
          <Field
            label="Date" optional={event.done} name="date" type="date" required={!event.done} defaultValue={day === null ? '' : toIsoDate(day)}
            max={event.done ? toIsoDate(now) : undefined}
          />
          <Button type="submit" disabled={change.isPending}>{event.certainty === 'to_confirm' ? 'Confirmer la date' : 'Enregistrer'}</Button>
          {removable && (
            <ConfirmButton
              label="Supprimer" question={event.kind === 'step' ? "Revenir à l'étape précédente ?" : 'Supprimer cet événement ?'}
              disabled={change.isPending} onConfirm={() => change.mutate({ method: 'del', path })}
            />
          )}
        </form>
      )}
      {change.isError && <p role="alert">Rien n'a été enregistré. {change.error.message}</p>}
    </li>
  );
};

const CHOICES = {
  follow_up_done: { kind: 'follow_up', done: true, label: 'Relance envoyée' },
  follow_up_planned: { kind: 'follow_up', done: false, label: 'Relance à faire' },
  interview_planned: { kind: 'interview', done: false, label: 'Entretien prévu' },
  interview_done: { kind: 'interview', done: true, label: 'Entretien passé' },
  reply: { kind: 'reply', done: true, label: 'Réponse reçue' },
};
type Choice = keyof typeof CHOICES;

const AddEvent = ({ application, now }: { application: Application; now: Day }) => {
  const change = useChange('applications');
  const [choice, setChoice] = useState<Choice>('follow_up_planned');
  const { kind, done } = CHOICES[choice];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const date = new FormData(event.currentTarget).get('date') || null;
    change.mutate({ method: 'post', path: `applications/${application.id}/events`, body: { kind, done, date } });
  };

  return (
    <form onSubmit={submit} className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3">
      <Field label="Ajouter" as="select" value={choice} onChange={(event) => setChoice(event.target.value as Choice)}>
        {Object.entries(CHOICES).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
      </Field>
      <Field label="Date" optional={done} name="date" type="date" required={!done} defaultValue={toIsoDate(now)} max={done ? toIsoDate(now) : undefined} />
      <Button type="submit" disabled={change.isPending}>Ajouter</Button>
      {change.isError && <p role="alert">Rien n'a été enregistré. {change.error.message}</p>}
    </form>
  );
};

const Timeline = ({ application }: { application: Application }) => {
  const now = today();
  const steps = application.events.filter(({ kind }) => kind === 'step');
  return (
    <>
      <ol className="border-b border-line">
        {timeline(application.events).map((event) => (
          <Row
            key={event.id} application={application} event={event} now={now}
            // Seul le dernier changement d'étape s'annule, et il en reste toujours un.
            removable={event.kind !== 'step' || (steps.length > 1 && steps.at(-1) === event)}
          />
        ))}
      </ol>
      <AddEvent application={application} now={now} />
    </>
  );
};

export default Timeline;
