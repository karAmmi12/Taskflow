import { useState, type FormEvent } from 'react';
import { useChange, useProfile } from '../api/queries';
import type { Profile } from '../api/types';
import Button from '../ui/Button';
import Field from '../ui/Field';
import Loaded from '../ui/Loaded';
import { readForm, splitList } from '../ui/form';
import EntryList from './EntryList';

const Form = ({ profile }: { profile: Profile }) => {
  const change = useChange('profile');
  const [experiences, setExperiences] = useState(profile.experiences);
  const [education, setEducation] = useState(profile.education);
  const [languages, setLanguages] = useState(profile.languages);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { skills, hobbies, ...rest } = readForm(event.currentTarget);
    change.mutate({
      method: 'put', path: 'profiles',
      body: { ...rest, skills: splitList(skills), hobbies: splitList(hobbies), experiences, education, languages },
    });
  };

  return (
    // Un changement après l'enregistrement efface « Enregistré ».
    <form onSubmit={submit} onChange={() => change.isSuccess && change.reset()} className="mt-8 max-w-3xl">
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <Field label="Présentation" name="summary" as="textarea" className="sm:col-span-2" defaultValue={profile.summary ?? ''} />
        <Field label="Téléphone" name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone ?? ''} />
        <Field label="Adresse" name="address" autoComplete="street-address" defaultValue={profile.address ?? ''} />
        <Field label="LinkedIn" name="linkedin" defaultValue={profile.linkedin ?? ''} />
        <Field label="GitHub" name="github" defaultValue={profile.github ?? ''} />
        <Field label="Site web" name="website" defaultValue={profile.website ?? ''} />
        <Field label="Compétences" name="skills" className="sm:col-span-2" defaultValue={profile.skills.join(', ')} hint="Séparées par des virgules." />
        <Field label="Centres d'intérêt" name="hobbies" className="sm:col-span-2" defaultValue={profile.hobbies.join(', ')} hint="Séparés par des virgules." />
      </div>
      <EntryList
        legend="Expériences" add="Ajouter une expérience" entries={experiences} onChange={setExperiences}
        columns={[
          { name: 'title', label: 'Poste', required: true }, { name: 'company', label: 'Entreprise', required: true },
          { name: 'startDate', label: 'Début' }, { name: 'endDate', label: 'Fin' }, { name: 'description', label: 'Missions', long: true },
        ]}
      />
      <EntryList
        legend="Formations" add="Ajouter une formation" entries={education} onChange={setEducation}
        columns={[
          { name: 'degree', label: 'Diplôme', required: true }, { name: 'institution', label: 'Établissement', required: true },
          { name: 'year', label: 'Année' }, { name: 'description', label: 'Mention ou spécialité' },
        ]}
      />
      <EntryList
        legend="Langues" add="Ajouter une langue" entries={languages} onChange={setLanguages}
        columns={[
          { name: 'language', label: 'Langue', required: true },
          { name: 'level', label: 'Niveau', options: ['Débutant', 'Intermédiaire', 'Avancé', 'Bilingue', 'Natif'] },
          { name: 'comment', label: 'Précision' },
        ]}
      />
      <div className="mt-12 flex items-center gap-6 border-t border-line pt-6">
        <Button type="submit" disabled={change.isPending}>Enregistrer le profil</Button>
        <span role="status">{change.isSuccess && 'Enregistré.'}</span>
      </div>
      {change.isError && <p role="alert" className="mt-3">Rien n'a été enregistré. {change.error.message}</p>}
    </form>
  );
};

const ProfilePage = () => <Loaded query={useProfile()}>{(profile) => <Form profile={profile} />}</Loaded>;

export default ProfilePage;
