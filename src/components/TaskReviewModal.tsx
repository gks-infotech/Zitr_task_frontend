import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { X, CheckCircle, XCircle, AlertCircle, ClipboardList } from 'lucide-react';

interface TaskReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskId: string;
}

export const TaskReviewModal: React.FC<TaskReviewModalProps> = ({ isOpen, onClose, taskId }) => {
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState<'approved' | 'revision_needed' | 'rejected' | ''>('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: async () => {
      const res = await api.get(`/tasks/v1/tasks-retrieve-update-destroy/${taskId}/`);
      return res.data;
    },
    enabled: isOpen && !!taskId,
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcome) {
      toast.error('Please select a review outcome');
      return;
    }
    if ((outcome === 'revision_needed' || outcome === 'rejected') && !reviewNotes) {
      toast.error('Review notes are mandatory for this outcome');
      return;
    }

    setSubmitting(true);
    try {
      let newStatus = 'under_review';
      if (outcome === 'approved') newStatus = 'completed';
      if (outcome === 'revision_needed') newStatus = 'revision_needed';
      if (outcome === 'rejected') newStatus = 'cancelled';

      await api.patch(`/tasks/v1/tasks-retrieve-update-destroy/${taskId}/`, {
        status: newStatus,
        revision_notes: reviewNotes,
      });

      toast.success('Task review submitted successfully');
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  const getOutcomeStyle = (type: string) => {
    if (outcome === type) {
      if (type === 'approved') return { borderColor: '#10b981', background: '#ecfdf5', color: '#047857' };
      if (type === 'revision_needed') return { borderColor: '#f59e0b', background: '#fffbeb', color: '#b45309' };
      if (type === 'rejected') return { borderColor: '#ef4444', background: '#fef2f2', color: '#b91c1c' };
    }
    return { borderColor: '#e2e8f0', background: '#f8fafc', color: '#64748b' };
  };

  return (
    <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div style={{ background: 'var(--color-surface)', borderRadius: '16px', width: '100%', maxWidth: '600px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        
        <div style={{ padding: '24px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#0f172a' }}>Review Task</h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#64748b' }}>Provide feedback and approve or reject the task.</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '8px', color: '#94a3b8' }}>
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: '24px', flex: 1, overflowY: 'auto', background: '#f8fafc' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '40px' }}>Loading task details...</div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              
              <div style={{ background: 'var(--color-surface)', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', color: '#334155' }}>Task Description</h3>
                <p style={{ margin: 0, fontSize: '14px', color: '#64748b' }}>{task?.description || 'No description provided.'}</p>
              </div>

              {task?.checklists && task.checklists.length > 0 && (
                <div style={{ background: 'var(--color-surface)', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ClipboardList size={18} /> Checklists
                  </h3>
                  {task.checklists.map((checklist: any) => (
                    <div key={checklist.id} style={{ marginBottom: '16px' }}>
                      <div style={{ fontWeight: 500, fontSize: '14px', marginBottom: '8px' }}>{checklist.name}</div>
                      {checklist.items?.map((item: any) => (
                        <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0' }}>
                          <input type="checkbox" checked={item.is_completed} readOnly disabled style={{ width: '16px', height: '16px' }} />
                          <span style={{ fontSize: '14px', color: item.is_completed ? '#94a3b8' : '#334155', textDecoration: item.is_completed ? 'line-through' : 'none' }}>
                            {item.content}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '16px', color: '#334155' }}>Review Outcome</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setOutcome('approved')}
                    style={{ padding: '16px', borderRadius: '12px', border: '2px solid', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', cursor: 'pointer', transition: 'all 0.2s', ...getOutcomeStyle('approved') }}
                  >
                    <CheckCircle size={24} />
                    <span style={{ fontWeight: 600, fontSize: '14px' }}>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutcome('revision_needed')}
                    style={{ padding: '16px', borderRadius: '12px', border: '2px solid', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', cursor: 'pointer', transition: 'all 0.2s', ...getOutcomeStyle('revision_needed') }}
                  >
                    <AlertCircle size={24} />
                    <span style={{ fontWeight: 600, fontSize: '14px' }}>Needs Revision</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutcome('rejected')}
                    style={{ padding: '16px', borderRadius: '12px', border: '2px solid', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', cursor: 'pointer', transition: 'all 0.2s', ...getOutcomeStyle('rejected') }}
                  >
                    <XCircle size={24} />
                    <span style={{ fontWeight: 600, fontSize: '14px' }}>Reject</span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '14px', fontWeight: 500, color: '#334155' }}>
                  Review Notes {(outcome === 'revision_needed' || outcome === 'rejected') && <span style={{ color: '#ef4444' }}>*</span>}
                </label>
                <textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Enter your feedback or notes here..."
                  style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #e2e8f0', minHeight: '100px', resize: 'vertical', outline: 'none', fontFamily: 'inherit', fontSize: '14px' }}
                  required={outcome === 'revision_needed' || outcome === 'rejected'}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px', borderTop: '1px solid #e2e8f0', paddingTop: '24px' }}>
                <button type="button" onClick={onClose} style={{ padding: '10px 24px', borderRadius: '10px', fontSize: '14px', fontWeight: 600, color: '#64748b', background: 'var(--color-surface)', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting || !outcome} style={{ padding: '10px 24px', borderRadius: '10px', fontSize: '14px', fontWeight: 600, color: '#fff', background: '#04A983', border: 'none', cursor: (submitting || !outcome) ? 'not-allowed' : 'pointer', opacity: (submitting || !outcome) ? 0.7 : 1 }}>
                  {submitting ? 'Submitting...' : 'Submit Review'}
                </button>
              </div>

            </form>
          )}
        </div>
      </div>
    </div>
  );
};
