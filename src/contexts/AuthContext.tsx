import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { User, Company, isFeatureEnabled } from '../lib/permissions';
import api from '../lib/api';
import { clearPersistedFilters } from '../hooks/usePersistentState';
import {
  AUTH_SOURCE_KEY,
  bindTenantContextFromLocation,
  exchangePortalSsoCode,
  formatModuleLoginError,
  isErpIntegrated as erpIntegratedFlag,
  moduleDirectLogin,
  PORTAL_API_URL,
  tenantPortalLoginUrl,
  redirectToPortalLogin as goToPortalLogin,
  requestPortalSsoPayload,
  acceptPortalRefreshIfOffered,
  tenantPortalApiBase,
} from '../lib/portal';
import { centralLogoutStartUrl, portalSessionEndUrl, safeLogoutNext } from '../lib/ssoLogout';
import { beginCentralLogout, clearCentralLogout, isCentralLogoutInProgress, perfLog } from '../lib/centralLogout';
import AuthStatusScreen from '../components/AuthStatusScreen';
import { resetSidebarThemeDom } from '../lib/sidebarTheme';
import { resetAccentThemeDom } from '../lib/accentTheme';

export const isErpIntegrated = erpIntegratedFlag;

export interface AuthBranch {
  id: string;
  external_id?: string | null;
  name: string;
  code?: string;
  unit_type?: string;
  parent_id?: string | null;
  is_default?: boolean;
}

interface AuthContextType {
  user: User | null;
  company: Company | null;
  permissions: string[];
  enabledModules: string[];
  branches: AuthBranch[];
  activeBranchId: string | null;
  branchFilteringEnabled: boolean;
  accessScope: string;
  isLoading: boolean;
  isAuthenticated: boolean;
  isLoggingOut: boolean;
  isErpIntegrated: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithOrganisation: (
    organisationCode: string,
    email: string,
    password: string,
    onProgress?: (percent: number, label: string) => void,
  ) => Promise<void>;
  logout: () => void;
  register: (data: RegisterData) => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Optimistic merge into company (e.g. after Organization Settings save). */
  patchCompany: (partial: Partial<Company>) => void;
  setActiveBranch: (branchId: string) => Promise<void>;
  hasCode: (...codes: string[]) => boolean;
  hasFeature: (featureKey: string) => boolean;
  redirectToPortalLogin: () => void;
}

interface RegisterData {
  email: string;
  full_name: string;
  password: string;
  company_name?: string;
}

const AuthContext = createContext<AuthContextType | null>(null);

const BRANCH_SESSION_KEY = 'active_branch_id';
const PENDING_SSO_CODE_KEY = 'pending_sso_code';
const PENDING_ERP_SSO_KEY = 'pending_erp_sso';

/** Single-flight so StrictMode cannot double-run SSO and flash /login. */
let portalSsoInFlight: Promise<void> | null = null;

function cleanAuthQueryParams(params: URLSearchParams) {
  params.delete('erp_sso');
  params.delete('sso_code');
  params.delete('access_token');
  params.delete('refresh_token');
  params.delete('tenant_host');
  const qs = params.toString();
  const next = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash || ''}`;
  window.history.replaceState({}, '', next);
}

function takeHashParams(): URLSearchParams {
  const raw = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams();
  if (!raw) return params;
  for (const part of raw.split('&')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    params.set(decodeURIComponent(part.slice(0, i)), decodeURIComponent(part.slice(i + 1)));
  }
  return params;
}

function takeSsoCodeFromWindow(): string | null {
  const params = new URLSearchParams(window.location.search);
  const hash = takeHashParams();
  const code = hash.get('sso_code') || params.get('sso_code');
  return code && code.trim() ? code.trim() : null;
}

function applyHashSession(): boolean {
  const params = new URLSearchParams(window.location.search);
  const hash = takeHashParams();
  const tenantHost = hash.get('tenant_host') || params.get('tenant_host');
  if (tenantHost) localStorage.setItem('tenant_host', tenantHost);

  const access = hash.get('access') || params.get('access_token');
  if (!access) return false;

  localStorage.setItem('access_token', access);
  const refresh = hash.get('refresh') || params.get('refresh_token');
  if (refresh) localStorage.setItem('refresh_token', refresh);
  localStorage.setItem(AUTH_SOURCE_KEY, 'portal');
  return true;
}

function clearSsoHash(): void {
  if (window.location.hash) {
    const next = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState({}, '', next);
  }
}

function hasPendingPortalHandoff(): boolean {
  try {
    return (
      sessionStorage.getItem('pending_hash_session') === '1'
      || sessionStorage.getItem(PENDING_ERP_SSO_KEY) === '1'
      || Boolean(sessionStorage.getItem(PENDING_SSO_CODE_KEY))
    );
  } catch {
    return false;
  }
}

// Eagerly capture SSO handoff before React Router remounts wipe query/hash
if (typeof window !== 'undefined') {
  const params = new URLSearchParams(window.location.search);
  const hadHashSession = applyHashSession();
  const ssoCode = takeSsoCodeFromWindow();
  if (hadHashSession) {
    // Fresh portal Open must win over a sticky logout flag from an earlier 401/logout.
    clearCentralLogout();
    sessionStorage.removeItem(PENDING_SSO_CODE_KEY);
    sessionStorage.removeItem(PENDING_ERP_SSO_KEY);
    sessionStorage.setItem('pending_hash_session', '1');
    clearSsoHash();
    cleanAuthQueryParams(params);
  } else if (ssoCode) {
    clearCentralLogout();
    sessionStorage.setItem(PENDING_SSO_CODE_KEY, ssoCode);
    const tenantHost = params.get('tenant_host') || takeHashParams().get('tenant_host');
    if (tenantHost) localStorage.setItem('tenant_host', tenantHost);
    clearSsoHash();
    cleanAuthQueryParams(params);
  } else if (params.get('erp_sso') === '1') {
    clearCentralLogout();
    sessionStorage.setItem(PENDING_ERP_SSO_KEY, '1');
    const tenantHost = params.get('tenant_host');
    if (tenantHost) localStorage.setItem('tenant_host', tenantHost);
    cleanAuthQueryParams(params);
  }
}

function capturePortalTokenFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('sso_logout') === '1') {
    const next = safeLogoutNext(params.get('next'));
    const tenantHost = localStorage.getItem('tenant_host');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem(AUTH_SOURCE_KEY);
    sessionStorage.removeItem(BRANCH_SESSION_KEY);
    sessionStorage.removeItem(PENDING_SSO_CODE_KEY);
    sessionStorage.removeItem(PENDING_ERP_SSO_KEY);
    if (window.self !== window.top || params.get('close') === '1') {
      document.documentElement.innerHTML = '';
      if (params.get('close') === '1') {
        try { window.close(); } catch { /* ignore */ }
      }
      return 'logout';
    }
    // Top-level: land on a real login screen — never leave an unmounted blank page.
    if (!erpIntegratedFlag) {
      window.location.replace('/login');
      return 'logout';
    }
    window.location.replace(next || tenantPortalLoginUrl(tenantHost || undefined));
    return 'logout';
  }

  if (sessionStorage.getItem('pending_hash_session') === '1') {
    sessionStorage.removeItem('pending_hash_session');
    sessionStorage.removeItem(PENDING_SSO_CODE_KEY);
    sessionStorage.removeItem(PENDING_ERP_SSO_KEY);
    return 'login';
  }

  const urlCode = takeSsoCodeFromWindow();
  if (urlCode) {
    sessionStorage.setItem(PENDING_SSO_CODE_KEY, urlCode);
    const tenantHost = params.get('tenant_host') || takeHashParams().get('tenant_host');
    if (tenantHost) localStorage.setItem('tenant_host', tenantHost);
    clearSsoHash();
    cleanAuthQueryParams(params);
  }
  if (sessionStorage.getItem(PENDING_SSO_CODE_KEY)) {
    return 'sso_code';
  }

  if (applyHashSession()) {
    clearSsoHash();
    cleanAuthQueryParams(params);
    return 'login';
  }

  if (params.get('erp_sso') === '1') {
    sessionStorage.setItem(PENDING_ERP_SSO_KEY, '1');
    const tenantHost = params.get('tenant_host');
    if (tenantHost) localStorage.setItem('tenant_host', tenantHost);
    cleanAuthQueryParams(params);
  }
  if (sessionStorage.getItem(PENDING_ERP_SSO_KEY) === '1') {
    return 'erp_sso';
  }

  const fromPortal = params.get('access_token');
  if (!fromPortal) return false;
  localStorage.setItem('access_token', fromPortal);
  const refresh = params.get('refresh_token');
  if (refresh) localStorage.setItem('refresh_token', refresh);
  const tenantHost = params.get('tenant_host');
  if (tenantHost) localStorage.setItem('tenant_host', tenantHost);
  localStorage.setItem(AUTH_SOURCE_KEY, 'portal');
  cleanAuthQueryParams(params);
  return 'login';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [enabledModules, setEnabledModules] = useState<string[]>([]);
  const [branches, setBranches] = useState<AuthBranch[]>([]);
  const [activeBranchId, setActiveBranchId] = useState<string | null>(
    () => sessionStorage.getItem(BRANCH_SESSION_KEY),
  );
  const [branchFilteringEnabled, setBranchFilteringEnabled] = useState(false);
  const [accessScope, setAccessScope] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  // Never treat a fresh portal SSO handoff (or an already-valid token) as "logging out".
  const [isLoggingOut, setIsLoggingOut] = useState(() => {
    if (hasPendingPortalHandoff()) {
      clearCentralLogout();
      return false;
    }
    if (typeof localStorage !== 'undefined' && localStorage.getItem('access_token')) {
      clearCentralLogout();
      return false;
    }
    return isCentralLogoutInProgress();
  });
  const logoutStarted = useRef(false);
  const queryClient = useQueryClient();

  const markSessionReady = useCallback(() => {
    clearCentralLogout();
    setIsLoggingOut(false);
    logoutStarted.current = false;
  }, []);

  const redirectToPortalLogin = useCallback(() => {
    goToPortalLogin();
  }, []);

  const applyBranchState = useCallback((data: any) => {
    const list: AuthBranch[] = Array.isArray(data.branches) ? data.branches : [];
    const filtering = Boolean(data.branch_filtering_enabled);
    setBranches(list);
    setBranchFilteringEnabled(filtering);
    setAccessScope(data.access_scope || (filtering ? 'branch' : 'all'));

    if (!filtering) {
      sessionStorage.removeItem(BRANCH_SESSION_KEY);
      setActiveBranchId(null);
      return;
    }

    const stored = sessionStorage.getItem(BRANCH_SESSION_KEY);
    const fromApi = data.active_branch_id as string | null;
    const allowed = new Set(list.map((b) => b.id));
    let next = stored && allowed.has(stored) ? stored : (fromApi && allowed.has(fromApi) ? fromApi : null);
    if (!next && list.length) {
      const def = list.find((b) => b.is_default) || list[0];
      next = def.id;
    }
    if (next) {
      sessionStorage.setItem(BRANCH_SESSION_KEY, next);
      setActiveBranchId(next);
    } else {
      sessionStorage.removeItem(BRANCH_SESSION_KEY);
      setActiveBranchId(null);
    }
  }, []);

  const clearSessionState = useCallback(() => {
    setUser(null);
    setCompany(null);
    setPermissions([]);
    setEnabledModules([]);
    setBranches([]);
    setActiveBranchId(null);
    setBranchFilteringEnabled(true);
    setAccessScope('all');
    // Prevent locale prefs leaking across accounts on the same browser
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith('ziter_user_prefs_')) toRemove.push(key);
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    // Restore default personal themes in the DOM (per-user colors stay in localStorage)
    resetSidebarThemeDom();
    resetAccentThemeDom();
  }, []);

  const fetchMe = useCallback(async () => {
    const loadProfile = async () => {
      const res = await api.get('/auth/me/');
      setUser(res.data.user);
      setCompany(res.data.company);
      const perms: string[] = res.data.permissions || res.data.erp_permissions || [];
      setPermissions(perms);
      const modules: string[] =
        res.data.enabled_modules
        || res.data.company?.enabled_modules
        || [];
      setEnabledModules(modules);
      applyBranchState(res.data);
      if (res.data.company) {
        applyBranding(res.data.company);
      }
      markSessionReady();
      return res.data;
    };

    try {
      return await loadProfile();
    } catch (err: any) {
      // One recovery pass: re-bind subdomain schema then retry (covers stale headers after revert/reload).
      const detail = String(err?.response?.data?.detail || err?.message || '');
      const status = err?.response?.status;
      const looksLikeTenantMiss =
        status === 404
        || /tenant|schema|not found|could not reload/i.test(detail);
      if (!isErpIntegrated && looksLikeTenantMiss) {
        try {
          bindTenantContextFromLocation(
            new URLSearchParams(window.location.search).get('org')
            || new URLSearchParams(window.location.search).get('schema'),
          );
          return await loadProfile();
        } catch (retryErr) {
          clearSessionState();
          throw retryErr;
        }
      }
      clearSessionState();
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [applyBranchState, clearSessionState, markSessionReady]);

  const setActiveBranch = useCallback(async (branchId: string) => {
    if (!branchId || branchId === activeBranchId) return;
    sessionStorage.setItem(BRANCH_SESSION_KEY, branchId);
    setActiveBranchId(branchId);
    try {
      const res = await api.post('/tenancy/v1/active-branch-list/', { branch_id: branchId });
      applyBranchState({ ...res.data, active_branch_id: branchId });
    } catch {
      // Keep local selection; API will 403 if truly unauthorised
    }
    await queryClient.invalidateQueries();
  }, [activeBranchId, applyBranchState, queryClient]);

  useEffect(() => {
    // Always re-bind schema/host from the live subdomain before /auth/me
    // (prevents stale "club" / wrong-tenant headers after revert or hard reload).
    if (!isErpIntegrated) {
      try {
        bindTenantContextFromLocation(
          new URLSearchParams(window.location.search).get('org')
          || new URLSearchParams(window.location.search).get('schema'),
        );
      } catch {
        /* ignore */
      }
    }

    const gate = capturePortalTokenFromUrl();
    if (gate === 'logout') {
      clearSessionState();
      setIsLoading(false);
      return;
    }

    // Portal Open / token handoff — drop any sticky logout UI immediately.
    if (gate === 'login' || gate === 'erp_sso' || gate === 'sso_code') {
      markSessionReady();
    }

    const clearPendingSsoFlags = () => {
      sessionStorage.removeItem(PENDING_SSO_CODE_KEY);
      sessionStorage.removeItem(PENDING_ERP_SSO_KEY);
      sessionStorage.removeItem('pending_hash_session');
    };

    const runPortalSso = async () => {
      // Prefer signed sso_code (production-safe). Fall back to postMessage erp_sso.
      if (gate === 'sso_code') {
        const code = sessionStorage.getItem(PENDING_SSO_CODE_KEY);
        const tenantHost = localStorage.getItem('tenant_host') || undefined;
        try {
          const tokens = await exchangePortalSsoCode(code || '', tenantHost);
          localStorage.setItem('access_token', tokens.access);
          if (tokens.refresh) localStorage.setItem('refresh_token', tokens.refresh);
          localStorage.setItem(AUTH_SOURCE_KEY, 'portal');
          await fetchMe();
        } finally {
          // Always drop the gate flag so "Opening Zitr Task..." cannot stick forever.
          clearPendingSsoFlags();
        }
        return;
      }

      if (gate === 'erp_sso') {
        try {
          const payload = await requestPortalSsoPayload(10000);
          localStorage.setItem('access_token', payload.access);
          if (payload.refresh) localStorage.setItem('refresh_token', payload.refresh);
          if (payload.tenantHost) localStorage.setItem('tenant_host', payload.tenantHost);
          localStorage.setItem(AUTH_SOURCE_KEY, 'portal');
          await fetchMe();
        } finally {
          clearPendingSsoFlags();
        }
      }
    };

    const bootstrap = async () => {
      if (gate === 'erp_sso' || gate === 'sso_code') {
        if (!portalSsoInFlight) {
          portalSsoInFlight = runPortalSso().finally(() => {
            portalSsoInFlight = null;
          });
        }
        try {
          await portalSsoInFlight;
          // Land inside the app after a successful portal handoff.
          if (window.location.pathname === '/login') {
            window.history.replaceState({}, '', '/dashboard');
          } else if (!window.location.pathname.startsWith('/dashboard')) {
            window.history.replaceState({}, '', '/dashboard');
          }
        } catch (err) {
          console.error('[SSO] Portal handoff failed', err);
          // Last resort: ask the opener again (hash may have been stripped).
          try {
            const payload = await requestPortalSsoPayload(8000);
            localStorage.setItem('access_token', payload.access);
            if (payload.refresh) localStorage.setItem('refresh_token', payload.refresh);
            if (payload.tenantHost) localStorage.setItem('tenant_host', payload.tenantHost);
            localStorage.setItem(AUTH_SOURCE_KEY, 'portal');
            await fetchMe();
            if (window.location.pathname === '/login') {
              window.history.replaceState({}, '', '/dashboard');
            }
            return;
          } catch (retryErr) {
            console.error('[SSO] Opener retry failed', retryErr);
          }
          clearPendingSsoFlags();
          setIsLoading(false);
          // Stay on Zitr Task /login — do not bounce to platform admin.
          if (window.location.pathname !== '/login') {
            window.history.replaceState({}, '', '/login');
          }
        }
        return;
      }

      if (gate === 'login') {
        acceptPortalRefreshIfOffered();
        try {
          await fetchMe();
          if (window.location.pathname === '/login') {
            window.history.replaceState({}, '', '/dashboard');
          }
        } catch (err: any) {
          // Hash token may be stale — try a fresh postMessage payload from the portal tab.
          try {
            const payload = await requestPortalSsoPayload(8000);
            localStorage.setItem('access_token', payload.access);
            if (payload.refresh) localStorage.setItem('refresh_token', payload.refresh);
            if (payload.tenantHost) localStorage.setItem('tenant_host', payload.tenantHost);
            localStorage.setItem(AUTH_SOURCE_KEY, 'portal');
            await fetchMe();
            if (window.location.pathname === '/login') {
              window.history.replaceState({}, '', '/dashboard');
            }
            return;
          } catch {
            /* fall through */
          }
          if (err?.response?.status === 401) {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
          } else {
            await new Promise((r) => setTimeout(r, 600));
            try {
              await fetchMe();
            } catch (retryErr: any) {
              if (retryErr?.response?.status === 401) {
                localStorage.removeItem('access_token');
                localStorage.removeItem('refresh_token');
              }
            }
          }
        }
        return;
      }

      const token = localStorage.getItem('access_token');
      if (token) {
        try {
          await fetchMe();
        } catch (err: any) {
          if (err?.response?.status === 401) {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
          } else {
            await new Promise((r) => setTimeout(r, 600));
            try {
              await fetchMe();
            } catch (retryErr: any) {
              if (retryErr?.response?.status === 401) {
                localStorage.removeItem('access_token');
                localStorage.removeItem('refresh_token');
              }
            }
          }
        }
      } else {
        setIsLoading(false);
      }
    };

    void bootstrap();
  }, [fetchMe, clearSessionState, markSessionReady]);

  useEffect(() => {
    const onFocus = () => {
      if (localStorage.getItem('access_token')) {
        fetchMe().catch(() => undefined);
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchMe]);

  // Never leave the app stuck on "Logging out..." after standalone redirect to /login.
  useEffect(() => {
    if (!isLoggingOut) return;
    if (isCentralLogoutInProgress()) return;
    if (typeof localStorage !== 'undefined' && localStorage.getItem('access_token')) return;
    setIsLoggingOut(false);
    logoutStarted.current = false;
  }, [isLoggingOut]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'access_token' && !e.newValue) {
        const tenantHost = localStorage.getItem('tenant_host');
        clearSessionState();
        sessionStorage.removeItem(BRANCH_SESSION_KEY);
        if (new URLSearchParams(window.location.search).get('sso_logout') === '1') return;
        if (!isErpIntegrated) {
          window.location.replace('/login');
          return;
        }
        window.location.replace(portalSessionEndUrl(tenantPortalLoginUrl(tenantHost || undefined)));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [clearSessionState]);

  const login = async (email: string, password: string) => {
    if (isErpIntegrated) {
      throw new Error('Use company schema login for Zitr Task.');
    }
    const res = await api.post('/auth/login/', { email: email.trim().toLowerCase(), password });
    const access = res.data?.access;
    const refresh = res.data?.refresh;
    if (!access || !refresh) {
      throw new Error('Sign-in succeeded but no session tokens were returned. Please try again.');
    }
    localStorage.setItem('access_token', access);
    localStorage.setItem('refresh_token', refresh);
    localStorage.setItem(AUTH_SOURCE_KEY, 'standalone');
    try {
      await fetchMe();
    } catch (err) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem(AUTH_SOURCE_KEY);
      throw err;
    }
  };

  const loginWithOrganisation = async (
    organisationCode: string,
    email: string,
    password: string,
    onProgress?: (percent: number, label: string) => void,
  ) => {
    const report = (percent: number, label: string) => {
      onProgress?.(percent, label);
    };

    // Unified app: organisation code selects the company schema (no SSO portal).
    const schema = (organisationCode || '')
      .trim()
      .toLowerCase()
      .replace(/-/g, '_')
      .replace(/[^a-z0-9_]/g, '');
    if (!schema) {
      throw new Error('Organization code (schema / subdomain) is required.');
    }

    report(20, 'Selecting organization workspace...');
    localStorage.setItem('tenant_schema', schema);
    report(45, 'Signing in...');
    await login(email, password);
    report(100, 'Ready');
  };

  const logout = async () => {
    if (logoutStarted.current || isLoggingOut) return;
    logoutStarted.current = true;
    const started = performance.now();
    // Capture before clearing — ERP redirect needs tenant_host for the correct portal URL.
    const refresh = localStorage.getItem('refresh_token');
    const tenantHost = localStorage.getItem('tenant_host');

    // ── Standalone / local Club login ──────────────────────────────────────
    // Never show the SSO "Logging out..." splash and never wait on the API —
    // that left users stuck on /dashboard with the pendulum screen.
    if (!isErpIntegrated) {
      clearCentralLogout();
      setIsLoggingOut(false);
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem(AUTH_SOURCE_KEY);
      try {
        localStorage.removeItem('tenant_host');
      } catch {
        /* ignore */
      }
      sessionStorage.removeItem(BRANCH_SESSION_KEY);
      sessionStorage.removeItem(PENDING_SSO_CODE_KEY);
      sessionStorage.removeItem(PENDING_ERP_SSO_KEY);
      clearPersistedFilters();
      clearSessionState();
      // Best-effort revoke after navigation is committed (do not block UI).
      if (refresh) {
        void api.post('/auth/logout/', { refresh }, { _retry: true } as any).catch(() => undefined);
      }
      perfLog('sprint-logout', started);
      window.location.replace('/login');
      return;
    }

    // ── ERP-integrated SSO logout ──────────────────────────────────────────
    setIsLoggingOut(true);
    beginCentralLogout();

    if (refresh && PORTAL_API_URL) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (tenantHost) headers['X-Tenant-Host'] = tenantHost;
      const base = tenantPortalApiBase(tenantHost || undefined);
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 2500);
      try {
        await fetch(`${base}/api/tenant/auth/logout/`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ refresh }),
          signal: controller.signal,
        });
      } catch {
        /* still clear local session */
      } finally {
        window.clearTimeout(timer);
      }
    }
    perfLog('sprint-logout', started);

    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem(AUTH_SOURCE_KEY);
    sessionStorage.removeItem(BRANCH_SESSION_KEY);
    sessionStorage.removeItem(PENDING_SSO_CODE_KEY);
    sessionStorage.removeItem(PENDING_ERP_SSO_KEY);
    clearPersistedFilters();
    clearSessionState();

    const loginUrl = tenantPortalLoginUrl(tenantHost || undefined);
    let start = portalSessionEndUrl(loginUrl);
    try {
      start = await centralLogoutStartUrl(loginUrl, tenantHost);
    } catch {
      /* ignore */
    }
    clearCentralLogout();
    window.location.replace(start);
  };

  const register = async (data: RegisterData) => {
    if (isErpIntegrated) {
      throw new Error('Registration is handled by the ERP portal.');
    }
    const res = await api.post('/auth/register/', data);
    localStorage.setItem('access_token', res.data.access);
    localStorage.setItem('refresh_token', res.data.refresh);
    setUser(res.data.user);
    await fetchMe();
  };

  const hasCodeFn = useCallback(
    (...codes: string[]) => codes.some((c) => permissions.includes(c)),
    [permissions],
  );

  const hasFeatureFn = useCallback(
    (featureKey: string) => isFeatureEnabled(featureKey, enabledModules),
    [enabledModules],
  );

  const patchCompany = useCallback((partial: Partial<Company>) => {
    setCompany((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      applyBranding(next);
      return next;
    });
  }, []);

  return (
    <AuthContext.Provider value={{
      user, company, permissions, enabledModules,
      branches, activeBranchId, branchFilteringEnabled, accessScope,
      isLoading,
      isAuthenticated: !!user,
      isLoggingOut,
      isErpIntegrated,
      login, loginWithOrganisation, logout, register, refreshUser: fetchMe,
      patchCompany,
      setActiveBranch,
      hasCode: hasCodeFn,
      hasFeature: hasFeatureFn,
      redirectToPortalLogin,
    }}>
      {isErpIntegrated && isLoggingOut && !hasPendingPortalHandoff() ? (
        <AuthStatusScreen message="Logging out..." />
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

function applyBranding(company: Company) {
  const root = document.documentElement;
  if (company.primary_color) {
    root.style.setProperty('--color-primary', company.primary_color);
  }
  // Accent is per-user (useUserAccentTheme) — do not apply company accent globally
}
