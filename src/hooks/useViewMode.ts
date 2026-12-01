import { useState, useEffect } from 'react';

type ViewMode = 'tile' | 'table';

export function useViewMode(pageKey: string, defaultMode: ViewMode = 'tile'): [ViewMode, (mode: ViewMode) => void] {
  // Initialize from localStorage if available, otherwise use default
  const [viewMode, setViewModeState] = useState<ViewMode>(() => {
    try {
      const stored = localStorage.getItem(`zitr_viewMode_${pageKey}`);
      if (stored === 'tile' || stored === 'table') {
        return stored;
      }
    } catch (e) {
      console.error('Error reading viewMode from localStorage', e);
    }
    return defaultMode;
  });

  // Wrapper function to update both state and localStorage
  const setViewMode = (mode: ViewMode) => {
    setViewModeState(mode);
    try {
      localStorage.setItem(`zitr_viewMode_${pageKey}`, mode);
    } catch (e) {
      console.error('Error saving viewMode to localStorage', e);
    }
  };

  return [viewMode, setViewMode];
}
