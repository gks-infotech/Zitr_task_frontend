import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  DEFAULT_ORG_SETTINGS,
  formatCurrency as formatCurrencyUtil,
  formatDate as formatDateUtil,
  formatDateTime as formatDateTimeUtil,
  type OrgDateFormat,
} from '../utils/orgFormat';
import { translate } from '../i18n/translations';
import { fetchUserLocale } from '../lib/userLocaleApi';

export type OrganizationSettings = {
  timezone: string;
  currency: string;
  date_format: OrgDateFormat;
  language: string;
};

type OrganizationSettingsContextType = {
  settings: OrganizationSettings;
  /** Optimistic merge of the logged-in user's locale prefs (does not write company). */
  applySettings: (partial: Partial<OrganizationSettings>) => void;
  /** Reload locale prefs for the current user from the API. */
  refreshSettings: () => Promise<void>;
  formatDate: (value: unknown) => string;
  formatDateTime: (value: unknown) => string;
  formatCurrency: (amount: unknown) => string;
  t: (key: string, fallback?: string) => string;
};

const OrganizationSettingsContext = createContext<OrganizationSettingsContextType | null>(null);

const LOCALE_KEYS: (keyof OrganizationSettings)[] = [
  'timezone',
  'currency',
  'date_format',
  'language',
];

function prefsCacheKey(userId: string) {
  return `ziter_user_prefs_${userId}`;
}

export function clearUserPrefsCache(userId?: string | null) {
  try {
    if (userId) {
      localStorage.removeItem(prefsCacheKey(String(userId)));
      return;
    }
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('ziter_user_prefs_')) toRemove.push(key);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

function readOrgDefaults(company: ReturnType<typeof useAuth>['company']): OrganizationSettings {
  return {
    timezone: company?.timezone || DEFAULT_ORG_SETTINGS.timezone,
    currency: company?.currency || DEFAULT_ORG_SETTINGS.currency,
    date_format: (company?.date_format as OrgDateFormat) || DEFAULT_ORG_SETTINGS.date_format,
    language: company?.language || DEFAULT_ORG_SETTINGS.language,
  };
}

function readCache(userId: string): Partial<OrganizationSettings> | null {
  try {
    const raw = localStorage.getItem(prefsCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Partial<OrganizationSettings>;
  } catch {
    return null;
  }
}

function writeCache(userId: string, settings: Partial<OrganizationSettings>) {
  try {
    localStorage.setItem(prefsCacheKey(userId), JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

function pickLocale(source: Record<string, any> | null | undefined): Partial<OrganizationSettings> {
  if (!source) return {};
  const out: Partial<OrganizationSettings> = {};
  for (const key of LOCALE_KEYS) {
    const value = source[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      out[key] = String(value) as any;
    }
  }
  return out;
}

function mergeSettings(
  orgDefaults: OrganizationSettings,
  userOverrides: Partial<OrganizationSettings> | null,
): OrganizationSettings {
  return {
    timezone: userOverrides?.timezone || orgDefaults.timezone,
    currency: userOverrides?.currency || orgDefaults.currency,
    date_format: (userOverrides?.date_format as OrgDateFormat) || orgDefaults.date_format,
    language: userOverrides?.language || orgDefaults.language,
  };
}

export const OrganizationSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { company, user } = useAuth();
  const userId = user?.id ? String(user.id) : null;

  const orgDefaults = useMemo(() => readOrgDefaults(company), [company]);
  const [userOverrides, setUserOverrides] = useState<Partial<OrganizationSettings> | null>(null);

  const refreshSettings = useCallback(async () => {
    if (!userId) {
      setUserOverrides(null);
      return;
    }
    try {
      const { overrides, resolved, source } = await fetchUserLocale();
      // Prefer explicit overrides; if only company-legacy resolved values exist, treat as overrides
      // so the UI keeps showing what was saved after a company fallback write.
      const next = pickLocale(
        Object.keys(overrides).length > 0
          ? overrides
          : (source === 'none' ? {} : resolved),
      );
      setUserOverrides(next);
      writeCache(userId, next);
    } catch {
      const cached = readCache(userId);
      if (cached) setUserOverrides(pickLocale(cached));
    }
  }, [userId, orgDefaults]);

  // Load per-user prefs on login / user switch; clear on logout
  useEffect(() => {
    if (!userId) {
      setUserOverrides(null);
      clearUserPrefsCache();
      return;
    }
    const cached = readCache(userId);
    if (cached) setUserOverrides(pickLocale(cached));
    refreshSettings();
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const settings = useMemo(
    () => mergeSettings(orgDefaults, userOverrides),
    [orgDefaults, userOverrides],
  );

  // Keep per-user override cache in sync (namespaced by userId)
  useEffect(() => {
    if (!userId) return;
    writeCache(userId, userOverrides || {});
  }, [userId, userOverrides]);

  const applySettings = useCallback(
    (partial: Partial<OrganizationSettings>) => {
      setUserOverrides((prev) => {
        const next = { ...(prev || {}), ...pickLocale(partial) };
        if (userId) writeCache(userId, next);
        return next;
      });
    },
    [userId],
  );

  const value = useMemo<OrganizationSettingsContextType>(() => ({
    settings,
    applySettings,
    refreshSettings,
    formatDate: (v) => formatDateUtil(v, settings.date_format),
    formatDateTime: (v) =>
      formatDateTimeUtil(v, {
        timezone: settings.timezone,
        dateFormat: settings.date_format,
      }),
    formatCurrency: (amount) => formatCurrencyUtil(amount, settings.currency),
    t: (key, fallback) => translate(settings.language, key, fallback),
  }), [settings, applySettings, refreshSettings]);

  return (
    <OrganizationSettingsContext.Provider value={value}>
      {children}
    </OrganizationSettingsContext.Provider>
  );
};

export const useOrganizationSettings = () => {
  const ctx = useContext(OrganizationSettingsContext);
  if (!ctx) {
    throw new Error('useOrganizationSettings must be used within OrganizationSettingsProvider');
  }
  return ctx;
};

/** Safe optional access for components that may render outside the provider during boot. */
export const useOrganizationSettingsOptional = () => useContext(OrganizationSettingsContext);
