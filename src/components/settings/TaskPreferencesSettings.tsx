import React from 'react';
import { CheckSquare } from 'lucide-react';

interface TaskPreferencesSettingsProps {
  preferences: any;
  onChange: (field: string, value: any) => void;
  tenant: any;
}

export const TaskPreferencesSettings: React.FC<TaskPreferencesSettingsProps> = ({ preferences, onChange, tenant }) => {
  const defaults = preferences?.task_defaults || {
    priority: 'medium',
  };

  const updateDefault = (field: string, value: any) => {
    onChange('task_defaults', { ...defaults, [field]: value });
  };

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckSquare size={18} /> Default {tenant?.task_label || 'Task'} Preferences
        </span>
      </div>
      <div className="card-body">
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: 24 }}>
          Configure default behaviors for newly created {tenant?.task_label?.toLowerCase() || 'task'}s.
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
      </div>
    </div>
  );
};
