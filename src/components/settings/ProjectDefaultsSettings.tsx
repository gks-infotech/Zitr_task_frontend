import React from 'react';
import { FolderKanban } from 'lucide-react';

interface ProjectDefaultsSettingsProps {
  preferences: any;
  onChange: (field: string, value: any) => void;
  tenant: any;
}

export const ProjectDefaultsSettings: React.FC<ProjectDefaultsSettingsProps> = ({ preferences, onChange, tenant }) => {
  const defaults = preferences?.project_defaults || {
    priority: 'medium',
    risk_delay_percentage: 50,
    risk_overdue_days: 2,
  };

  const updateDefault = (field: string, value: string) => {
    onChange('project_defaults', { ...defaults, [field]: value });
  };

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FolderKanban size={18} /> Default {tenant?.project_label || 'Project'} Settings
        </span>
      </div>
      <div className="card-body">
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: 24 }}>
          Configure the default values applied to newly created {tenant?.project_label?.toLowerCase() || 'project'}s.
          These apply only to your account and will not affect existing records or other users.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div className="form-group">
            <label className="form-label">Default Priority</label>
            <select className="form-control" value={defaults.priority} onChange={(e) => updateDefault('priority', e.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>

        <h4 style={{ marginTop: 32, marginBottom: 16, color: 'var(--color-text)' }}>Project At Risk Configuration</h4>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div className="form-group">
            <label className="form-label">Delayed Tasks Threshold (%)</label>
            <input 
              type="number" 
              className="form-control" 
              value={defaults.risk_delay_percentage} 
              onChange={(e) => updateDefault('risk_delay_percentage', (parseInt(e.target.value) || 0) as any)} 
              min="0" 
              max="100" 
            />
            <small style={{ color: 'var(--color-text-secondary)', marginTop: 4, display: 'block' }}>
              Project is marked "At Risk" if this percentage of its tasks are delayed.
            </small>
          </div>

          <div className="form-group">
            <label className="form-label">Task Overdue Threshold (Days)</label>
            <input 
              type="number" 
              className="form-control" 
              value={defaults.risk_overdue_days} 
              onChange={(e) => updateDefault('risk_overdue_days', (parseInt(e.target.value) || 0) as any)} 
              min="0" 
            />
            <small style={{ color: 'var(--color-text-secondary)', marginTop: 4, display: 'block' }}>
              Project is marked "At Risk" if any task is overdue by this many days.
            </small>
          </div>
        </div>

      </div>
    </div>
  );
};
