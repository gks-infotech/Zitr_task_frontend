/** Global Zitr Task UI zoom / scale preference (percent). */

export const UI_ZOOM_LS_KEY = 'zitr-task-ui-zoom';
export const UI_ZOOM_EVENT = 'zitr-task-ui-zoom-updated';

/** Levels shown in the topbar zoom control (matches product request: 70 / 80 / 90 / 100…). */
export const UI_ZOOM_OPTIONS = [70, 80, 90, 100, 110, 120] as const;
export type UiZoomPercent = (typeof UI_ZOOM_OPTIONS)[number];

export const UI_ZOOM_DEFAULT: UiZoomPercent = 100;

export function normalizeUiZoom(raw: unknown): UiZoomPercent {
  const n = typeof raw === 'number' ? raw : parseInt(String(raw ?? ''), 10);
  if ((UI_ZOOM_OPTIONS as readonly number[]).includes(n)) return n as UiZoomPercent;
  return UI_ZOOM_DEFAULT;
}

export function readUiZoom(): UiZoomPercent {
  try {
    return normalizeUiZoom(localStorage.getItem(UI_ZOOM_LS_KEY));
  } catch {
    return UI_ZOOM_DEFAULT;
  }
}

function supportsCssZoom(): boolean {
  try {
    return typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
      ? CSS.supports('zoom', '1')
      : true;
  } catch {
    return true;
  }
}

function clearRootZoomStyles(root: HTMLElement): void {
  root.style.removeProperty('zoom');
  root.style.removeProperty('transform');
  root.style.removeProperty('transform-origin');
  root.style.removeProperty('width');
  root.style.removeProperty('height');
  root.style.removeProperty('min-height');
  root.style.removeProperty('min-width');
  root.style.removeProperty('max-width');
  root.style.removeProperty('max-height');
  root.style.removeProperty('overflow');
  root.style.removeProperty('overflow-x');
  root.style.removeProperty('overflow-y');
  root.style.removeProperty('display');
  root.style.removeProperty('flex-direction');
  root.style.removeProperty('box-sizing');
}

function resetDocumentShell(html: HTMLElement, body: HTMLElement | null): void {
  html.style.removeProperty('zoom');
  html.style.removeProperty('overflow');
  html.style.removeProperty('overflow-x');
  html.style.removeProperty('overflow-y');
  html.style.removeProperty('height');
  html.style.width = '100%';
  html.style.maxWidth = '100%';
  html.style.setProperty('--zitr-ui-zoom', '1');
  html.style.setProperty('--zitr-ui-zoom-inv', '1');
  html.style.setProperty('--zitr-ui-shell-h', '100dvh');
  html.style.setProperty('--zitr-ui-shell-h-fallback', '100vh');

  if (!body) return;
  body.style.removeProperty('overflow');
  body.style.removeProperty('overflow-x');
  body.style.removeProperty('overflow-y');
  body.style.removeProperty('height');
  body.style.removeProperty('min-height');
  body.style.width = '100%';
  body.style.maxWidth = '100%';
}

/**
 * Apply optional UI zoom.
 *
 * Important: do NOT lock #root to a fixed viewport height with overflow:hidden.
 * This app scrolls via document/body growth (.main-content has min-height only).
 * A fixed zoomed height clips everything below the fold (e.g. AI Assistance).
 */
export function applyUiZoom(percent: UiZoomPercent = readUiZoom()): void {
  try {
    const html = document.documentElement;
    const body = document.body;
    const root = document.getElementById('root');
    const factor = percent / 100;
    const inv = 100 / factor;

    html.setAttribute('data-ui-zoom', String(percent));
    if (html.style.fontSize && html.getAttribute('data-ui-zoom-rem') === '1') {
      html.style.removeProperty('font-size');
      html.removeAttribute('data-ui-zoom-rem');
    }

    resetDocumentShell(html, body);

    if (!root) return;

    if (percent === 100) {
      clearRootZoomStyles(root);
      return;
    }

    html.style.setProperty('--zitr-ui-zoom', String(factor));
    html.style.setProperty('--zitr-ui-zoom-inv', String(inv / 100));
    html.style.setProperty('--zitr-ui-shell-h', `${inv}dvh`);
    html.style.setProperty('--zitr-ui-shell-h-fallback', `${inv}vh`);

    if (supportsCssZoom()) {
      // Wider layout width so after CSS zoom the shell still fills the viewport.
      // Height must stay content-driven (min-height only) so document/body can scroll.
      // Never set a fixed height + overflow:hidden — that clipped everything below the fold.
      const expandedW = `${inv}vw`;
      const expandedMinH = `${inv}vh`;
      root.style.boxSizing = 'border-box';
      root.style.removeProperty('transform');
      root.style.removeProperty('transform-origin');
      root.style.removeProperty('height');
      root.style.removeProperty('max-height');
      root.style.overflow = 'visible';
      root.style.overflowX = 'visible';
      root.style.overflowY = 'visible';
      root.style.zoom = String(factor);
      root.style.width = expandedW;
      root.style.minWidth = expandedW;
      root.style.maxWidth = 'none';
      root.style.minHeight = expandedMinH;
      // Clip only horizontal page overflow from the expanded layout width; keep vertical scroll.
      // Do NOT inflate body min-height — body is not zoomed, so expandedMinH would leave a
      // blank strip under full-viewport pages (login) after #root is scaled down.
      html.style.overflowX = 'hidden';
      html.style.overflowY = 'auto';
      if (body) {
        body.style.overflowX = 'hidden';
        body.style.overflowY = 'visible';
        body.style.minHeight = '0';
      }
      return;
    }

    // Fallback browsers: scale via root font-size (rem-based UI).
    clearRootZoomStyles(root);
    html.style.fontSize = `${(16 * percent) / 100}px`;
    html.setAttribute('data-ui-zoom-rem', '1');
    html.style.setProperty('--zitr-ui-shell-h', '100dvh');
    html.style.setProperty('--zitr-ui-shell-h-fallback', '100vh');
  } catch {
    /* ignore SSR / restricted DOM */
  }
}

export function writeUiZoom(percent: UiZoomPercent): void {
  const next = normalizeUiZoom(percent);
  try {
    localStorage.setItem(UI_ZOOM_LS_KEY, String(next));
  } catch {
    /* ignore quota / private mode */
  }
  applyUiZoom(next);
  window.dispatchEvent(new CustomEvent(UI_ZOOM_EVENT, { detail: { percent: next } }));
}
