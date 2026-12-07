/** Legacy portal / SSO helpers (optional).
 *
 * Unified multi-tenant mode leaves VITE_PORTAL_* empty — company auth and
 * Platform Admin live in this single Zitr Task app (subdomain schemas).
 */

import axios from 'axios';

function readEnv(name: string): string {
  const value = (import.meta.env[name] as string | undefined)?.trim() || '';
  return value.replace(/\/$/, '');
}

/** No silent production portal fallbacks — unified app does not require a portal. */
const LOCAL_PORTAL_URL = '';
const LOCAL_PORTAL_API_URL = '';

export const PORTAL_URL = readEnv('VITE_PORTAL_URL') || LOCAL_PORTAL_URL;

export const PORTAL_API_URL = readEnv('VITE_PORTAL_API_URL') || LOCAL_PORTAL_API_URL;

/** Unified single-app mode: SSO portal integration is disabled. */
export const isErpIntegrated = false;
export const ssoEnforceOnly = false;
/** Default / fallback company schema (request layer prefers localStorage tenant_schema). */
export const STANDALONE_SCHEMA_NAME =
  (import.meta.env.VITE_TENANT_SCHEMA as string | undefined)?.trim()
  || 'club';
export const AUTH_SOURCE_KEY = 'auth_source';

export function configuredPortalUrl(): string {
  return PORTAL_URL || LOCAL_PORTAL_URL;
}

function isLoopbackHost(host: string): boolean {
  const h = (host || '').split(':')[0].toLowerCase();
  return h === 'localhost' || h === '127.0.0.1';
}

function hostLooksLikePortalTenant(host: string, portalApex: string): boolean {
  const h = (host || '').split(':')[0].toLowerCase();
  const apex = (portalApex || '').split(':')[0].toLowerCase();
  if (!h) return false;
  if (isLocalDevHost(h) && isLocalDevHost(apex) && h.includes('.')) return true;
  if (!apex || isLoopbackHost(apex)) return false;
  return h === apex || h.endsWith(`.${apex}`);
}

export function tenantSlugFromHost(hostRaw: string): string {
  const host = (hostRaw || '').split(':')[0].trim().toLowerCase();
  if (!host) return '';
  const first = host.split('.')[0];
  if (!first || first === 'www' || first === 'localhost' || first === 'erp' || first === 'public') return '';
  return first;
}

/**
 * Build the company workspace login URL for a Platform Admin tenant.
 * Local: http://{sub}.localhost:{currentPort}/login?org={schema}
 *
 * Never trust backend login_url ports for local (stale FRONTEND_URL :3001 vs live :3012).
 */
export function buildTenantWorkspaceLoginUrl(opts: {
  subdomain?: string | null;
  domain?: string | null;
  schema_name?: string | null;
  portal_url?: string | null;
  login_url?: string | null;
}): string {
  const schema = (opts.schema_name || '').trim().toLowerCase();
  const backendUrl = (opts.login_url || opts.portal_url || '').trim();

  let hostFromBackend = '';
  let schemaFromBackend = schema;
  if (backendUrl) {
    try {
      const u = new URL(backendUrl, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3012');
      hostFromBackend = u.hostname.toLowerCase();
      const org = (u.searchParams.get('org') || '').trim().toLowerCase();
      if (org) schemaFromBackend = org;
    } catch {
      /* ignore */
    }
  }

  if (typeof window === 'undefined') {
    return backendUrl || '/login';
  }

  const sub = (
    opts.subdomain
    || tenantSlugFromHost(opts.domain || '')
    || tenantSlugFromHost(hostFromBackend)
    || schemaFromBackend.replace(/_/g, '-')
    || ''
  ).trim().toLowerCase().replace(/_/g, '-');

  let host = (opts.domain || '').trim().toLowerCase().split(':')[0];
  if (!host || host === 'localhost' || host === '127.0.0.1') {
    if (hostFromBackend && hostFromBackend.endsWith('.localhost')) {
      host = hostFromBackend;
    } else if (sub) {
      host = `${sub}.localhost`;
    }
  }
  if (!host) {
    return `${window.location.origin}/login${schemaFromBackend ? `?org=${encodeURIComponent(schemaFromBackend)}` : ''}`;
  }

  const isLocal =
    host === 'localhost'
    || host === '127.0.0.1'
    || host.endsWith('.localhost');

  const orgQ = schemaFromBackend ? `?org=${encodeURIComponent(schemaFromBackend)}` : '';

  if (isLocal) {
    // Always use the port of the page that created/opened the link (e.g. 3012).
    const port = window.location.port || '3012';
    return `http://${host}${port ? `:${port}` : ''}/login${orgQ}`;
  }

  if (backendUrl && !/localhost|127\.0\.0\.1/i.test(backendUrl)) {
    return backendUrl;
  }

  const proto = window.location.protocol === 'http:' ? 'http' : 'https';
  return `${proto}://${host}/login${orgQ}`;
}

/** Bind browser host / org query to tenant_schema + tenant_host for API routing. */
export function bindTenantContextFromLocation(searchOrg?: string | null): {
  slug: string;
  schema: string;
  host: string;
} | null {
  if (typeof window === 'undefined') return null;
  const host = window.location.hostname.toLowerCase();
  const slug = tenantSlugFromHost(host);
  const orgFromQuery = (searchOrg || '').trim().toLowerCase().replace(/-/g, '_').replace(/[^a-z0-9_]/g, '');
  const schemaFromHost = slug.replace(/-/g, '_');
  const schema = orgFromQuery || schemaFromHost;
  if (!schema && !slug) return null;
  try {
    if (schema) localStorage.setItem('tenant_schema', schema);
    if (host.includes('.') && host !== 'localhost') {
      localStorage.setItem('tenant_host', host);
    } else if (slug) {
      localStorage.setItem('tenant_host', `${slug}.localhost`);
    }
  } catch {
    /* ignore */
  }
  return { slug: slug || schema.replace(/_/g, '-'), schema: schema || schemaFromHost, host };
}

function rebuildPortalHost(rawHost: string): string {
  let portalApex = '';
  try {
    if (PORTAL_URL) portalApex = new URL(PORTAL_URL).hostname.toLowerCase();
  } catch {
    portalApex = '';
  }
  if (!portalApex) portalApex = 'localhost';
  const storedHost = (rawHost || '').split(':')[0].toLowerCase();
  if (storedHost && hostLooksLikePortalTenant(storedHost, portalApex)) {
    return storedHost;
  }
  const slug = tenantSlugFromHost(storedHost)
    || (typeof window !== 'undefined' ? tenantSlugFromHost(window.location.hostname) : '');
  if (!slug) return '';
  if (isLocalDevHost(portalApex)) return `${slug}.localhost`;
  return `${slug}.${portalApex}`;
}

export const ERP_SSO_READY = 'ZITR_ERP_SSO_READY';
export const ERP_SSO_PAYLOAD = 'ZITR_ERP_SSO_PAYLOAD';

function isLocalDevHost(hostname: string): boolean {
  const h = (hostname || '').toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h.endsWith('.localhost');
}

/** Platform apex — never treat this as a tenant portal (that is the Super Admin site). */
function isPlatformApexHost(host: string): boolean {
  const h = (host || '').split(':')[0].trim().toLowerCase();
  return (
    h === 'erp.zitrapps.com'
    || h === 'zitrflow-uat.zitrapps.com'
    || h === 'zitrflow.zitrapps.com'
    || h === 'localhost'
    || h === '127.0.0.1'
  );
}

function hostFromReferrer(): string {
  try {
    if (!document.referrer) return '';
    return new URL(document.referrer).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/** Tenant subdomain only, e.g. wonderla.erp.zitrapps.com — not erp.zitrapps.com. */
export function resolveTenantPortalHost(explicit?: string | null): string {
  const candidates = [
    (explicit || '').trim(),
    (typeof localStorage !== 'undefined' ? localStorage.getItem('tenant_host') : '') || '',
    hostFromReferrer(),
  ];
  for (const raw of candidates) {
    const host = raw.split('/')[0].split(':')[0].trim().toLowerCase();
    if (!host || isPlatformApexHost(host)) continue;
    if (host.endsWith('.erp.zitrapps.com') || host.endsWith('.zitrflow-uat.zitrapps.com')) {
      return host;
    }
    if (isLocalDevHost(host) && host.includes('.')) {
      return host;
    }
    const rebuilt = rebuildPortalHost(host);
    if (rebuilt) return rebuilt;
  }
  const rebuilt = rebuildPortalHost(typeof window !== 'undefined' ? window.location.hostname : '');
  return rebuilt;
}

/** Tenant portal origin from stored / query tenant_host (e.g. wonderla.erp.zitrapps.com). */
function tenantPortalOrigin(tenantHost?: string | null): string | null {
  const host = (tenantHost || localStorage.getItem('tenant_host') || '').trim().toLowerCase();
  if (!host) return null;
  if (isLocalDevHost(host)) {
    return `http://${host.includes(':') ? host : `${host}:3000`}`;
  }
  const proto = (import.meta.env.VITE_PORTAL_PROTOCOL as string | undefined)?.trim() || 'https';
  return `${proto}://${host}`;
}

/**
 * Origins allowed to send SSO tokens / receive SSO_READY.
 * Production tenants live on *.erp.zitrapps.com — NOT only VITE_PORTAL_URL (erp.zitrapps.com).
 */
function allowedPortalOrigins(): string[] {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
  ]);

  if (typeof window !== 'undefined' && isLocalDevHost(window.location.hostname)) {
    origins.add(`http://${window.location.hostname}:3000`);
    origins.add(`http://${window.location.hostname}:8000`);
  }

  // Tenant portals often run on {schema}.localhost:8000 (e.g. gks.localhost:8000).
  try {
    const tenantHost = (
      (typeof localStorage !== 'undefined' ? localStorage.getItem('tenant_host') : '')
      || ''
    ).split(':')[0].trim().toLowerCase();
    if (tenantHost && isLocalDevHost(tenantHost)) {
      origins.add(`http://${tenantHost}:8000`);
      origins.add(`http://${tenantHost}`);
    }
  } catch {
    /* ignore */
  }

  if (PORTAL_URL) origins.add(PORTAL_URL);
  const tenantOrigin = tenantPortalOrigin();
  if (tenantOrigin) origins.add(tenantOrigin);

  // Opener is usually the referrer when portal does window.open(...)
  try {
    if (typeof document !== 'undefined' && document.referrer) {
      origins.add(new URL(document.referrer).origin);
    }
  } catch {
    /* ignore */
  }
  try {
    if (typeof window !== 'undefined' && window.opener && !window.opener.closed) {
      // Best-effort: some browsers expose opener.location across localhost siblings.
      const openerOrigin = window.opener.location?.origin;
      if (typeof openerOrigin === 'string' && openerOrigin) origins.add(openerOrigin);
    }
  } catch {
    /* cross-origin opener — ignore */
  }
  return [...origins];
}

function isAllowedPortalOrigin(origin: string): boolean {
  if (allowedPortalOrigins().includes(origin)) return true;
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    if (isLocalDevHost(host) && u.protocol === 'http:') return true;
    if (u.protocol !== 'https:') return false;
    // Live tenant portals + UAT aliases
    if (host.endsWith('.erp.zitrapps.com') || host === 'erp.zitrapps.com') return true;
    if (host.endsWith('.zitrflow-uat.zitrapps.com') || host === 'zitrflow-uat.zitrapps.com') return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * Ask the portal opener for session tokens (postMessage). No JWTs in the URL.
 */
/** Receive refresh (and optional access) from the portal opener without putting JWTs in the URL. */
export function acceptPortalRefreshIfOffered(timeoutMs = 8000): void {
  if (typeof window === 'undefined') return;
  if (!window.opener || window.opener.closed) return;

  const timer = window.setTimeout(() => {
    window.removeEventListener('message', onMessage);
  }, timeoutMs);

  function onMessage(event: MessageEvent) {
    if (!isAllowedPortalOrigin(event.origin)) return;
    if (!event.data || event.data.type !== ERP_SSO_PAYLOAD) return;
    if (event.data.refresh) localStorage.setItem('refresh_token', event.data.refresh);
    if (event.data.access) localStorage.setItem('access_token', event.data.access);
    if (event.data.tenantHost) localStorage.setItem('tenant_host', event.data.tenantHost);
    window.clearTimeout(timer);
    window.removeEventListener('message', onMessage);
  }

  window.addEventListener('message', onMessage);
  try {
    for (const origin of allowedPortalOrigins()) {
      window.opener.postMessage({ type: ERP_SSO_READY }, origin);
    }
  } catch {
    window.clearTimeout(timer);
    window.removeEventListener('message', onMessage);
  }
}

export function requestPortalSsoPayload(timeoutMs = 15000): Promise<{ access: string; refresh?: string; tenantHost?: string }> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      window.removeEventListener('message', onMessage);
      reject(new Error('Sign-in timed out. Open Zitr Task again from the portal.'));
    }, timeoutMs);

    function onMessage(event: MessageEvent) {
      if (!isAllowedPortalOrigin(event.origin)) return;
      if (!event.data || event.data.type !== ERP_SSO_PAYLOAD || !event.data.access) return;
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      resolve({
        access: event.data.access,
        refresh: event.data.refresh,
        tenantHost: event.data.tenantHost,
      });
    }

    window.addEventListener('message', onMessage);

    try {
      if (!window.opener || window.opener.closed) {
        window.clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        reject(new Error('Please open Zitr Task from the organisation portal.'));
        return;
      }
      for (const origin of allowedPortalOrigins()) {
        window.opener.postMessage({ type: ERP_SSO_READY }, origin);
      }
    } catch {
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      reject(new Error('Please open Zitr Task from the organisation portal.'));
    }
  });
}

/**
 * Build the tenant ERP portal login URL.
 * Uses the tenant host as stored (e.g. xyz.erp.zitrapps.com) — domain comes from data, not hardcoding.
 * Local: http://gks.localhost:3000/login
 */
export function tenantPortalLoginUrl(tenantHost?: string): string {
  const resolved = rebuildPortalHost(tenantHost || resolveTenantPortalHost() || '');
  const host = (resolved || '').trim().toLowerCase();
  if (!host) {
    if (PORTAL_URL) {
      try {
        return `${new URL(PORTAL_URL).origin}/login`;
      } catch {
        /* fall through */
      }
    }
    return '/login';
  }

  const isLocal =
    host === 'localhost'
    || host.endsWith('.localhost')
    || host.endsWith('.localhost.com')
    || host === '127.0.0.1';

  if (!isLocal) {
    const proto = (import.meta.env.VITE_PORTAL_PROTOCOL as string | undefined)?.trim()
      || (PORTAL_URL.startsWith('http://') ? 'http' : 'https');
    return `${proto}://${host}/login`;
  }

  let port = (typeof window !== 'undefined' && window.location.port) || '';
  if (!port) {
    try {
      if (PORTAL_URL) {
        port = new URL(PORTAL_URL).port || '';
      }
    } catch {
      // Ignore invalid URL
    }
  }
  if (!port) port = '3012';
  return `http://${host}${port ? `:${port}` : ''}/login`;
}

export function redirectToPortalLogin(): void {
  window.location.replace(tenantPortalLoginUrl());
}

export function redirectAfterLogout(tenantHostOverride?: string | null): void {
  localStorage.removeItem(AUTH_SOURCE_KEY);
  if (isErpIntegrated) {
    window.location.replace(tenantPortalLoginUrl(tenantHostOverride || undefined));
    return;
  }
  window.location.replace('/login');
}

/** Build User Service API origin for the current tenant host (legacy portal only). */
export function tenantPortalApiBase(tenantHost?: string): string {
  const fallback = PORTAL_API_URL || '';
  if (!fallback) return '';
  let base: URL;
  try {
    base = new URL(fallback);
  } catch {
    return '';
  }
  const host = (tenantHost || (typeof localStorage !== 'undefined' ? localStorage.getItem('tenant_host') : '') || '')
    .trim()
    .toLowerCase();
  if (!host) return base.origin;
  return `${base.protocol}//${host}${base.port ? `:${base.port}` : ''}`;
}

/** Exchange a one-time portal SSO code for access/refresh tokens (no JWTs in the URL). */
export async function exchangePortalSsoCode(
  code: string,
  tenantHost?: string,
): Promise<{ access: string; refresh?: string }> {
  if (!code) throw new Error('Missing SSO code.');
  if (!PORTAL_API_URL) {
    throw new Error('Authentication service URL is not configured. Set VITE_PORTAL_API_URL and rebuild.');
  }

  const host = (tenantHost || localStorage.getItem('tenant_host') || '').trim();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (host) headers['X-Tenant-Host'] = host;

  // Prefer central API host + tenant header (same pattern as refresh).
  // Fall back to tenant-host origin when the portal proxies /api on the same domain.
  const endpoints = [
    `${PORTAL_API_URL}/api/tenant/auth/exchange-code/`,
  ];
  const tenantOrigin = tenantPortalApiBase(host || undefined);
  if (tenantOrigin && tenantOrigin !== PORTAL_API_URL) {
    endpoints.push(`${tenantOrigin}/api/tenant/auth/exchange-code/`);
  }

  let lastError: unknown;
  for (const url of endpoints) {
    try {
      const { data } = await axios.post(
        url,
        { code },
        { headers, timeout: 12000 },
      );
      if (data?.access) {
        return { access: data.access, refresh: data.refresh };
      }
    } catch (err) {
      lastError = err;
    }
  }
  if (lastError) throw lastError;
  throw new Error('SSO code exchange did not return a session.');
}

export type ModuleLoginPayload = {
  organisationCode: string;
  email: string;
  password: string;
  productCode?: string;
};

export type ModuleLoginResult = {
  access: string;
  refresh: string;
  portal_domain?: string;
  product_code?: string;
  modules?: { module_code: string; is_enabled?: boolean }[];
  user?: { email?: string; first_name?: string; last_name?: string };
  tenant?: { name?: string; schema_name?: string };
};

/** Envelope returned by User Service module-login. */
export type ModuleLoginEnvelope = {
  status: 'success' | 'failed';
  response_code: number;
  message: string;
  data: (ModuleLoginResult & { code?: string }) | { code?: string } | null;
};

type ModuleLoginErrorBody = {
  status?: string;
  response_code?: number;
  message?: string;
  detail?: string | string[];
  code?: string;
  data?: { code?: string } | null;
};

/** Map User Service / network errors to user-facing copy. */
export function formatModuleLoginError(error: unknown): string {
  const err = error as {
    code?: string;
    message?: string;
    response?: { status?: number; data?: ModuleLoginErrorBody };
  };

  if (!err?.response) {
    if (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error') {
      return (
        'Cannot reach the authentication service. '
        + 'Check your connection and that the User Service API URL is configured correctly.'
      );
    }
    return err?.message || 'Sign-in failed. Please try again.';
  }

  const body = err.response.data || {};
  const code = body.data?.code || body.code;
  const detail = Array.isArray(body.detail) ? body.detail[0] : body.detail;
  const message = typeof body.message === 'string' ? body.message : '';

  const byCode: Record<string, string> = {
    missing_fields: 'Enter your company code, email, and password to continue.',
    organisation_not_found: message || detail || 'Company code was not found. Double-check and try again.',
    tenant_unavailable: message || detail || 'This organisation is not available right now.',
    product_not_enabled: message || detail || 'Zitr Task is not enabled for this organisation.',
    product_not_assigned: message || detail || 'Zitr Task has not been assigned to your user account.',
    user_inactive: message || detail || 'Your account is inactive. Contact your administrator.',
    invalid_credentials: message || detail || 'Incorrect email or password for this company.',
  };

  if (code && byCode[code]) return byCode[code];
  if (message.trim()) return message;
  if (typeof detail === 'string' && detail.trim()) return detail;

  const httpStatus = body.response_code || err.response.status;
  if (httpStatus === 401) {
    return 'Incorrect email or password for this company.';
  }
  if (httpStatus === 403) {
    return 'You do not have permission to access Zitr Task with these credentials.';
  }
  if (httpStatus === 404) {
    return 'Company code was not found. Double-check and try again.';
  }
  return 'Sign-in failed. Please try again.';
}

/** Centralized User Service login for Zitr Task (does not create local users). */
export async function moduleDirectLogin(payload: ModuleLoginPayload): Promise<ModuleLoginResult> {
  if (!PORTAL_API_URL) {
    throw new Error(
      'Authentication service URL is not configured. Set VITE_PORTAL_API_URL and rebuild.',
    );
  }
  const { data: envelope } = await axios.post<ModuleLoginEnvelope>(
    `${PORTAL_API_URL}/api/platform/auth/module-login/`,
    {
      organisation_code: payload.organisationCode.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      product_code: payload.productCode || 'Zitr Task',
    },
    { headers: { 'Content-Type': 'application/json' } },
  );

  if (envelope?.status === 'failed') {
    const err: any = new Error(envelope.message || 'Sign-in failed. Please try again.');
    err.response = {
      status: envelope.response_code || 400,
      data: envelope,
    };
    throw err;
  }

  const session = envelope?.data as ModuleLoginResult | null;
  if (!session || typeof session !== 'object' || !('access' in session)) {
    // Backward-compatible: older servers returned tokens at the top level
    const legacy = envelope as unknown as ModuleLoginResult;
    if (legacy?.access && legacy?.refresh) {
      return legacy;
    }
    throw new Error(envelope?.message || 'Sign-in succeeded but no session tokens were returned.');
  }
  return session;
}
