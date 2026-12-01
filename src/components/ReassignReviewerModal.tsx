import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { X, UserCheck, Search } from 'lucide-react';
import type { Review } from '../pages/ReviewsPage';
import { useUsersQuery } from '../hooks/useUsersQuery';

interface Props {
  review: Review;
  onClose: () => void;
  onSuccess: () => void;
}

export const ReassignReviewerModal: React.FC<Props> = ({ review, onClose, onSuccess }) => {
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [search, setSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { users, isLoading } = useUsersQuery({ activeOnly: true });

  const mutation = useMutation({
    mutationFn: async (reviewerId: string) => {
      const action = review.reviewer ? 'reassign' : 'assign';
      return api.post(`/reviews/v1/review-${action}/${review.id}/`, { reviewer_id: reviewerId });
    },
    onSuccess: () => {
      toast.success(review.reviewer ? 'Reviewer reassigned' : 'Reviewer assigned');
      onSuccess();
      onClose();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Failed to assign reviewer');
    },
    onSettled: () => setIsSubmitting(false),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) {
      toast.error('Please select a reviewer');
      return;
    }
    setIsSubmitting(true);
    mutation.mutate(selectedUser);
  };

  const filteredUsers = users
    .filter((u: any) => u.is_active && u.id !== review.reviewer)
    .filter((u: any) => u.full_name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()));

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20
    }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(2px)' }} onClick={onClose} />
      
      <div style={{
        position: 'relative', width: '100%', maxWidth: 440,
        background: 'var(--card-bg)', borderRadius: 12,
        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
        animation: 'modalSlideUp 0.2s ease-out'
      }}>
        {/* Header */}
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(99,102,241,0.1)', color: '#6366f1'
            }}>
              <UserCheck size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                {review.reviewer ? 'Reassign Reviewer' : 'Assign Reviewer'}
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                {review.review_code}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="icon-btn" style={{ color: 'var(--text-secondary)' }}>
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ padding: 24 }}>
          
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>Current Reviewer:</div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{review.reviewer_name || 'Unassigned'}</div>
          </div>

          <div className="form-group" style={{ marginBottom: 20 }}>
            <label className="form-label">Select New Reviewer</label>
            
            <div style={{ 
              display: 'flex', alignItems: 'center', gap: 8, 
              background: 'var(--card-bg)', border: '1px solid var(--border-color)', 
              borderRadius: 8, padding: '0 12px', marginBottom: 12 
            }}>
              <Search size={15} style={{ color: 'var(--text-secondary)' }} />
              <input 
                type="text" 
                placeholder="Search" 
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ 
                  flex: 1, border: 'none', background: 'transparent', 
                  padding: '9px 0', fontSize: 13, outline: 'none' 
                }}
              />
            </div>

            <div style={{ 
              border: '1px solid var(--border-color)', borderRadius: 8, 
              maxHeight: 220, overflowY: 'auto' 
            }}>
              {isLoading ? (
                <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>Loading...</div>
              ) : filteredUsers.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>No active users found.</div>
              ) : (
                filteredUsers.map((u: any) => (
                  <div 
                    key={u.id}
                    onClick={() => setSelectedUser(u.id)}
                    style={{ 
                      padding: '10px 14px', borderBottom: '1px solid var(--border-color)',
                      display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer',
                      background: selectedUser === u.id ? 'rgba(99,102,241,0.08)' : 'transparent',
                      transition: 'background 0.15s'
                    }}
                  >
                    <div style={{ 
                      width: 28, height: 28, borderRadius: '50%', 
                      background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', 
                      color: '#fff', fontSize: 11, fontWeight: 700, 
                      display: 'flex', alignItems: 'center', justifyContent: 'center' 
                    }}>
                      {u.initials}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 500 }}>{u.full_name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{u.email}</div>
                    </div>
                    <div style={{ marginLeft: 'auto' }}>
                      <div style={{ 
                        width: 18, height: 18, borderRadius: '50%', 
                        border: `2px solid ${selectedUser === u.id ? '#6366f1' : 'var(--border-color)'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}>
                        {selectedUser === u.id && <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#6366f1' }} />}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Footer */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={isSubmitting || !selectedUser}
            >
              {isSubmitting ? 'Assigning...' : 'Assign Reviewer'}
            </button>
          </div>
        </form>
      </div>

      <style>{`
        @keyframes modalSlideUp {
          from { opacity: 0; transform: translateY(15px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
    </div>
  );
};
