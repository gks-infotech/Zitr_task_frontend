import { format as formatDateFns, parseISO, isValid } from 'date-fns';
import { parseLocalDate, toLocalYmd } from './localDate';

export type OrgDateFormat = 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'DD MMM YYYY' | string;

export const DEFAULT_ORG_SETTINGS = {
  timezone: 'UTC',
  currency: 'USD',
  date_format: 'YYYY-MM-DD' as OrgDateFormat,
  language: 'en',
};

const DATE_FNS_PATTERNS: Record<string, string> = {
  'YYYY-MM-DD': 'yyyy-MM-dd',
  'DD/MM/YYYY': 'dd/MM/yyyy',
  'MM/DD/YYYY': 'MM/dd/yyyy',
  'DD MMM YYYY': 'dd MMM yyyy',
};

const CURRENCY_LOCALES: Record<string, string> = {
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  INR: 'en-IN',
  AUD: 'en-AU',
  AED: 'ar-AE',
};

function toDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  const raw = String(value).trim();
  if (!raw) return null;

  // Date-only calendar values — parse as local, avoid UTC shift
  const ymd = toLocalYmd(raw);
  if (ymd && raw.length === 10) {
    const d = parseLocalDate(ymd);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (raw.includes('T') || raw.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(raw)) {
    try {
      const parsed = parseISO(raw);
      if (isValid(parsed)) return parsed;
    } catch {
      /* fall through */
    }
  }

  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

/** Display a calendar date (due dates, planned dates) using org date_format. */
export function formatDate(
  value: unknown,
  dateFormat: OrgDateFormat = DEFAULT_ORG_SETTINGS.date_format,
): string {
  const d = toDate(value);
  if (!d) return '—';
  const pattern = DATE_FNS_PATTERNS[dateFormat] || DATE_FNS_PATTERNS['YYYY-MM-DD'];
  try {
    return formatDateFns(d, pattern);
  } catch {
    return toLocalYmd(d) || '—';
  }
}

/**
 * Display a UTC/ISO timestamp in the organization timezone,
 * with date part following date_format and a 24h time suffix.
 */
export function formatDateTime(
  value: unknown,
  opts: {
    timezone?: string;
    dateFormat?: OrgDateFormat;
  } = {},
): string {
  const timezone = opts.timezone || DEFAULT_ORG_SETTINGS.timezone;
  const dateFormat = opts.dateFormat || DEFAULT_ORG_SETTINGS.date_format;
  const d = toDate(value);
  if (!d) return '—';

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);

    const get = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value || '';

    const year = get('year');
    const month = get('month');
    const day = get('day');
    const hour = get('hour');
    const minute = get('minute');

    let datePart: string;
    switch (dateFormat) {
      case 'DD/MM/YYYY':
        datePart = `${day}/${month}/${year}`;
        break;
      case 'MM/DD/YYYY':
        datePart = `${month}/${day}/${year}`;
        break;
      case 'DD MMM YYYY': {
        const monthName = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone,
          month: 'short',
        }).format(d);
        datePart = `${Number(day)} ${monthName} ${year}`;
        break;
      }
      case 'YYYY-MM-DD':
      default:
        datePart = `${year}-${month}-${day}`;
        break;
    }

    return `${datePart} ${hour}:${minute}`;
  } catch {
    return formatDate(d, dateFormat);
  }
}

/** Format a money amount using the organization currency (presentation only). */
export function formatCurrency(
  amount: unknown,
  currency: string = DEFAULT_ORG_SETTINGS.currency,
): string {
  const n = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(n)) return '—';
  const code = (currency || 'USD').toUpperCase();
  const locale = CURRENCY_LOCALES[code] || 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${code} ${n.toLocaleString()}`;
  }
}
