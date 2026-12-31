import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './client';
import type { Alert, Application, DocumentSummary, Offer, OpenedDocument, Profile, Task } from './types';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Une erreur du serveur ou du réseau peut passer ; un refus, non.
      retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

// Chaque clé nomme ce qu'une modification doit faire relire.
type Key = 'applications' | 'tasks' | 'offers' | 'alerts' | 'profile' | 'documents';

export const useApplications = () => useQuery({
  queryKey: ['applications'] satisfies Key[],
  queryFn: async () => (await api.get<{ applications: Application[] }>('applications')).applications,
});

export const useTasks = () => useQuery({
  queryKey: ['tasks'] satisfies Key[],
  queryFn: async () => (await api.get<{ tasks: Task[] }>('tasks')).tasks,
});

export const useOffersToSort = (limit: number, search = '') => useQuery({
  queryKey: ['offers', limit, search],
  queryFn: () => api.get<{ offers: Offer[]; total: number }>(
    `job-offers?${new URLSearchParams({ isSaved: 'false', limit: String(limit), search })}`),
  placeholderData: (previous) => previous, // Garde la liste à l'écran pendant la frappe
});

export const useAlerts = () => useQuery({
  queryKey: ['alerts'] satisfies Key[],
  queryFn: async () => (await api.get<{ jobAlerts: Alert[] }>('job-alerts')).jobAlerts,
});

export const useProfile = () => useQuery({
  queryKey: ['profile'] satisfies Key[],
  queryFn: async () => (await api.get<{ profile: Profile }>('profiles')).profile,
});

export const useDocuments = () => useQuery({
  queryKey: ['documents'] satisfies Key[],
  queryFn: async () => (await api.get<{ documents: DocumentSummary[] }>('documents')).documents,
});

export const useDocument = (id: string) => useQuery({
  queryKey: ['documents', id],
  queryFn: () => api.get<OpenedDocument>(`documents/${id}`),
});

// Ce que l'hébergeur a ouvert. Absent tant que l'API n'a pas répondu.
export const useAccess = () => useQuery({
  queryKey: ['access'],
  queryFn: () => api.get<{ registrationOpen: boolean; demoOpen: boolean }>('auth/config'),
}).data;

// `leave` quitte l'écran avant la relecture : après une suppression, il n'aurait plus rien à montrer.
type Change = { path: string; leave?: () => void } & ({ method: 'post' | 'put'; body?: object } | { method: 'del' });

// Envoie une modification, puis relit ce qu'elle a pu changer avant de se dire terminée.
export const useChange = <T = unknown>(...keys: Key[]) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: Change) => {
      if (change.method === 'del') return api.del<T>(change.path);
      return api[change.method]<T>(change.path, change.body ?? {});
    },
    onSuccess: (_data, { leave }) => leave?.(),
    onSettled: () => Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
};
