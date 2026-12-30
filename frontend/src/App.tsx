import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { queryClient } from './api/queries';
import Applications from './pages/Applications';
import Dashboard from './pages/Dashboard';
import Documents from './pages/Documents';
import JobAlerts from './pages/JobAlerts';
import JobOffers from './pages/JobOffers';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import Register from './pages/Register';
import RequireSession from './session/RequireSession';
import useSession from './session/session';
import Today from './today/Today';
import Button from './ui/Button';

const PRIVATE: [string, ReactNode][] = [
  ['/', <Today />],
  ['/dashboard', <Dashboard />],
  ['/applications', <Applications />],
  ['/job-alerts', <JobAlerts />],
  ['/job-offers', <JobOffers />],
  ['/documents', <Documents />],
];

const App = () => {
  const { status, isAuthenticated, restore } = useSession();
  useEffect(() => { restore(); }, [restore]);

  if (status === 'loading') return null;
  if (status === 'unreachable') {
    return (
      <main role="alert" className="shell grid min-h-dvh place-content-center gap-4 bg-paper p-6 text-ink">
        <p className="text-xl">Le serveur ne répond pas. Vérifiez votre connexion.</p>
        <Button onClick={restore}>Réessayer</Button>
      </main>
    );
  }

  const guest = (page: ReactNode) => (isAuthenticated ? <Navigate to="/" replace /> : page);
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {PRIVATE.map(([path, page]) => <Route key={path} path={path} element={<RequireSession>{page}</RequireSession>} />)}
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/login" element={guest(<Login />)} />
          <Route path="/register" element={guest(<Register />)} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
