import axios from 'axios';

function normalizeBaseUrl(raw) {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

const BASE_URL = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 65000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cardioexplain_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiError(err, fallback = 'An unexpected error occurred.') {
  if (err?.response?.data?.detail) {
    const detail = err.response.data.detail;
    if (Array.isArray(detail)) {
      return detail.map((d) => d.msg || JSON.stringify(d)).join(' | ');
    }
    return String(detail);
  }
  if (!err?.response) {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (!isLocal && !BASE_URL) {
      return 'Backend API URL (VITE_API_BASE_URL) is not set in Vercel Environment Variables.';
    }
    if (!isLocal && /^http:\/\/(localhost|127\.0\.0\.1)/i.test(BASE_URL)) {
      return 'Frontend is pointing to localhost instead of your live Render URL. Update VITE_API_BASE_URL in Vercel and redeploy.';
    }
    if (err?.code === 'ECONNABORTED') {
      return 'The server is waking up from sleep. Please wait a few seconds and try again.';
    }
    return 'Unable to reach the backend server. Please verify Render is live and wait ~30s if it is waking from sleep.';
  }
  return err?.message || fallback;
}

export const cardioApi = {
  getHealth: () => api.get('/api/health').then((r) => r.data),
  register: (payload) => api.post('/api/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/api/auth/login', payload).then((r) => r.data),
  getMe: () => api.get('/api/auth/me').then((r) => r.data),
  predict: (payload) => api.post('/api/predict', payload).then((r) => r.data),
  explain: (payload) => api.post('/api/explain', payload).then((r) => r.data),
  getModelMetrics: () => api.get('/api/model-metrics').then((r) => r.data),
  getFeatureImportance: () => api.get('/api/feature-importance').then((r) => r.data),
  getHistory: (params = {}) => api.get('/api/prediction-history', { params }).then((r) => r.data),
  getPredictionById: (id) => api.get(`/api/prediction-history/${id}`).then((r) => r.data),
  getReports: () => api.get('/api/reports').then((r) => r.data),
  downloadPdfUrl: (predictionId) => `${BASE_URL}/api/reports/${predictionId}/pdf`,
  downloadPdfBlob: (predictionId) =>
    api.get(`/api/reports/${predictionId}/pdf`, { responseType: 'blob' }).then((r) => r.data),
  uploadDataset: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api
      .post('/api/upload-dataset', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
};
