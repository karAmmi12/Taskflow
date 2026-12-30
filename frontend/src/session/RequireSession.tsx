import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import useSession from './session';

const RequireSession = ({ children }: { children: ReactNode }) =>
  (useSession((session) => session.isAuthenticated) ? children : <Navigate to="/login" replace />);

export default RequireSession;
