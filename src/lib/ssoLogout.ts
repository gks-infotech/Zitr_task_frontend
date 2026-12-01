/**
 * Cross-origin SSO logout pings (hidden iframes).
 * Portal + sibling modules each clear their own origin storage.
 */

import { configuredPortalUrl, isErpIntegrated, tenantPortalLoginUrl } from './portal';

const LOGOUT_IFRAME_MS = 800;

function parseUrlList(raw: string | undefined): string[] {
  return (raw || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

function isLocalDevHost(hostname: string): boolean {
  const h = (hostname || '').toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h.endsWith('.localhost');
}

function pingLogout(base: string): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      try {
        if (iframe.parentNode) document.body.removeChild(iframe);
      } catch {
        /* ignore */
      }
      resolve();
    };

    let iframe: HTMLIFrameElement;
    try {
      const target = new URL(base.includes('://') ? base : `http://${base}`);
      target.searchParams.set('sso_logout', '1');
      target.searchParams.set('_ts', String(Date.now()));
      iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.setAttribute('aria-hidden', 'true');
      iframe.onload = () => window.setTimeout(done, 400);
      iframe.onerror = () => done();
      iframe.src = target.toString();
      document.body.appendChild(iframe);
      window.setTimeout(done, LOGOUT_IFRAME_MS);
    } catch {
      resolve();
    }
  });
}

function expandTargets(base: string, tenantHost: string): string[] {
  const out = new Set<string>();
  try {
    const url = new URL(base.includes('://') ? base : `http://${base}`);
    out.add(url.origin);
    const host = (tenantHost || '').split(':')[0].trim().toLowerCase();
    const slug = host.split('.')[0];
    if (slug && host.includes('.') && !url.hostname.startsWith(`${slug}.`) && url.hostname !== slug) {
      const tenantUrl = new URL(url.origin);
      if (isLocalDevHost(url.hostname) && isLocalDevHost(host)) {
        tenantUrl.hostname = host;
      } else if (!isLocalDevHost(url.hostname)) {
        tenantUrl.hostname = `${slug}.${url.hostname}`;
      }
      out.add(tenantUrl.origin);
    }
    if (isLocalDevHost(url.hostname) && url.port) {
      out.add(`${url.protocol}//localhost:${url.port}`);
      out.add(`${url.protocol}//127.0.0.1:${url.port}`);
      if (host && isLocalDevHost(host)) {
        out.add(`${url.protocol}//${host}:${url.port}`);
      }
    }
  } catch {
    out.add(base);
  }
  return [...out];
}

function siblingModuleUrls(): string[] {
  const fromEnv = [
    ...parseUrlList(import.meta.env.VITE_SSO_MODULE_URLS as string | undefined),
    (import.meta.env.VITE_ZITRHRMS_URL as string | undefined)?.trim() || '',
    (import.meta.env.VITE_ZITRCRM_URL as string | undefined)?.trim() || '',
  ].filter(Boolean);

  if (fromEnv.length) return fromEnv;

  if (typeof window !== 'undefined' && isLocalDevHost(window.location.hostname)) {
    return [
      'http://localhost:3000',
      'http://localhost:3002',
      'http://localhost:3003',
      'http://localhost:3004',
    ];
  }
  return [];
}

export async function broadcastCentralLogout(): Promise<void> {
  const portal = configuredPortalUrl();
  let portalTenant = '';
  try {
    portalTenant = new URL(tenantPortalLoginUrl()).host;
  } catch {
    portalTenant = '';
  }
  const bases = new Set<string>([portal, ...siblingModuleUrls()].filter(Boolean));
  const targets = new Set<string>();
  for (const base of bases) {
    for (const origin of expandTargets(base, portalTenant)) {
      if (typeof window !== 'undefined' && origin === window.location.origin) continue;
      targets.add(origin);
    }
  }
  const pings = Promise.all([...targets].map((origin) => pingLogout(origin)));
  await Promise.race([
    pings,
    new Promise<void>((resolve) => window.setTimeout(resolve, LOGOUT_IFRAME_MS)),
  ]);
}

export function safeLogoutNext(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    const allowed = host === 'localhost'
      || host === '127.0.0.1'
      || host.endsWith('.localhost')
      || host.endsWith('.zitrapps.com')
      || host.endsWith('.onzitr.com');
    return allowed ? url.toString() : null;
  } catch {
    return null;
  }
}

export function portalSessionEndUrl(loginUrl: string): string {
  const safe = safeLogoutNext(loginUrl) || loginUrl;
  try {
    const portal = new URL(safe);
    portal.pathname = '/';
    portal.search = '';
    portal.hash = '';
    portal.searchParams.set('sso_logout', '1');
    portal.searchParams.set('next', safe);
    return portal.toString();
  } catch {
    return safe;
  }
}

function moduleBases(): string[] {
  const fromEnv = [
    ...parseUrlList(import.meta.env.VITE_SSO_MODULE_URLS as string | undefined),
    (import.meta.env.VITE_ZITRHRMS_URL as string | undefined)?.trim() || '',
    (import.meta.env.VITE_ZITRCRM_URL as string | undefined)?.trim() || '',
    configuredPortalUrl(),
  ].filter(Boolean);
  if (fromEnv.length) return fromEnv;
  return [
    'http://localhost:3000',
    'http://localhost:3002',
    'http://localhost:3003',
    'http://localhost:3004',
  ];
}

function isSprintBase(url: URL): boolean {
  // Local Zitr Task UI (historically 3001 when CRM owned 3000).
  if (url.port === '3000' || url.port === '3001') return true;
  const host = url.hostname.toLowerCase();
  return host.includes('zitrflow') || (host.includes('sprint') && !host.includes('hrms') && !host.includes('crm'));
}

function preferredOrigin(base: string, tenantHost: string): string | null {
  try {
    const url = new URL(base.includes('://') ? base : `http://${base}`);
    if (isSprintBase(url)) {
      if (url.port === '3001') return `${url.protocol}//localhost:${url.port}`;
      return url.origin;
    }
    const host = (tenantHost || '').split(':')[0].trim().toLowerCase();
    if (host && isLocalDevHost(url.hostname) && isLocalDevHost(host) && host.includes('.') && host !== 'localhost') {
      return `${url.protocol}//${host}${url.port ? `:${url.port}` : ''}`;
    }
    const slug = host.split('.')[0];
    if (
      slug
      && host
      && !isLocalDevHost(url.hostname)
      && url.hostname !== slug
      && !url.hostname.startsWith(`${slug}.`)
    ) {
      return `${url.protocol}//${slug}.${url.hostname}${url.port ? `:${url.port}` : ''}`;
    }
    return url.origin;
  } catch {
    return null;
  }
}

function directPortalLogoutUrl(tenantHost?: string | null): string {
  const login = tenantPortalLoginUrl(tenantHost || undefined);
  try {
    const portal = new URL(login);
    portal.searchParams.set('sso_logout', '1');
    return portal.toString();
  } catch {
    return portalSessionEndUrl(login);
  }
}

/** Clear sibling modules without navigating this tab through them. */
function releaseOtherModuleSessions(tenantHost?: string | null): void {
  const host = tenantHost || '';
  const portalOrigin = preferredOrigin(configuredPortalUrl(), host);
  const seen = new Set<string>();
  for (const base of moduleBases()) {
    const origin = preferredOrigin(base, host);
    if (!origin || seen.has(origin)) continue;
    seen.add(origin);
    if (typeof window !== 'undefined' && origin === window.location.origin) continue;
    if (portalOrigin && origin === portalOrigin) continue;
    const url = new URL(origin);
    url.pathname = '/';
    url.search = '';
    url.hash = '';
    url.searchParams.set('sso_logout', '1');
    url.searchParams.set('close', '1');
    const popup = window.open(
      url.toString(),
      `sso_logout_${url.host.replace(/[^a-z0-9]/gi, '_')}`,
      'width=1,height=1,left=-2000,top=-2000',
    );
    if (!popup) void pingLogout(url.toString());
  }
}

/**
 * Always return the tenant login. Never return another module URL.
 * A visible hop is what kept leaving people on the HRMS login page.
 */
export async function centralLogoutStartUrl(finalUrl: string, tenantHost?: string | null): Promise<string> {
  releaseOtherModuleSessions(tenantHost);
  return directPortalLogoutUrl(tenantHost) || portalSessionEndUrl(finalUrl);
}

export function continueSsoLogoutPing(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('sso_logout') !== '1') return false;
  const next = safeLogoutNext(params.get('next'));
  const tenantHost = localStorage.getItem('tenant_host');
  try {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('auth_source');
    sessionStorage.removeItem('active_branch_id');
    sessionStorage.removeItem('pending_sso_code');
    sessionStorage.removeItem('pending_erp_sso');
  } catch {
    /* ignore */
  }

  // Hidden iframe / popup pings only clear storage — do not mount the app (blank is intentional).
  if (params.get('close') === '1' || window.self !== window.top) {
    document.documentElement.innerHTML = '';
    if (params.get('close') === '1') {
      try { window.close(); } catch { /* ignore */ }
    }
    return true;
  }

  // Top-level navigation with ?sso_logout=1 must always reach a real login UI.
  // Never redirect back to another ?sso_logout=1 URL (that skipped React and left a blank page).
  if (!isErpIntegrated) {
    try {
      localStorage.removeItem('tenant_host');
    } catch {
      /* ignore */
    }
    window.location.replace('/login');
    return true;
  }

  const portalLogin = tenantPortalLoginUrl(tenantHost || undefined);
  window.location.replace(next || portalLogin);
  return true;
}
