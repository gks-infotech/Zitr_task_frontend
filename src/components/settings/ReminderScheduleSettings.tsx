import React from 'react';
import { Clock } from 'lucide-react';

interface ReminderScheduleSettingsProps {
  preferences: any;
  onChange: (field: string, value: any) => void;
}

export const ReminderScheduleSettings: React.FC<ReminderScheduleSettingsProps> = ({ preferences, onChange }) => {
  const schedule = preferences?.reminder_schedule || {
    before_due_days: 1,
    overdue_frequency_days: 1,
    daily_summary_time: '08:00',
  };

  const updateSchedule = (field: string, value: any) => {
    onChange('reminder_schedule', { ...schedule, [field]: value });
  };

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Clock size={18} /> Reminder Schedule
        </span>
      </div>
      <div className="card-body">
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: 24 }}>
          Configure when the system automatically sends reminder emails and push notifications.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 20, maxWidth: 500 }}>
          <div className="form-group">
            <label className="form-label">Upcoming Due Date Reminder</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span>Send reminder</span>
              <input 
                type="number" 
                className="form-control" 
                style={{ width: 80, textAlign: 'center' }} 
                min="0"
                max="30"
                value={schedule.before_due_days} 
                onChange={(e) => updateSchedule('before_due_days', parseInt(e.target.value) || 0)} 
              />
              <span>day(s) before due date.</span>
            </div>
            <p className="form-hint" style={{ marginTop: 8 }}>Set to 0 to disable upcoming reminders.</p>
          </div>

          <div className="form-group" style={{ paddingTop: 16, borderTop: '1px solid var(--color-border)' }}>
            <label className="form-label">Overdue Reminder Frequency</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span>Send reminder every</span>
              <input 
                type="number" 
                className="form-control" 
                style={{ width: 80, textAlign: 'center' }} 
                min="0"
                max="30"
                value={schedule.overdue_frequency_days} 
                onChange={(e) => updateSchedule('overdue_frequency_days', parseInt(e.target.value) || 0)} 
              />
              <span>day(s) for overdue items.</span>
            </div>
            <p className="form-hint" style={{ marginTop: 8 }}>Set to 0 to disable overdue reminders.</p>
          </div>

          <div className="form-group" style={{ paddingTop: 16, borderTop: '1px solid var(--color-border)' }}>
            <label className="form-label">Daily Summary Delivery Time</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span>Send daily summary email at</span>
              <input 
                type="time" 
                className="form-control" 
                style={{ width: 140 }} 
                value={schedule.daily_summary_time} 
                onChange={(e) => updateSchedule('daily_summary_time', e.target.value)} 
              />
              <span>(Local Time)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
