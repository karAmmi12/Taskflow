import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useRegistrationOpen } from '../api/queries';
import Button from '../ui/Button';
import Field from '../ui/Field';
import { linkClass } from '../ui/link';
import GuestPage from './GuestPage';
import useSession from './session';

const Register = () => {
  const { register, loading, error, clearError } = useSession();
  const registrationOpen = useRegistrationOpen();
  const [mismatch, setMismatch] = useState(false);
  useEffect(() => clearError, [clearError]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { confirmPassword, ...account } = Object.fromEntries(new FormData(event.currentTarget));
    setMismatch(confirmPassword !== account.password);
    if (confirmPassword === account.password) register(account);
  };

  return (
    <GuestPage title="Créer un compte">
      {registrationOpen === false ? <p className="mt-8">Les inscriptions sont fermées.</p> : (
        <form onSubmit={submit} className="mt-8 grid gap-5">
          <Field label="Nom" name="name" required autoComplete="name" />
          <Field label="E-mail" name="email" type="email" required autoComplete="email" />
          <Field label="Mot de passe" name="password" type="password" required minLength={8} autoComplete="new-password" hint="8 caractères au moins." />
          <Field label="Confirmer le mot de passe" name="confirmPassword" type="password" required autoComplete="new-password" />
          {(mismatch || error) && <p role="alert">{mismatch ? 'Les deux mots de passe sont différents.' : error}</p>}
          <Button type="submit" disabled={loading}>Créer le compte</Button>
        </form>
      )}
      <p className="mt-8">Déjà un compte ? <Link to="/login" className={linkClass}>Se connecter</Link></p>
    </GuestPage>
  );
};

export default Register;
