const API_URL =
  (import.meta as any).env?.VITE_API_URL ??
  ((import.meta as any).env?.PROD ? '' : 'http://localhost:5010');

export interface ApiFetchOptions extends RequestInit {
  skipAuth?: boolean;
}

export const getStoredToken = (): string | null => {
  return sessionStorage.getItem('authToken');
};

export const clearStoredAuth = () => {
  sessionStorage.removeItem('authToken');
  sessionStorage.removeItem('user');
};

export const apiFetch = async (endpoint: string, options: ApiFetchOptions = {}) => {
  const { skipAuth = false, headers: customHeaders, ...restOptions } = options;

  const headers = new Headers(customHeaders || {});

  if (!skipAuth && !headers.has('Authorization')) {
    const token = getStoredToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...restOptions,
    headers
  });

  if (response.status === 401 && !endpoint.includes('/api/auth/login')) {
    clearStoredAuth();
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  }

  // Intercept 403 PASSWORD_CHANGE_REQUIRED
  if (response.status === 403) {
    try {
      const clone = response.clone();
      clone.json().then(data => {
        if (data?.code === 'PASSWORD_CHANGE_REQUIRED') {
          const userStr = sessionStorage.getItem('user');
          if (userStr) {
            try {
              const u = JSON.parse(userStr);
              u.mustChangePassword = true;
              sessionStorage.setItem('user', JSON.stringify(u));
            } catch (e) {}
          }
          if (typeof window !== 'undefined' && window.location.pathname !== '/change-password') {
            window.location.href = '/change-password';
          }
        }
      }).catch(() => {});
    } catch (e) {}
  }

  return response;
};
