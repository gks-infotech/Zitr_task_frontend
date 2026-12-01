// ---------------------------------------------------------------
// skyEngine.js
// Pure, framework-agnostic logic for a real-time sky + sun.
// No DOM dependency: usable from React, Vue, Svelte, or plain JS.
// Tested standalone with Node before wiring into any UI.
// ---------------------------------------------------------------

// Sky keyframes: hour-of-day (0-24) -> gradient stop colors.
// getSkyColors() interpolates smoothly between the two nearest stops,
// so the sky never "jumps" — it eases through dawn/day/dusk/night.
const SKY_STOPS = [
  { h: 0,    top: '#0d1128', bottom: '#1b2550' }, // deep night
  { h: 5,    top: '#232a4d', bottom: '#3c3f6e' }, // pre-dawn
  { h: 6.5,  top: '#ffd9a0', bottom: '#ffbf8a' }, // sunrise
  { h: 9,    top: '#eaf3fb', bottom: '#cfe8e0' }, // morning
  { h: 12,   top: '#f2f7f1', bottom: '#dff0e6' }, // noon
  { h: 15,   top: '#f2f4ea', bottom: '#e3edd9' }, // afternoon
  { h: 17.5, top: '#ffb37a', bottom: '#ff8a65' }, // sunset
  { h: 19,   top: '#4a3b6b', bottom: '#7a4a6b' }, // dusk
  { h: 21,   top: '#171b3a', bottom: '#262c5c' }, // early night
  { h: 24,   top: '#0d1128', bottom: '#1b2550' }, // wrap to midnight
];

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function rgbToHex({ r, g, b }) {
  const c = (v) => Math.round(v).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}
function lerpColor(hexA, hexB, t) {
  const a = hexToRgb(hexA), b = hexToRgb(hexB);
  return rgbToHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

/** hourFraction: 0-24 (e.g. 14.5 = 2:30pm). Returns { top, bottom } hex colors. */
export function getSkyColors(hourFraction) {
  const h = ((hourFraction % 24) + 24) % 24;
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    const a = SKY_STOPS[i], b = SKY_STOPS[i + 1];
    if (h >= a.h && h <= b.h) {
      const t = (h - a.h) / (b.h - a.h);
      return { top: lerpColor(a.top, b.top, t), bottom: lerpColor(a.bottom, b.bottom, t) };
    }
  }
  return { top: SKY_STOPS[0].top, bottom: SKY_STOPS[0].bottom };
}

// Sun arc waypoints, in the 2150x480 SVG viewBox used by SkyBanner.
// START/END sit behind the hill line (occluded by the foreground layer);
// PEAK is top-center, reached at solar noon.
export const SUN_START = { x: -80,  y: 300 };
export const SUN_PEAK  = { x: 1070, y: 40  };
export const SUN_END   = { x: 2230, y: 300 };

function bezier(p0, p1, p2, t) {
  const x = (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * p1.x + t ** 2 * p2.x;
  const y = (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * p1.y + t ** 2 * p2.y;
  return { x, y };
}

/**
 * hourFraction: 0-24 local time.
 * sunriseHour / sunsetHour: local hour the sun crosses the hill line.
 * Returns { x, y, opacity, progress } in viewBox space.
 */
export function getSunState(hourFraction, sunriseHour = 6, sunsetHour = 18) {
  const h = ((hourFraction % 24) + 24) % 24;

  if (h <= sunriseHour || h >= sunsetHour) {
    return { x: SUN_START.x, y: SUN_START.y, opacity: 0, progress: h <= sunriseHour ? 0 : 1 };
  }

  const progress = (h - sunriseHour) / (sunsetHour - sunriseHour);
  const pos = bezier(SUN_START, SUN_PEAK, SUN_END, progress);

  // Fade over the last ~6% of the arc near the hill line, so the sun
  // eases out of view instead of popping — reads as "sinking behind".
  const edge = 0.06;
  let opacity = 1;
  if (progress < edge) opacity = progress / edge;
  else if (progress > 1 - edge) opacity = (1 - progress) / edge;

  return { x: pos.x, y: pos.y, opacity, progress };
}

/** Convenience: current local hour as a fraction, e.g. 14.5 for 2:30pm. */
export function currentHourFraction(date = new Date()) {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}
