import axios from 'axios';

const isLocalhost =
  window.location.hostname === 'localhost'
  || window.location.hostname === '127.0.0.1'
  || window.location.hostname.endsWith('.localhost');

const envApi = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') || '';
const BASE_URL = envApi || (isLocalhost ? `/api/v1` : 'https://zitrflow-backend.zitrapps.com/api/v1');

export const PLATFORM_TOKEN_KEY = 'platform_access_token';
export const PLATFORM_REFRESH_KEY = 'platform_refresh_token';
export const PLATFORM_ADMIN_KEY = 'platform_admin';

export const platformApi = axios.create({
  baseURL: `${BASE_URL}/platform`,
});

platformApi.interceptors.request.use((config) => {
  const token = localStorage.getItem(PLATFORM_TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (config.data instanceof FormData) {
    // Let the browser set multipart boundary
    if (config.headers) {
      delete (config.headers as any)['Content-Type'];
    }
  } else {
    config.headers['Content-Type'] = 'application/json';
  }
  return config;
});

platformApi.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error?.response?.status;
    const detail = String(error?.response?.data?.detail || '');
    const authFailed =
      status === 401
      || (status === 403 && /invalid platform token|platform admin not found|authentication credentials/i.test(detail));
    if (authFailed && typeof window !== 'undefined') {
      const path = window.location.pathname || '';
      if (path.startsWith('/platform') && !path.startsWith('/platform/login')) {
        localStorage.removeItem(PLATFORM_TOKEN_KEY);
        localStorage.removeItem(PLATFORM_REFRESH_KEY);
        localStorage.removeItem(PLATFORM_ADMIN_KEY);
        window.location.assign('/platform/login');
      }
    }
    return Promise.reject(error);
  },
);

export type PlatformAdmin = {
  id: string;
  email: string;
  name: string;
  is_superadmin?: boolean;
};

export type PlatformTenant = {
  id: number;
  name: string;
  schema_name: string;
  subdomain: string | null;
  domain: string | null;
  portal_host?: string | null;
  portal_url?: string | null;
  login_url?: string | null;
  is_active: boolean;
  status?: string;
  user_count: number;
  seat_limit: number;
  max_users?: number;
  max_branches?: number;
  max_clients?: number;
  max_products?: number;
  max_storage_mb?: number;
  enabled_modules?: string[];
  onboarding_completed_at?: string | null;
  created_at?: string;
  legal_name?: string;
  industry_type?: string;
  address?: string;
  country?: string;
  timezone?: string;
  logo_url?: string;
  primary_contact?: string;
  contact_email?: string;
  contact_phone?: string;
  admin_email?: string;
  license_key?: string;
  license_plan?: string;
  license_starts_at?: string | null;
  license_ends_at?: string | null;
  license_notes?: string;
};

export type PlatformSummary = {
  total_tenants: number;
  active_tenants: number;
  total_users: number;
};

export function clearPlatformSession() {
  localStorage.removeItem(PLATFORM_TOKEN_KEY);
  localStorage.removeItem(PLATFORM_REFRESH_KEY);
  localStorage.removeItem(PLATFORM_ADMIN_KEY);
}

export function readPlatformAdmin(): PlatformAdmin | null {
  try {
    const raw = localStorage.getItem(PLATFORM_ADMIN_KEY);
    return raw ? (JSON.parse(raw) as PlatformAdmin) : null;
  } catch {
    return null;
  }
}

export function hasPlatformSession(): boolean {
  return Boolean(localStorage.getItem(PLATFORM_TOKEN_KEY));
}

export async function platformLogin(email: string, password: string) {
  const { data } = await platformApi.post('/auth/login/', { email, password });
  localStorage.setItem(PLATFORM_TOKEN_KEY, data.access);
  if (data.refresh) localStorage.setItem(PLATFORM_REFRESH_KEY, data.refresh);
  localStorage.setItem(PLATFORM_ADMIN_KEY, JSON.stringify(data.admin));
  return data as { access: string; refresh: string; admin: PlatformAdmin };
}

export async function platformPasswordResetRequest(email: string) {
  const { data } = await platformApi.post('/auth/password-reset/', { email });
  return data as {
    detail?: string;
    email_sent?: boolean;
    uid?: string;
    token?: string;
    reset_url?: string;
    dev_reset?: boolean;
  };
}

export async function platformPasswordResetConfirm(payload: {
  uid: string;
  token: string;
  new_password: string;
  confirm_password: string;
}) {
  const { data } = await platformApi.post('/auth/password-reset/confirm/', payload);
  return data as { detail?: string };
}

export async function fetchPlatformTenants() {
  const { data } = await platformApi.get('/tenants/');
  return {
    results: (data.results || []) as PlatformTenant[],
    summary: (data.summary || {
      total_tenants: data.count || 0,
      active_tenants: 0,
      total_users: 0,
    }) as PlatformSummary,
  };
}

export async function createPlatformTenant(payload: Record<string, unknown> & { logo?: File }) {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (key === 'logo' && value instanceof File) {
      form.append('logo', value);
      return;
    }
    if (key === 'enabled_modules' && Array.isArray(value)) {
      value.forEach((item) => form.append('enabled_modules', String(item)));
      // Also send JSON string for parsers that expect a list
      form.append('enabled_modules_json', JSON.stringify(value));
      return;
    }
    if (typeof value === 'boolean' || typeof value === 'number') {
      form.append(key, String(value));
      return;
    }
    form.append(key, String(value));
  });
  const { data } = await platformApi.post('/tenants/', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data as { detail: string; tenant: PlatformTenant; admin?: { email: string; created: boolean } };
}

export async function fetchTenantDetail(schemaName: string) {
  const { data } = await platformApi.get(`/tenants/${encodeURIComponent(schemaName)}/`);
  return data as PlatformTenant;
}

export type PlatformAuditEvent = {
  id: string;
  action: string;
  actor_email: string;
  actor_name: string;
  subject: string;
  detail: string;
  metadata?: Record<string, unknown>;
  created_at: string | null;
};

export async function fetchPlatformAuditLogs(limit = 100) {
  const { data } = await platformApi.get('/audit/', { params: { limit } });
  return {
    count: Number(data?.count || 0),
    results: (data?.results || []) as PlatformAuditEvent[],
  };
}

export async function checkSubdomain(subdomain: string, check: 'subdomain' | 'schema' = 'subdomain') {
  const { data } = await platformApi.get('/onboard/subdomain-available/', {
    params: check === 'schema'
      ? { schema: subdomain, check: 'schema' }
      : { subdomain },
  });
  return data as {
    subdomain?: string;
    schema_name?: string;
    available: boolean;
    detail?: string;
  };
}

export async function validateOnboardingToken(token: string) {
  const { data } = await platformApi.get('/onboard/validate/', { params: { token } });
  return data as {
    valid: boolean;
    email: string;
    customer_name: string;
    plan_code: string;
    expires_at: string;
  };
}

/** Rewrite onboard URLs onto the live FE origin (avoids stale :3001 vs :3012). */
export function publicOnboardUrl(tokenOrUrl: string): string {
  const raw = (tokenOrUrl || '').trim();
  if (!raw) return '';
  let token = raw;
  try {
    if (raw.includes('://') || raw.startsWith('/')) {
      const u = new URL(raw, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3012');
      token = u.searchParams.get('token') || raw;
    }
  } catch {
    token = raw;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3012';
  return `${origin}/onboard?token=${encodeURIComponent(token)}`;
}

export async function listOnboardingLinks() {
  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { data } = await platformApi.get('/onboarding-links/', {
    params: origin ? { frontend_base: origin } : undefined,
  });
  const results = (data.results || []).map((row: any) => {
    const copyable = Boolean(row.is_copyable && (row.onboarding_url || row.token));
    return {
      ...row,
      referral_name: row.referral_name || row.customer_name,
      is_copyable: copyable,
      onboarding_url: copyable
        ? publicOnboardUrl(row.onboarding_url || row.token)
        : null,
    };
  });
  return { results } as {
    results: Array<{
      id: string;
      email: string;
      customer_name?: string;
      referral_name?: string;
      status: string;
      payment_reference?: string;
      expires_at: string;
      consumed_at?: string | null;
      client_id?: number | null;
      client_name?: string | null;
      client_schema?: string | null;
      client_subdomain?: string | null;
      is_copyable?: boolean;
      onboarding_url?: string | null;
    }>;
  };
}

export async function createOnboardingLink(payload: {
  email?: string;
  customer_name?: string;
  expires_in_days?: number;
  plan_code?: string;
}) {
  const frontend_base = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { data } = await platformApi.post('/onboarding-links/', {
    ...payload,
    frontend_base,
  });
  return {
    ...data,
    onboarding_url: publicOnboardUrl(data.onboarding_url || data.token),
  } as {
    id: string;
    token: string;
    email: string;
    customer_name?: string;
    status: string;
    expires_at: string;
    onboarding_url: string;
  };
}

export async function completeOnboarding(payload: Record<string, unknown> & { token?: string }) {
  const { data } = await platformApi.post('/onboard/complete/', payload);
  return data as {
    detail: string;
    tenant: PlatformTenant & {
      subdomain?: string | null;
      domain?: string | null;
    };
    admin?: { email: string; created: boolean };
    login_url?: string;
    login_hint?: string;
  };
}
