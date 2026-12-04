import axios from 'axios';

const unsafeMethods = new Set(['post', 'put', 'patch', 'delete']);
let csrfToken = null;
let authSessionActive = false;
let handlingUnauthorized = false;

const api = axios.create({
  baseURL: '',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

export const setCsrfToken = (token) => {
  csrfToken = typeof token === 'string' && token ? token : null;
};

export const setAuthSessionActive = (active) => {
  authSessionActive = Boolean(active);
  if (!authSessionActive) handlingUnauthorized = false;
};

api.interceptors.request.use(
  (config) => {
    config.withCredentials = true;

    if (csrfToken && unsafeMethods.has(String(config.method || 'get').toLowerCase())) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.config?.skipSessionExpiryRedirect) {
      return Promise.reject(error);
    }

    if (
      error.response?.status === 403 &&
      error.response?.data?.code === 'PASSWORD_CHANGE_REQUIRED'
    ) {
      window.location.href = '/cambiar-contraseña';
    }

    if (error.response?.status === 401 && authSessionActive) {
      if (handlingUnauthorized) {
        return Promise.reject(error);
      }

      handlingUnauthorized = true;
      authSessionActive = false;
      csrfToken = null;
      window.location.href = '/login?expired=true';
    }

    return Promise.reject(error);
  }
);

export default api;
