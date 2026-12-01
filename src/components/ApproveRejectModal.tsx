import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { X, ThumbsUp, ThumbsDown, AlertTriangle } from 'lucide-react';
import type { Review } from '../pages/ReviewsPage';

interface Props {
  review: Review;
  mode: 'approve' | 'reject';
  onClose: () => void;
  onSuccess: () => void;
}

export const ApproveRejectModal: React.FC<Props> = ({ review, mode, onClose, onSuccess }) => {
  const [notes, setNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: checklistState } = useQuery({
    queryKey: ['review-checklist', review.id],
    queryFn: async () => (await api.get(`/reviews/v1/review-checklist/${review.id}/`)).data,
    enabled: mode === 'approve',
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const endpoint = mode === 'approve'
        ? `/reviews/v1/review-approve/${review.id}/`
        : `/reviews/v1/review-reject/${review.id}/`;
      return api.post(endpoint, data);
    },
    onSuccess: () => {
      toast.success(mode === 'approve' ? 'Review approved successfully' : 'Review rejected successfully');
      onSuccess();
      onClose();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || `Failed to ${mode} review`);
    },
    onSettled: () => setIsSubmitting(false),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'reject' && !rejectionReason.trim()) {
      toast.error('Rejection reason is mandatory.');
      return;
    }
    setIsSubmitting(true);
    mutation.mutate({
      ...(mode === 'approve' ? { notes: notes.trim() } : { rejection_reason: rejectionReason.trim() }),
    });
  };

  const isApprove = mode === 'approve';
  const checklistItems: any[] = checklistState?.items || [];
  const uncheckedCount = checklistItems.filter((i: any) => !i.checked).length;
  const uncheckedRequired = checklistItems.filter((i: any) => !i.checked && i.is_mandatory).length;
  const showChecklistWarning = isApprove && checklistItems.length > 0 && uncheckedCount > 0;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(2px)' }} onClick={onClose} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 480, background: 'var(--card-bg)', borderRadius: 12, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', animation: 'modalSlideUp 0.2s ease-out' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isApprove ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', color: isApprove ? '#10b981' : '#ef4444' }}>
              {isApprove ? <ThumbsUp size={20} /> : <ThumbsDown size={20} />}
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{isApprove ? 'Approve Review' : 'Reject & Request Revision'}</h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{review.review_code} — {review.task_title || review.subtask_title}</p>
            </div>
          </div>
          <button onClick={onClose} className="icon-btn" style={{ color: 'var(--text-secondary)' }}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {showChecklistWarning && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 8, background: uncheckedRequired > 0 ? 'rgba(239,68,68,0.06)' : 'rgba(245,158,11,0.07)', border: `1px solid ${uncheckedRequired > 0 ? 'rgba(239,68,68,0.25)' : 'rgba(245,158,11,0.3)'}` }}>
              <AlertTriangle size={16} style={{ color: uncheckedRequired > 0 ? '#ef4444' : '#f59e0b', flexShrink: 0, marginTop: 1 }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: uncheckedRequired > 0 ? '#ef4444' : '#d97706' }}>
                  {uncheckedRequired > 0 ? `${uncheckedRequired} required checklist item${uncheckedRequired > 1 ? 's' : ''} not completed` : `${uncheckedCount} checklist item${uncheckedCount > 1 ? 's' : ''} not checked`}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>You can still approve, but consider reviewing the checklist first.</div>
              </div>
            </div>
          )}
          {!isApprove ? (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Rejection Reason <span style={{ color: '#ef4444' }}>*</span></label>
              <textarea className="form-control" rows={4} required value={rejectionReason} onChange={e => setRejectionReason(e.target.value)} placeholder="Explain what needs to be fixed..." style={{ resize: 'vertical' }} />
              <span className="form-help" style={{ marginTop: 6, display: 'block' }}>This will be shown to the assignee to guide their revision.</span>
            </div>
          ) : (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Review Notes (Optional)</label>
              <textarea className="form-control" rows={4} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Add any final comments..." style={{ resize: 'vertical' }} />
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting || (!isApprove && !rejectionReason.trim())} style={{ background: isApprove ? '#10b981' : '#ef4444', borderColor: isApprove ? '#10b981' : '#ef4444' }}>
              {isSubmitting ? 'Processing...' : (isApprove ? 'Approve Work' : 'Reject & Return')}
            </button>
          </div>
        </form>
      </div>
      <style>{`@keyframes modalSlideUp { from { opacity: 0; transform: translateY(15px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }`}</style>
    </div>
  );
};
