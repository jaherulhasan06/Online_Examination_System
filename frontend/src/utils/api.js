import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('ef_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLoginCall = (err.config?.url || '').includes('/login');
    if (err.response?.status === 401 && !isLoginCall && localStorage.getItem('ef_token')) {
      localStorage.removeItem('ef_token');
      localStorage.removeItem('ef_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default API;
