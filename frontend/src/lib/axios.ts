import axios from 'axios';
import { getApiBaseUrl } from '@/lib/network';
import { clearAuthSession, getStoredToken } from '@/lib/auth-session';

const protectedPrefixes = ['/dashboard', '/nurse-portal', '/portal'];

const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  const isFormData =
    (typeof FormData !== 'undefined' && config.data instanceof FormData) ||
    (config.data && typeof config.data === 'object' && typeof (config.data as { append?: unknown }).append === 'function');

  if (isFormData) {
    if (config.headers) {
      delete (config.headers as Record<string, unknown>)['Content-Type'];
      delete (config.headers as Record<string, unknown>)['content-type'];
    }
    if (!config.transformRequest) {
      config.transformRequest = [(data) => data];
    }
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // فقط اگر درخواست با توکن کاربر ارسال شده باشد، خطای ۴۰۱ یعنی «نشست باطل است».
    // پاسخ ۴۰۱ در صفحات عمومی (مجله سلامت، پیش‌نمایش مقاله و …) نباید باعث پاک‌شدن
    // نشست و خروج کاربر از پنل ادمین در تب‌های دیگر شود.
    const requestHeaders = error?.config?.headers;
    const hadAuthHeader = Boolean(requestHeaders?.Authorization || requestHeaders?.authorization);

    if (error?.response?.status === 401 && hadAuthHeader && typeof window !== 'undefined') {
      clearAuthSession('expired');
      const isProtectedPage = protectedPrefixes.some((prefix) => window.location.pathname === prefix || window.location.pathname.startsWith(`${prefix}/`));
      if (isProtectedPage && window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
