import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  itemName?: string;
}

export function Pagination({
  currentPage,
  totalItems,
  pageSize = 15,
  onPageChange,
  itemName = 'items'
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  if (totalPages <= 1) return null;

  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', borderTop: '1px solid #E2E8F0', background: '#F8FAFC' }}>
      <span style={{ fontSize: 13, color: '#64748B' }}>
        Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, totalItems)} of {totalItems} {itemName}
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {[
          { label: '«', onClick: () => onPageChange(1),               disabled: currentPage === 1 },
          { label: <ChevronLeft size={14} />, onClick: () => onPageChange(Math.max(1, currentPage-1)), disabled: currentPage === 1 },
        ].map((btn, i) => (
          <button key={i} onClick={btn.onClick} disabled={btn.disabled} style={{ padding: '6px 10px', border: '1px solid #E2E8F0', borderRadius: 6, background: 'var(--color-surface)', color: btn.disabled ? '#CBD5E1' : '#475569', cursor: btn.disabled ? 'not-allowed' : 'pointer', fontSize: 13 }}>{btn.label}</button>
        ))}

        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
          const pn = Math.max(1, Math.min(currentPage - 2, totalPages - 4)) + i;
          if (pn > totalPages) return null;
          return (
            <button key={pn} onClick={() => onPageChange(pn)} style={{ padding: '6px 12px', border: '1px solid', borderRadius: 6, fontSize: 13, fontWeight: pn === currentPage ? 700 : 400, cursor: 'pointer', borderColor: pn === currentPage ? '#059669' : '#E2E8F0', background: pn === currentPage ? '#059669' : '#fff', color: pn === currentPage ? '#fff' : '#475569', transition: 'all 0.15s' }}>
              {pn}
            </button>
          );
        })}

        {[
          { label: <ChevronRight size={14} />, onClick: () => onPageChange(Math.min(totalPages, currentPage+1)), disabled: currentPage === totalPages },
          { label: '»', onClick: () => onPageChange(totalPages),         disabled: currentPage === totalPages },
        ].map((btn, i) => (
          <button key={i} onClick={btn.onClick} disabled={btn.disabled} style={{ padding: '6px 10px', border: '1px solid #E2E8F0', borderRadius: 6, background: 'var(--color-surface)', color: btn.disabled ? '#CBD5E1' : '#475569', cursor: btn.disabled ? 'not-allowed' : 'pointer', fontSize: 13 }}>{btn.label}</button>
        ))}
        <span style={{ marginLeft: 8, fontSize: 13, color: '#64748B' }}>{pageSize} / page</span>
      </div>
    </div>
  );
}
