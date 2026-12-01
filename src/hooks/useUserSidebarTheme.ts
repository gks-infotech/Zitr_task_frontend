import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  DEFAULT_SIDEBAR_COLOR,
  applySidebarTheme,
  readStoredSidebarColor,
  resetSidebarThemeDom,
  writeStoredSidebarColor,
} from '../lib/sidebarTheme';

/** Browser event so every mounted hook instance stays in sync for the same user. */
export const SIDEBAR_THEME_CHANGED_EVENT = 'ziter:sidebar-theme-changed';

type SidebarThemeChangedDetail = {
  userId: string;
  color: string | null;
};

function broadcastSidebarTheme(userId: string, color: string | null) {
  try {
    window.dispatchEvent(
      new CustomEvent<SidebarThemeChangedDetail>(SIDEBAR_THEME_CHANGED_EVENT, {
        detail: { userId, color },
      }),
    );
  } catch {
    /* ignore */
  }
}

/**
 * Per-user sidebar color customization.
 * Scoped strictly to the logged-in user id — never written to company/org settings.
 */
export function useUserSidebarTheme() {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;

  const [customColor, setCustomColor] = useState<string | null>(() =>
    userId ? readStoredSidebarColor(userId) : null,
  );

  // Load + apply when the account changes; restore default for guests / new users
  useEffect(() => {
    if (!userId) {
      setCustomColor(null);
      resetSidebarThemeDom();
      return;
    }
    // Only ever read this user's key — never another account's preference
    const stored = readStoredSidebarColor(userId);
    setCustomColor(stored);
    applySidebarTheme(stored);
  }, [userId]);

  // Keep multiple Settings/Profile mounts in sync for the same userId
  useEffect(() => {
    if (!userId) return;

    const onCustom = (event: Event) => {
      const detail = (event as CustomEvent<SidebarThemeChangedDetail>).detail;
      if (!detail || String(detail.userId) !== String(userId)) return;
      setCustomColor(detail.color);
      applySidebarTheme(detail.color);
    };

    const onStorage = (event: StorageEvent) => {
      if (!event.key || !event.key.endsWith(userId)) return;
      if (!event.key.startsWith('ziter_sidebar_color_')) return;
      const stored = readStoredSidebarColor(userId);
      setCustomColor(stored);
      applySidebarTheme(stored);
    };

    window.addEventListener(SIDEBAR_THEME_CHANGED_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SIDEBAR_THEME_CHANGED_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, [userId]);

  const setSidebarColor = useCallback(
    (hex: string) => {
      if (!userId) return;
      const next = hex?.trim().toUpperCase() || null;
      // Write only under this user's storage key
      writeStoredSidebarColor(userId, next);
      setCustomColor(next);
      applySidebarTheme(next);
      broadcastSidebarTheme(userId, next);
    },
    [userId],
  );

  const resetSidebarColor = useCallback(() => {
    if (!userId) {
      setCustomColor(null);
      resetSidebarThemeDom();
      return;
    }
    // Clear only this user's override → exact project default sidebar shade
    writeStoredSidebarColor(userId, null);
    setCustomColor(null);
    applySidebarTheme(null);
    broadcastSidebarTheme(userId, null);
  }, [userId]);

  const pickerValue = useMemo(
    () => customColor || DEFAULT_SIDEBAR_COLOR,
    [customColor],
  );

  const isCustomized = Boolean(customColor);

  return {
    userId,
    customColor,
    pickerValue,
    isCustomized,
    defaultColor: DEFAULT_SIDEBAR_COLOR,
    setSidebarColor,
    resetSidebarColor,
  };
}
