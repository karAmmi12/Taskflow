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

export type Entry = Record<string, string>; // `id` compris, sauf pour un élément tout juste ajouté
export type Skill = { id?: string; name: string };
type Lists = { experiences: Entry[]; education: Entry[]; languages: Entry[]; skills: Skill[]; hobbies: string[] };

type ProfileText = 'phone' | 'address' | 'linkedin' | 'github' | 'website' | 'summary';
export type Profile = Record<ProfileText, string | null> & Lists;

export type CvContent = Record<ProfileText | 'name' | 'email' | 'headline', string> & Lists;
export type LetterContent = Record<'name' | 'email' | 'phone' | 'address' | 'company' | 'date' | 'subject' | 'body', string>;

type DocumentBase = { id: string; title: string; applicationId: string | null; createdAt: string; updatedAt: string };
// Un PDF d'avant l'éditeur (`editable` faux) se télécharge seulement.
export type DocumentSummary = DocumentBase & { type: 'cv' | 'cover_letter'; editable: boolean };
export type CvDocument = DocumentBase & { type: 'cv'; template: 'single' | 'double'; content: CvContent };
export type LetterDocument = DocumentBase & { type: 'cover_letter'; content: LetterContent };
export type OpenedDocument = { document: CvDocument | LetterDocument; html: string };
