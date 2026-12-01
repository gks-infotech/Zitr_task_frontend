import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

export type MultiSelectOption = { value: string; label: string };

/** Normalize legacy single-string filter values to string[]. */
export function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  return [];
}

type Props = {
  values: string[];
  onChange: (values: string[]) => void;
  options: MultiSelectOption[];
  placeholder?: string;
};

/**
 * Compact searchable multi-select for filter drawers.
 * Selected values show as removable chips; dropdown rows use checkboxes.
 */
export const SearchableMultiSelect: React.FC<Props> = ({
  values,
  onChange,
  options,
  placeholder = 'Select…',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selected = options.filter((o) => values.includes(String(o.value)));
  const filteredOptions = options.filter((opt) =>
    opt.label.toLowerCase().includes(search.toLowerCase()),
  );

  const toggle = (value: string) => {
    const id = String(value);
    onChange(values.includes(id) ? values.filter((v) => v !== id) : [...values, id]);
  };

  const remove = (value: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(values.filter((v) => v !== value));
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', width: '100%' }}>
      <div
        className="form-control"
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6,
          cursor: 'text',
          backgroundColor: '#fff',
          fontSize: 13,
          minHeight: 36,
          padding: selected.length ? '6px 32px 6px 8px' : '0 32px 0 12px',
          position: 'relative',
        }}
        onClick={() => setIsOpen(true)}
      >
        {selected.map((s) => (
          <span
            key={s.value}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: '#ECFDF5',
              color: '#04634D',
              border: '1px solid #A7F3D0',
              borderRadius: 999,
              padding: '2px 8px',
              fontSize: 12,
              fontWeight: 600,
              maxWidth: '100%',
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>
              {s.label}
            </span>
            <button
              type="button"
              onClick={(e) => remove(String(s.value), e)}
              style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', color: '#047857', display: 'inline-flex' }}
              aria-label={`Remove ${s.label}`}
            >
              <X size={12} />
            </button>
          </span>
        ))}
        {isOpen ? (
          <input
            type="text"
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={selected.length ? 'Add more…' : 'Search...'}
            style={{ border: 'none', outline: 'none', flex: 1, minWidth: 72, fontSize: 13, background: 'transparent', padding: 0 }}
          />
        ) : (
          !selected.length && (
            <span style={{ color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {placeholder}
            </span>
          )
        )}
        <ChevronDown
          size={16}
          color="#64748b"
          style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', flexShrink: 0, cursor: 'pointer' }}
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen((open) => !open);
            if (isOpen) setSearch('');
          }}
        />
      </div>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: 4,
            backgroundColor: '#fff',
            border: '1px solid #e2e8f0',
            borderRadius: 6,
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            zIndex: 10000,
            maxHeight: 250,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ overflowY: 'auto', flex: 1, padding: '4px 0' }}>
            {values.length > 0 && (
              <div
                style={{ padding: '8px 12px', cursor: 'pointer', fontSize: 13, color: '#ef4444' }}
                onClick={() => { onChange([]); setSearch(''); }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                Clear selection
              </div>
            )}
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const id = String(opt.value);
                const checked = values.includes(id);
                return (
                  <label
                    key={id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 12px',
                      cursor: 'pointer',
                      fontSize: 13,
                      backgroundColor: checked ? '#f1f5f9' : 'transparent',
                      color: '#334155',
                    }}
                    onMouseEnter={(e) => { if (!checked) e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                    onMouseLeave={(e) => { if (!checked) e.currentTarget.style.backgroundColor = 'transparent'; }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(id)}
                      style={{ accentColor: '#04A983', cursor: 'pointer' }}
                    />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{opt.label}</span>
                  </label>
                );
              })
            ) : (
              <div style={{ padding: '8px 12px', fontSize: 13, color: '#64748b', textAlign: 'center' }}>No results found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
