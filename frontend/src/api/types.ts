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
  type: 'stage' | 'emploi';
  step: Step;
  events: ApplicationEvent[];
  sentOn: string | null;
  sentCertainty: Certainty | null; // null si rien n'a été envoyé
  description: string | null;
  notes: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  jobUrl: string | null;
  salary: string | null;
  location: string | null;
};

export type Task = {
  id: string;
  title: string;
  description: string | null;
  status: 'todo' | 'in_progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  tags: string[];
  dueDate: string | null;
  applicationId: string | null;
};

export type Offer = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  salary: string | null;
  contract: string | null;
  description: string | null;
  url: string;
  source: string;
  publishedAt: string;
  matchScore: number;
};

export type Alert = {
  id: string;
  title: string;
  keywords: string[];
  location: string | null;
  company: string | null;
  contract: string | null;
  frequency: 'daily' | 'weekly';
  active: boolean;
  lastCheck: string | null;
  lastReport: Report | null;
};

export type Profile = {
  phone: string | null;
  address: string | null;
  linkedin: string | null;
  github: string | null;
  website: string | null;
  summary: string | null;
  experiences: Record<string, string>[];
  education: Record<string, string>[];
  languages: Record<string, string>[];
  skills: string[];
  hobbies: string[];
};

export type GeneratedDocument = { id: string; type: 'cv' | 'cover_letter'; filename: string; createdAt: string };
