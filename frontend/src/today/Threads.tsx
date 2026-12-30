import { Link } from 'react-router-dom';
import { shortDate, toIsoDate, type Day } from '../domain/days';
import { describeMarks, type Mark, type Thread } from '../domain/thread';

const PAST = 42; // Six semaines derrière, deux devant
const FUTURE = 14;
const FADE = 21; // Jours de silence avant que l'encre ait presque disparu

const at = (day: Day, now: Day) => `${((day - now + PAST) / (PAST + FUTURE)) * 100}%`;
const width = (from: Day, to: Day) => `${((to - from) / (PAST + FUTURE)) * 100}%`;

// Plein : fait. Creux : pas encore fait.
const shape = ({ kind, done, due }: Pick<Mark, 'kind' | 'done' | 'due'>) => [
  'block',
  { sent: 'size-3 rounded-full', sign: 'size-3 rotate-45', follow_up: done ? 'h-4 w-[3px]' : 'h-[18px] w-[9px]' }[kind],
  done ? 'bg-ink' : `border-2 bg-paper ${due ? 'border-due' : 'border-ink'}`,
].join(' ');

export const Line = ({ thread: { sent, start, lastSign, silence, marks }, now }: { thread: Thread; now: Day }) => {
  const first = now - PAST;
  const visible = marks.filter(({ day }) => day >= first && day <= now + FUTURE);
  const next = Math.max(now, ...visible.filter(({ done }) => !done).map(({ day }) => day));
  return (
    <div aria-hidden className="relative h-8">
      <div className="absolute inset-0 overflow-x-clip">
        {start !== null && lastSign !== null && (
          <span className="absolute top-[15px] h-[3px] bg-ink" style={{ left: at(start, now), width: width(start, lastSign) }} />
        )}
        {lastSign !== null && silence !== null && silence > 0 && (
          <span
            className="absolute top-[15px] h-[3px]"
            style={{
              left: at(lastSign, now), width: width(lastSign, now),
              background: `linear-gradient(to right, var(--ink), var(--line) ${(FADE / silence) * 100}%)`,
            }}
          />
        )}
        {/* Dates inconnues : on sait que le fil existe, pas où il commence. */}
        {sent && lastSign === null && (
          <span className="absolute top-[15px] border-t-[3px] border-dotted border-line" style={{ left: at(start ?? first, now), width: width(start ?? first, now) }} />
        )}
        {next > now && (
          <span className="absolute top-4 border-t border-dashed border-soft" style={{ left: at(now, now), width: width(now, next) }} />
        )}
      </div>
      <span className="absolute inset-y-0 w-px bg-soft sm:-inset-y-[15px]" style={{ left: at(now, now) }} />
      {visible.map((mark) => (
        <span
          key={mark.id}
          title={`${mark.label}, ${shortDate(mark.day)}`}
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 p-1"
          style={{ left: at(mark.day, now) }}
        >
          <span className={shape(mark)} />
        </span>
      ))}
    </div>
  );
};

const LEGEND = [
  { kind: 'sent', done: true, label: 'envoi' },
  { kind: 'follow_up', done: true, label: 'relance' },
  { kind: 'follow_up', done: false, label: 'relance à faire' },
  { kind: 'sign', done: true, label: 'réponse ou entretien' },
  { kind: 'sign', done: false, label: 'entretien prévu' },
] as const;

const columns = 'sm:grid sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_11rem] sm:items-center sm:gap-x-8';

export const Axis = ({ now }: { now: Day }) => (
  <div className="relative h-5">
    {[-42, -28, -14, 0, 14].map((gap) => (
      <time
        key={gap}
        dateTime={toIsoDate(now + gap)}
        className={`absolute whitespace-nowrap ${gap === -42 ? '' : gap === 14 ? 'max-sm:hidden -translate-x-full' : '-translate-x-1/2'} ${gap === 0 ? 'font-semibold text-ink' : ''}`}
        style={{ left: at(now + gap, now) }}
      >
        {gap === 0 ? "aujourd'hui" : shortDate(now + gap)}
      </time>
    ))}
  </div>
);

const Threads = ({ threads, now }: { threads: Thread[]; now: Day }) => (
  <>
    <div data-axis aria-hidden className={`${columns} bg-paper py-2 text-sm text-soft sm:sticky sm:top-0 sm:z-[1]`}>
      <div className="sm:col-start-2"><Axis now={now} /></div>
    </div>
    <ul>
      {threads.map((thread) => (
        <li key={thread.id} className={`${columns} border-t border-line py-3 sm:py-2`}>
          <div className="flex items-baseline justify-between gap-4 sm:block">
            <Link to={`/candidatures/${thread.id}`} className="min-w-0 decoration-line underline-offset-4 hover:underline">
              <span className="block truncate font-semibold">{thread.company}</span>
              <span className="block truncate text-sm text-soft">{thread.title}</span>
            </Link>
            <span className="max-w-[45%] shrink-0 text-right text-sm sm:hidden">{thread.status}</span>
          </div>
          <Line thread={thread} now={now} />
          <span className="hidden text-right sm:block">{thread.status}</span>
          <span className="sr-only">{describeMarks(thread)}</span>
        </li>
      ))}
    </ul>
    <ul aria-hidden className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-3 text-sm text-soft">
      {LEGEND.map(({ kind, done, label }) => (
        <li key={label} className="flex items-center gap-2"><span className={shape({ kind, done, due: false })} />{label}</li>
      ))}
    </ul>
  </>
);

export default Threads;
