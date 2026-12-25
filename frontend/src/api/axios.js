import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('ims_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 (expired/missing auth) globally without breaking /auth/login errors
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const msg = error.response?.data?.message || '';
    const isAuthFailure =
      (status === 401 && !url.includes('/auth/login')) ||
      (status === 403 && msg === 'Invalid or expired token.');

    if (isAuthFailure) {
      localStorage.removeItem('ims_token');
      localStorage.removeItem('ims_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default API;
