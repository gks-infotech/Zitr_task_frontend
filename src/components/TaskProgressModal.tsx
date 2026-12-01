import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { X, Activity } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ConfirmDialog } from './ConfirmDialog';
import { FollowUpModal } from './FollowUpModal';
import { invalidateAllTaskQueries } from '../utils/invalidateTasks';
import { FloatingInput } from './TaskModal';
import { validateHoursNonNegative } from '../utils/hoursInput';
import PermissionGate from '../lib/permissions/PermissionGate';
import { Role, hasPermission } from '../lib/permissions';

interface TaskProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  task: any; // Task object
}

export const TaskProgressModal: React.FC<TaskProgressModalProps> = ({ isOpen, onClose, onSuccess, task }) => {
  const { user, permissions } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin' || user?.role === 'manager';
  const canCreateFollowUps = hasPermission(
    (user?.role as Role) || Role.EMPLOYEE,
    'canCreateFollowUps',
    permissions,
  );

  const [formData, setFormData] = useState({
    status: '',
    completion_percentage: 0,
    hours_spent: '',
    notes: '',
    on_hold_reason: '',
    on_hold_reason_text: '',
    blocked_reason: '',
    blocked_reason_code: '',
    revision_notes: '',
    cancellation_reason: '',
    completion_notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [showSubtaskWarning, setShowSubtaskWarning] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [autoTriggerFollowUp, setAutoTriggerFollowUp] = useState(false);
  const [activeTab, setActiveTab] = useState<'none' | 'comments'>('none');
  const [commentText, setCommentText] = useState('');

  useEffect(() => {
    if (isOpen && task) {
      setFormData({
        status: task.status === 'revision_needed' ? 'created' : (task.status || 'in_progress'),
        completion_percentage: parseFloat(task.completion_percentage || '0'),
        hours_spent: '',
        notes: '',
        on_hold_reason: task.on_hold_reason || '',
        on_hold_reason_text: task.on_hold_reason_text || '',
        blocked_reason: task.blocked_reason || '',
        blocked_reason_code: task.blocked_reason_code || '',
        revision_notes: task.revision_notes || '',
        cancellation_reason: task.cancellation_reason || '',
        completion_notes: task.completion_notes || '',
      });
      setActiveTab('none');
      setCommentText('');
    }
  }, [isOpen, task]);

  const { data: onHoldReasons } = useQuery({
    queryKey: ['status-reasons', 'on_hold'],
    queryFn: async () => { const res = await api.get('/product-types/v1/status-reasons-list/?reason_type=on_hold'); return res.data.results || res.data; },
    enabled: isOpen && formData.status === 'on_hold'
  });

  const { data: blockedReasons } = useQuery({
    queryKey: ['status-reasons', 'blocked'],
    queryFn: async () => { const res = await api.get('/product-types/v1/status-reasons-list/?reason_type=blocked'); return res.data.results || res.data; },
    enabled: isOpen && formData.status === 'blocked'
  });

  if (!isOpen || !task) return null;


  const performSubmit = async () => {
    setSubmitting(true);
    try {
      let finalStatus = formData.status;
      let finalPct = formData.completion_percentage;

      if (finalStatus === 'completed' || finalPct === 100) {
        finalPct = 100;
        finalStatus = isAdmin ? 'completed' : 'under_review';
      }

      const payload: any = { 
        status: finalStatus,
      };
      
      payload.completion_percentage = finalPct;
      payload.hours_spent = parseFloat(formData.hours_spent);
      
      // additional fields
      if (finalStatus === 'on_hold') {
        payload.on_hold_reason = formData.on_hold_reason;
        payload.on_hold_reason_text = formData.on_hold_reason_text;
      }
      if (finalStatus === 'blocked') {
        payload.blocked_reason = formData.blocked_reason;
        payload.blocked_reason_code = formData.blocked_reason_code;
      }
      if (finalStatus === 'revision_needed') payload.revision_notes = formData.revision_notes;
      if (finalStatus === 'cancelled') payload.cancellation_reason = formData.cancellation_reason;
      if (finalStatus === 'completed' || finalStatus === 'under_review') payload.completion_notes = formData.completion_notes;

      await api.post(`/tasks/v1/task-save-progress/${task.id}/`, payload);
      invalidateAllTaskQueries(queryClient, { projectId: task?.project, taskId: task?.id });

      // Post comment if user typed one
      if (commentText.trim()) {
        try {
          // Encode progress % into body so the task view can display it as a badge
          const bodyWithProgress = `${commentText.trim()}__progress:${finalPct}__`;
          await api.post('/comments/v1/comments-list/', { body: bodyWithProgress, content_type: 'task', object_id: task.id });
        } catch (commentErr: any) {
          // Don't block progress save if comment fails
          const errDetail = commentErr?.response?.data?.detail || commentErr?.response?.data?.object_id?.[0] || JSON.stringify(commentErr?.response?.data) || 'Unknown error';
          console.error('[Comment Post Failed]', errDetail, commentErr?.response?.data);
          toast.error(`Progress saved, but failed to post comment: ${errDetail}`);
        }
      }

      toast.success('Progress saved successfully');
      setCommentText('');
      
      if (finalStatus === 'waiting_for_client' && canCreateFollowUps) {
        setAutoTriggerFollowUp(true);
        setShowFollowUpModal(true);
      } else {
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      const errorMsg = err?.response?.data?.detail || err?.response?.data?.code?.[0] || 'Failed to save progress';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
      setShowSubtaskWarning(false);
    }
  };

  // Statuses where hours are not required (pause/block states with no actual work)
  const NON_PROGRESS_STATUSES = new Set([
    'blocked', 'on_hold', 'waiting_for_client', 'revision_needed', 'cancelled'
  ]);
  const savedProgress = parseFloat(task?.completion_percentage || '0');
  const progressChanged = formData.completion_percentage !== savedProgress;
  const isNonProgressStatus = NON_PROGRESS_STATUSES.has(formData.status);
  const hoursRequired = !isNonProgressStatus || progressChanged;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Validate minimum progress
    if (formData.completion_percentage < savedProgress) {
      toast.error(`Progress cannot be reduced below the saved value of ${savedProgress}%.`);
      return;
    }
    const negHours = validateHoursNonNegative(formData.hours_spent);
    if (negHours) {
      toast.error(negHours);
      return;
    }
    if (hoursRequired) {
      const hoursVal = parseFloat(formData.hours_spent);
      if (!formData.hours_spent || isNaN(hoursVal) || hoursVal <= 0) {
        toast.error('Hours Worked Today is required when updating progress or an active status.');
        return;
      }
      if (hoursVal > 24) {
        toast.error('Please enter a valid time between 0 and 24 hours.');
        return;
      }
    }
    
    let finalStatus = formData.status;
    let finalPct = formData.completion_percentage;
    if (finalStatus === 'completed' || finalPct === 100) {
      finalPct = 100;
      finalStatus = isAdmin ? 'completed' : 'under_review';
    }

    const incompleteSubtasks = task.subtasks?.filter((st: any) => st.status !== 'completed' && st.status !== 'cancelled') || [];
    if (finalStatus === 'completed' && !task.is_subtask && incompleteSubtasks.length > 0) {
      setShowSubtaskWarning(true);
      return;
    }

    performSubmit();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const next = { ...prev, [name]: value };
      if (name === 'status') {
        if (value === 'completed') {
          next.completion_percentage = 100;
        } else if (NON_PROGRESS_STATUSES.has(value)) {
          next.completion_percentage = savedProgress;
        } else if (prev.status === 'completed' && value !== 'completed') {
          next.completion_percentage = savedProgress < 100 ? (savedProgress || 90) : 90;
        }
      }
      return next;
    });
  };

  const allStatusOptions = [
    { value: 'created', label: 'Created' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'on_hold', label: 'On Hold' },
    { value: 'blocked', label: 'Blocked' },
    { value: 'waiting_for_client', label: 'Waiting for Client' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const statusOptions = [...allStatusOptions];

  const hasConditionalField = ['on_hold', 'blocked', 'cancelled', 'completed', 'waiting_for_client', 'revision_needed'].includes(formData.status) || task?.status === 'revision_needed';

  return (
    <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }} onClick={onClose}>
      <div style={{
        background: 'var(--color-surface)', borderRadius: '16px', width: '100%', maxWidth: hasConditionalField ? '650px' : '480px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        overflow: 'hidden', display: 'flex', flexDirection: 'column',
        maxHeight: '90vh', position: 'relative', animation: 'slideUp 0.2s ease-out',
        transition: 'max-width 0.2s ease'
      }} onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div style={{ 
          padding: '24px 32px 20px', borderBottom: '1px solid #f1f5f9', 
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' 
        }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(4, 169, 131, 0.3)'
            }}>
              <Activity color="white" size={24} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#0f172a' }}>
                  Update Progress
                </h2>
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                Task: <strong style={{ color: '#0f172a' }}>{task.title}</strong>
              </p>
            </div>
          </div>
          <button 
            type="button" onClick={onClose} disabled={submitting}
            style={{ 
              background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '4px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', transition: 'all 0.2s'
            }}
            onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.background = '#fee2e2'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'none'; }}
          >
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          {/* Scrollable body */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px', display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {/* Top Row: Status & Metrics */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              {/* Left Side */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                <FloatingInput
                  name="status"
                  label="Status"
                  value={formData.status}
                  onChange={handleChange}
                  isSelect={true}
                  options={statusOptions}
                  required
                />
                
                {true && (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label required" style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 8, display: 'block' }}>Completion %</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', height: '35px' }}>
                      <input 
                        type="range" 
                        min="0"
                        max="100" 
                        step="5"
                        value={formData.completion_percentage} 
                        onChange={e => {
                          let val = parseInt(e.target.value, 10);
                          if (isNaN(val)) val = 0;
                          if (val > 100) val = 100;
                          const minAllowed = Math.max(0, parseFloat(task?.completion_percentage || '0'));
                          if (val < minAllowed) val = minAllowed;
                          setFormData(prev => {
                            let newStatus = prev.status;
                            if (val === 100) newStatus = 'completed';
                            else if (prev.status === 'completed' && val < 100) newStatus = 'in_progress';
                            else if (val > 0 && prev.status === 'created') newStatus = 'in_progress';
                            else if (val === 0 && prev.status === 'in_progress') newStatus = 'created';
                            
                            return {
                              ...prev,
                              completion_percentage: val,
                              status: newStatus
                            };
                          });
                        }} 
                        style={{ flex: 1, accentColor: 'var(--primary-color)' }}
                      />
                      <span style={{ fontSize: '14px', fontWeight: 600, color: '#0F172A', minWidth: '40px' }}>{formData.completion_percentage}%</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Side */}
              {true && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                  <div style={{ position: 'relative' }}>
                    <FloatingInput
                      type="number"
                      name="hours_spent"
                      label="Hours Worked Today"
                      value={formData.hours_spent}
                      onChange={handleChange}
                      placeholder="e.g. 1.5"
                      required={hoursRequired}
                      min={0}
                      step="0.01"
                    />
                    {hoursRequired && (
                      <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: 8, fontSize: 12 }}>
                        This will automatically create a Time Log for this task.
                      </small>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Row: Full Width Conditional Fields */}
            {formData.status === 'on_hold' && (() => {
              const reason = onHoldReasons?.find((r: any) => r.id.toString() === formData.on_hold_reason?.toString());
              const showNote = reason?.requires_free_text || reason?.label?.toLowerCase() === 'other' || reason?.name?.toLowerCase() === 'other';
              return (
              <div style={{ display: 'grid', gridTemplateColumns: showNote ? '1fr 1fr' : '1fr', gap: 16 }}>
                <FloatingInput
                  name="on_hold_reason"
                  label="On Hold Reason"
                  value={formData.on_hold_reason}
                  onChange={handleChange}
                  isSelect
                  options={onHoldReasons?.map((r: any) => ({ value: r.id, label: r.name || r.label })) || []}
                  required
                />
                {showNote && (
                  <FloatingInput
                    name="on_hold_reason_text"
                    label="Reason Note"
                    value={formData.on_hold_reason_text}
                    onChange={handleChange}
                    required
                  />
                )}
              </div>
              );
            })()}
            {formData.status === 'blocked' && (() => {
              const reason = blockedReasons?.find((r: any) => r.id.toString() === formData.blocked_reason_code?.toString());
              const showNote = reason?.requires_free_text || reason?.label?.toLowerCase() === 'other' || reason?.name?.toLowerCase() === 'other';
              return (
              <div style={{ display: 'grid', gridTemplateColumns: showNote ? '1fr 1fr' : '1fr', gap: 16 }}>
                <FloatingInput
                  name="blocked_reason_code"
                  label="Blocked Reason"
                  value={formData.blocked_reason_code}
                  onChange={handleChange}
                  isSelect
                  options={blockedReasons?.map((r: any) => ({ value: r.id, label: r.name || r.label })) || []}
                  required
                />
                {showNote && (
                  <FloatingInput
                    name="blocked_reason"
                    label="Reason Note"
                    value={formData.blocked_reason}
                    onChange={handleChange}
                    required
                  />
                )}
              </div>
              );
            })()}
            {(formData.status === 'revision_needed' || task?.status === 'revision_needed') && (
              <FloatingInput
                name="revision_notes"
                label="Revision Notes"
                value={formData.revision_notes}
                onChange={handleChange}
                asTextarea
                required={formData.status === 'revision_needed'}
                disabled
              />
            )}
            {formData.status === 'cancelled' && (
              <FloatingInput
                name="cancellation_reason"
                label="Cancellation Reason"
                value={formData.cancellation_reason}
                onChange={handleChange}
                asTextarea
                required
              />
            )}
            {formData.status === 'completed' && (
              <FloatingInput
                name="completion_notes"
                label="Completion Notes"
                value={formData.completion_notes}
                onChange={handleChange}
                asTextarea
              />
            )}
          </div>
          </div>{/* end scrollable body */}

          {/* Sticky Footer — always visible */}
          <div style={{ flexShrink: 0, padding: '12px 32px 20px', borderTop: '1px solid #f1f5f9', background: 'var(--color-surface)' }}>
            {/* Row 1: Action tabs */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: 12 }}>
              <button
                type="button"
                onClick={() => setActiveTab(activeTab === 'comments' ? 'none' : 'comments')}
                style={{
                  background: activeTab === 'comments' ? '#EFF6FF' : '#F8FAFC',
                  border: `1px solid ${activeTab === 'comments' ? '#3B82F6' : '#E2E8F0'}`,
                  color: activeTab === 'comments' ? '#3B82F6' : '#64748B',
                  fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                  padding: '6px 14px', borderRadius: '6px', transition: 'all 0.2s',
                  display: 'flex', alignItems: 'center', gap: 6
                }}
              >
                Comments
              </button>
              <PermissionGate permission="canCreateFollowUps">
                <button
                  type="button"
                  onClick={() => { setAutoTriggerFollowUp(false); setShowFollowUpModal(true); }}
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    color: '#64748B',
                    fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                    padding: '6px 14px', borderRadius: '6px', transition: 'all 0.2s',
                    display: 'flex', alignItems: 'center', gap: 6
                  }}
                >
                  Follow-up
                </button>
              </PermissionGate>
            </div>
            {/* Row 2: Cancel + Save */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={onClose} style={{ padding: '10px 24px', fontWeight: 600, border: '1px solid #e2e8f0', background: 'transparent', borderRadius: '8px', color: '#64748b' }}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={submitting} style={{ padding: '10px 24px', fontWeight: 600, borderRadius: '8px' }}>
                {submitting ? 'Saving...' : 'Save Progress'}
              </button>
            </div>

            {/* Expanded Tab Content */}
            {activeTab === 'comments' && (
              <div style={{ marginTop: '16px', animation: 'fadeIn 0.2s ease-out' }}>
                <div style={{ position: 'relative' }}>
                  <textarea
                    rows={3}
                    value={commentText}
                    onChange={e => setCommentText(e.target.value)}
                    placeholder="Add a comment about this progress update..."
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '10px',
                      outline: 'none', resize: 'none', fontFamily: 'inherit',
                      color: '#0f172a', background: '#f8fafc',
                      transition: 'border-color 0.2s, box-shadow 0.2s',
                      boxSizing: 'border-box'
                    }}
                    onFocus={e => { e.currentTarget.style.borderColor = '#04A983'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(4,169,131,0.1)'; e.currentTarget.style.background = '#fff'; }}
                    onBlur={e => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.background = '#f8fafc'; }}
                  />
                  {commentText.trim() && (
                    <div style={{ marginTop: 6, fontSize: 12, color: '#64748b', textAlign: 'right' }}>
                      This comment will be posted when you save progress.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
      
      <ConfirmDialog
        isOpen={showSubtaskWarning}
        title="Incomplete Actions"
        message={`There are ${task.subtasks?.filter((st: any) => st.status !== 'completed' && st.status !== 'cancelled').length} incomplete actions under this task. Are you sure you want to complete it? Completing this task will also automatically complete all its subtasks.`}
        confirmText="Yes, Complete Task & Actions"
        onConfirm={performSubmit}
        onCancel={() => setShowSubtaskWarning(false)}
      />

      <FollowUpModal
        isOpen={showFollowUpModal}
        onClose={() => {
          setShowFollowUpModal(false);
          if (autoTriggerFollowUp) {
            onSuccess();
            onClose();
            setAutoTriggerFollowUp(false);
          }
        }}
        onSuccess={() => {
          setShowFollowUpModal(false);
          if (autoTriggerFollowUp) {
            onSuccess();
            onClose();
            setAutoTriggerFollowUp(false);
          }
          // Note: We do NOT call onSuccess() for manual follow-ups, because we want the user to 
          // retain their current progress input and save the task progress later.
        }}
        prefillData={autoTriggerFollowUp ? {
          title: `Follow up with client - ${task.title}`,
          linked_object_type: task.is_subtask ? 'subtask' : 'task',
          object_id: task.id,
          assignee: task.assignee, // Default to task assignee
          priority: 'high',
          due_date: new Date(Date.now() + 86400000).toISOString().split('T')[0] // Tomorrow
        } : {
          title: `Follow up on ${task.title}`,
          linked_object_type: task.is_subtask ? 'subtask' : 'task',
          object_id: task.id,
        }}
      />
    </div>
  );
};
