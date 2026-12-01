import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { X, ArrowRight } from 'lucide-react';

interface FollowUp {
  id: string;
  follow_up_code: string;
  title: string;
  status: string;
}

interface Props {
  followUp: FollowUp;
  onClose: () => void;
  onSuccess: () => void;
}

const STATUS_OPTIONS = [
  { value: 'pending',     label: 'Pending',      color: '#6366f1' },
  { value: 'in_progress', label: 'In Progress',  color: '#0ea5e9' },
  { value: 'rescheduled', label: 'Rescheduled',  color: '#f59e0b' },
  { value: 'completed',   label: 'Completed',    color: '#10b981' },
  { value: 'cancelled',   label: 'Cancelled',    color: '#6b7280' },
];

export const UpdateFollowUpStatusModal: React.FC<Props> = ({ followUp, onClose, onSuccess }) => {
  const [newStatus, setNewStatus] = useState(followUp.status);
  const [rescheduledDate, setRescheduledDate] = useState('');
  const [rescheduleComment, setRescheduleComment] = useState('');
  const [completionNotes, setCompletionNotes] = useState('');
  const [cancellationReason, setCancellationReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, any> = { status: newStatus };
      if (newStatus === 'rescheduled') {
        payload.rescheduled_date = rescheduledDate;
        payload.reschedule_comment = rescheduleComment;
      }
      if (newStatus === 'completed') {
        payload.completion_notes = completionNotes;
      }
      if (newStatus === 'cancelled') {
        payload.cancellation_reason = cancellationReason;
      }
      return api.post(`/follow-ups/v1/follow-up-update-status/${followUp.id}/`, payload);
    },
    onSuccess: () => {
      toast.success('Status updated successfully');
      onSuccess();
      onClose();
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || 'Failed to update status'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newStatus === followUp.status) { toast.error('Please select a different status'); return; }
    if (newStatus === 'rescheduled' && !rescheduledDate) { toast.error('Rescheduled date is required'); return; }
    if (newStatus === 'rescheduled' && !rescheduleComment.trim()) { toast.error('Reschedule comment is required'); return; }
    if (newStatus === 'cancelled' && !cancellationReason.trim()) { toast.error('Cancellation reason is required'); return; }
    mutation.mutate();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div style={{
        background: 'var(--card-bg)', width: '100%', maxWidth: 460,
        borderRadius: 14, boxShadow: 'var(--shadow-lg)',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '18px 20px', borderBottom: '1px solid var(--border-color)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ArrowRight size={18} style={{ color: '#6366f1' }} />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Update Status</h2>
          </div>
          <button onClick={onClose} className="icon-btn"><X size={18} /></button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Current → New */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Current:</span>
            <span style={{
              fontWeight: 700, textTransform: 'capitalize',
              color: STATUS_OPTIONS.find(s => s.value === followUp.status)?.color || '#6366f1',
            }}>
              {followUp.status.replace(/_/g, ' ')}
            </span>
            <ArrowRight size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            <select
              id="status-select"
              className="form-control"
              value={newStatus}
              onChange={e => setNewStatus(e.target.value)}
              style={{ flex: 1 }}
            >
              {STATUS_OPTIONS.filter(s => s.value !== followUp.status).map(s => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          {/* Conditional fields */}
          {newStatus === 'rescheduled' && (
            <>
              <div className="form-group">
                <label className="form-label required">New Due Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={rescheduledDate}
                  onChange={e => setRescheduledDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label required">Reason for Rescheduling</label>
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="Explain why this follow-up is being rescheduled…"
                  value={rescheduleComment}
                  onChange={e => setRescheduleComment(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          {newStatus === 'completed' && (
            <div className="form-group">
              <label className="form-label">Completion Notes <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>(Optional)</span></label>
              <textarea
                className="form-control"
                rows={3}
                placeholder="Record the outcome or what was accomplished…"
                value={completionNotes}
                onChange={e => setCompletionNotes(e.target.value)}
              />
            </div>
          )}

          {newStatus === 'cancelled' && (
            <div className="form-group">
              <label className="form-label required">Cancellation Reason</label>
              <textarea
                className="form-control"
                rows={3}
                placeholder="Why is this follow-up being cancelled?"
                value={cancellationReason}
                onChange={e => setCancellationReason(e.target.value)}
                required
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={mutation.isPending}>Cancel</button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={mutation.isPending || newStatus === followUp.status}
            >
              {mutation.isPending ? 'Saving…' : 'Update Status'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
