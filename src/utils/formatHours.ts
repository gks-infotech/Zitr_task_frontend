/**
 * Decimal hours (e.g. 4.2299999999999995 from summed floats) → "4h 14m".
 * Rounds to the nearest minute; whole hours render as "9h", under an hour as "45m".
 */
export function formatHours(value: number | string | null | undefined): string {
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours <= 0) return '0h';
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
