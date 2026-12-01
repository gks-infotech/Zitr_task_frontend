/** Local-calendar date helpers — avoid UTC shifts from `new Date('YYYY-MM-DD')` / toISOString(). */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;

export function formatLocalDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Parse `YYYY-MM-DD` as a local calendar date (not UTC midnight). */
export function parseLocalDate(ymd: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((ymd || '').trim());
  if (!match) return new Date();
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  return new Date(y, m - 1, d);
}

export function todayLocalStr(): string {
  return formatLocalDate(new Date());
}

/** Extract YYYY-MM-DD from an ISO date or datetime string. */
export function toLocalYmd(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const head = raw.substring(0, 10);
  return ISO_DATE.test(head) ? head : null;
}

/** Inclusive local-calendar range check (`YYYY-MM-DD`). */
export function inLocalDateRange(
  value: unknown,
  dateFrom: string | null | undefined,
  dateTo: string | null | undefined,
): boolean {
  if (!dateFrom || !dateTo) return true;
  const ymd = toLocalYmd(value);
  if (!ymd) return false;
  return ymd >= dateFrom && ymd <= dateTo;
}

/** Short label like `Nov 1 – Nov 16` for a From–To range. */
export function formatLocalDateRangeLabel(dateFrom: string, dateTo: string): string {
  const from = parseLocalDate(dateFrom);
  const to = parseLocalDate(dateTo);
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${from.toLocaleDateString('en-US', opts)} – ${to.toLocaleDateString('en-US', opts)}`;
}

/**
 * Normalize a form/API date value for Django REST DateField payloads.
 * Always returns `YYYY-MM-DD` or `null` (never `""` — empty string fails DRF date validation).
 * Also accepts display formats like `DD-MM-YYYY` / `DD/MM/YYYY`.
 */
export function toApiDate(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const raw = String(value).trim();
  if (!raw) return null;

  // ISO date or datetime prefix: 2026-10-29 or 2026-10-29T00:00:00Z
  const isoHead = raw.substring(0, 10);
  if (ISO_DATE.test(isoHead) && (raw.length === 10 || raw[10] === 'T' || raw[10] === ' ')) {
    return isoHead;
  }

  // DD-MM-YYYY / DD/MM/YYYY / DD.MM.YYYY (UI locale display sometimes leaks into state)
  const dmy = DMY_DATE.exec(raw);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // Last resort: Date parse → local YYYY-MM-DD
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return formatLocalDate(parsed);
  }
  return null;
}

/** Apply toApiDate to every listed key on a payload object (mutates and returns it). */
export function normalizePayloadDates<T extends Record<string, any>>(
  payload: T,
  keys: string[],
): T {
  for (const key of keys) {
    if (key in payload) {
      (payload as any)[key] = toApiDate(payload[key]);
    }
  }
  return payload;
}
