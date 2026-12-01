import React from 'react';
import { Palette, RotateCcw } from 'lucide-react';
import { useUserSidebarTheme } from '../hooks/useUserSidebarTheme';
import { DEFAULT_SIDEBAR_COLOR } from '../lib/sidebarTheme';

type Props = {
  compact?: boolean;
  /** When true, render only the picker row (for embedding inside another card). */
  embedded?: boolean;
  /** Show Reset in a card header row on the right (Settings Branding layout). */
  resetInHeader?: boolean;
};

/**
 * Per-user sidebar color picker + Reset / Back to Normal.
 * Does not touch organization branding or other users' preferences.
 */
export const SidebarColorSettings: React.FC<Props> = ({
  compact = false,
  embedded = false,
  resetInHeader = false,
}) => {
  const {
    pickerValue,
    isCustomized,
    defaultColor,
    setSidebarColor,
    resetSidebarColor,
  } = useUserSidebarTheme();

  const resetButton = (
    <button
      type="button"
      onClick={resetSidebarColor}
      disabled={!isCustomized}
      title={`Back to Normal — restore default sidebar color (${defaultColor})`}
      aria-label="Reset sidebar color to default"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        border: '1px solid var(--color-border)',
        background: 'var(--color-surface)',
        color: 'var(--color-text)',
        borderRadius: 8,
        padding: '8px 12px',
        fontSize: 13,
        fontWeight: 600,
        cursor: isCustomized ? 'pointer' : 'not-allowed',
        opacity: isCustomized ? 1 : 0.55,
      }}
    >
      <RotateCcw size={14} /> Reset
    </button>
  );

  const pickerRow = (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
        <input
          type="color"
          value={pickerValue}
          onChange={(e) => setSidebarColor(e.target.value)}
          style={{
            width: 40,
            height: 40,
            padding: 0,
            border: '1px solid var(--color-border)',
            borderRadius: 8,
            cursor: 'pointer',
            background: 'transparent',
          }}
          title="Choose sidebar color (your account only)"
          aria-label="Sidebar color"
        />
        <span style={{ fontSize: 13, fontFamily: 'monospace', color: 'var(--color-text)' }}>
          {pickerValue}
        </span>
      </label>

      {!resetInHeader && resetButton}
    </div>
  );

  if (embedded) {
    return (
      <div>
        <label className="form-label">Sidebar Color</label>
        <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
          Applies only to your account. Reset restores the standard sidebar shade ({DEFAULT_SIDEBAR_COLOR}).
        </p>
        {pickerRow}
        {!isCustomized && (
          <div style={{ marginTop: 8, fontSize: 12, color: 'var(--color-text-tertiary)' }}>
            Using the default sidebar theme.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={compact ? undefined : 'card'}>
      {!compact && (
        <div
          className="card-header"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={18} /> Sidebar Color
          </span>
          {resetInHeader ? resetButton : null}
        </div>
      )}
      <div className={compact ? undefined : 'card-body'} style={compact ? { padding: 0 } : undefined}>
        {compact && (
          <div
            style={{
              fontWeight: 600,
              fontSize: 14,
              marginBottom: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Palette size={16} /> Sidebar Color
            </span>
            {resetInHeader ? resetButton : null}
          </div>
        )}
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
          Customize your sidebar color. This only applies to your account — other users keep their own theme.
        </p>
        {pickerRow}
        {!isCustomized && (
          <div style={{ marginTop: 10, fontSize: 12, color: 'var(--color-text-tertiary)' }}>
            Using the default sidebar theme ({DEFAULT_SIDEBAR_COLOR}).
          </div>
        )}
      </div>
    </div>
  );
};

export default SidebarColorSettings;
