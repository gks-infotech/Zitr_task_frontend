import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Filter, Search } from 'lucide-react';
import { ResizableColumnHandle } from '../../hooks/useResizableTableColumns';

interface ExcelFilterHeaderProps {
  label: React.ReactNode;
  columnKey: string;
  uniqueValues: string[];
  filters: Record<string, string[]>;
  showFilterIcon: boolean;
  onFilterChange: (columnKey: string, selectedValues: string[] | undefined) => void;
  onSort: (columnKey: string, direction: 'asc' | 'desc') => void;
  style?: React.CSSProperties;
  as?: 'th' | 'div';
  /** Pixel width when this header is the `<th>` (enables Excel-like resize). */
  width?: number;
  onResizeStart?: (key: string, e: React.MouseEvent) => void;
}

export const ExcelFilterHeader: React.FC<ExcelFilterHeaderProps> = ({
  label,
  columnKey,
  uniqueValues,
  filters,
  showFilterIcon,
  onFilterChange,
  onSort,
  style,
  as = 'th',
  width,
  onResizeStart,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const iconRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});

  const isActive = filters[columnKey] !== undefined;
  const currentSelected = filters[columnKey] || uniqueValues;
  const filteredUnique = uniqueValues.filter(v => v.toLowerCase().includes(search.toLowerCase()));

  useEffect(() => {
    if (isOpen && iconRef.current) {
      const rect = iconRef.current.getBoundingClientRect();
      setDropdownStyle({
        top: rect.bottom + window.scrollY + 8,
        left: rect.left + window.scrollX,
      });
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
          iconRef.current && !iconRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    } else {
      // If closed with 0 items selected, reset the filter (turn off the filter)
      if (filters[columnKey] !== undefined && filters[columnKey]?.length === 0) {
        onFilterChange(columnKey, undefined);
      }
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, filters, columnKey, onFilterChange]);

  const handleCheckbox = (val: string) => {
    let newSelected;
    if (currentSelected.includes(val)) {
      newSelected = currentSelected.filter(v => v !== val);
    } else {
      newSelected = [...currentSelected, val];
    }
    
    if (newSelected.length === uniqueValues.length) {
      onFilterChange(columnKey, undefined);
    } else {
      onFilterChange(columnKey, newSelected);
    }
  };

  const handleSelectAll = () => {
    onFilterChange(columnKey, undefined); // Undefined means all are allowed
  };

  const handleClear = () => {
    onFilterChange(columnKey, []); // Empty array means none are allowed
  };

  const popover = isOpen ? createPortal(
    <div ref={dropdownRef} style={{
      position: 'absolute',
      ...dropdownStyle,
      backgroundColor: 'var(--color-surface)',
      border: '1px solid #E2E8F0',
      borderRadius: '6px',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
      width: '260px',
      zIndex: 9999,
      padding: '8px 0',
      fontSize: '13px',
      color: '#0F172A',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      <div style={{ padding: '6px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
           onClick={() => { onSort(columnKey, 'asc'); setIsOpen(false); }}
           onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F1F5F9')}
           onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
      >
        <span>Sort A to Z</span>
      </div>
      <div style={{ padding: '6px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
           onClick={() => { onSort(columnKey, 'desc'); setIsOpen(false); }}
           onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F1F5F9')}
           onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
      >
        <span>Sort Z to A</span>
      </div>
      
      <div style={{ borderBottom: '1px solid #E2E8F0', margin: '8px 0' }} />
      
      <div style={{ padding: '0 12px' }}>
        <div style={{ position: 'relative', marginBottom: '8px' }}>
          <Search size={14} style={{ position: 'absolute', left: '8px', top: '7px', color: '#94A3B8' }} />
          <input 
            type="text" 
            placeholder="Search" 
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: '100%', padding: '6px 8px 6px 28px', border: '1px solid #E2E8F0', borderRadius: '4px', outline: 'none' }}
          />
        </div>
        
        <div style={{ display: 'flex', gap: '8px', marginBottom: '8px', fontSize: '12px', color: '#3B82F6' }}>
          <span style={{ cursor: 'pointer' }} onClick={handleSelectAll}>Select all</span>
          <span style={{ color: '#E2E8F0' }}>|</span>
          <span style={{ cursor: 'pointer' }} onClick={handleClear}>Clear</span>
        </div>
        
        <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {filteredUnique.map(val => (
            <label key={val} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input 
                type="checkbox" 
                checked={currentSelected.includes(val)} 
                onChange={() => handleCheckbox(val)}
                style={{ cursor: 'pointer' }}
              />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{val}</span>
            </label>
          ))}
          {filteredUnique.length === 0 && <div style={{ color: '#64748B', padding: '4px 0' }}>No values found</div>}
        </div>
      </div>
    </div>,
    document.body
  ) : null;

  const Component = as;
  const enableResize = as === 'th' && typeof width === 'number' && !!onResizeStart;
  const mergedStyle: React.CSSProperties = {
    position: 'relative',
    padding: as === 'th' ? '12px 16px' : 0,
    fontWeight: 600,
    boxSizing: 'border-box',
    ...(enableResize
      ? { width, minWidth: width, maxWidth: width, overflow: 'hidden' }
      : {}),
    ...style,
  };

  return (
    <Component style={mergedStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'space-between' }}>
        <span
          style={{
            textTransform: 'uppercase',
            fontSize: '11px',
            letterSpacing: '0.05em',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
        {showFilterIcon && (
          <button 
            ref={iconRef}
            onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
            style={{ 
              background: 'none', border: 'none', cursor: 'pointer', padding: 2, 
              display: 'flex', alignItems: 'center', flexShrink: 0,
              color: isActive ? '#ffffff' : 'rgba(255, 255, 255, 0.6)' 
            }}
            title="Filter column"
          >
            <Filter size={14} />
          </button>
        )}
      </div>
      {enableResize && (
        <ResizableColumnHandle colKey={columnKey} onResizeStart={onResizeStart!} />
      )}
      {popover}
    </Component>
  );
};
