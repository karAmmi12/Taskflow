import { useEffect, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useRegistrationOpen } from '../api/queries';
import Button from '../ui/Button';
import Field from '../ui/Field';
import { linkClass } from '../ui/link';
import GuestPage from './GuestPage';
import useSession from './session';

const Login = () => {
  const { login, loading, error, clearError } = useSession();
  const registrationOpen = useRegistrationOpen();
  useEffect(() => clearError, [clearError]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    login(Object.fromEntries(new FormData(event.currentTarget)));
  };

  return (
    <GuestPage title="Se connecter">
      <form onSubmit={submit} className="mt-8 grid gap-5">
        <Field label="E-mail" name="email" type="email" required autoComplete="email" />
        <Field label="Mot de passe" name="password" type="password" required autoComplete="current-password" />
        {error && <p role="alert">{error}</p>}
        <Button type="submit" disabled={loading}>Se connecter</Button>
      </form>
      {registrationOpen && <p className="mt-8">Pas encore de compte ? <Link to="/register" className={linkClass}>Créer un compte</Link></p>}
    </GuestPage>
  );
};

export default Login;
