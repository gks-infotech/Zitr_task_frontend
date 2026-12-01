import React from 'react';
import { Search } from 'lucide-react';

export interface ColumnConfig {
  key: string;
  placeholder?: string;
  width?: string;
  hidden?: boolean;
}

interface TableFilterRowProps {
  show: boolean;
  columns: ColumnConfig[];
  filters: Record<string, string>;
  onFilterChange: (key: string, value: string) => void;
}

export const TableFilterRow: React.FC<TableFilterRowProps> = ({ show, columns, filters, onFilterChange }) => {
  if (!show) return null;

  return (
    <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
      {columns.map((col, idx) => (
        <td key={col.key || idx} style={{ padding: '8px 16px' }}>
          {!col.hidden && (
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94A3B8' }} />
              <input
                type="text"
                placeholder={col.placeholder || `Filter...`}
                value={filters[col.key] || ''}
                onChange={e => onFilterChange(col.key, e.target.value)}
                style={{
                  width: col.width || '100%',
                  padding: '6px 8px 6px 30px',
                  borderRadius: '6px',
                  border: '1px solid #E2E8F0',
                  fontSize: '13px',
                  outline: 'none',
                  backgroundColor: '#FFFFFF',
                  color: '#0F172A'
                }}
              />
            </div>
          )}
        </td>
      ))}
    </tr>
  );
};
