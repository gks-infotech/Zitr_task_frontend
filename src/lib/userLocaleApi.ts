import { api } from './api';

export type UserLocalePayload = {
  timezone?: string;
  currency?: string;
  date_format?: string;
  language?: string;
};

const LOCALE_KEYS: (keyof UserLocalePayload)[] = [
  'timezone',
  'currency',
  'date_format',
  'language',
];

function pickLocale(source: Record<string, any> | null | undefined): UserLocalePayload {
  const out: UserLocalePayload = {};
  if (!source) return out;
  for (const key of LOCALE_KEYS) {
    const value = source[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      out[key] = String(value);
    }
  }
  return out;
}

function isMissingEndpoint(err: any): boolean {
  const status = err?.response?.status;
  return status === 404 || status === 405;
}

/**
 * Load effective locale for the signed-in user.
 * Tries dedicated locale API → preferences bootstrap → empty (caller uses company defaults).
 */
export async function fetchUserLocale(): Promise<{
  resolved: UserLocalePayload;
  overrides: UserLocalePayload;
  source: 'locale' | 'bootstrap' | 'none';
}> {
  const localePaths = [
    '/users/v1/preferences/locale/',
    '/users/preferences/locale/',
  ];
  for (const path of localePaths) {
    try {
      const res = await api.get(path);
      const data = res?.data || {};
      return {
        resolved: pickLocale(data),
        overrides: pickLocale(data.overrides ?? data),
        source: 'locale',
      };
    } catch (err: any) {
      if (!isMissingEndpoint(err)) throw err;
    }
  }

  try {
    const res = await api.get('/users/v1/preferences/');
    const locale = res?.data?.locale || {};
    return {
      resolved: pickLocale(locale),
      overrides: pickLocale(locale.overrides ?? locale),
      source: 'bootstrap',
    };
  } catch (err: any) {
    if (!isMissingEndpoint(err)) throw err;
  }

  return { resolved: {}, overrides: {}, source: 'none' };
}

/**
 * Persist locale preferences with fallbacks for older backends:
 * 1) PATCH /users/v1/preferences/locale/
 * 2) PATCH /users/v1/preferences/ with { locale }
 * 3) PATCH company (organization defaults) when companyId is provided
 */
export async function saveUserLocale(
  payload: UserLocalePayload,
  options?: { companyId?: string | null },
): Promise<{ saved: UserLocalePayload; source: 'locale' | 'bootstrap' | 'company' }> {
  const body = pickLocale(payload);
  if (Object.keys(body).length === 0) {
    return { saved: {}, source: 'locale' };
  }

  const localePaths = [
    '/users/v1/preferences/locale/',
    '/users/preferences/locale/',
  ];
  for (const path of localePaths) {
    try {
      const res = await api.patch(path, body);
      return { saved: pickLocale(res?.data || body), source: 'locale' };
    } catch (err: any) {
      if (!isMissingEndpoint(err)) throw err;
    }
  }

  try {
    const res = await api.patch('/users/v1/preferences/', { locale: body });
    const locale = res?.data?.locale || {};
    const merged = { ...body, ...pickLocale(locale) };
    return { saved: pickLocale(merged), source: 'bootstrap' };
  } catch (err: any) {
    if (!isMissingEndpoint(err)) throw err;
  }

  const companyId = options?.companyId;
  if (!companyId) {
    throw new Error('Locale preferences API is unavailable on this server.');
  }

  const res = await api.patch(
    `/tenancy/v1/companys-retrieve-update-destroy/${companyId}/`,
    body,
  );
  if (res?.data?.status === 'failed') {
    throw new Error(res.data.message || 'Failed to save locale settings');
  }
  const saved =
    (res?.data?.data && typeof res.data.data === 'object' ? res.data.data : null)
    || (res?.data?.id ? res.data : null)
    || body;
  return { saved: pickLocale(saved), source: 'company' };
}
