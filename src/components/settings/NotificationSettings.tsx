import React from 'react';
import { Bell } from 'lucide-react';

interface NotificationSettingsProps {
  preferences: any;
  onChange: (field: string, value: any) => void;
  tenant: any;
}

export const NotificationSettings: React.FC<NotificationSettingsProps> = ({ preferences, onChange, tenant }) => {
  const notifications = preferences?.notifications || {
    task_assignment: true,
    task_completion: true,
    project_update: true,
    follow_up: true,
    review: true,
    reminder: true,
  };

  const toggleNotification = (field: string, value: boolean) => {
    onChange('notifications', { ...notifications, [field]: value });
  };

  const notificationOptions = [
    { id: 'task_assignment', label: 'Task Assignment', desc: `Notify users when they are assigned a new ${tenant?.task_label?.toLowerCase() || 'task'}.` },
    { id: 'task_completion', label: 'Task Completion', desc: `Notify watchers and project managers when a ${tenant?.task_label?.toLowerCase() || 'task'} is completed.` },
    { id: 'project_update', label: 'Project Updates', desc: `Notify team members when ${tenant?.project_label?.toLowerCase() || 'project'} status or details change.` },
    { id: 'follow_up', label: 'Follow-ups', desc: 'Notify users when someone requests a follow-up or bumps an item.' },
    { id: 'review', label: 'Review Requests', desc: 'Notify reviewers when an item is submitted for approval.' },
    { id: 'reminder', label: 'System Reminders', desc: 'Allow the system to send automated reminders for upcoming or overdue items.' },
  ];

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Bell size={18} /> Notification Preferences
        </span>
      </div>
      <div className="card-body">
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: 24 }}>
          Control which events trigger notifications organization-wide. Individual users can still opt-out of specific notifications in their personal settings if enabled here.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {notificationOptions.map((opt) => (
            <label key={opt.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}>
              <input 
                type="checkbox" 
                checked={notifications[opt.id]}
                onChange={(e) => toggleNotification(opt.id, e.target.checked)}
                style={{ width: 18, height: 18, marginTop: 2 }}
              />
              <div>
                <span style={{ fontWeight: 500, display: 'block' }}>{opt.label}</span>
                <span style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>{opt.desc}</span>
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};
