import type { Application, Task } from '../api/types';
import { dayOf, type Day } from './days';
import { isOngoing } from './thread';

// Ce qui attend l'utilisateur aujourd'hui, retards compris.
export type Due = { id: string; day: Day; date: string; title: string; detail: string | null; action: string } & (
  | { kind: 'follow_up' | 'interview'; applicationId: string }
  | { kind: 'task'; status: Task['status'] }
);

export const dueItems = (applications: Application[], tasks: Task[], now: Day): Due[] => {
  const events = applications.filter(isOngoing).flatMap(({ id: applicationId, title, company, events }) =>
    events.flatMap((event): Due[] => {
      if (event.done || !event.date || dayOf(event.date) > now) return [];
      const { id, date } = event;
      const base = { id, date, day: dayOf(date), detail: title, applicationId };
      return event.kind === 'interview'
        ? [{ ...base, kind: 'interview', title: `Entretien avec ${company}`, action: 'Entretien passé' }]
        : [{ ...base, kind: 'follow_up', title: `Relancer ${company}`, action: 'Relance envoyée' }];
    }));
  const companies = new Map(applications.map(({ id, company }) => [id, company]));
  const todo = tasks.flatMap((task): Due[] =>
    (task.status === 'done' || !task.dueDate || dayOf(task.dueDate) > now ? [] : [{
      kind: 'task', id: task.id, date: task.dueDate, day: dayOf(task.dueDate), title: task.title, status: task.status,
      detail: companies.get(task.applicationId ?? '') ?? null, action: 'Tâche terminée',
    }]));
  return [...events, ...todo].sort((a, b) => a.day - b.day);
};
