import { LogOut, Moon, Settings, Sun } from 'lucide-react';
import { useLayoutEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { APP_NAME } from '../brand';
import { dayOf, relativeDay, today } from '../domain/days';
import useSession from '../session/session';
import ConfirmButton from './ConfirmButton';
import { useTheme } from './theme';

const ENTRIES = [
  { to: '/', label: "Aujourd'hui" },
  { to: '/candidatures', label: 'Candidatures' },
  { to: '/dossier', label: 'Dossier' },
];

const iconButton = 'grid size-11 cursor-pointer place-items-center rounded-md text-soft hover:text-ink';

const clock = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' });

const DemoNotice = ({ until, onLeave }: { until: string; onLeave: () => void }) => (
  <aside aria-label="Démonstration" className="border-b border-line">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 px-5 py-1 sm:px-8">
      <p className="py-1.5">Démonstration : tout est inventé, et sera effacé {relativeDay(dayOf(until), today())} à {clock.format(new Date(until)).replace(':', ' h ')}.</p>
      <ConfirmButton label="Quitter la démo" question="Vos essais seront effacés tout de suite." keep="Rester" onConfirm={onLeave} />
    </div>
  </aside>
);

const Shell = () => {
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  // Une nouvelle page s'ouvre en haut ; « Précédent » garde la place du navigateur.
  useLayoutEffect(() => {
    if (navigation === 'POP') return;
    window.scrollTo(0, 0);
    // Le lien suivi a disparu avec l'ancienne page : le clavier reprend au contenu, pas au menu.
    if (document.activeElement === document.body) document.getElementById('contenu')?.focus();
  }, [pathname, navigation]);
  const { user, logout } = useSession();
  const { dark, toggle } = useTheme();
  const [error, setError] = useState<string>();
  const leave = async () => setError((await logout()).error);
  const demoUntil = user?.demoExpiresAt;
  const themeLabel = dark ? 'Passer en mode clair' : 'Passer en mode sombre';

  return (
    <div className="min-h-dvh">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:bg-paper focus:p-3">
        Aller au contenu
      </a>
      {demoUntil && <DemoNotice until={demoUntil} onLeave={leave} />}
      <header className="mx-auto flex max-w-6xl items-center gap-8 px-5 pt-4 sm:px-8 sm:pt-6">
        <Link to="/" className="text-lg font-extrabold tracking-tight">{APP_NAME}</Link>
        {/* En bas de l'écran sur mobile, à portée de pouce. */}
        <nav
          aria-label="Principale"
          className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] sm:static sm:gap-7 sm:border-0 sm:pb-0"
        >
          {ENTRIES.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `grid min-h-14 flex-1 place-items-center font-medium decoration-2 underline-offset-8 sm:min-h-11 ${
                isActive ? 'underline' : 'text-soft hover:text-ink'}`}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="-mr-3 ml-auto flex items-center">
          <span className="mr-2 hidden text-soft md:inline">{user?.name}</span>
          <button type="button" className={iconButton} onClick={toggle} aria-label={themeLabel} title={themeLabel}>
            {dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}
          </button>
          <Link to="/reglages" className={iconButton} aria-label="Réglages" title="Réglages"><Settings size={20} aria-hidden /></Link>
          {!demoUntil && (
            <button type="button" className={iconButton} onClick={leave} aria-label="Se déconnecter" title="Se déconnecter">
              <LogOut size={20} aria-hidden />
            </button>
          )}
        </div>
      </header>
      {error && <p role="alert" className="mx-auto max-w-6xl px-5 sm:px-8">Déconnexion impossible. {error}</p>}
      <main id="contenu" tabIndex={-1} className="outline-none mx-auto max-w-6xl px-5 pb-32 pt-10 sm:px-8 sm:pb-24 sm:pt-16"><Outlet /></main>
    </div>
  );
};

export default Shell;
