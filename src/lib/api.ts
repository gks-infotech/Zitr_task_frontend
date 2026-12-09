import axios from 'axios';
import {
  AUTH_SOURCE_KEY,
  isErpIntegrated,
  PORTAL_API_URL,
  STANDALONE_SCHEMA_NAME,
  tenantPortalLoginUrl,
  tenantSlugFromHost,
} from './portal';
import { beginCentralLogout, clearCentralLogout, isCentralLogoutInProgress } from './centralLogout';

const isLocalhost =
  window.location.hostname === 'localhost'
  || window.location.hostname === '127.0.0.1'
  || window.location.hostname.endsWith('.localhost');

/** API base must come from VITE_API_BASE_URL (rebuild after domain change). */
const envApi = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') || '';
const PRODUCTION_API = 'https://zitrflow-backend.zitrapps.com/api/v1';
const BASE_URL =
  envApi
  || (isLocalhost ? `/api/v1` : PRODUCTION_API);

export const api = axios.create({
  baseURL: BASE_URL || '/',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const branchId = sessionStorage.getItem('active_branch_id');
  if (branchId) {
    config.headers['X-Branch-Id'] = branchId;
  }
  // Prefer explicit schema for the current host (e.g. ?org=amar_pvt_ltd on
  // amarpvtltd.<domain>), while still resetting stale localStorage when switching
  // to a different tenant subdomain.
  const currentHost = (
    typeof window !== 'undefined' && window.location.hostname.includes('.')
      ? window.location.hostname
      : ''
  ).trim().toLowerCase().split(':')[0];
  const storedHost = (localStorage.getItem('tenant_host') || '').trim().toLowerCase().split(':')[0];
  const hostSchema = (() => {
    if (typeof window === 'undefined') return '';
    const slug = tenantSlugFromHost(window.location.hostname);
    return slug ? slug.replace(/-/g, '_') : '';
  })();
  const storedSchema = (localStorage.getItem('tenant_schema') || '').trim();
  const sameHost = Boolean(currentHost && storedHost && currentHost === storedHost);
  const tenantSchema = (
    (sameHost && storedSchema ? storedSchema : '')
    || hostSchema
    || storedSchema
    || STANDALONE_SCHEMA_NAME
    || ''
  ).trim();
  if (!isErpIntegrated && tenantSchema) {
    config.headers['X-Tenant-Schema'] = tenantSchema;
    try {
      if (hostSchema && !sameHost && hostSchema !== storedSchema) {
        localStorage.setItem('tenant_schema', hostSchema);
      }
    } catch {
      /* ignore */
    }
  }
  // Help backend resolve Domain → Client when schema header is missing/stale.
  const tenantHost = (currentHost || storedHost || '').trim().toLowerCase().split(':')[0];
  if (!isErpIntegrated && tenantHost && tenantHost !== 'localhost' && tenantHost !== '127.0.0.1') {
    config.headers['X-Tenant-Host'] = tenantHost;
    try {
      localStorage.setItem('tenant_host', tenantHost);
    } catch {
      /* ignore */
    }
  }
  // Set JSON content-type only when NOT sending FormData (file uploads).
  // When FormData is the body, let Axios auto-set multipart/form-data with boundary.
  if (!(config.data instanceof FormData)) {
    config.headers['Content-Type'] = 'application/json';
  }
  return config;
});

/** Single-flight refresh — prevents concurrent 401s from rotating/blacklisting the same refresh token. */
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refresh = localStorage.getItem('refresh_token');
    if (!refresh) throw new Error('No refresh token');

    if (isErpIntegrated) {
      const tenantHost = localStorage.getItem('tenant_host') || '';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (tenantHost) headers['X-Tenant-Host'] = tenantHost;
      const res = await axios.post(
        `${PORTAL_API_URL}/api/platform/auth/module-refresh/`,
        { refresh },
        { headers },
      );
      const payload = res.data?.data && !res.data.access ? res.data.data : res.data;
      const { access, refresh: nextRefresh } = payload;
      localStorage.setItem('access_token', access);
      if (nextRefresh) localStorage.setItem('refresh_token', nextRefresh);
      return access as string;
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const tenantSchema = (localStorage.getItem('tenant_schema') || '').trim();
    const tenantHost = (
      (typeof window !== 'undefined' && window.location.hostname.includes('.')
        ? window.location.hostname
        : '')
      || localStorage.getItem('tenant_host')
      || ''
    ).trim().toLowerCase().split(':')[0];
    if (tenantSchema) headers['X-Tenant-Schema'] = tenantSchema;
    if (tenantHost && tenantHost !== 'localhost' && tenantHost !== '127.0.0.1') {
      headers['X-Tenant-Host'] = tenantHost;
    }
    const res = await axios.post(`${BASE_URL}/auth/refresh/`, { refresh }, { headers });
    const { access, refresh: nextRefresh } = res.data;
    localStorage.setItem('access_token', access);
    if (nextRefresh) localStorage.setItem('refresh_token', nextRefresh);
    return access as string;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

api.interceptors.response.use(
  (res) => {
    // Transparently unwrap the new standard { data: ..., status_code: ... } format
    if (res.data && res.data.status_code && 'data' in res.data) {
      res.data = res.data.data;
    }
    return res;
  },
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      if (String(originalRequest.url || '').includes('/auth/refresh')) {
        return Promise.reject(error);
      }
      originalRequest._retry = true;
      try {
        const access = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${access}`;
        return api(originalRequest);
      } catch {
        if (isCentralLogoutInProgress()) {
          return Promise.reject(error);
        }
        // Fresh portal SSO handoff — do not sticky-lock the UI on "Logging out...".
        const pendingPortalHandoff = (() => {
          try {
            return (
              sessionStorage.getItem('pending_hash_session') === '1'
              || sessionStorage.getItem('pending_erp_sso') === '1'
              || Boolean(sessionStorage.getItem('pending_sso_code'))
            );
          } catch {
            return false;
          }
        })();
        const tenantHost = localStorage.getItem('tenant_host');
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem(AUTH_SOURCE_KEY);
        if (pendingPortalHandoff) {
          try {
            sessionStorage.removeItem('pending_hash_session');
            sessionStorage.removeItem('pending_erp_sso');
            sessionStorage.removeItem('pending_sso_code');
          } catch {
            /* ignore */
          }
          return Promise.reject(error);
        }
        if (isErpIntegrated) {
          beginCentralLogout();
          window.location.replace(tenantPortalLoginUrl(tenantHost || undefined));
        } else {
          clearCentralLogout();
          try {
            localStorage.removeItem('tenant_host');
          } catch {
            /* ignore */
          }
          window.location.replace('/login');
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
