import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { X, UserCheck } from 'lucide-react';
import { useUsersQuery } from '../hooks/useUsersQuery';

interface FollowUp {
  id: string;
  follow_up_code: string;
  title: string;
  assignee: string;
  assignee_name: string;
}

interface Props {
  followUp: FollowUp;
  onClose: () => void;
  onSuccess: () => void;
}

export const ReassignFollowUpModal: React.FC<Props> = ({ followUp, onClose, onSuccess }) => {
  const [assigneeId, setAssigneeId] = useState('');

  const { users } = useUsersQuery({ activeOnly: true });
  const otherUsers = users.filter((u: any) => u.id !== followUp.assignee);

  const mutation = useMutation({
    mutationFn: () => api.post(`/follow-ups/v1/follow-up-reassign/${followUp.id}/`, { assignee_id: assigneeId }),
    onSuccess: () => {
      toast.success('Follow-up reassigned successfully');
      onSuccess();
      onClose();
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || 'Failed to reassign'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigneeId) { toast.error('Please select a user'); return; }
    mutation.mutate();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div style={{
        background: 'var(--card-bg)', width: '100%', maxWidth: 420,
        borderRadius: 14, boxShadow: 'var(--shadow-lg)',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '18px 20px', borderBottom: '1px solid var(--border-color)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserCheck size={18} style={{ color: '#6366f1' }} />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Reassign Follow-up</h2>
          </div>
          <button onClick={onClose} className="icon-btn"><X size={18} /></button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{
            padding: '10px 14px', borderRadius: 8,
            background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.15)',
            fontSize: 13,
          }}>
            <span style={{ color: 'var(--text-secondary)' }}>Reassigning: </span>
            <span style={{ fontWeight: 600 }}>{followUp.title}</span>
            <br />
            <span style={{ color: 'var(--text-secondary)' }}>Current assignee: </span>
            <span style={{ fontWeight: 600 }}>{followUp.assignee_name}</span>
          </div>

          <div className="form-group">
            <label className="form-label required">New Assignee</label>
            <select
              id="reassign-user"
              className="form-control"
              value={assigneeId}
              onChange={e => setAssigneeId(e.target.value)}
              required
            >
              <option value="">Select user…</option>
              {otherUsers.map((u: any) => (
                <option key={u.id} value={u.id}>{u.full_name}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={mutation.isPending}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={mutation.isPending || !assigneeId}>
              {mutation.isPending ? 'Reassigning…' : 'Reassign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
