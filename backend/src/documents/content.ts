import { readInput } from '../input.ts';
import { COLUMNS, entries, skills, text, texts, type Entry, type Profile, type Skill } from '../profile.ts';

// Ce que l'utilisateur écrit, séparé de sa mise en page. C'est une copie du profil :
// la modifier ne touche ni le profil ni les autres documents.

type Sender = { name: string; email: string; phone: string; address: string };

export type CvContent = Sender & {
    headline: string; linkedin: string; github: string; website: string; summary: string;
    experiences: Entry[]; education: Entry[]; languages: Entry[]; skills: Skill[]; hobbies: string[];
};
export type LetterContent = Sender & { company: string; date: string; subject: string; body: string };

type Target = { title: string; company: string } | null;

const senderOf = ({ user, phone, address }: Profile): Sender =>
    ({ name: user.name, email: user.email, phone: phone ?? '', address: address ?? '' });

export const newCv = (profile: Profile, target: Target): CvContent => ({
    ...senderOf(profile),
    headline: target?.title ?? '',
    linkedin: profile.linkedin ?? '', github: profile.github ?? '', website: profile.website ?? '', summary: profile.summary ?? '',
    experiences: profile.experiences as Entry[], education: profile.education as Entry[], languages: profile.languages as Entry[],
    skills: profile.skills as Skill[], hobbies: profile.hobbies
});

export const newLetter = (profile: Profile, target: Target): LetterContent => ({
    ...senderOf(profile),
    company: target?.company ?? '',
    date: `Le ${new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(new Date())}`,
    subject: target ? `Candidature au poste : ${target.title}` : '',
    body: ''
});

const sender = { name: text, email: text, phone: text, address: text };

// Un champ absent garde sa valeur précédente.
export const readCv = (previous: CvContent, body: unknown): CvContent => ({
    ...previous,
    ...readInput({
        ...sender, headline: text, linkedin: text, github: text, website: text, summary: text, hobbies: texts,
        skills: skills(previous.skills),
        experiences: entries(COLUMNS.experiences, previous.experiences),
        education: entries(COLUMNS.education, previous.education),
        languages: entries(COLUMNS.languages, previous.languages)
    }, body)
});

export const readLetter = (previous: LetterContent, body: unknown): LetterContent =>
    ({ ...previous, ...readInput({ ...sender, company: text, date: text, subject: text, body: text }, body) });
