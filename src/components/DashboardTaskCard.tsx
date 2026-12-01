import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { CommentThread } from './CommentThread';
import { invalidateAllTaskQueries } from '../utils/invalidateTasks';

export const DashboardTaskCard = ({ task, onSuccess }: { task: any, onSuccess: () => void }) => {
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [formData, setFormData] = useState({
    status: task.status || 'in_progress',
    completion_percentage: Number(task.completion_percentage) === 0 ? '' : task.completion_percentage,
    hours_spent: '',
    notes: '',
    on_hold_reason: task.on_hold_reason || '',
    on_hold_reason_text: task.on_hold_reason_text || '',
    blocked_reason: task.blocked_reason || '',
    blocked_reason_code: task.blocked_reason_code || '',
    revision_notes: '',
    cancellation_reason: '',
    completion_notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [followUpData, setFollowUpData] = useState({
    create: true,
    title: `Follow up with client — ${task.title}`,
    priority: 'high',
    due_date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    notes: ''
  });
  const [activeTab, setActiveTab] = useState<'none' | 'comments' | 'follow_ups'>('none');

  const handleToggleExpand = () => setExpanded(!expanded);

  const { data: onHoldReasons } = useQuery({
    queryKey: ['status-reasons', 'on_hold'],
    queryFn: async () => { const res = await api.get('/product-types/v1/status-reasons-list/?reason_type=on_hold'); return res.data.results || res.data; },
    enabled: expanded && formData.status === 'on_hold',
  });

  const { data: blockedReasons } = useQuery({
    queryKey: ['status-reasons', 'blocked'],
    queryFn: async () => { const res = await api.get('/product-types/v1/status-reasons-list/?reason_type=blocked'); return res.data.results || res.data; },
    enabled: expanded && formData.status === 'blocked',
  });

  const handleChange = (e: any) => {
    let { name, value } = e.target;
    setFormData(prev => {
      const next = { ...prev, [name]: value };
      const savedPct = Number(task.completion_percentage || 0);
      if (name === 'status') {
        if (value === 'completed') {
          next.completion_percentage = '100';
        } else if (NON_PROGRESS_STATUSES.has(value)) {
          next.completion_percentage = String(savedPct);
        } else if (prev.status === 'completed' && value !== 'completed') {
          next.completion_percentage = savedPct < 100 ? String(savedPct || 90) : '90';
        }
      } else if (name === 'completion_percentage') {
        if (value !== '' && value !== null && value !== undefined) {
          let valNum = Number(value);
          if (!isNaN(valNum)) {
            if (valNum > 100) { valNum = 100; next.completion_percentage = '100'; }
            else if (valNum < 0) { valNum = 0; next.completion_percentage = '0'; }
            if (valNum === 100) {
              next.status = 'completed';
            } else if (prev.status === 'completed' && valNum < 100) {
              next.status = 'in_progress';
            }
          }
        }
      }
      return next;
    });
  };

  const handleFollowUpChange = (e: any) => {
    const { name, value } = e.target;
    setFollowUpData(prev => ({ ...prev, [name]: value }));
  };

  const NON_PROGRESS_STATUSES = new Set(['blocked', 'on_hold', 'waiting_for_client', 'revision_needed', 'cancelled']);

  const handleSaveProgress = async () => {
    const savedPct = Number(task.completion_percentage || 0);
    const currentPct = Number(formData.completion_percentage || 0);
    const progressChanged = currentPct !== savedPct;
    const isNonProgressStatus = NON_PROGRESS_STATUSES.has(formData.status);
    const hoursRequired = !isNonProgressStatus || progressChanged;

    // Guard: never allow decreasing progress
    if (currentPct < savedPct) {
      toast.error(`Progress cannot be reduced below the saved value of ${savedPct}%.`);
      return;
    }

    if (hoursRequired && (!formData.hours_spent || isNaN(parseFloat(formData.hours_spent)) || parseFloat(formData.hours_spent) <= 0)) {
      toast.error('Hours Spent Today is required when updating progress or setting an active status.');
      return;
    }

    setSubmitting(true);
    try {
      let finalStatus = formData.status;
      let finalPct = Number(formData.completion_percentage);

      if (finalStatus === 'completed') {
        finalPct = 100;
      } else if (finalPct === 100) {
        finalStatus = 'completed';
      }

      const payload: any = {
        status: finalStatus,
        completion_percentage: finalPct,
        hours_spent: parseFloat(formData.hours_spent),
        notes: formData.notes
      };
      
      if (formData.status === 'on_hold') payload.on_hold_reason = formData.on_hold_reason;
      if (formData.status === 'blocked') payload.blocked_reason = formData.blocked_reason;
      if (formData.status === 'revision_needed') payload.revision_notes = formData.revision_notes;
      if (formData.status === 'cancelled') payload.cancellation_reason = formData.cancellation_reason;
      if (formData.status === 'completed') payload.completion_notes = formData.completion_notes;
      if (formData.status === 'waiting_for_client' && followUpData.create) {
        payload.follow_up = {
          title: followUpData.title,
          priority: followUpData.priority,
          due_date: followUpData.due_date,
          description: followUpData.notes
        };
      }

      await api.post(`/tasks/v1/task-save-progress/${task.id}/`, payload);
      invalidateAllTaskQueries(queryClient, { projectId: task?.project, taskId: task?.id });
      toast.success('Progress saved successfully');
      setFormData(prev => ({ ...prev, hours_spent: '', notes: '' }));
      onSuccess();
      setExpanded(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save progress');
    } finally {
      setSubmitting(false);
    }
  };

  const allStatusOptions = [
    { value: 'created', label: 'Created' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'on_hold', label: 'On Hold' },
    { value: 'blocked', label: 'Blocked' },
    { value: 'waiting_for_client', label: 'Waiting for Client' },
    { value: 'revision_needed', label: 'Revision Needed' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' }
  ];

  const inputStyle = {
    padding: '8px 12px', fontSize: '13px', borderRadius: '8px',
    border: '1px solid var(--color-border)', outline: 'none', background: 'var(--color-surface)'
  };

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      borderBottom: '1px solid #F1F5F9',
      background: expanded ? '#F8FAFC' : 'transparent',
      transition: 'background 0.15s',
    }}>
      {/* Collapsed State - Always Visible */}
      <div 
        onClick={handleToggleExpand}
        style={{
          display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', cursor: 'pointer'
        }}
        onMouseEnter={e => { if (!expanded) e.currentTarget.style.background = '#F8FAFC'; }}
        onMouseLeave={e => { if (!expanded) e.currentTarget.style.background = ''; }}
      >
        <div style={{ fontSize: '11px', fontWeight: 600, color: '#64748B', width: '55px', flexShrink: 0 }}>
           {task.due_date ? new Date(task.due_date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'N/A'}
        </div>
        <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: '2px solid #E2E8F0', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{task.title}</div>
          <div style={{ fontSize: '11px', color: '#64748B' }}>{task.project_name || 'No Project'}</div>
        </div>
        
        {(() => {
          const priorityColors: Record<string, string> = { low: '#10B981', medium: '#F59E0B', high: '#EF4444', critical: '#991B1B' };
          const pColor = priorityColors[task.priority] || '#64748B';
          return (
            <div style={{ fontSize: '10px', fontWeight: 700, color: pColor, padding: '2px 8px', background: `${pColor}15`, borderRadius: '12px', flexShrink: 0 }}>
              {task.priority ? task.priority.charAt(0).toUpperCase() + task.priority.slice(1) : 'Medium'}
            </div>
          );
        })()}
      </div>

      {/* Expanded State - After Click */}
      {expanded && (
        <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* WHAT TO DO */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 4 }}>WHAT TO DO</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-primary)', whiteSpace: 'pre-wrap', background: 'var(--color-surface)', padding: 12, borderRadius: 8, border: '1px solid var(--color-border)' }}>
              {task.description || 'No description provided.'}
            </div>
          </div>

          {/* Action Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Status</label>
              <select name="status" value={formData.status} onChange={handleChange} style={inputStyle}>
                {allStatusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Completion %</label>
              <input type="number" min="0" max="100" name="completion_percentage" value={formData.completion_percentage} onChange={handleChange} style={inputStyle} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Hours Spent Today <span style={{ color: '#ef4444' }}>*</span></label>
              <input
                type="number"
                min="0"
                step="0.5"
                name="hours_spent"
                placeholder="e.g. 1.5"
                required
                value={formData.hours_spent}
                onChange={(e) => {
                  if (e.target.value !== '' && Number(e.target.value) < 0) e.target.value = '';
                  handleChange(e);
                }}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') e.preventDefault();
                }}
                style={inputStyle}
              />
            </div>
          </div>

          {/* Special Reasons Conditionally Rendered */}
          {formData.status === 'on_hold' && (() => {
            const reason = onHoldReasons?.find((r: any) => r.id.toString() === formData.on_hold_reason?.toString());
            const showNote = reason?.requires_free_text || reason?.label?.toLowerCase() === 'other' || reason?.name?.toLowerCase() === 'other';
            return (
              <div style={{ display: 'grid', gridTemplateColumns: showNote ? '1fr 1fr' : '1fr', gap: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>On Hold Reason *</label>
                <select name="on_hold_reason" value={formData.on_hold_reason} onChange={handleChange} style={inputStyle}>
                  <option value="" disabled hidden>Select reason...</option>
                  {onHoldReasons?.map((r: any) => <option key={r.id} value={r.id}>{r.name || r.label}</option>)}
                </select>
              </div>
              {showNote && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Reason Note *</label>
                  <input type="text" name="on_hold_reason_text" value={formData.on_hold_reason_text} onChange={handleChange} style={inputStyle} required />
                </div>
              )}
              </div>
            );
          })()}
          {formData.status === 'blocked' && (() => {
            const reason = blockedReasons?.find((r: any) => r.id.toString() === formData.blocked_reason_code?.toString());
            const showNote = reason?.requires_free_text || reason?.label?.toLowerCase() === 'other' || reason?.name?.toLowerCase() === 'other';
            return (
              <div style={{ display: 'grid', gridTemplateColumns: showNote ? '1fr 1fr' : '1fr', gap: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Blocked Reason *</label>
                <select name="blocked_reason_code" value={formData.blocked_reason_code} onChange={handleChange} style={inputStyle}>
                  <option value="" disabled hidden>Select reason...</option>
                  {blockedReasons?.map((r: any) => <option key={r.id} value={r.id}>{r.name || r.label}</option>)}
                </select>
              </div>
              {showNote && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Reason Note *</label>
                  <input type="text" name="blocked_reason" value={formData.blocked_reason} onChange={handleChange} style={inputStyle} required />
                </div>
              )}
              </div>
            );
          })()}
          {formData.status === 'revision_needed' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Revision Notes *</label>
              <input type="text" name="revision_notes" value={formData.revision_notes} onChange={handleChange} style={inputStyle} />
            </div>
          )}
          {formData.status === 'cancelled' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Cancellation Reason *</label>
              <input type="text" name="cancellation_reason" value={formData.cancellation_reason} onChange={handleChange} style={inputStyle} />
            </div>
          )}

          {formData.status === 'completed' && 
           (task.comments_count || 0) === 0 && 
           (task.time_logs_count || 0) === 0 && 
           (!formData.hours_spent || Number(formData.hours_spent) === 0) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Completion Notes *</label>
              <textarea name="completion_notes" rows={2} value={formData.completion_notes} onChange={handleChange} style={{ ...inputStyle, resize: 'none' }} required />
            </div>
          )}

          {formData.status === 'waiting_for_client' && (
            <div style={{ background: 'rgba(59,130,246,0.05)', padding: 16, borderRadius: 8, border: '1px solid rgba(59,130,246,0.2)', marginTop: 8, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--color-primary)' }}>Auto Follow-up</h4>
                <button 
                  type="button"
                  onClick={() => setFollowUpData(prev => ({...prev, create: !prev.create}))}
                  style={{ background: 'none', border: 'none', fontSize: 12, color: 'var(--color-primary)', cursor: 'pointer', fontWeight: 600 }}
                >
                  {followUpData.create ? 'Cancel Follow-up' : 'Enable Follow-up'}
                </button>
              </div>
              
              {followUpData.create && (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Subject</label>
                    <input type="text" name="title" value={followUpData.title} onChange={handleFollowUpChange} style={inputStyle} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Priority</label>
                      <select name="priority" value={followUpData.priority} onChange={handleFollowUpChange} style={inputStyle}>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Due Date</label>
                      <input type="date" name="due_date" value={followUpData.due_date} onChange={handleFollowUpChange} style={inputStyle} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Notes</label>
                    <textarea name="notes" rows={2} value={followUpData.notes} onChange={handleFollowUpChange} style={{ ...inputStyle, resize: 'none' }} />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Notes field */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Notes (What was done today?)</label>
            <textarea name="notes" rows={2} value={formData.notes} onChange={handleChange} style={{ ...inputStyle, resize: 'none' }} />
          </div>

          {/* Bottom Tabs */}
          <div style={{ display: 'flex', gap: 16, borderBottom: '1px solid var(--color-border)', marginTop: 8 }}>
            <button 
              onClick={() => setActiveTab(activeTab === 'comments' ? 'none' : 'comments')}
              style={{ 
                padding: '8px 4px', fontSize: 12, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer',
                color: activeTab === 'comments' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                borderBottom: activeTab === 'comments' ? '2px solid var(--color-primary)' : '2px solid transparent'
              }}
            >
              Comments
            </button>
            <button 
              onClick={() => setActiveTab(activeTab === 'follow_ups' ? 'none' : 'follow_ups')}
              style={{ 
                padding: '8px 4px', fontSize: 12, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer',
                color: activeTab === 'follow_ups' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                borderBottom: activeTab === 'follow_ups' ? '2px solid var(--color-primary)' : '2px solid transparent'
              }}
            >
              Follow-ups
            </button>
          </div>

          {activeTab === 'comments' && (
            <div style={{ marginTop: 8, marginBottom: 8 }}>
              <CommentThread contentType="task" objectId={task.id} />
            </div>
          )}
          {activeTab === 'follow_ups' && (
            <div style={{ marginTop: 8, marginBottom: 8, fontSize: 13, color: 'var(--color-text-secondary)', textAlign: 'center', padding: 16 }}>
              Follow-ups list not implemented inline yet.
            </div>
          )}

          <button 
            className="btn btn-primary" 
            style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} 
            onClick={handleSaveProgress}
            disabled={submitting}
          >
            {submitting ? 'Saving...' : 'Save Progress'}
          </button>
        </div>
      )}
    </div>
  );
};
