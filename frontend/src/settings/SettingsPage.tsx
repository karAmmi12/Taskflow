import { useState } from 'react';
import useSession from '../session/session';
import Button from '../ui/Button';
import Field from '../ui/Field';
import Page from '../ui/Page';
import Section from '../ui/Section';
import { useTheme, type Choice } from '../ui/theme';

const SettingsPage = () => {
  const { user, logout } = useSession();
  const { choice, choose } = useTheme();
  const [error, setError] = useState<string>();
  return (
    <Page title="Réglages">
      <Section title="Affichage">
        <div className="border-t border-line pt-4">
          <Field label="Thème" as="select" className="max-w-xs" value={choice} onChange={(event) => choose(event.target.value as Choice)}>
            <option value="system">Comme l'appareil</option><option value="light">Clair</option><option value="dark">Sombre</option>
          </Field>
        </div>
      </Section>
      <Section title="Compte">
        <div className="border-t border-line pt-4">
          <p className="font-semibold">{user?.name}</p>
          <p className="break-all text-soft">{user?.email}</p>
          {user?.demoExpiresAt
            ? <p className="mt-4 max-w-[60ch]">Ce compte de démonstration n'a pas de mot de passe. « Quitter la démo », en haut de la page, l'efface.</p>
            : <Button className="mt-4" onClick={async () => setError((await logout()).error)}>Se déconnecter</Button>}
          {error && <p role="alert" className="mt-3">Déconnexion impossible. {error}</p>}
        </div>
      </Section>
    </Page>
  );
};

export default SettingsPage;
