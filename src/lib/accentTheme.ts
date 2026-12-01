/**
 * Per-user accent color theme.
 * Default matches the app CSS `--color-accent`.
 * Custom values are stored per user id and never shared across accounts.
 */

export const DEFAULT_ACCENT_COLOR = '#059669';

const STORAGE_PREFIX = 'ziter_accent_color_';

export function accentColorStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export function clearAllAccentColorCache(): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) toRemove.push(key);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

export function clearAccentColorCache(userId?: string | null): void {
  try {
    if (userId) {
      localStorage.removeItem(accentColorStorageKey(String(userId)));
      return;
    }
    clearAllAccentColorCache();
  } catch {
    /* ignore */
  }
}

function isValidHex(value: string): boolean {
  return /^#([0-9a-fA-F]{6})$/.test(value);
}

/** Read stored custom accent for a user, or null when using the default. */
export function readStoredAccentColor(userId: string): string | null {
  try {
    const raw = localStorage.getItem(accentColorStorageKey(userId));
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'default') return null;
    return isValidHex(trimmed) ? trimmed.toUpperCase() : null;
  } catch {
    return null;
  }
}

export function writeStoredAccentColor(userId: string, color: string | null): void {
  try {
    const key = accentColorStorageKey(userId);
    if (!color || !isValidHex(color)) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(key, color.toUpperCase());
  } catch {
    /* ignore */
  }
}

/** Apply --color-accent on :root. Pass null to restore the project default. */
export function applyAccentTheme(customColor: string | null | undefined): void {
  const root = document.documentElement;
  if (customColor && isValidHex(customColor)) {
    root.style.setProperty('--color-accent', customColor.toUpperCase());
    return;
  }
  root.style.setProperty('--color-accent', DEFAULT_ACCENT_COLOR);
}

export function resetAccentThemeDom(): void {
  document.documentElement.style.setProperty('--color-accent', DEFAULT_ACCENT_COLOR);
}
