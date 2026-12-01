import React, { useCallback, useEffect, useRef, useState } from 'react';

const NON_FILTER_KEYS = new Set(['sortBy']);

const isEmptyValue = (value: unknown): boolean => {
  if (value === null || value === undefined || value === '' || value === 0 || value === false) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).every(isEmptyValue);
  return false;
};

/** Number of filter groups that differ from their defaults (sorting is not counted). */
export function countActiveFilters(filters: Record<string, unknown>, defaults: Record<string, unknown>): number {
  return Object.keys(filters).filter(key => {
    if (NON_FILTER_KEYS.has(key)) return false;
    const value = filters[key];
    if (isEmptyValue(value)) return false;
    return JSON.stringify(value) !== JSON.stringify(defaults[key]);
  }).length;
}

/**
 * Local filter-panel state that is applied to the page in the background as soon as it changes.
 * Debounced so typing in text inputs doesn't fire a request per keystroke. External changes to
 * `filters` (e.g. Reset) are pulled in, but the page echoing back a value we just applied is
 * ignored so it can't overwrite input typed during the debounce window.
 */
export function useLiveFilters<T>(
  filters: T,
  isOpen: boolean,
  onApply: (filters: T) => void,
  delay = 350,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [local, setLocal] = useState<T>(filters);
  const lastApplied = useRef(JSON.stringify(filters));
  const dirty = useRef(false);
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;

  const setUserLocal = useCallback<React.Dispatch<React.SetStateAction<T>>>(value => {
    dirty.current = true;
    setLocal(value);
  }, []);

  useEffect(() => {
    const incoming = JSON.stringify(filters);
    if (incoming !== lastApplied.current) {
      lastApplied.current = incoming;
      dirty.current = false;
      setLocal(filters);
    }
  }, [filters]);

  useEffect(() => {
    if (!dirty.current) return;
    const serialized = JSON.stringify(local);
    if (serialized === lastApplied.current) {
      dirty.current = false;
      return;
    }
    const apply = () => {
      lastApplied.current = serialized;
      dirty.current = false;
      onApplyRef.current(local);
    };
    if (!isOpen) {
      apply();
      return;
    }
    const timer = setTimeout(apply, delay);
    return () => clearTimeout(timer);
  }, [local, isOpen, delay]);

  return [local, setUserLocal];
}

export const FilterCountBadge: React.FC<{ count: number }> = ({ count }) => {
  if (count <= 0) return null;
  return (
    <span
      aria-label={`${count} filter${count === 1 ? '' : 's'} applied`}
      style={{
        position: 'absolute', top: -6, right: -6, minWidth: 18, height: 18, padding: '0 5px',
        borderRadius: 9, background: 'var(--primary-color, #10b981)', color: '#fff',
        fontSize: 10, fontWeight: 700, lineHeight: '18px', textAlign: 'center',
        boxShadow: '0 0 0 2px var(--surface-color, #fff)', pointerEvents: 'none',
      }}
    >
      {count}
    </span>
  );
};

/** Inline "filters applied · Clear Filters" strip shown under a page toolbar while any filter is active. */
export const ActiveFiltersBar: React.FC<{
  active: boolean;
  onClear: () => void;
  resultCount?: number | null;
  style?: React.CSSProperties;
}> = ({ active, onClear, resultCount, style }) => {
  if (!active) return null;
  return (
    <div
      role="status"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
        padding: '7px 12px', marginBottom: 16, borderRadius: 8,
        background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 13, color: '#475569',
        ...style,
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="#04A983" aria-hidden="true">
        <path d="M3 4h18l-7 8.5V19l-4 2v-8.5L3 4z" />
      </svg>
      <span>
        Active filters applied
        {typeof resultCount === 'number' && ` (${resultCount} result${resultCount === 1 ? '' : 's'})`}
      </span>
      <button
        type="button"
        onClick={onClear}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 6px',
          background: 'transparent', border: 'none', borderRadius: 6, cursor: 'pointer',
          color: '#dc2626', fontSize: 13, fontWeight: 600,
        }}
        onMouseEnter={e => { e.currentTarget.style.background = '#fef2f2'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="10" /><path d="m15 9-6 6M9 9l6 6" />
        </svg>
        Clear Filters
      </button>
    </div>
  );
};

export const PROGRESS_RANGES: { value: string; label: string }[] = [
  { value: '0-25', label: '0–25%' },
  { value: '25-50', label: '25–50%' },
  { value: '50-75', label: '50–75%' },
  { value: '75-100', label: '75–100%' },
  { value: '100-100', label: '100% (Done)' },
];

export const ProgressRangeSelector: React.FC<{ value: string[]; onChange: (ranges: string[]) => void }> = ({ value, onChange }) => {
  const selected = value || [];
  const toggle = (range: string) =>
    onChange(selected.includes(range) ? selected.filter(r => r !== range) : [...selected, range]);

  const chip = (active: boolean): React.CSSProperties => ({
    padding: '6px 10px', fontSize: 12, fontWeight: 600, borderRadius: 999, cursor: 'pointer',
    border: `1px solid ${active ? '#10b981' : '#e2e8f0'}`,
    background: active ? 'rgba(16,185,129,0.12)' : '#fff',
    color: active ? '#047857' : '#475569',
  });

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <button type="button" style={chip(selected.length === 0)} onClick={() => onChange([])}>All</button>
      {PROGRESS_RANGES.map(r => (
        <button key={r.value} type="button" style={chip(selected.includes(r.value))} onClick={() => toggle(r.value)}>
          {r.label}
        </button>
      ))}
    </div>
  );
};
