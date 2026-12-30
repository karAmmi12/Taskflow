import { plural } from './days';
import type { Thread } from './thread';

// La phrase d'ouverture. Une candidature sans date compte aussi : seule la durée de son silence manque.
export const summary = (due: number, threads: Pick<Thread, 'waiting' | 'silence'>[]) => {
  const first = due === 0 ? "Rien à faire aujourd'hui." : `${plural(due, 'chose')} à faire.`;
  const waiting = threads.filter((thread) => thread.waiting);
  const known = waiting.flatMap(({ silence }) => (silence === null ? [] : [silence]));
  const undated = waiting.length - known.length;
  const longest = plural(Math.max(0, ...known), 'jour');

  if (waiting.length === 0) return first;
  if (waiting.length === 1) return `${first} Une candidature attend un signe${undated ? ', sans date connue' : ` depuis ${longest}`}.`;
  const all = `${first} ${waiting.length} candidatures attendent un signe`;
  if (undated === 0) return `${all}, la plus ancienne depuis ${longest}.`;
  if (known.length === 0) return `${all}, toutes sans date connue.`;
  return `${all}, dont ${undated === 1 ? 'une' : undated} sans date connue. Le plus long silence mesuré : ${longest}.`;
};
