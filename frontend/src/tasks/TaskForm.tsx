import type { FormEvent } from 'react';
import { useApplications, useChange } from '../api/queries';
import type { Task } from '../api/types';
import { dayOf, toIsoDate } from '../domain/days';
import { isOngoing } from '../domain/thread';
import Button from '../ui/Button';
import Field from '../ui/Field';
import { readForm } from '../ui/form';

type Props = { task?: Task; applicationId?: string; onDone?: () => void };

// Ajoute ou modifie une tâche. Depuis une fiche, la candidature est déjà connue.
const TaskForm = ({ task, applicationId, onDone }: Props) => {
  const change = useChange('tasks');
  const applications = useApplications().data ?? [];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    change.mutate(
      { method: task ? 'put' : 'post', path: `tasks${task ? `/${task.id}` : ''}`, body: { applicationId, ...readForm(form) } },
      { onSuccess: () => { form.reset(); onDone?.(); } },
    );
  };

  return (
    <form onSubmit={submit} className="mt-4 grid max-w-3xl items-start gap-x-6 gap-y-4 pb-2 sm:grid-cols-[1fr_auto]">
      <Field label={task ? 'Tâche' : 'Nouvelle tâche'} name="title" required defaultValue={task?.title} />
      <Field optional label="Échéance" name="dueDate" type="date" defaultValue={task?.dueDate ? toIsoDate(dayOf(task.dueDate)) : ''} />
      {!applicationId && applications.length > 0 && (
        <Field label="Candidature" name="applicationId" as="select" className="sm:col-span-2" defaultValue={task?.applicationId ?? ''}>
          <option value="">Aucune</option>
          {applications.filter((application) => isOngoing(application) || application.id === task?.applicationId).map(({ id, company, title }) => (
            <option key={id} value={id}>{company}, {title}</option>
          ))}
        </Field>
      )}
      {task && <Field label="Détails" name="description" as="textarea" rows={3} className="sm:col-span-2" defaultValue={task.description ?? ''} />}
      {change.isError && <p role="alert" className="sm:col-span-2">Rien n'a été enregistré. {change.error.message}</p>}
      <div className="flex gap-6">
        <Button type="submit" disabled={change.isPending}>{task ? 'Enregistrer' : 'Ajouter la tâche'}</Button>
        {onDone && <Button quiet onClick={onDone}>Abandonner</Button>}
      </div>
    </form>
  );
};

export default TaskForm;
