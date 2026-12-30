import { expect, test } from 'vitest';
import type { Application, ApplicationEvent, Task } from '../api/types';
import { dayOf, longDate, relativeDay, toIsoDate } from './days';
import { dueItems } from './due';
import { summary } from './summary';
import { byLiveliness, threadOf, threadsOf, timeline } from './thread';

const now = dayOf('2026-12-30T00:00:00.000Z');
let seq = 0;
const event = (kind: ApplicationEvent['kind'], date: string | null, extra: Partial<ApplicationEvent> = {}): ApplicationEvent =>
  ({ id: `e${++seq}`, seq, kind, step: null, date: date && `${date}T00:00:00.000Z`, certainty: date ? 'exact' : 'unknown', done: true, ...extra });
const application = (sentOn: string | null, events: ApplicationEvent[] = [], extra: Partial<Application> = {}): Application => ({
  id: `a${++seq}`, title: 'Dév', company: 'Alan', type: 'emploi', step: 'sent', description: null, notes: null,
  contactName: null, contactEmail: null, contactPhone: null, jobUrl: null, salary: null, location: null, sentOn: sentOn && `${sentOn}T00:00:00.000Z`,
  sentCertainty: sentOn ? 'exact' : 'unknown', events: [event('step', sentOn, { step: 'sent' }), ...events], ...extra,
});
const task = (dueDate: string | null, extra: Partial<Task> = {}): Task =>
  ({ id: `t${++seq}`, title: 'Refaire le CV', description: null, priority: 'medium', tags: [], status: 'todo', dueDate: dueDate && `${dueDate}T00:00:00.000Z`, applicationId: null, ...extra });

test('un jour choisi ne dépend pas du fuseau, un clic suit l’heure locale', () => {
  expect(toIsoDate(dayOf('2026-12-30T00:00:00.000Z'))).toBe('2026-12-30');
  expect(toIsoDate(dayOf(new Date(2026, 11, 30, 0, 30).toISOString()))).toBe('2026-12-30');
  expect(toIsoDate(dayOf(new Date(2026, 11, 30, 23, 30).toISOString()))).toBe('2026-12-30');
  expect(longDate(now)).toBe('mercredi 30 décembre');
  expect([-3, -1, 0, 1, 7].map((gap) => relativeDay(now + gap, now)))
    .toEqual(['il y a 3 jours', 'hier', "aujourd'hui", 'demain', 'dans 7 jours']);
});

test('le silence part de l’envoi, et une relance ne le rompt pas', () => {
  const thread = threadOf(application('2026-12-10', [event('follow_up', '2026-12-20')]), now);
  expect(thread).toMatchObject({ silence: 20, status: '20 jours de silence', waiting: true });
  expect(thread.marks.map(({ kind }) => kind)).toEqual(['sent', 'follow_up']);
});

test('une réponse ou un entretien passé remet le silence à zéro', () => {
  expect(threadOf(application('2026-12-01', [event('reply', '2026-12-29')]), now).status).toBe('1 jour de silence');
  expect(threadOf(application('2026-12-01', [event('interview', '2026-12-30')]), now).status).toBe("Réponse aujourd'hui");
});

test('une relance pas encore faite reste une relance, jamais un signe de l’entreprise', () => {
  const planned = (date: string) => threadOf(application('2026-12-10', [event('follow_up', date, { done: false })]), now);
  expect(planned('2026-12-28')).toMatchObject({ silence: 20, waiting: true });
  expect(planned('2026-12-28').marks.at(-1)).toMatchObject({ kind: 'follow_up', done: false, due: true, label: 'Relance à faire' });
  expect(planned('2027-01-03').marks.at(-1)).toMatchObject({ kind: 'follow_up', done: false, due: false });
});

test('une date inconnue ou à confirmer est dite, jamais devinée', () => {
  expect(threadOf(application(null), now)).toMatchObject({ silence: null, start: null, status: "Date d'envoi inconnue" });
  expect(threadOf(application('2026-12-28', [], { sentCertainty: 'to_confirm' }), now).status).toBe('2 jours de silence, date à confirmer');
  const undated = event('step', null, { step: 'interview' });
  expect(threadOf(application('2026-12-01', [undated]), now)).toMatchObject({ silence: null, status: 'Dernière réponse : date inconnue' });
  expect(threadOf(application('2026-12-01', [undated, event('reply', '2026-12-20')]), now).silence).toBe(10);
});

test('un entretien à venir passe avant le silence', () => {
  const thread = threadOf(application('2026-12-01', [event('interview', '2027-01-06', { done: false })]), now);
  expect(thread.status).toBe('Entretien dans 7 jours');
  expect(thread.marks.at(-1)).toMatchObject({ kind: 'sign', done: false, due: false });
  expect(thread.waiting).toBe(false);
});

test('les fils vont du plus vivant au plus silencieux, sans les candidatures finies ou pas envoyées', () => {
  const early = (events: ApplicationEvent[] = []) => ({ ...application(null, [], { step: 'preparing', sentCertainty: null }), events });
  const list = [
    application('2026-11-01', [], { company: 'Vieille' }), application(null, [], { company: 'Inconnue' }),
    application('2026-12-29', [], { company: 'Récente' }), application('2026-12-01', [], { step: 'rejected' }),
    early(), { ...early([event('interview', '2027-01-02', { done: false })]), company: 'Prévue' },
  ];
  expect(threadsOf(list, now).map(({ company }) => company)).toEqual(['Récente', 'Vieille', 'Inconnue', 'Prévue']);
});

test('à faire : retards et jour même, sans le futur, le fait ni les candidatures finies', () => {
  const late = application('2026-12-01', [event('follow_up', '2026-12-28', { done: false })], { company: 'Doctolib' });
  const list = [
    late,
    application('2026-12-01', [event('interview', '2026-12-30', { done: false }), event('follow_up', '2026-12-31', { done: false })]),
    application('2026-12-01', [event('follow_up', '2026-12-20', { done: false })], { step: 'closed' }),
  ];
  const tasks = [task('2026-12-29', { applicationId: late.id }), task('2026-12-29', { status: 'done' }), task('2027-01-01'), task(null)];
  expect(dueItems(list, tasks, now).map(({ title, detail }) => [title, detail])).toEqual([
    ['Relancer Doctolib', 'Dév'], ['Refaire le CV', 'Doctolib'], ['Entretien avec Alan', 'Dév'],
  ]);
});

test('la phrase d’ouverture compte les candidatures sans date, sans inventer leur durée', () => {
  const of = (...dates: (string | null)[]) => summary(0, dates.map((date) => threadOf(application(date), now))).replace("Rien à faire aujourd'hui.", '').trim();
  expect(of()).toBe('');
  expect(of('2026-12-30')).toBe('');
  expect(of('2026-12-29')).toBe('Une candidature attend un signe depuis 1 jour.');
  expect(of(null)).toBe('Une candidature attend un signe, sans date connue.');
  expect(of('2026-12-20', '2026-12-10')).toBe('2 candidatures attendent un signe, la plus ancienne depuis 20 jours.');
  expect(of('2026-12-20', null)).toBe('2 candidatures attendent un signe, dont une sans date connue. Le plus long silence mesuré : 10 jours.');
  expect(of(null, null)).toBe('2 candidatures attendent un signe, toutes sans date connue.');
  const early = { ...application(null, [], { step: 'preparing', sentCertainty: null }), events: [event('interview', '2026-12-20', { done: false })] };
  expect(threadOf(early, now).waiting).toBe(false);
});

test('le fil suit l’ordre des faits ; sans date, un événement garde sa place, et le prévu vient en dernier', () => {
  const [sent, undated, planned, late] = [
    event('step', '2026-12-10', { step: 'sent' }), event('step', null, { step: 'interview' }),
    event('interview', '2026-12-12', { done: false }), event('reply', '2026-12-05'),
  ];
  expect(timeline([sent, undated, planned, late])).toEqual([late, sent, undated, planned]);
});

test('dans une étape, le prochain entretien passe avant les silences', () => {
  const later = application('2026-12-01', [event('interview', '2027-01-20', { done: false })], { company: 'Plus tard' });
  const sooner = application('2026-12-01', [event('interview', '2027-01-02', { done: false })], { company: 'Bientôt' });
  const quiet = application('2026-12-29', [], { company: 'Silence' });
  expect([quiet, later, sooner].sort(byLiveliness(now)).map(({ company }) => company)).toEqual(['Bientôt', 'Plus tard', 'Silence']);
});
