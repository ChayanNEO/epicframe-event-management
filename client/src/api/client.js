import axios from 'axios';

// Production (Vercel) serves the API from the same domain, so the default is relative.
// A localhost URL is never valid in a production build (it would point at the visitor's
// own machine), so it is ignored there.
const ENV_API_URL = import.meta.env.VITE_API_URL || '';
const API_URL = import.meta.env.PROD
  ? (/localhost|127\.0\.0\.1/.test(ENV_API_URL) ? '' : ENV_API_URL)
  : ENV_API_URL || 'http://localhost:5000';

const client = axios.create({ baseURL: `${API_URL}/api` });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const API_BASE = `${API_URL}/api`;

export const assetUrl = (path) => (path ? `${API_URL}${path}` : '');

export default client;
