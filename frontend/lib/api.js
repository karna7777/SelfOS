import axios from 'axios';

/**
 * Surface backend messages from Axios errors (JSON body or validation array).
 */
export function getApiErrorMessage(error, fallback = 'Something went wrong.') {
  if (!error) return fallback;
  const data = error.response?.data;
  if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors
      .map((e) => (typeof e === 'string' ? e : e?.msg || e?.message || ''))
      .filter(Boolean)
      .join(' ');
  }
  if (typeof data?.message === 'string' && data.message.trim()) return data.message;
  if (!error.response && error.message) return error.message;
  return fallback;
}

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
  timeout: 30000, // Increased to 30 seconds for heavy analytics queries
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

let isRedirectingToLogin = false;

// Response interceptor with retry on network errors + 401 handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;

    // Retry once on network errors (not on 4xx/5xx responses)
    if (!error.response && !config._retry) {
      config._retry = true;
      await new Promise((r) => setTimeout(r, 1000)); // Wait 1s before retry
      return api(config);
    }

    // Handle 401 - token expired
    if (error.response && error.response.status === 401) {
      if (typeof window !== 'undefined') {
        if (!isRedirectingToLogin) isRedirectingToLogin = true;

        localStorage.removeItem('token');
        localStorage.removeItem('user');
        const currentPath = window.location.pathname;
        if (!currentPath.includes('/login') && !currentPath.includes('/signup')) {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;
