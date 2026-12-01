/** Shared Task / Subtask code helpers — unique, no spaces. */

export const DUPLICATE_CODE_MSG = 'Code already exists, please try another code.';

/** Build a 3-char alphanumeric prefix from a title (spaces & symbols stripped). */
export function sanitizeCodePrefix(title: string, fallback = 'TSK'): string {
  const cleaned = String(title || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 3);
  if (cleaned.length > 0) return (cleaned + fallback).slice(0, 3);
  return fallback.slice(0, 3);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Next free code for a prefix, e.g. `T5S-002`.
 * Scans existing codes for the same sanitized prefix and increments.
 */
export function getNextUniqueEntityCode(
  titleOrPrefix: string,
  existingRows: any[],
  codeField: 'task_code' | 'subtask_code',
  currentId?: string,
  padLength = 3,
): string {
  const fallback = codeField === 'subtask_code' ? 'SUB' : 'TSK';
  const prefix = sanitizeCodePrefix(titleOrPrefix, fallback);

  const existingSet = new Set(
    (existingRows || [])
      .filter((row: any) => row && row[codeField] && (!currentId || row.id !== currentId))
      .map((row: any) => String(row[codeField]).trim().toLowerCase().replace(/\s+/g, '')),
  );

  let maxSeq = 0;
  const regex = new RegExp(`^${escapeRegExp(prefix)}-(\\d+)$`, 'i');
  for (const row of existingRows || []) {
    if (!row?.[codeField]) continue;
    const code = String(row[codeField]).trim().replace(/\s+/g, '');
    const match = code.match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
    }
  }

  let seq = maxSeq > 0 ? maxSeq + 1 : 1;
  let candidate = `${prefix}-${String(seq).padStart(padLength, '0')}`;

  while (existingSet.has(candidate.toLowerCase())) {
    seq += 1;
    candidate = `${prefix}-${String(seq).padStart(padLength, '0')}`;
  }

  return candidate;
}

/** True when API payload indicates a duplicate task/subtask code. */
export function isDuplicateCodeError(errData: any, codeField: 'task_code' | 'subtask_code'): boolean {
  if (!errData) return false;
  const fieldVal = errData[codeField];
  const fieldMsg = Array.isArray(fieldVal) ? fieldVal[0] : fieldVal;
  const message = String(errData.message || errData.detail || fieldMsg || '').toLowerCase();
  if (fieldMsg && /already exists|unique/i.test(String(fieldMsg))) return true;
  if (/code already exists|task code already|subtask code already|unique set/i.test(message)) return true;
  return false;
}
