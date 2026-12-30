import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useApplications, useTasks } from '../api/queries';
import type { Application } from '../api/types';
import { APP_NAME } from '../brand';
import { longDate, plural, today, toIsoDate } from '../domain/days';
import { dueItems } from '../domain/due';
import { threadsOf, type Thread } from '../domain/thread';
import Button from '../ui/Button';
import Section from '../ui/Section';
import Shell from '../ui/Shell';
import DueList from './DueList';
import OffersToSort from './OffersToSort';
import Threads from './Threads';

const link = 'font-semibold underline underline-offset-4 decoration-line hover:decoration-ink';
// « 30 décembre » reste entier quand le titre passe à la ligne.
const heading = (text: string) => text[0].toUpperCase() + text.slice(1).replace(/(\d+) /, '$1\u00a0');

const summary = (due: number, threads: Thread[]) => {
  const waiting = threads.filter((thread) => thread.waiting);
  const longest = Math.max(...waiting.map(({ silence }) => silence!));
  const first = due === 0 ? "Rien à faire aujourd'hui." : `${plural(due, 'chose')} à faire.`;
  if (waiting.length === 0) return first;
  return waiting.length === 1
    ? `${first} Une candidature attend un signe depuis ${plural(longest, 'jour')}.`
    : `${first} ${waiting.length} candidatures attendent un signe, la plus ancienne depuis ${plural(longest, 'jour')}.`;
};

const early = (applications: Application[]) => {
  const count = (step: string) => applications.filter((application) => application.step === step).length;
  return [count('spotted') && plural(count('spotted'), 'repérée'), count('preparing') && `${count('preparing')} en préparation`]
    .filter(Boolean).join(' et ');
};

const Today = () => {
  const applications = useApplications();
  const tasks = useTasks();
  const now = today();
  useEffect(() => { document.title = `Aujourd'hui, ${APP_NAME}`; }, []);

  const failed = [applications, tasks].filter(({ isError }) => isError);
  const ready = applications.data && tasks.data;
  const due = ready ? dueItems(applications.data, tasks.data, now) : [];
  const threads = applications.data ? threadsOf(applications.data, now) : [];
  const notSent = early(applications.data ?? []);

  return (
    <Shell>
      <h1 className="text-[1.6875rem] font-extrabold leading-none sm:text-[clamp(2.5rem,8vw,5rem)] sm:leading-[0.95] tracking-[-0.035em]">
        <time dateTime={toIsoDate(now)}>{heading(longDate(now))}</time>
      </h1>
      <div className="mt-5 max-w-[42ch] text-xl leading-snug sm:text-2xl">
        {failed.length > 0 ? (
          <p role="alert">
            Vos candidatures et vos tâches n'ont pas pu être chargées. {failed[0].error?.message}{' '}
            <Button quiet onClick={() => failed.forEach(({ refetch }) => refetch())}>Réessayer</Button>
          </p>
        ) : <p>{ready ? summary(due.length, threads) : 'Chargement…'}</p>}
      </div>

      {ready && (
        <>
          <Section title="À faire" aside={<Link to="/dashboard" className={link}>Toutes les tâches</Link>}>
            {due.length === 0 && <p className="border-t border-line pt-4 text-soft">Les relances, entretiens et tâches apparaissent ici le jour venu.</p>}
            <DueList items={due} now={now} />
          </Section>

          <Section title="Le silence, jour par jour" aside={<Link to="/applications" className={link}>Toutes les candidatures</Link>}>
            {threads.length > 0 ? <Threads threads={threads} now={now} /> : (
              <p className="max-w-[60ch] border-t border-line pt-4 text-soft">
                Chaque candidature envoyée devient un fil. Son encre pâlit tant que l'entreprise ne donne pas signe.
                {applications.data.length === 0 && <> <Link to="/applications" className={link}>Ajouter une candidature</Link></>}
              </p>
            )}
            {notSent && <p className="mt-4">Pas encore {notSent.startsWith('1 ') && !notSent.includes(' et ') ? 'envoyée' : 'envoyées'} : {notSent}.</p>}
          </Section>
        </>
      )}

      <OffersToSort now={now} />
    </Shell>
  );
};

export default Today;
