import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { SearchableSelect } from '../common/SearchableSelect';
import { useUsersQuery } from '../../hooks/useUsersQuery';

interface PredefinedTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editData?: any;
  stageId: string;
}

export const PredefinedTaskModal: React.FC<PredefinedTaskModalProps> = ({ isOpen, onClose, onSuccess, editData, stageId }) => {
  const [name, setName] = useState('');
  const [estimatedHours, setEstimatedHours] = useState<string>('');
  const [priority, setPriority] = useState('medium');
  const [reviewerId, setReviewerId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { users } = useUsersQuery({ enabled: isOpen, activeOnly: true });

  useEffect(() => {
    if (isOpen) {
      if (editData) {
        setName(editData.name || '');
        setEstimatedHours(editData.estimated_hours ? String(editData.estimated_hours) : '');
        setPriority(editData.priority || 'medium');
        setReviewerId(editData.reviewer_id || editData.reviewer || '');
      } else {
        setName('');
        setEstimatedHours('');
        setPriority('medium');
        setReviewerId('');
      }
    }
  }, [isOpen, editData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Task Name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: any = {
        stage: stageId,
        name,
        priority,
      };
      
      if (estimatedHours) {
        payload.estimated_hours = parseFloat(estimatedHours);
      }
      
      if (reviewerId) {
        payload.reviewer = reviewerId;
      } else {
        payload.reviewer = null;
      }

      if (editData) {
        await api.patch(`/product-types/v1/predefined-tasks-retrieve-update-destroy/${editData.id}/`, payload);
        toast.success('Task updated successfully');
      } else {
        await api.post('/product-types/v1/predefined-tasks-list/', payload);
        toast.success('Task added successfully');
      }
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.response?.data?.name?.[0] || error.response?.data?.detail || 'Failed to save task');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-md">
        <div className="modal-header">
          <h2>{editData ? 'Edit Task' : 'Add Task'}</h2>
          <button className="icon-btn" onClick={onClose} disabled={isSubmitting}>
            <X size={20} />
          </button>
        </div>
        <div className="modal-body">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Task Name <span style={{ color: '#ef4444' }}>*</span></label>
              <input
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Review design documents"
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Estimated Hours</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  className="form-control"
                  value={estimatedHours}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v !== '' && Number(v) < 0) return;
                    setEstimatedHours(v);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') e.preventDefault();
                  }}
                  placeholder="e.g., 2.5"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Priority</label>
                <SearchableSelect
                  className="form-control"
                  value={priority}
                  onChange={(val) => setPriority(val as string)}
                  options={[
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                    { value: 'critical', label: 'Critical' }
                  ]}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Default Reviewer</label>
              <SearchableSelect
                className="form-control"
                value={reviewerId}
                onChange={(val) => setReviewerId(val as string)}
                options={[
                  { value: '', label: '-- No Default Reviewer --' },
                  ...users.map(u => ({ value: u.id, label: u.full_name }))
                ]}
              />
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={isSubmitting || !name.trim()}>
                {isSubmitting ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
