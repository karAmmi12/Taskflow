import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { queryClient } from './api/queries';
import AlertsPage from './alerts/AlertsPage';
import { EditApplication, NewApplication } from './applications/ApplicationForm';
import ApplicationList from './applications/ApplicationList';
import ApplicationPage from './applications/ApplicationPage';
import ApplicationsLayout from './applications/ApplicationsLayout';
import DocumentPage from './dossier/DocumentPage';
import DocumentsPage from './dossier/DocumentsPage';
import DossierLayout from './dossier/DossierLayout';
import ProfilePage from './dossier/ProfilePage';
import OffersPage from './offers/OffersPage';
import Login from './session/Login';
import Register from './session/Register';
import RequireSession from './session/RequireSession';
import useSession from './session/session';
import SettingsPage from './settings/SettingsPage';
import TasksPage from './tasks/TasksPage';
import Today from './today/Today';
import Button from './ui/Button';
import NotFound from './ui/NotFound';
import Shell from './ui/Shell';

// Anciennes adresses, peut-être en favori.
const MOVED = {
  '/home': '/', '/dashboard': '/taches', '/applications': '/candidatures', '/job-offers': '/candidatures/offres',
  '/job-alerts': '/candidatures/alertes', '/documents': '/dossier/documents',
};

const App = () => {
  const { status, isAuthenticated, restore } = useSession();
  useEffect(() => { restore(); }, [restore]);

  if (status === 'loading') return null;
  if (status === 'unreachable') {
    return (
      <main role="alert" className="grid min-h-dvh place-content-center gap-4 p-6">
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
          <Route element={<RequireSession><Shell /></RequireSession>}>
            <Route path="/" element={<Today />} />
            <Route path="/candidatures" element={<ApplicationsLayout />}>
              <Route index element={<ApplicationList />} />
              <Route path="offres" element={<OffersPage />} />
              <Route path="alertes" element={<AlertsPage />} />
            </Route>
            <Route path="/candidatures/nouvelle" element={<NewApplication />} />
            <Route path="/candidatures/:id" element={<ApplicationPage />} />
            <Route path="/candidatures/:id/modifier" element={<EditApplication />} />
            <Route path="/taches" element={<TasksPage />} />
            <Route path="/dossier" element={<DossierLayout />}>
              <Route index element={<ProfilePage />} />
              <Route path="documents" element={<DocumentsPage />} />
            </Route>
            <Route path="/dossier/documents/:id" element={<DocumentPage />} />
            <Route path="/reglages" element={<SettingsPage />} />
          </Route>
          {Object.entries(MOVED).map(([from, to]) => <Route key={from} path={from} element={<Navigate to={to} replace />} />)}
          <Route path="/login" element={guest(<Login />)} />
          <Route path="/register" element={guest(<Register />)} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
