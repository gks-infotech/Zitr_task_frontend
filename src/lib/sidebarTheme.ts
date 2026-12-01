/**
 * Per-user sidebar color theme.
 * Default matches the app CSS `--sidebar-bg` gradient.
 * Custom values are stored per user id and never shared across accounts.
 */

export const DEFAULT_SIDEBAR_BG =
  'linear-gradient(180deg, #0A2F28 0%, #0D463A 42%, #146B55 78%, #1A7A5E 100%)';

/** Solid color shown in the color picker when using the default theme. */
export const DEFAULT_SIDEBAR_COLOR = '#0A2F28';

const STORAGE_PREFIX = 'ziter_sidebar_color_';

export function sidebarColorStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export function clearAllSidebarColorCache(): void {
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

export function clearSidebarColorCache(userId?: string | null): void {
  try {
    if (userId) {
      localStorage.removeItem(sidebarColorStorageKey(String(userId)));
      return;
    }
    clearAllSidebarColorCache();
  } catch {
    /* ignore */
  }
}

function isValidHex(value: string): boolean {
  return /^#([0-9a-fA-F]{6})$/.test(value);
}

/** Read stored custom solid color for a user, or null when using the default theme. */
export function readStoredSidebarColor(userId: string): string | null {
  try {
    const raw = localStorage.getItem(sidebarColorStorageKey(userId));
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'default') return null;
    return isValidHex(trimmed) ? trimmed.toUpperCase() : null;
  } catch {
    return null;
  }
}

export function writeStoredSidebarColor(userId: string, color: string | null): void {
  try {
    const key = sidebarColorStorageKey(userId);
    if (!color || !isValidHex(color)) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(key, color.toUpperCase());
  } catch {
    /* ignore */
  }
}

/** Build a vertical gradient from a solid base so custom themes still feel like the default. */
export function sidebarBgFromColor(hex: string): string {
  const base = isValidHex(hex) ? hex : DEFAULT_SIDEBAR_COLOR;
  return `linear-gradient(180deg, ${base} 0%, ${mixHex(base, '#146B55', 0.35)} 42%, ${mixHex(base, '#1A7A5E', 0.55)} 78%, ${mixHex(base, '#22A06B', 0.7)} 100%)`;
}

function mixHex(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  if (!pa || !pb) return a;
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${[m(pa[0], pb[0]), m(pa[1], pb[1]), m(pa[2], pb[2])]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

function parseHex(hex: string): [number, number, number] | null {
  if (!isValidHex(hex)) return null;
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export function resolveSidebarBg(customColor: string | null | undefined): string {
  if (customColor && isValidHex(customColor)) {
    return sidebarBgFromColor(customColor);
  }
  return DEFAULT_SIDEBAR_BG;
}

/** Apply --sidebar-bg on :root. Pass null/undefined to restore the exact project default gradient. */
export function applySidebarTheme(customColor: string | null | undefined): void {
  const root = document.documentElement;
  if (customColor && isValidHex(customColor)) {
    root.style.setProperty('--sidebar-bg', sidebarBgFromColor(customColor));
    return;
  }
  // Exact baseline shade from index.css — not company primary/accent
  root.style.setProperty('--sidebar-bg', DEFAULT_SIDEBAR_BG);
}

export function resetSidebarThemeDom(): void {
  document.documentElement.style.setProperty('--sidebar-bg', DEFAULT_SIDEBAR_BG);
}
