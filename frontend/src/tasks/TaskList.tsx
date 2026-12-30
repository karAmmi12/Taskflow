import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApplications, useChange } from '../api/queries';
import type { Task } from '../api/types';
import { dayOf, fullDate, today } from '../domain/days';
import Button from '../ui/Button';
import ConfirmButton from '../ui/ConfirmButton';
import UndoLine from '../ui/UndoLine';
import { linkClass } from '../ui/link';
import TaskForm from './TaskForm';

const PRIORITIES = { high: 'priorité haute', medium: null, low: 'priorité basse' };

type RowProps = { task: Task; showApplication: boolean; busy: boolean; onToggle: () => void };

const Row = ({ task, showApplication, busy, onToggle }: RowProps) => {
  const [editing, setEditing] = useState(false);
  const change = useChange('tasks');
  const application = useApplications().data?.find(({ id }) => id === task.applicationId);
  const day = task.dueDate ? dayOf(task.dueDate) : null;
  const done = task.status === 'done';
  const extra = [PRIORITIES[task.priority], ...task.tags].filter(Boolean).join(', ');

  return (
    <li className="border-t border-line py-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <div className="min-w-0 flex-1 basis-56">
          <p className={`font-semibold ${done ? 'text-soft line-through' : ''}`}>{task.title}</p>
          {showApplication && application && <Link to={`/candidatures/${application.id}`} className={`${linkClass} text-sm`}>{application.company}</Link>}
          {task.description && <p className="whitespace-pre-line text-soft">{task.description}</p>}
          {extra && <p className="text-sm text-soft">{extra}</p>}
        </div>
        {day !== null && <span className={!done && day <= today() ? 'font-semibold text-due' : 'text-soft'}>{fullDate(day)}</span>}
        <Button disabled={busy} onClick={onToggle}>{done ? 'À refaire' : 'Terminée'}</Button>
        <Button quiet aria-expanded={editing} aria-label={`Modifier : ${task.title}`} onClick={() => setEditing(!editing)}>Modifier</Button>
      </div>
      {editing && (
        <>
          <TaskForm task={task} applicationId={showApplication ? undefined : task.applicationId ?? undefined} onDone={() => setEditing(false)} />
          <ConfirmButton
            label="Supprimer" question="Supprimer cette tâche ?" disabled={change.isPending}
            onConfirm={() => change.mutate({ method: 'del', path: `tasks/${task.id}` })}
          />
          {change.isError && <p role="alert">Rien n'a été supprimé. {change.error.message}</p>}
        </>
      )}
    </li>
  );
};

type Props = { tasks: Task[]; empty: string; showApplication?: boolean };

const TaskList = ({ tasks, empty, showApplication = false }: Props) => {
  const [last, setLast] = useState<Task | null>(null);
  const change = useChange('tasks');
  const setStatus = (task: Task, status: Task['status'], after: Task | null) =>
    change.mutate({ method: 'put', path: `tasks/${task.id}`, body: { status } }, { onSuccess: () => setLast(after) });

  const byDate = (a: Task, b: Task) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9');
  const open = tasks.filter(({ status }) => status !== 'done').sort(byDate);
  const done = tasks.filter(({ status }) => status === 'done');
  const rows = (list: Task[]) => (
    <ul className="border-b border-line">
      {list.map((task) => (
        <Row
          key={task.id} task={task} showApplication={showApplication} busy={change.isPending}
          onToggle={() => setStatus(task, task.status === 'done' ? 'todo' : 'done', task)}
        />
      ))}
    </ul>
  );

  return (
    <>
      {open.length > 0 ? rows(open) : <p className="border-t border-line pt-4 text-soft">{empty}</p>}
      <UndoLine
        done={last && { key: last.id, text: `${last.title} : c'est noté.`, undo: () => setStatus(last, last.status, null) }}
        disabled={change.isPending} error={change.error}
      />
      {done.length > 0 && (
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">Terminées ({done.length})</summary>
          {rows(done)}
        </details>
      )}
    </>
  );
};

export default TaskList;
