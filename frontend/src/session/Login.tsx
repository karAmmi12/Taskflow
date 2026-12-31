import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAccess } from '../api/queries';
import Button from '../ui/Button';
import Field from '../ui/Field';
import { linkClass } from '../ui/link';
import GuestPage from './GuestPage';
import useSession from './session';

const Login = () => {
  const { login, startDemo, loading, error, demoEnded, clearError } = useSession();
  const access = useAccess();
  const [trying, setTrying] = useState(false); // La dernière demande était « Essayer »
  useEffect(() => clearError, [clearError]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTrying(false);
    login(Object.fromEntries(new FormData(event.currentTarget)));
  };
  const alert = error && <p role="alert">{error}</p>;

  return (
    <GuestPage title="Se connecter">
      {demoEnded && <p role="status" className="mt-6">Votre démonstration est terminée, son contenu est effacé.</p>}
      <form onSubmit={submit} className="mt-8 grid gap-5">
        <Field label="E-mail" name="email" type="email" required autoComplete="email" />
        <Field label="Mot de passe" name="password" type="password" required autoComplete="current-password" />
        {!trying && alert}
        <Button type="submit" disabled={loading}>Se connecter</Button>
      </form>
      {access?.registrationOpen && <p className="mt-8">Pas encore de compte ? <Link to="/register" className={linkClass}>Créer un compte</Link></p>}
      {access?.demoOpen && (
        <section aria-labelledby="demo" className="mt-10 border-t border-line pt-6">
          <h2 id="demo" className="text-xl font-bold tracking-tight">Découvrir sans compte</h2>
          <p className="mt-2">Une recherche d'emploi inventée, à modifier comme vous voulez. Tout est effacé après 24 heures.</p>
          <p className="mb-4 font-semibold">N'entrez pas de données personnelles.</p>
          <div className="grid gap-3">
            <Button disabled={loading} onClick={() => { setTrying(true); startDemo(); }}>{trying && loading ? 'Préparation…' : 'Essayer'}</Button>
            {trying && alert}
          </div>
        </section>
      )}
    </GuestPage>
  );
};

export default Login;
