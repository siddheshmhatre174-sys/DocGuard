import axios from 'axios';

// In production set REACT_APP_API_BASE to the deployed backend URL.
// Empty baseURL intentionally uses same-origin requests when deployed behind a reverse proxy.
const baseURL = (process.env.REACT_APP_API_BASE || '').replace(/\/$/, '');
const api = axios.create({ baseURL, timeout: 30000 });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
export default api;
