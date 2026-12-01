import React from 'react';
import { Building, Palette, RotateCcw } from 'lucide-react';
import { useUserSidebarTheme } from '../../hooks/useUserSidebarTheme';
import { useUserAccentTheme } from '../../hooks/useUserAccentTheme';
import { DEFAULT_SIDEBAR_COLOR } from '../../lib/sidebarTheme';

interface OrganizationSettingsProps {
  tenant: any;
  onChange: (field: string, value: any) => void;
}

export const OrganizationSettings: React.FC<OrganizationSettingsProps> = ({ tenant, onChange }) => {
  const {
    pickerValue: sidebarPicker,
    isCustomized: sidebarCustomized,
    defaultColor: sidebarDefault,
    setSidebarColor,
    resetSidebarColor,
  } = useUserSidebarTheme();

  const {
    pickerValue: accentPicker,
    isCustomized: accentCustomized,
    defaultColor: accentDefault,
    setAccentColor,
    resetAccentColor,
  } = useUserAccentTheme();

  const anyCustomized = sidebarCustomized || accentCustomized;

  const resetPersonalThemes = () => {
    resetSidebarColor();
    resetAccentColor();
  };

  return (
    <div className="grid gap-4">
      <div className="card">
        <div className="card-header">
          <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Building size={18} /> Organization Profile
          </span>
        </div>
        <div className="card-body">
          <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--text-secondary, #64748b)' }}>
            Time zone, currency, date format, and language apply only to your account.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div className="form-group">
              <label className="form-label">Organization Name</label>
              <input
                type="text"
                className="form-control"
                value={tenant?.name || ''}
                readOnly
                style={{ backgroundColor: 'var(--bg-secondary, #f5f5f5)', cursor: 'not-allowed', color: 'var(--text-secondary, #6b7280)' }}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Time Zone</label>
              <select className="form-control" value={tenant?.timezone || 'UTC'} onChange={(e) => onChange('timezone', e.target.value)}>
                <option value="UTC">UTC (Coordinated Universal Time)</option>
                <option value="America/New_York">America/New_York (EST)</option>
                <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                <option value="Europe/London">Europe/London (GMT)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                <option value="Australia/Sydney">Australia/Sydney (AEST)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Currency</label>
              <select className="form-control" value={tenant?.currency || 'USD'} onChange={(e) => onChange('currency', e.target.value)}>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="INR">INR (₹)</option>
                <option value="AUD">AUD ($)</option>
                <option value="AED">AED (د.إ)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Date Format</label>
              <select className="form-control" value={tenant?.date_format || 'YYYY-MM-DD'} onChange={(e) => onChange('date_format', e.target.value)}>
                <option value="YYYY-MM-DD">YYYY-MM-DD (2024-12-31)</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY (31/12/2024)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (12/31/2024)</option>
                <option value="DD MMM YYYY">DD MMM YYYY (31 Dec 2024)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Language</label>
              <select className="form-control" value={tenant?.language || 'en'} onChange={(e) => onChange('language', e.target.value)}>
                <option value="en">English (US)</option>
                <option value="en-gb">English (UK)</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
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
            <Palette size={18} /> Branding & Identity
          </span>
          <button
            type="button"
            onClick={resetPersonalThemes}
            disabled={!anyCustomized}
            title={`Back to Normal — restore default sidebar (${sidebarDefault}) and accent (${accentDefault})`}
            aria-label="Reset sidebar and accent colors to defaults"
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
              cursor: anyCustomized ? 'pointer' : 'not-allowed',
              opacity: anyCustomized ? 1 : 0.55,
            }}
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div className="form-group">
              <label className="form-label">Primary Color</label>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <input
                  type="color"
                  value={tenant?.primary_color || '#04A983'}
                  onChange={(e) => onChange('primary_color', e.target.value)}
                  style={{ width: 40, height: 40, padding: 0, border: 'none', borderRadius: 6, cursor: 'pointer' }}
                />
                <span style={{ fontSize: 13, fontFamily: 'monospace' }}>{tenant?.primary_color || '#04A983'}</span>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Accent Color</label>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="color"
                  value={accentPicker}
                  onChange={(e) => setAccentColor(e.target.value)}
                  style={{
                    width: 40,
                    height: 40,
                    padding: 0,
                    border: '1px solid var(--color-border)',
                    borderRadius: 6,
                    cursor: 'pointer',
                    background: 'transparent',
                  }}
                  title="Choose accent color (your account only)"
                  aria-label="Accent color"
                />
                <span style={{ fontSize: 13, fontFamily: 'monospace' }}>{accentPicker}</span>
                {!accentCustomized && (
                  <span style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>
                    Default accent shade
                  </span>
                )}
              </div>
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">Sidebar Color</label>
              <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                Your personal sidebar theme only — other users are unaffected. Reset restores the project default ({DEFAULT_SIDEBAR_COLOR}).
              </p>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="color"
                  value={sidebarPicker}
                  onChange={(e) => setSidebarColor(e.target.value)}
                  style={{
                    width: 40,
                    height: 40,
                    padding: 0,
                    border: '1px solid var(--color-border)',
                    borderRadius: 6,
                    cursor: 'pointer',
                    background: 'transparent',
                  }}
                  title="Choose sidebar color (your account only)"
                  aria-label="Sidebar color"
                />
                <span style={{ fontSize: 13, fontFamily: 'monospace' }}>{sidebarPicker}</span>
                {!sidebarCustomized && (
                  <span style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>
                    Default sidebar shade
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
