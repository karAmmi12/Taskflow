import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './client';
import type { Alert, Application, Offer, Task } from './types';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Une erreur du serveur ou du réseau peut passer ; un refus, non.
      retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

export const useApplications = () => useQuery({
  queryKey: ['applications'],
  queryFn: async () => (await api.get<{ applications: Application[] }>('applications')).applications,
});

export const useTasks = () => useQuery({
  queryKey: ['tasks'],
  queryFn: async () => (await api.get<{ tasks: Task[] }>('tasks')).tasks,
});

export const useOffersToSort = (limit: number) => useQuery({
  queryKey: ['offers', 'to-sort', limit],
  queryFn: () => api.get<{ offers: Offer[]; total: number }>(`job-offers?isSaved=false&limit=${limit}`),
});

export const useAlerts = () => useQuery({
  queryKey: ['alerts'],
  queryFn: async () => (await api.get<{ jobAlerts: Alert[] }>('job-alerts')).jobAlerts,
});

type Change =
  | { applicationId: string; eventId: string; data: { done: boolean; date?: string } }
  | { taskId: string; data: { status: Task['status'] } };

export const useChange = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: Change) => ('taskId' in change
      ? api.put(`tasks/${change.taskId}`, change.data)
      : api.put(`applications/${change.applicationId}/events/${change.eventId}`, change.data)),
    // Attend les données à jour : la ligne ne réapparaît pas un instant.
    onSettled: (_data, _error, change) =>
      client.invalidateQueries({ queryKey: ['taskId' in change ? 'tasks' : 'applications'] }),
  });
};
