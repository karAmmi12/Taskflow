
import axios from 'axios';

import { API_URL } from '../api/client';
import useSession from '../session/session';

// Anciens écrans seulement. Les nouveaux passent par src/api.
const api = axios.create({ baseURL: `${API_URL}/`, withCredentials: true });

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) useSession.setState({ user: null, isAuthenticated: false });
        return Promise.reject(error);
    }
);

//Auth API
export const authAPI = {
    getConfig: () => api.get('auth/config')
};

//Tasks API
export const tasksApi = {
    getTasks: (params) => api.get('/tasks', { params }),
    getTaskById: (id) => api.get(`/tasks/${id}`),
    createTask: (data) => api.post('tasks', data),
    updateTask: (id, data) => api.put(`/tasks/${id}`, data),
    deleteTask: (id) => api.delete(`tasks/${id}`),
    getStats: () => api.get('tasks/stats')
};

//Applications API
export const applicationsApi = {
    getApplications: (params) => api.get('/applications', { params }),
    createApplication: (data) => api.post('/applications', data),
    updateApplication: (id, data) => api.put(`/applications/${id}`, data),
    deleteApplication: (id) => api.delete(`/applications/${id}`),
    getStats: () => api.get('/applications/stats')
};

//Job Alerts API
export const jobAlertsApi = {
    getJobAlerts: (params) => api.get('/job-alerts', { params }),
    createJobAlert: (data) => api.post('/job-alerts', data),
    updateJobAlert: (id, data) => api.put(`/job-alerts/${id}`, data),
    deleteJobAlert: (id) => api.delete(`/job-alerts/${id}`),
    getStats: () => api.get('/job-alerts/stats')
};

//Job Offers API
export const jobOffersApi = {
    getJobOffers: (params) => api.get('/job-offers', { params }),
    updateOfferStatus: (id, data) => api.put(`/job-offers/${id}/status`, data),
    processAlert: (alertId) => api.post(`/job-offers/process/${alertId}`),
    getStats: () => api.get('/job-offers/stats'),
    deleteOffer: (id) => api.delete(`/job-offers/${id}`)
};

export default api;

