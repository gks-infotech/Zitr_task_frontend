import React, { useState, useEffect, useRef } from 'react';
import { useLiveFilters } from '../filters/filterHelpers';
import { X, ChevronDown } from 'lucide-react';
import { api } from '../../lib/api';

interface StageFilterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  filters: any;
  onApply: (filters: any) => void;
  onReset: () => void;
}

const SearchableDropdown = ({ value, onChange, options, placeholder }: { value: string, onChange: (val: string) => void, options: {value: string, label: string}[], placeholder: string }) => {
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

  const filteredOptions = options.filter(opt => opt.label.toLowerCase().includes(search.toLowerCase()));
  const selectedLabel = options.find(opt => opt.value === value)?.label || placeholder;

  return (
    <div ref={dropdownRef} style={{ position: 'relative', width: '100%' }}>
      <div 
        className="form-control" 
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'text', backgroundColor: '#fff', fontSize: '13px', minHeight: '36px', padding: '0 12px' }}
        onClick={() => setIsOpen(true)}
      >
        <div style={{ display: 'flex', alignItems: 'center', flex: 1, overflow: 'hidden' }}>
          {isOpen ? (
            <input 
              type="text"
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search..."
              style={{ border: 'none', outline: 'none', width: '100%', fontSize: '13px', background: 'transparent', padding: 0 }}
            />
          ) : (
            <span style={{ color: value ? '#0f172a' : '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {selectedLabel}
            </span>
          )}
        </div>
        <ChevronDown 
          size={16} 
          color="#64748b" 
          style={{ flexShrink: 0, cursor: 'pointer', marginLeft: '8px' }} 
          onClick={(e) => { 
            e.stopPropagation(); 
            setIsOpen(!isOpen);
            if (isOpen) setSearch('');
          }} 
        />
      </div>
      
      {isOpen && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '4px',
          backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '6px',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', zIndex: 10000,
          maxHeight: '250px', display: 'flex', flexDirection: 'column'
        }}>
          <div style={{ overflowY: 'auto', flex: 1, padding: '4px 0' }}>
            <div 
              style={{ padding: '8px 12px', cursor: 'pointer', fontSize: '13px', color: '#ef4444' }}
              onClick={() => { onChange(''); setIsOpen(false); setSearch(''); }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              Clear selection
            </div>
            {filteredOptions.length > 0 ? filteredOptions.map(opt => (
              <div 
                key={opt.value}
                style={{ 
                  padding: '8px 12px', cursor: 'pointer', fontSize: '13px',
                  backgroundColor: value === opt.value ? '#f1f5f9' : 'transparent',
                  color: '#334155'
                }}
                onClick={() => { onChange(opt.value); setIsOpen(false); setSearch(''); }}
                onMouseEnter={(e) => { if (value !== opt.value) e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                onMouseLeave={(e) => { if (value !== opt.value) e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                {opt.label}
              </div>
            )) : (
              <div style={{ padding: '8px 12px', fontSize: '13px', color: '#64748b', textAlign: 'center' }}>No results found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const StageFilterPanel: React.FC<StageFilterPanelProps> = ({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset
}) => {
  const [localFilters, setLocalFilters] = useLiveFilters(filters, isOpen, onApply);
  const [stagesData, setStagesData] = useState<any[]>([]);

  useEffect(() => {
    if (isOpen) {
      api.get('/product-types/v1/stage-definitions-options/').then(res => {
        setStagesData(res.data.results || (Array.isArray(res.data) ? res.data : []));
      }).catch(console.error);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleStatusToggle = (status: string) => {
    const newStatuses = localFilters.statuses.includes(status)
      ? localFilters.statuses.filter((s: string) => s !== status)
      : [...localFilters.statuses, status];
    setLocalFilters({ ...localFilters, statuses: newStatuses });
  };

  const allNames = stagesData.map(s => s.name).filter(Boolean);
  const nameOptions = Array.from(new Set(allNames)).map(name => ({ value: name, label: name }));

  const allCodes = stagesData.map(s => s.code).filter(Boolean);
  const codeOptions = Array.from(new Set(allCodes)).map(code => ({ value: code, label: code }));

  const allOrders = stagesData.map(s => s.order).filter(v => v !== null && v !== undefined);
  const orderOptions = Array.from(new Set(allOrders)).map(o => ({ value: o.toString(), label: o.toString() }));

  const allDurations = stagesData.map(s => s.expected_duration_days).filter(v => v !== null && v !== undefined);
  const durationOptions = Array.from(new Set(allDurations)).map(d => ({ value: d.toString(), label: `${d} days` }));

  return (
    <>
      <div 
        style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.3)', zIndex: 9998 }}
        onClick={onClose}
      />
      <div 
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '380px',
          backgroundColor: '#fff',
          boxShadow: '-4px 0 15px rgba(0,0,0,0.1)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          animation: 'slideInRight 0.3s ease-out'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px', borderBottom: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, margin: 0 }}>Filters</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} color="#64748b" />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Stage Name</label>
            <SearchableDropdown 
              value={localFilters.name}
              onChange={(val) => setLocalFilters({ ...localFilters, name: val })}
              options={nameOptions}
              placeholder="Select name"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Code</label>
            <SearchableDropdown 
              value={localFilters.code}
              onChange={(val) => setLocalFilters({ ...localFilters, code: val })}
              options={codeOptions}
              placeholder="Select code"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Order</label>
            <SearchableDropdown 
              value={localFilters.order}
              onChange={(val) => setLocalFilters({ ...localFilters, order: val })}
              options={orderOptions}
              placeholder="Select order"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Estimated Duration (Days)</label>
            <SearchableDropdown 
              value={localFilters.expected_duration_days}
              onChange={(val) => setLocalFilters({ ...localFilters, expected_duration_days: val })}
              options={durationOptions}
              placeholder="Select duration"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Status</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {[
                { val: 'true', label: 'Active', color: '#10b981' },
                { val: 'false', label: 'Archived', color: '#64748b' }
              ].map(s => (
                <label key={s.val} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={localFilters.statuses.includes(s.val)}
                    onChange={() => handleStatusToggle(s.val)}
                  />
                  <span style={{ color: s.color }}>{s.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Sort By</label>
            <div style={{ display: 'flex', gap: '10px' }}>
              <select 
                className="form-control" 
                style={{ flex: 1 }}
                value={localFilters.sortBy.field}
                onChange={e => setLocalFilters({ ...localFilters, sortBy: { ...localFilters.sortBy, field: e.target.value }})}
              >
                <option value="created_at">Created Date</option>
                <option value="name">Name</option>
                <option value="code">Code</option>
                <option value="order">Order</option>
                <option value="expected_duration_days">Duration</option>
              </select>
              <select 
                className="form-control" 
                style={{ flex: 1 }}
                value={localFilters.sortBy.order}
                onChange={e => setLocalFilters({ ...localFilters, sortBy: { ...localFilters.sortBy, order: e.target.value }})}
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </div>
          </div>

        </div>

        <div style={{ padding: '20px', borderTop: '1px solid #e2e8f0', display: 'flex', gap: '12px' }}>
          <button 
            className="btn btn-secondary" 
            style={{ flex: 1 }}
            onClick={() => {
              onReset();
            }}
          >
            Reset
          </button>
          <button 
            className="btn btn-primary" 
            style={{ flex: 1 }}
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
      
      <style>
        {`
          @keyframes slideInRight {
            from { transform: translateX(100%); }
            to { transform: translateX(0); }
          }
        `}
      </style>
    </>
  );
};
