import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';

interface StatusReasonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  reasonType: string;
  editData?: any;
}

export const StatusReasonModal: React.FC<StatusReasonModalProps> = ({ isOpen, onClose, onSuccess, reasonType, editData }) => {
  const [formData, setFormData] = useState({
    label: '',
    requires_free_text: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (editData) {
        setFormData({
          label: editData.label || '',
          requires_free_text: editData.requires_free_text || false,
        });
      } else {
        setFormData({
          label: '',
          requires_free_text: false,
        });
      }
    }
  }, [isOpen, editData]);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ 
      ...prev, 
      [name]: type === 'checkbox' ? checked : value 
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.label.trim()) {
      toast.error('Label is required');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editData) {
        await api.patch(`/product-types/v1/status-reasons-retrieve-update-destroy/${editData.id}/`, formData);
        toast.success('Reason updated successfully');
      } else {
        await api.post('/product-types/v1/status-reasons-list/', {
          ...formData,
          reason_type: reasonType
        });
        toast.success('Reason added successfully');
      }
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.response?.data?.label?.[0] || 'Failed to save reason');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-sm">
        <div className="modal-header">
          <h2>{editData ? 'Edit Reason' : 'Add Reason'}</h2>
          <button className="icon-btn" onClick={onClose} disabled={isSubmitting}>
            <X size={20} />
          </button>
        </div>
        <div className="modal-body">
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            
            <div className="form-group">
              <label className="form-label required">Label</label>
              <input 
                type="text" 
                className="form-control" 
                name="label" 
                value={formData.label} 
                onChange={handleChange} 
                placeholder="e.g., Waiting on Client" 
                required 
                autoFocus
              />
            </div>

            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  name="requires_free_text" 
                  checked={formData.requires_free_text} 
                  onChange={handleChange} 
                />
                Requires Free Text (e.g., for "Other")
              </label>
              <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                If checked, users will be prompted to enter additional details when they select this reason.
              </p>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={isSubmitting || !formData.label.trim()}>
                {isSubmitting ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
