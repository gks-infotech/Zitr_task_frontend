import React from 'react';
import { Building2, Info } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BranchSwitcher } from './BranchSwitcher';

const UNIT_LABELS: Record<string, string> = {
  head_office: 'Head Office',
  zonal_office: 'Zonal Office',
  branch: 'Branch',
  other: 'Unit',
};

/**
 * Prominent hierarchy context bar for the dashboard.
 * Shown when branch filtering is active so users know which org unit's data they are viewing.
 */
export const HierarchyContextBar: React.FC = () => {
  const { branches, activeBranchId, branchFilteringEnabled } = useAuth();

  if (!branchFilteringEnabled || branches.length === 0) {
    return null;
  }

  const active = branches.find((b) => b.id === activeBranchId) || branches[0];
  const unitLabel = active?.unit_type ? UNIT_LABELS[active.unit_type] || active.unit_type : null;
  const showSwitcher = branches.length > 1;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        flexWrap: 'wrap',
        marginBottom: 20,
        padding: '12px 16px',
        borderRadius: 12,
        border: '1px solid var(--border-color, #E2E8F0)',
        background: 'linear-gradient(135deg, rgba(4,169,131,0.06) 0%, rgba(4,169,131,0.02) 100%)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: 1, minWidth: 200 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: 'var(--primary-color-light, rgba(4,169,131,0.12))',
            color: 'var(--primary-color, #04A983)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Building2 size={18} />
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>
            {showSwitcher ? 'Viewing data for' : 'Your organisation unit'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary, #64748B)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Info size={12} />
            <span>
              Product types, stages, projects, and reports are scoped to
              {' '}
              <strong>{active?.name || 'selected hierarchy'}</strong>
              {unitLabel ? ` (${unitLabel})` : ''}.
              {showSwitcher ? ' Switch hierarchy to see other unit data.' : ''}
            </span>
          </div>
        </div>
      </div>
      {showSwitcher && (
        <div style={{ flexShrink: 0 }}>
          <BranchSwitcher />
        </div>
      )}
      {!showSwitcher && active && (
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary-color, #04A983)' }}>
          {active.name}
          {unitLabel ? ` (${unitLabel})` : ''}
        </div>
      )}
    </div>
  );
};

export default HierarchyContextBar;
