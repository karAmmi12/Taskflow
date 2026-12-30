import type { Step } from '../domain/steps';
import type { Report } from '../domain/offerReport';

export type Certainty = 'exact' | 'to_confirm' | 'unknown';

export type ApplicationEvent = {
  id: string;
  seq: number;
  kind: 'step' | 'follow_up' | 'interview' | 'reply';
  step: Step | null;
  date: string | null;
  certainty: Certainty;
  done: boolean;
};

export type Application = {
  id: string;
  title: string;
  company: string;
  step: Step;
  events: ApplicationEvent[];
  sentOn: string | null;
  sentCertainty: Certainty | null; // null si rien n'a été envoyé
};

export type Task = {
  id: string;
  title: string;
  status: 'todo' | 'in_progress' | 'done';
  dueDate: string | null;
  applicationId: string | null;
};

export type Offer = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  publishedAt: string;
};

export type Alert = { id: string; active: boolean; lastReport: Report | null };
