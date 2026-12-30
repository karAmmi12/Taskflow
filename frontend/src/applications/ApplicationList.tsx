import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApplications } from '../api/queries';
import type { Application } from '../api/types';
import { dayOf, fullDate, today } from '../domain/days';
import { ENDED, STEPS } from '../domain/steps';
import { byLiveliness, threadOf } from '../domain/thread';
import Field from '../ui/Field';
import Loaded from '../ui/Loaded';
import Section from '../ui/Section';

// Du plus avancé au moins avancé, puis les fins.
const ORDER = [...STEPS.filter(({ code }) => !ENDED.includes(code)).reverse(), ...STEPS.filter(({ code }) => ENDED.includes(code))];

const note = (application: Application) => {
  if (ENDED.includes(application.step)) {
    const date = application.events.findLast(({ kind }) => kind === 'step')?.date;
    return date ? `le ${fullDate(dayOf(date))}` : 'date inconnue';
  }
  const { sent, marks, status } = threadOf(application, today());
  return sent || marks.length > 0 ? status : application.location;
};

const ApplicationList = () => {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const text = search.trim().toLocaleLowerCase('fr');
  const matches = (application: Application) =>
    (!type || application.type === type) && `${application.company} ${application.title}`.toLocaleLowerCase('fr').includes(text);

  return (
    <Loaded query={useApplications()}>
      {(all) => {
        if (all.length === 0) return <p className="mt-8 text-soft">Aucune candidature. Ajoutez-en une, ou gardez une offre à trier.</p>;
        const shown = all.filter(matches);
        return (
          <>
            <div className="mt-8 flex flex-wrap gap-4">
              <Field label="Entreprise ou poste" type="search" className="min-w-0 flex-1 basis-60" value={search} onChange={(event) => setSearch(event.target.value)} />
              <Field label="Type" as="select" className="basis-40" value={type} onChange={(event) => setType(event.target.value)}>
                <option value="">Tous</option>
                <option value="emploi">Emploi</option>
                <option value="stage">Stage</option>
              </Field>
            </div>
            {shown.length === 0 && <p role="status" className="mt-8 text-soft">Aucune candidature ne correspond.</p>}
            {ORDER.map(({ code, label, plural }) => {
              const rows = shown.filter(({ step }) => step === code).sort(byLiveliness(today()));
              return rows.length > 0 && (
                <Section key={code} title={`${rows.length > 1 ? plural : label} (${rows.length})`}>
                  <ul className="border-b border-line">
                    {rows.map((application) => (
                      <li key={application.id} className="border-t border-line">
                        <Link to={`/candidatures/${application.id}`} className="group flex items-baseline justify-between gap-6 py-3">
                          <span className="min-w-0">
                            <span className="block truncate font-semibold decoration-line underline-offset-4 group-hover:underline">{application.company}</span>
                            <span className="block truncate text-soft">{application.title}</span>
                          </span>
                          <span className="max-w-[45%] shrink-0 text-right text-sm sm:text-base">{note(application)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Section>
              );
            })}
          </>
        );
      }}
    </Loaded>
  );
};

export default ApplicationList;
