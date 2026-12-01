import React from 'react';
import { Building2, ChevronDown } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const UNIT_LABELS: Record<string, string> = {
  head_office: 'Head Office',
  zonal_office: 'Zonal Office',
  branch: 'Branch',
  other: 'Unit',
};

/**
 * Branch slot beside the dashboard date.
 * Multiple branches: switcher. Single / not configured: the default branch name,
 * so the header layout stays the same.
 */
export const BranchSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const {
    branches,
    activeBranchId,
    branchFilteringEnabled,
    setActiveBranch,
  } = useAuth();

  const active = branches.find((b) => b.id === activeBranchId)
    || branches.find((b) => b.is_default)
    || branches[0];
  const showSelect = branchFilteringEnabled && branches.length > 1;
  const displayName = active?.name || 'Head Office';

  const selectLabel = (b: typeof active) => {
    const unit = b?.unit_type && b.unit_type !== 'branch'
      ? ` (${UNIT_LABELS[b.unit_type] || b.unit_type})`
      : '';
    return `${b?.name || 'Unit'}${unit}`;
  };

  if (!showSelect) {
    return (
      <div
        title={displayName}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          height: compact ? '34px' : undefined,
          padding: compact ? '0 10px' : '6px 12px',
          borderRadius: 8,
          background: 'var(--primary-color-light, rgba(4,169,131,0.1))',
          color: 'var(--primary-color, #04A983)',
          fontSize: 13,
          fontWeight: 600,
          maxWidth: 160,
        }}
      >
        <Building2 size={14} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {displayName}
        </span>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <Building2
        size={14}
        style={{ position: 'absolute', left: 10, pointerEvents: 'none', color: 'var(--primary-color, #04A983)' }}
      />
      <select
        aria-label="Active branch"
        value={activeBranchId || ''}
        onChange={(e) => {
          void setActiveBranch(e.target.value);
        }}
        style={{
          appearance: 'none',
          paddingLeft: 30,
          paddingRight: 28,
          height: compact ? '34px' : undefined,
          paddingTop: compact ? 0 : 6,
          paddingBottom: compact ? 0 : 6,
          borderRadius: 8,
          border: '1px solid var(--border-color, #E2E8F0)',
          background: 'var(--color-surface, #fff)',
          color: 'var(--text-primary, #0F172A)',
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
          maxWidth: 120,
          minWidth: 80,
        }}
      >
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {selectLabel(b)}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        style={{ position: 'absolute', right: 8, pointerEvents: 'none', color: 'var(--text-tertiary, #94A3B8)' }}
      />
    </div>
  );
};

export default BranchSwitcher;
