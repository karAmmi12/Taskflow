import type { Application, ApplicationEvent } from '../api/types';
import { dayOf, plural, relativeDay, shortDate, type Day } from './days';

// Une candidature en cours, vue comme un fil : quand l'entreprise a-t-elle donné signe pour la dernière fois ?

export type Mark = { id: string; kind: 'sent' | 'follow_up' | 'sign' | 'planned'; day: Day; due: boolean; label: string };

export type Thread = {
  id: string;
  title: string;
  company: string;
  sent: boolean;
  start: Day | null; // Jour de l'envoi, null s'il est inconnu
  lastSign: Day | null; // Dernier signe de l'entreprise, ou l'envoi à défaut
  silence: number | null; // Jours depuis lastSign
  marks: Mark[];
  waiting: boolean; // Rien à attendre d'autre qu'un signe de l'entreprise
  status: string;
};

const ENDED = ['accepted', 'rejected', 'closed'];
export const isOngoing = ({ step }: Application) => !ENDED.includes(step);

// Une relance vient de l'utilisateur : elle ne rompt pas le silence.
const isSign = ({ kind, step, done }: ApplicationEvent) =>
  done && (kind === 'reply' || kind === 'interview' || step === 'interview' || step === 'proposal');

const INTERVIEW_AHEAD = 'Entretien prévu';
const LABELS = { step: 'Étape', follow_up: 'Relance', interview: 'Entretien', reply: 'Réponse' };
const labelOf = ({ kind, step }: ApplicationEvent) => (step === 'proposal' ? 'Proposition' : step === 'interview' ? 'Entretien obtenu' : LABELS[kind]);

const statusOf = (now: Day, { sent, unsure, marks, silence, interviewed }: {
  sent: boolean; unsure: boolean; marks: Mark[]; silence: number | null; interviewed: boolean;
}) => {
  const interview = marks.find(({ kind, day, label }) => kind === 'planned' && label === INTERVIEW_AHEAD && day >= now);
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
    const base = { id: event.id, day, due: !event.done && day <= now };
    if (!event.done) return [{ ...base, kind: 'planned', label: `${labelOf(event)} prévu${event.kind === 'follow_up' ? 'e' : ''}` }];
    if (isSign(event)) return [{ ...base, kind: 'sign', label: labelOf(event) }];
    if (event.kind === 'follow_up') return [{ ...base, kind: 'follow_up', label: 'Relance' }];
    return [];
  });
  if (start !== null) marks.unshift({ id: 'sent', kind: 'sent', day: start, due: false, label: 'Envoi' });

  const interviewAhead = marks.some(({ kind, day, label }) => kind === 'planned' && label === INTERVIEW_AHEAD && day >= now);

  return {
    waiting: silence !== null && silence > 0 && !interviewAhead,
    id, title, company, sent, start, lastSign, silence, marks,
    status: statusOf(now, { sent, unsure: !latest && sentCertainty === 'to_confirm', marks, silence, interviewed: signs.length > 0 }),
  };
};

export const describeMarks = ({ marks }: Thread) => marks.map(({ label, day }) => `${label} : ${shortDate(day)}`).join(', ');

// Les fils à montrer, du plus vivant au plus silencieux.
export const threadsOf = (applications: Application[], now: Day) =>
  applications
    .filter((application) => isOngoing(application) && (application.sentCertainty !== null || application.events.some(({ done }) => !done)))
    .map((application) => threadOf(application, now))
    .sort((a, b) => (a.silence ?? Infinity) - (b.silence ?? Infinity) || a.company.localeCompare(b.company, 'fr'));
