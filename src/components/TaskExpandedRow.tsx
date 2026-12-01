import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { ConfirmDialog } from './ConfirmDialog';
import { FollowUpModal } from './FollowUpModal';
import { CommentThread } from './CommentThread';
import { invalidateAllTaskQueries } from '../utils/invalidateTasks';
import PermissionGate from '../lib/permissions/PermissionGate';

export const TaskExpandedRow = ({ task, onClose, onSuccess }: any) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin' || user?.role === 'manager';

  const [status, setStatus] = useState(task.status || 'in_progress');
  const [completion, setCompletion] = useState(task.completion_percentage || 0);
  const [hours, setHours] = useState('');
  const [dateOfWork, setDateOfWork] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [activeTab, setActiveTab] = useState<'none' | 'comments' | 'followup'>('none');
  const [submitting, setSubmitting] = useState(false);

  // Conditional fields state
  const [onHoldReason, setOnHoldReason] = useState(task.on_hold_reason || '');
  const [onHoldReasonText, setOnHoldReasonText] = useState(task.on_hold_reason_text || '');
  const [blockedReason, setBlockedReason] = useState(task.blocked_reason || '');
  const [blockedReasonCode, setBlockedReasonCode] = useState(task.blocked_reason_code || '');
  const [revisionNotes, setRevisionNotes] = useState(task.revision_notes || '');
  const [cancellationReason, setCancellationReason] = useState(task.cancellation_reason || '');
  const [completionNotes, setCompletionNotes] = useState(task.completion_notes || '');
  const [showSubtaskWarning, setShowSubtaskWarning] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);

  const { data: onHoldReasons } = useQuery({
    queryKey: ['status-reasons', 'on_hold'],
    queryFn: async () => { const res = await api.get('/product-types/v1/status-reasons-list/?reason_type=on_hold'); return res.data.results || res.data; },
    enabled: status === 'on_hold'
  });

  const { data: blockedReasons } = useQuery({
    queryKey: ['status-reasons', 'blocked'],
    queryFn: async () => { const res = await api.get('/product-types/v1/status-reasons-list/?reason_type=blocked'); return res.data.results || res.data; },
    enabled: status === 'blocked'
  });

  const performSave = async () => {
    setSubmitting(true);
    try {
      const payload: any = {
        status,
        completion_percentage: completion,
        hours_spent: parseFloat(hours),
        date_of_work: dateOfWork,
        completion_notes: notes,
      };

      if (status === 'on_hold') {
        payload.on_hold_reason = onHoldReason;
        payload.on_hold_reason_text = onHoldReasonText;
      }
      if (status === 'blocked') {
        payload.blocked_reason = blockedReason;
        payload.blocked_reason_code = blockedReasonCode;
      }
      if (status === 'revision_needed') payload.revision_notes = revisionNotes;
      if (status === 'cancelled') payload.cancellation_reason = cancellationReason;
      if (status === 'completed') payload.completion_notes = completionNotes;

      const endpoint = task.is_subtask ? `/tasks/v1/subtask-save-progress/${task.id}/` : `/tasks/v1/task-save-progress/${task.id}/`;
      await api.post(endpoint, payload);
      invalidateAllTaskQueries(queryClient, { projectId: task?.project, taskId: task?.is_subtask ? task?.task : task?.id, subtaskId: task?.is_subtask ? task?.id : undefined });
      toast.success('Progress saved');
      onSuccess();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save');
    } finally {
      setSubmitting(false);
      setShowSubtaskWarning(false);
    }
  };

  const handleSave = async () => {
    if (!hours || isNaN(parseFloat(hours)) || parseFloat(hours) <= 0) {
      toast.error('Hours Spent Today is mandatory.');
      return;
    }

    const incompleteSubtasks = typeof task.incomplete_subtask_count === 'number'
      ? Array.from({ length: task.incomplete_subtask_count })
      : (task.subtasks?.filter((st: any) => st.status !== 'completed' && st.status !== 'cancelled') || []);
    if (status === 'completed' && !task.is_subtask && incompleteSubtasks.length > 0) {
      setShowSubtaskWarning(true);
      return;
    }

    performSave();
  };


  const inputStyle = {
    width: '100%',
    fontSize: '13px',
    padding: '8px 12px',
    borderRadius: '8px',
    border: '1px solid #CBD5E1',
    outline: 'none',
    fontFamily: 'inherit',
    background: 'var(--color-surface)',
    minHeight: '35px'
  };

  const labelStyle = {
    display: 'block',
    fontSize: '11px',
    fontWeight: 600,
    color: '#64748B',
    marginBottom: '6px'
  };

  return (
    <div style={{ padding: '24px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', boxShadow: 'inset 0 4px 6px -4px rgba(0,0,0,0.05)' }}>
      {/* WHAT TO DO */}
      <div style={{ marginBottom: '20px' }}>
        <h4 style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>What to Do</h4>
        <div style={{ fontSize: '13px', color: '#334155', lineHeight: 1.6, background: 'var(--color-surface)', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
          {task.description || 'No description provided for this task.'}
        </div>
      </div>

      {/* Action Row */}
      <div style={{ display: 'flex', gap: '16px', marginBottom: '20px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 140px' }}>
          <label style={labelStyle}>Status</label>
          <select 
            style={{ ...inputStyle, cursor: 'pointer', appearance: 'auto' }} 
            value={status} 
            onChange={e => {
              const newStatus = e.target.value;
              setStatus(newStatus);
              if (newStatus === 'completed') {
                setCompletion(100);
              } else if (completion === 100) {
                setCompletion(90);
              }
            }}
          >
            <option value="created">Created</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="on_hold">On Hold</option>
            <option value="blocked">Blocked</option>
            <option value="waiting_for_client">Waiting for Client</option>
            {isAdmin && <option value="cancelled">Cancelled</option>}
          </select>
        </div>
        <div style={{ flex: '2 1 200px' }}>
          <label style={labelStyle}>Completion %</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', height: '35px' }}>
            <input 
              type="range" min="0" max="100" step="5" value={completion} 
              onChange={e => {
                const val = parseInt(e.target.value, 10) || 0;
                setCompletion(val);
                if (val === 100) {
                  setStatus('completed');
                } else if ((status === 'completed' || status === 'created') && val > 0 && val < 100) {
                  setStatus('in_progress');
                }
              }} 
              style={{ flex: 1, accentColor: '#10B981' }} 
            />
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A', minWidth: '40px' }}>{completion}%</span>
          </div>
        </div>
        <div style={{ flex: '1 1 120px' }}>
          <label style={{ ...labelStyle, whiteSpace: 'nowrap' }}>Hours Spent Today <span style={{ color: '#ef4444' }}>*</span></label>
          <input
            type="number"
            step="0.5"
            min="0"
            max="24"
            placeholder="e.g. 2.5"
            required
            style={inputStyle}
            value={hours}
            onChange={e => {
              const v = e.target.value;
              if (v !== '' && Number(v) < 0) return;
              setHours(v);
            }}
            onKeyDown={e => {
              if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') e.preventDefault();
            }}
          />
        </div>
        <div style={{ flex: '1 1 120px' }}>
          <label style={{ ...labelStyle, whiteSpace: 'nowrap' }}>Date of Work</label>
          <input type="date" style={inputStyle} value={dateOfWork} onChange={e => setDateOfWork(e.target.value)} />
        </div>
      </div>

      {/* Contextual Fields */}
      {status === 'on_hold' && (() => {
        const reason = onHoldReasons?.find((r: any) => r.id.toString() === onHoldReason?.toString());
        const showNote = reason?.requires_free_text || reason?.label?.toLowerCase() === 'other' || reason?.name?.toLowerCase() === 'other';
        return (
          <div style={{ marginBottom: '20px', animation: 'fadeIn 0.2s ease-out', display: 'grid', gridTemplateColumns: showNote ? '1fr 1fr' : '1fr', gap: 16 }}>
          <div>
            <label style={labelStyle}>On Hold Reason</label>
            <select style={{ ...inputStyle, cursor: 'pointer', appearance: 'auto' }} value={onHoldReason} onChange={e => setOnHoldReason(e.target.value)}>
              <option value="" disabled hidden>Select reason...</option>
              {onHoldReasons?.map((r: any) => <option key={r.id} value={r.id}>{r.name || r.label}</option>)}
            </select>
          </div>
          {showNote && (
            <div>
              <label style={labelStyle}>Reason Note</label>
              <input type="text" placeholder="Explain the reason..." required style={inputStyle} value={onHoldReasonText} onChange={e => setOnHoldReasonText(e.target.value)} />
            </div>
          )}
        </div>
        );
      })()}

      {status === 'blocked' && (() => {
        const reason = blockedReasons?.find((r: any) => r.id.toString() === blockedReasonCode?.toString());
        const showNote = reason?.requires_free_text || reason?.label?.toLowerCase() === 'other' || reason?.name?.toLowerCase() === 'other';
        return (
          <div style={{ marginBottom: '20px', animation: 'fadeIn 0.2s ease-out', display: 'grid', gridTemplateColumns: showNote ? '1fr 1fr' : '1fr', gap: 16 }}>
          <div>
            <label style={labelStyle}>Blocked Reason</label>
            <select style={{ ...inputStyle, cursor: 'pointer', appearance: 'auto' }} value={blockedReasonCode} onChange={e => setBlockedReasonCode(e.target.value)}>
              <option value="" disabled hidden>Select reason...</option>
              {blockedReasons?.map((r: any) => <option key={r.id} value={r.id}>{r.name || r.label}</option>)}
            </select>
          </div>
          {showNote && (
            <div>
              <label style={labelStyle}>Reason Note</label>
              <input type="text" placeholder="Please describe what is blocking this task..." required style={inputStyle} value={blockedReason} onChange={e => setBlockedReason(e.target.value)} />
            </div>
          )}
        </div>
        );
      })()}

      {status === 'revision_needed' && (
        <div style={{ marginBottom: '20px', animation: 'fadeIn 0.2s ease-out' }}>
          <label style={labelStyle}>Revision Notes</label>
          <textarea rows={3} style={{ ...inputStyle, resize: 'vertical', background: '#f8fafc', color: '#64748b' }} value={revisionNotes} disabled />
        </div>
      )}

      {status === 'completed' && (
        <div style={{ marginBottom: '20px', animation: 'fadeIn 0.2s ease-out' }}>
          <label style={labelStyle}>Completion Notes</label>
          <textarea placeholder="Optional notes about the completion..." rows={2} style={{ ...inputStyle, resize: 'vertical' }} value={completionNotes} onChange={e => setCompletionNotes(e.target.value)} />
        </div>
      )}

      {status === 'cancelled' && isAdmin && (
        <div style={{ marginBottom: '20px', animation: 'fadeIn 0.2s ease-out' }}>
          <label style={labelStyle}>Cancellation Reason (Mandatory)</label>
          <input type="text" placeholder="Why is this task cancelled?" style={inputStyle} value={cancellationReason} onChange={e => setCancellationReason(e.target.value)} />
        </div>
      )}
      
      {status === 'waiting_for_client' && (
        <div style={{ marginBottom: '20px', padding: '16px', background: '#FFFBEB', borderRadius: '8px', border: '1px dashed #F59E0B', animation: 'fadeIn 0.2s ease-out' }}>
           <h4 style={{ fontSize: '13px', fontWeight: 600, color: '#B45309', marginBottom: '8px' }}>Follow-up Required</h4>
           <p style={{ fontSize: '12px', color: '#92400E', marginBottom: '12px' }}>A follow-up task will be automatically created to remind you to check in with the client.</p>
           {/* In a real app, this would be a full pre-filled form. Keeping it simple for UI demo based on the requirements. */}
        </div>
      )}

      {/* Notes Field */}
      <div style={{ marginBottom: '20px' }}>
        <label style={labelStyle}>Notes (What was done today?)</label>
        <textarea placeholder="Optional details about progress..." rows={2} style={{ ...inputStyle, resize: 'vertical' }} value={notes} onChange={e => setNotes(e.target.value)} />
      </div>

      {/* Bottom Footer */}
      <div>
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
              onClick={() => setShowFollowUpModal(true)}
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
          <button className="btn btn-ghost" style={{ padding: '8px 16px', fontSize: '13px' }} onClick={onClose} disabled={submitting}>Cancel</button>
          <button className="btn hover-elevate" style={{ background: '#10B981', color: '#fff', border: 'none', padding: '8px 24px', fontSize: '13px', fontWeight: 600, borderRadius: '8px', cursor: 'pointer' }} onClick={handleSave} disabled={submitting}>
            {submitting ? 'Saving...' : 'Save Progress'}
          </button>
        </div>
      </div>

      {/* Expanded Tab Content */}
      {activeTab !== 'none' && (
        <div style={{ marginTop: '16px', padding: '16px', background: 'var(--card-bg, #fff)', borderRadius: '8px', border: '1px solid #E2E8F0', animation: 'fadeIn 0.2s ease-out' }}>
          {activeTab === 'comments' && (
            <CommentThread
              contentType={task.is_subtask ? 'subtask' : 'task'}
              objectId={task.id}
              currentUserId={user?.id}
            />
          )}
        </div>
      )}
      
      <ConfirmDialog
        isOpen={showSubtaskWarning}
        title="Incomplete Actions"
        message={`There are ${typeof task.incomplete_subtask_count === 'number' ? task.incomplete_subtask_count : (task.subtasks?.filter((st: any) => st.status !== 'completed' && st.status !== 'cancelled').length || 0)} incomplete actions under this task. Are you sure you want to complete it? Completing this task will also automatically complete all its subtasks.`}
        confirmText="Yes, Complete Task & Actions"
        onConfirm={performSave}
        onCancel={() => setShowSubtaskWarning(false)}
      />

      <FollowUpModal
        isOpen={showFollowUpModal}
        onClose={() => setShowFollowUpModal(false)}
        onSuccess={() => {
          setShowFollowUpModal(false);
          // Note: We do NOT call onSuccess() here, because we want the user to 
          // retain their current progress input and save the task progress later.
        }}
        prefillData={{
          linked_object_type: task.is_subtask ? 'subtask' : 'task',
          object_id: task.id,
          title: `Follow up on ${task.title}`,
          assignee: task.assignee
        }}
      />
    </div>
  );
};
