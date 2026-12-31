import { useState, type FormEvent } from 'react';
import { useChange, useProfile } from '../api/queries';
import type { Entry, Profile } from '../api/types';
import Button from '../ui/Button';
import Field from '../ui/Field';
import Loaded from '../ui/Loaded';
import { readForm, splitList } from '../ui/form';
import EntryList from './EntryList';

// Un élément ajouté reçoit son identifiant à l'enregistrement ; le garder évite d'en changer au suivant.
const withIds = (saved: Entry[]) => (current: Entry[]) => current.map((entry, index) => (entry.id ? entry : { ...saved[index], ...entry }));

const Form = ({ profile }: { profile: Profile }) => {
  const change = useChange<{ profile: Profile }>('profile');
  const [experiences, setExperiences] = useState(profile.experiences);
  const [education, setEducation] = useState(profile.education);
  const [languages, setLanguages] = useState(profile.languages);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { skills, hobbies, ...rest } = readForm(event.currentTarget);
    change.mutate({
      method: 'put', path: 'profiles',
      body: { ...rest, skills: splitList(skills), hobbies: splitList(hobbies), experiences, education, languages },
    }, {
      onSuccess: ({ profile: saved }) => {
        setExperiences(withIds(saved.experiences));
        setEducation(withIds(saved.education));
        setLanguages(withIds(saved.languages));
      },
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
        <Field label="Compétences" name="skills" className="sm:col-span-2" defaultValue={profile.skills.map(({ name }) => name).join(', ')} hint="Séparées par des virgules." />
        <Field label="Centres d'intérêt" name="hobbies" className="sm:col-span-2" defaultValue={profile.hobbies.join(', ')} hint="Séparés par des virgules." />
      </div>
      <EntryList kind="experiences" entries={experiences} onChange={setExperiences} />
      <EntryList kind="education" entries={education} onChange={setEducation} />
      <EntryList kind="languages" entries={languages} onChange={setLanguages} />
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
