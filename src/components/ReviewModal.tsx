import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { SuccessModal } from './SuccessModal';
import { SearchableSelect } from './common/SearchableSelect';
import { useUsersQuery } from '../hooks/useUsersQuery';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  projectId?: string;
}

export const ReviewModal: React.FC<ReviewModalProps> = ({ isOpen, onClose, onSuccess, projectId }) => {
  const [formData, setFormData] = useState({
    task: '',
    subtask: '',
    reviewer: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessData] = useState<{title: string, message: string} | null>(null);

  // Fetch tasks for the dropdown (filter by project if provided)
  const { data: tasksData } = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: async () => {
      const url = projectId
        ? `/tasks/v1/tasks-options/?project=${projectId}`
        : '/tasks/v1/tasks-options/';
      const res = await api.get(url);
      return res.data?.results || (Array.isArray(res.data) ? res.data : []);
    },
    enabled: isOpen,
  });

  const { users } = useUsersQuery({ enabled: isOpen });

  const resetForm = () => {
    setFormData({
      task: '',
      subtask: '',
      reviewer: '',
      notes: '',
    });
    setSuccessData(null);
  };

  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen]);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  if (successData) {
    return (
      <SuccessModal 
        isOpen={true} 
        onClose={() => {
          setSuccessData(null);
          onSuccess();
          onClose();
        }} 
        title={successData.title} 
        message={successData.message} 
      />
    );
  }

  const tasks = Array.isArray(tasksData) ? tasksData : (tasksData?.results || []);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.task && !formData.subtask) {
      toast.error('Please select a Task or Action to review');
      return;
    }
    if (!formData.reviewer) {
      toast.error('Reviewer is required');
      return;
    }
    setSubmitting(true);
    try {
      const payload: any = { ...formData };
      if (!payload.task) delete payload.task;
      if (!payload.subtask) delete payload.subtask;
      
      await api.post('/reviews/v1/reviews-list/', payload);
      setSuccessData({
        title: 'Review Requested',
        message: `Your review request has been submitted successfully.`
      });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.detail || err?.response?.data?.non_field_errors?.[0] || 'Failed to request review';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div 
      style={{
        position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
        background: 'rgba(0,0,0,0.5)', zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'center'
      }}
    >
      <div 
        style={{
          background: 'var(--color-surface)', width: 500, borderRadius: 12,
          padding: '24px', boxShadow: 'var(--shadow-lg)', position: 'relative',
          maxHeight: '90vh', overflowY: 'auto'
        }}
      >
        <button 
          type="button"
          onClick={handleClose}
          style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
        >
          <X size={20} />
        </button>
        <h2 style={{ margin: '0 0 16px', paddingRight: 24 }}>Request Review</h2>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          
          <div className="form-group">
            <label className="form-label required">Task</label>
            <SearchableSelect 
              className="form-control" 
              value={formData.task} 
              onChange={val => setFormData({ ...formData, task: val as string })}
              options={[
                { value: '', label: '-- Select a Task --' },
                ...tasks.map((t: any) => ({ value: t.id, label: `${t.task_code} - ${t.title}` }))
              ]}
            />
          </div>

          <div className="form-group">
            <label className="form-label required">Reviewer</label>
            <SearchableSelect 
              className="form-control" 
              value={formData.reviewer} 
              onChange={val => setFormData({ ...formData, reviewer: val as string })} 
              required
              options={[
                { value: '', label: '-- Select Reviewer --' },
                ...users.map((u: any) => ({ value: u.id, label: `${u.full_name} (${u.role})` }))
              ]}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Notes for Reviewer</label>
            <textarea 
              className="form-control" 
              rows={3} 
              value={formData.notes} 
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Provide context or specify what needs to be reviewed..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={handleClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
