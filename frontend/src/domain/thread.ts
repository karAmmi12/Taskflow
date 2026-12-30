import type { Application, ApplicationEvent } from '../api/types';
import { ENDED } from './steps';
import { dayOf, plural, relativeDay, shortDate, type Day } from './days';

// Une candidature en cours, vue comme un fil : quand l'entreprise a-t-elle donné signe pour la dernière fois ?

// `done` : fait ou seulement prévu. `due` : prévu, et le jour est venu.
export type Mark = { id: string; kind: 'sent' | 'follow_up' | 'sign'; day: Day; done: boolean; due: boolean; label: string };

export type Thread = {
  id: string;
  title: string;
  company: string;
  sent: boolean;
  start: Day | null; // Jour de l'envoi, null s'il est inconnu
  lastSign: Day | null; // Dernier signe de l'entreprise, ou l'envoi à défaut
  silence: number | null; // Jours depuis lastSign
  marks: Mark[];
  interview: Day | null; // Prochain entretien prévu
  waiting: boolean; // Rien à attendre d'autre qu'un signe de l'entreprise
  status: string;
};

export const isOngoing = ({ step }: Application) => !ENDED.includes(step);

// Une relance vient de l'utilisateur : elle ne rompt pas le silence.
const isSign = ({ kind, step, done }: ApplicationEvent) =>
  done && (kind === 'reply' || kind === 'interview' || step === 'interview' || step === 'proposal');

const LABELS = { step: 'Étape', follow_up: 'Relance', interview: 'Entretien', reply: 'Réponse' };
const labelOf = ({ kind, step }: ApplicationEvent) => (step === 'proposal' ? 'Proposition' : step === 'interview' ? 'Entretien obtenu' : LABELS[kind]);

const nextInterview = (marks: Mark[], now: Day) => marks.find(({ kind, done, day }) => kind === 'sign' && !done && day >= now);

const statusOf = (now: Day, { sent, unsure, marks, silence, interviewed }: {
  sent: boolean; unsure: boolean; marks: Mark[]; silence: number | null; interviewed: boolean;
}) => {
  const interview = nextInterview(marks, now);
  if (interview) return `Entretien ${relativeDay(interview.day, now)}`;
  if (!sent) return 'Pas encore envoyée';
  if (silence === null) return interviewed ? 'Dernière réponse : date inconnue' : "Date d'envoi inconnue";
  if (silence === 0) return interviewed ? "Réponse aujourd'hui" : "Envoyée aujourd'hui";
  return `${plural(silence, 'jour')} de silence${unsure ? ', date à confirmer' : ''}`;
};

export const threadOf = (application: Application, now: Day): Thread => {
  const { id, title, company, events, sentOn, sentCertainty } = application;
  const sent = sentCertainty !== null;
  const start = sentOn ? dayOf(sentOn) : null;

  const signs = sent ? events.filter(isSign) : [];
  const dated = signs.filter(({ date }) => date).sort((a, b) => dayOf(a.date!) - dayOf(b.date!));
  const latest = dated.at(-1);
  // Un signe enregistré après le dernier signe daté, mais sans date : on ne sait plus mesurer le silence.
  const lost = signs.some(({ date, seq }) => !date && seq > (latest?.seq ?? -1));
  const lastSign = lost ? null : latest ? dayOf(latest.date!) : start;
  const silence = lastSign === null ? null : Math.max(0, now - lastSign);

  const marks = events.flatMap((event): Mark[] => {
    if (!event.date) return [];
    const day = dayOf(event.date);
    const { id, done } = event;
    const base = { id, day, done, due: !done && day <= now };
    if (event.kind === 'follow_up') return [{ ...base, kind: 'follow_up', label: done ? 'Relance' : 'Relance à faire' }];
    if (!done) return [{ ...base, kind: 'sign', label: 'Entretien prévu' }];
    if (isSign(event)) return [{ ...base, kind: 'sign', label: labelOf(event) }];
    return [];
  });
  if (start !== null) marks.unshift({ id: 'sent', kind: 'sent', day: start, done: true, due: false, label: 'Envoi' });

  const interview = nextInterview(marks, now)?.day ?? null;
  return {
    interview,
    waiting: sent && silence !== 0 && interview === null,
    id, title, company, sent, start, lastSign, silence, marks,
    status: statusOf(now, { sent, unsure: !latest && sentCertainty === 'to_confirm', marks, silence, interviewed: signs.length > 0 }),
  };
};

// Les événements dans l'ordre des faits, ceux encore prévus à la fin.
// Sans date, un événement garde sa place après celui enregistré juste avant lui.
export const timeline = (events: ApplicationEvent[]) => {
  let previous = -Infinity;
  return events
    .map((event) => {
      if (event.date) previous = dayOf(event.date);
      return { event, day: previous };
    })
    .sort((a, b) => Number(b.event.done) - Number(a.event.done) || (a.day === b.day ? 0 : a.day - b.day) || a.event.seq - b.event.seq)
    .map(({ event }) => event);
};

export const describeMarks = ({ marks }: Thread) => marks.map(({ label, day }) => `${label} : ${shortDate(day)}`).join(', ');

const compare = (a: number | null, b: number | null) => (a === b ? 0 : (a ?? Infinity) - (b ?? Infinity));

// Dans une même étape : le prochain entretien d'abord, puis du plus vivant au plus silencieux.
export const byLiveliness = (now: Day) => (a: Application, b: Application) => {
  const [first, second] = [threadOf(a, now), threadOf(b, now)];
  return compare(first.interview, second.interview) || compare(first.silence, second.silence) || a.company.localeCompare(b.company, 'fr');
};

// Les fils à montrer, du plus vivant au plus silencieux.
export const threadsOf = (applications: Application[], now: Day) =>
  applications
    .filter((application) => isOngoing(application) && (application.sentCertainty !== null || application.events.some(({ done }) => !done)))
    .map((application) => threadOf(application, now))
    .sort((a, b) => compare(a.silence, b.silence) || a.company.localeCompare(b.company, 'fr'));
