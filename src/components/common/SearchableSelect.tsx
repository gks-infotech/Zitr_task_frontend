import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

export interface Option {
  value: string | number;
  label: string;
}

export interface SearchableSelectProps {
  options: Option[];
  value: string | number;
  onChange: (value: string | number) => void;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
  className?: string;
  onFocus?: (e: React.FocusEvent<HTMLDivElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLDivElement>) => void;
  required?: boolean;
  allowClear?: boolean;
  label?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  name,
  disabled = false,
  style,
  className,
  onFocus,
  onBlur,
  required,
  allowClear,
  label
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canClear = !required && (allowClear !== false) && !!value;
  
  const selectedOption = options.find(o => o.value === value || o.value === Number(value) || o.value === String(value));

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options.filter(option => 
    option.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div 
      ref={wrapperRef} 
      style={{ position: 'relative', width: '100%' }}
    >
      {name && (
        <input 
          type="hidden" 
          name={name} 
          value={value} 
          required={required} 
        />
      )}
      
      <div 
        className={className}
        style={{
          width: '100%', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          cursor: disabled ? 'not-allowed' : 'text',
          opacity: disabled ? 0.6 : 1,
          ...style
        }}
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
          }
        }}
        onFocus={(e) => {
          if (onFocus) onFocus(e);
        }}
        onBlur={(e) => {
          if (wrapperRef.current && !wrapperRef.current.contains(e.relatedTarget as Node)) {
            if (onBlur) onBlur(e);
          }
        }}
        tabIndex={disabled ? -1 : 0}
      >
        <div style={{ display: 'flex', alignItems: 'center', flex: 1, gap: '8px', overflow: 'hidden' }}>
          {isOpen && <Search size={14} style={{ color: '#94a3b8', flexShrink: 0 }} />}
          <input
            type="text"
            placeholder={isOpen ? (selectedOption ? selectedOption.label : placeholder) : (selectedOption ? selectedOption.label : placeholder)}
            value={isOpen ? searchTerm : (selectedOption ? selectedOption.label : '')}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onFocus={() => {
              if (!disabled) setIsOpen(true);
            }}
            disabled={disabled}
            style={{ 
              border: 'none', 
              outline: 'none', 
              background: 'transparent', 
              width: '100%', 
              color: isOpen ? 'inherit' : (selectedOption ? 'inherit' : '#94a3b8'), 
              padding: 0, 
              margin: 0, 
              fontSize: 'inherit',
              cursor: disabled ? 'not-allowed' : (isOpen ? 'text' : 'pointer'),
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              whiteSpace: 'nowrap'
            }}
            readOnly={!isOpen && !disabled}
          />
        </div>
        {canClear && !isOpen ? (
          <div title="Clear selection" style={{ display: 'flex' }} onClick={(e) => {
            e.stopPropagation();
            onChange('');
          }}>
            <X size={14} style={{ color: '#94a3b8', cursor: 'pointer', flexShrink: 0, marginLeft: 4 }} />
          </div>
        ) : (
          <ChevronDown size={16} style={{ color: '#64748b', cursor: disabled ? 'not-allowed' : 'pointer', flexShrink: 0, marginLeft: 8 }} onClick={(e) => { 
            e.stopPropagation(); 
            if (!disabled) setIsOpen(!isOpen); 
          }} />
        )}
      </div>

      {isOpen && !disabled && (
        <div style={{ 
          position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '8px', zIndex: 50,
          backgroundColor: 'var(--color-surface)', border: '1px solid #e2e8f0', borderRadius: '12px', 
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
          maxHeight: '200px', overflowY: 'auto'
        }} className="hide-scrollbar">
          {/* None option for optional fields */}
          {!required && (
            <div
              style={{
                padding: '10px 16px',
                fontSize: '13px',
                cursor: 'pointer',
                backgroundColor: !value ? '#f1f5f9' : 'transparent',
                color: '#94a3b8',
                fontStyle: 'italic',
                fontWeight: !value ? 500 : 400,
                transition: 'background-color 0.2s',
                borderBottom: '1px solid #f1f5f9'
              }}
              onMouseEnter={(e) => { if (value) e.currentTarget.style.backgroundColor = '#f8fafc'; }}
              onMouseLeave={(e) => { if (value) e.currentTarget.style.backgroundColor = 'transparent'; }}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
                setIsOpen(false);
                setSearchTerm('');
              }}
            >
              — None —
            </div>
          )}
          {filteredOptions.length === 0 ? (
            <div style={{ padding: '12px 16px', color: '#94a3b8', fontSize: '13px' }}>
              No options found
            </div>
          ) : (
            filteredOptions.map((option, index) => (
              <div 
                key={`${option.value}-${index}`}
                style={{ 
                  padding: '10px 16px', 
                  fontSize: '13px',
                  cursor: 'pointer',
                  backgroundColor: value === option.value ? '#f1f5f9' : 'transparent',
                  color: value === option.value ? '#0f172a' : '#475569',
                  fontWeight: value === option.value ? 500 : 400,
                  transition: 'background-color 0.2s',
                  borderBottom: index < filteredOptions.length - 1 ? '1px solid #f1f5f9' : 'none'
                }}
                onMouseEnter={(e) => {
                  if (value !== option.value) e.currentTarget.style.backgroundColor = '#f8fafc';
                }}
                onMouseLeave={(e) => {
                  if (value !== option.value) e.currentTarget.style.backgroundColor = 'transparent';
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(option.value);
                  setIsOpen(false);
                  setSearchTerm('');
                }}
              >
                {option.label}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
