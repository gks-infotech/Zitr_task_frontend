import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  DEFAULT_ACCENT_COLOR,
  applyAccentTheme,
  readStoredAccentColor,
  resetAccentThemeDom,
  writeStoredAccentColor,
} from '../lib/accentTheme';

export const ACCENT_THEME_CHANGED_EVENT = 'ziter:accent-theme-changed';

type AccentThemeChangedDetail = {
  userId: string;
  color: string | null;
};

function broadcastAccentTheme(userId: string, color: string | null) {
  try {
    window.dispatchEvent(
      new CustomEvent<AccentThemeChangedDetail>(ACCENT_THEME_CHANGED_EVENT, {
        detail: { userId, color },
      }),
    );
  } catch {
    /* ignore */
  }
}

/**
 * Per-user accent color customization.
 * Scoped strictly to the logged-in user id — never written to company/org settings.
 */
export function useUserAccentTheme() {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;

  const [customColor, setCustomColor] = useState<string | null>(() =>
    userId ? readStoredAccentColor(userId) : null,
  );

  useEffect(() => {
    if (!userId) {
      setCustomColor(null);
      resetAccentThemeDom();
      return;
    }
    const stored = readStoredAccentColor(userId);
    setCustomColor(stored);
    applyAccentTheme(stored);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    const onCustom = (event: Event) => {
      const detail = (event as CustomEvent<AccentThemeChangedDetail>).detail;
      if (!detail || String(detail.userId) !== String(userId)) return;
      setCustomColor(detail.color);
      applyAccentTheme(detail.color);
    };

    const onStorage = (event: StorageEvent) => {
      if (!event.key || !event.key.endsWith(userId)) return;
      if (!event.key.startsWith('ziter_accent_color_')) return;
      const stored = readStoredAccentColor(userId);
      setCustomColor(stored);
      applyAccentTheme(stored);
    };

    window.addEventListener(ACCENT_THEME_CHANGED_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(ACCENT_THEME_CHANGED_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, [userId]);

  const setAccentColor = useCallback(
    (hex: string) => {
      if (!userId) return;
      const next = hex?.trim().toUpperCase() || null;
      writeStoredAccentColor(userId, next);
      setCustomColor(next);
      applyAccentTheme(next);
      broadcastAccentTheme(userId, next);
    },
    [userId],
  );

  const resetAccentColor = useCallback(() => {
    if (!userId) {
      setCustomColor(null);
      resetAccentThemeDom();
      return;
    }
    writeStoredAccentColor(userId, null);
    setCustomColor(null);
    applyAccentTheme(null);
    broadcastAccentTheme(userId, null);
  }, [userId]);

  const pickerValue = useMemo(
    () => customColor || DEFAULT_ACCENT_COLOR,
    [customColor],
  );

  const isCustomized = Boolean(customColor);

  return {
    userId,
    customColor,
    pickerValue,
    isCustomized,
    defaultColor: DEFAULT_ACCENT_COLOR,
    setAccentColor,
    resetAccentColor,
  };
}
