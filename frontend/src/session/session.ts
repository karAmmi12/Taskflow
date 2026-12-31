import { create } from 'zustand';
import { api, ApiError, whenSessionLost } from '../api/client';
import { queryClient } from '../api/queries';

// `demoExpiresAt` : l'espace est une démonstration, effacée à cette date.
export type User = { id: string; email: string; name: string; demoExpiresAt?: string | null };
type Result = { success: boolean; error?: string };

type Session = {
  status: 'loading' | 'ready' | 'unreachable';
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean; // Un formulaire est en cours d'envoi
  error: string | null;
  demoEnded: boolean; // La démonstration en cours vient d'expirer
  restore: () => Promise<void>;
  login: (credentials: object) => Promise<Result>;
  register: (account: object) => Promise<Result>;
  startDemo: () => Promise<Result>;
  logout: () => Promise<Result>;
  clearError: () => void;
};

const useSession = create<Session>((set, get) => {
  const signedIn = (user: User | null) => {
    // Rien d'un compte ne doit rester visible dans le suivant.
    if (get().user?.id !== user?.id) queryClient.clear();
    set({ status: 'ready', user, isAuthenticated: user !== null, loading: false, error: null, demoEnded: false });
  };
  whenSessionLost(() => {
    const demoEnded = Boolean(get().user?.demoExpiresAt);
    signedIn(null);
    set({ demoEnded });
  });

  const submit = async (path: string, body: object): Promise<Result> => {
    set({ loading: true, error: null });
    try {
      signedIn((await api.post<{ user: User }>(path, body)).user);
      return { success: true };
    } catch (error) {
      const { message } = error as Error;
      set({ loading: false, error: message });
      return { success: false, error: message };
    }
  };

  return {
    status: 'loading',
    user: null,
    isAuthenticated: false,
    loading: false,
    error: null,
    demoEnded: false,

    restore: async () => {
      set({ status: 'loading' });
      try {
        signedIn((await api.get<{ user: User }>('auth/profile')).user);
      } catch (error) {
        const { status } = error as ApiError;
        if (status === 401 || status === 404) signedIn(null);
        else set({ status: 'unreachable' });
      }
    },
    login: (credentials) => submit('auth/login', credentials),
    register: (account) => submit('auth/register', account),
    startDemo: () => submit('demo', {}),
    logout: async () => {
      try {
        await api.post('auth/logout');
      } catch (error) {
        // Le cookie est toujours là : ne pas faire croire le contraire.
        return { success: false, error: (error as Error).message };
      }
      signedIn(null);
      return { success: true };
    },
    clearError: () => set({ error: null }),
  };
});

export default useSession;
