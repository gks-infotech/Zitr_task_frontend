/** Shared helpers — hours fields must never accept negative values. */
import type { ChangeEvent, KeyboardEvent } from 'react';

export const HOURS_NEGATIVE_MSG = 'Hours cannot be negative';

/** Field names that represent hours / time worked. */
export function isHoursFieldName(name?: string): boolean {
  if (!name) return false;
  return /hour/i.test(name);
}

/** Block typing "-", "+", "e", "E" into non-negative number inputs. */
export function blockNegativeNumberKeyDown(e: KeyboardEvent<HTMLInputElement>) {
  if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
    e.preventDefault();
  }
}

/**
 * Wrap an onChange so pasted/stepper negative values are cleared (never stored).
 * Use with hours fields that have min={0}.
 */
export function nonNegativeHoursOnChange(
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void,
) {
  return (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw !== '' && Number(raw) < 0) {
      e.target.value = '';
    }
    onChange?.(e);
  };
}

/** Returns an error message if value is a negative number; otherwise null. */
export function validateHoursNonNegative(value: unknown): string | null {
  if (value === '' || value === null || value === undefined) return null;
  const n = typeof value === 'number' ? value : parseFloat(String(value));
  if (Number.isNaN(n)) return null;
  if (n < 0) return HOURS_NEGATIVE_MSG;
  return null;
}
