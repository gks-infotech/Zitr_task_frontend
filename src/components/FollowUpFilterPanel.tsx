import React, { useState, useEffect } from 'react';
import { useLiveFilters } from './filters/filterHelpers';
import { SearchableMultiSelect, asStringArray } from './filters/SearchableMultiSelect';
import { X } from 'lucide-react';
import { api } from '../lib/api';

interface FollowUpFilterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  filters: any;
  onApply: (filters: any) => void;
  onReset: () => void;
}

export const FollowUpFilterPanel: React.FC<FollowUpFilterPanelProps> = ({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset
}) => {
  const [localFilters, setLocalFilters] = useLiveFilters(filters, isOpen, onApply);
  const [followUpsData, setFollowUpsData] = useState<any[]>([]);

  useEffect(() => {
    if (isOpen) {
      api.get('/follow-ups/v1/follow-ups-options/').then(res => {
        setFollowUpsData(res.data.results || (Array.isArray(res.data) ? res.data : []));
      }).catch(console.error);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleStatusToggle = (status: string) => {
    const newStatuses = localFilters.statuses.includes(status)
      ? localFilters.statuses.filter((s: string) => s !== status)
      : [...localFilters.statuses, status];
    setLocalFilters({ ...localFilters, statuses: newStatuses });
  };

  const handlePriorityToggle = (p: string) => {
    const newPriorities = localFilters.priorities.includes(p)
      ? localFilters.priorities.filter((x: string) => x !== p)
      : [...localFilters.priorities, p];
    setLocalFilters({ ...localFilters, priorities: newPriorities });
  };

  const allAssignees = followUpsData.map(f => f.assignee_name).filter(Boolean);
  const assigneeOptions = Array.from(new Set(allAssignees)).map(name => ({ value: String(name), label: String(name) }));
  const selectedAssignees = asStringArray(localFilters.assignees ?? localFilters.assignee);

  return (
    <>
      <div 
        style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.3)', zIndex: 9998 }}
        onClick={onClose}
      />
      <div 
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '380px',
          backgroundColor: '#fff',
          boxShadow: '-4px 0 15px rgba(0,0,0,0.1)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          animation: 'slideInRight 0.3s ease-out'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px', borderBottom: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, margin: 0 }}>Filters</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} color="#64748b" />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Assignee</label>
            <SearchableMultiSelect
              values={selectedAssignees}
              onChange={(vals) => setLocalFilters({ ...localFilters, assignees: vals, assignee: '' })}
              options={assigneeOptions}
              placeholder="Select assignee(s)"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Priority</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {[
                { val: 'critical', label: 'Critical', color: '#ef4444' },
                { val: 'high', label: 'High', color: '#f97316' },
                { val: 'medium', label: 'Medium', color: '#eab308' },
                { val: 'low', label: 'Low', color: '#22c55e' }
              ].map(p => (
                <label key={p.val} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={localFilters.priorities.includes(p.val)}
                    onChange={() => handlePriorityToggle(p.val)}
                  />
                  <span style={{ color: p.color, fontWeight: 500 }}>{p.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Status</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {[
                { val: 'pending', label: 'Pending', color: '#04A983' },
                { val: 'in_progress', label: 'In Progress', color: '#3b82f6' },
                { val: 'rescheduled', label: 'Rescheduled', color: '#f59e0b' },
                { val: 'completed', label: 'Completed', color: '#10b981' },
                { val: 'cancelled', label: 'Cancelled', color: '#ef4444' }
              ].map(s => (
                <label key={s.val} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={localFilters.statuses.includes(s.val)}
                    onChange={() => handleStatusToggle(s.val)}
                  />
                  <span style={{ color: s.color }}>{s.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Due Date</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <input
                type="date"
                className="form-control"
                value={localFilters.dateRange?.start || ''}
                onChange={e => setLocalFilters({
                  ...localFilters,
                  dateRange: { ...localFilters.dateRange, start: e.target.value }
                })}
              />
              <input
                type="date"
                className="form-control"
                value={localFilters.dateRange?.end || ''}
                onChange={e => setLocalFilters({
                  ...localFilters,
                  dateRange: { ...localFilters.dateRange, end: e.target.value }
                })}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Sort By</label>
            <div style={{ display: 'flex', gap: '10px' }}>
              <select 
                className="form-control" 
                style={{ flex: 1 }}
                value={localFilters.sortBy.field}
                onChange={e => setLocalFilters({ ...localFilters, sortBy: { ...localFilters.sortBy, field: e.target.value }})}
              >
                <option value="created_at">Date Created</option>
                <option value="due_date">Due Date</option>
                <option value="priority">Priority</option>
              </select>
              <select 
                className="form-control" 
                style={{ flex: 1 }}
                value={localFilters.sortBy.order}
                onChange={e => setLocalFilters({ ...localFilters, sortBy: { ...localFilters.sortBy, order: e.target.value }})}
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </div>
          </div>

        </div>

        <div style={{ padding: '20px', borderTop: '1px solid #e2e8f0', display: 'flex', gap: '12px' }}>
          <button 
            className="btn btn-secondary" 
            style={{ flex: 1 }}
            onClick={() => {
              onReset();
            }}
          >
            Reset
          </button>
          <button 
            className="btn btn-primary" 
            style={{ flex: 1 }}
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
      
      <style>
        {`
          @keyframes slideInRight {
            from { transform: translateX(100%); }
            to { transform: translateX(0); }
          }
        `}
      </style>
    </>
  );
};
