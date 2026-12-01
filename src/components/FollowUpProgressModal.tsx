import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { X, Activity } from 'lucide-react';
import { FloatingInput } from './TaskModal';
import { validateHoursNonNegative } from '../utils/hoursInput';

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const NON_PROGRESS_STATUSES = new Set(['cancelled']);

interface FollowUpProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  followUp: any;
}

export const FollowUpProgressModal: React.FC<FollowUpProgressModalProps> = ({ isOpen, onClose, onSuccess, followUp }) => {
  const [formData, setFormData] = useState({
    status: 'pending',
    completion_percentage: 0,
    hours_spent: '',
    notes: '',
    cancellation_reason: '',
    completion_notes: '',
  });
  /** Locked floor for forward-only progress — set when the modal opens */
  const [currentProgress, setCurrentProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && followUp) {
      const pct = Math.max(0, Math.min(100, parseFloat(String(followUp.completion_percentage ?? '0')) || 0));
      setCurrentProgress(pct);
      // Preserve the follow-up's current status as the dropdown default
      const currentStatus = STATUS_OPTIONS.some((o) => o.value === followUp.status)
        ? followUp.status
        : (pct >= 100 ? 'completed' : pct > 0 ? 'in_progress' : 'pending');
      setFormData({
        status: currentStatus,
        completion_percentage: pct,
        hours_spent: '',
        notes: '',
        cancellation_reason: followUp.cancellation_reason || '',
        completion_notes: followUp.completion_notes || '',
      });
    }
  }, [isOpen, followUp]);

  if (!isOpen || !followUp) return null;

  const isTerminal = followUp.status === 'completed' || followUp.status === 'cancelled';
  const isCancelled = formData.status === 'cancelled';
  const isCompleted = formData.status === 'completed';
  const hasConditionalField = isCancelled || isCompleted;
  const hasProjectContext = followUp.linked_object_type && followUp.linked_object_type !== 'none';
  const progressChanged = formData.completion_percentage !== currentProgress;
  const hoursRequired = !isTerminal && (!NON_PROGRESS_STATUSES.has(formData.status) || progressChanged);

  /** Pending is disabled once progress exists — forward-only rule */
  const statusOptions = STATUS_OPTIONS.map((opt) => (
    opt.value === 'pending' && currentProgress > 0
      ? { ...opt, disabled: true }
      : opt
  ));

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;

    if (name === 'status') {
      // Forward-only: cannot pick Pending once progress exists
      if (value === 'pending' && currentProgress > 0) {
        toast.error('Progress cannot be decreased.');
        return;
      }
    }

    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'status') {
        if (value === 'completed') {
          next.completion_percentage = 100;
        } else if (value === 'cancelled') {
          next.completion_percentage = currentProgress;
          next.hours_spent = '';
        } else if (value === 'pending') {
          // Only reachable when currentProgress === 0
          next.completion_percentage = 0;
        } else if (value === 'in_progress') {
          // Never drop below the saved floor; stay in 1–99 for In Progress
          const floor = Math.max(currentProgress, 1);
          next.completion_percentage = Math.min(99, Math.max(prev.completion_percentage, floor));
        }
        if (value !== 'cancelled') next.cancellation_reason = '';
      }
      return next;
    });
  };

  const handleProgressChange = (raw: number) => {
    let val = isNaN(raw) ? currentProgress : raw;
    if (val > 100) val = 100;
    // Hard clamp: never allow dragging below the saved progress
    if (val < currentProgress) val = currentProgress;

    setFormData((prev) => {
      let newStatus = prev.status;
      if (prev.status === 'cancelled') {
        newStatus = 'cancelled';
      } else if (val === 100) {
        newStatus = 'completed';
      } else if (prev.status === 'completed' && val < 100) {
        newStatus = 'in_progress';
      } else if (val > 0 && prev.status === 'pending') {
        newStatus = 'in_progress';
      } else if (val === 0 && currentProgress === 0 && prev.status === 'in_progress') {
        newStatus = 'pending';
      }
      return { ...prev, completion_percentage: val, status: newStatus };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTerminal) {
      toast.error('This follow-up is already closed and cannot be updated.');
      return;
    }
    if (isCancelled && !formData.cancellation_reason.trim()) {
      toast.error('Reason for cancellation is required.');
      return;
    }
    // Forward-only progress guard
    if (!isCancelled && formData.completion_percentage < currentProgress) {
      toast.error('Progress cannot be decreased.');
      return;
    }
    const negHours = validateHoursNonNegative(formData.hours_spent);
    if (negHours) {
      toast.error(negHours);
      return;
    }
    if (hoursRequired && hasProjectContext) {
      const hoursVal = parseFloat(formData.hours_spent);
      if (!formData.hours_spent || isNaN(hoursVal) || hoursVal <= 0) {
        toast.error('Hours Worked Today is required when updating progress.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload: any = {
        status: formData.status,
        notes: formData.notes || undefined,
      };

      if (isCancelled) {
        payload.cancellation_reason = formData.cancellation_reason.trim();
      } else {
        payload.completion_percentage = formData.completion_percentage;
        if (isCompleted) {
          payload.completion_notes = formData.completion_notes || '';
        }
      }

      if (formData.hours_spent && parseFloat(formData.hours_spent) > 0) {
        payload.hours_spent = parseFloat(formData.hours_spent);
      }

      await api.post(`/follow-ups/v1/follow-up-save-progress/${followUp.id}/`, payload);
      toast.success('Progress saved successfully');
      onSuccess();
      onClose();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.detail || err?.response?.data?.code?.[0] || 'Failed to save progress';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
        background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px',
      }}
    >
      <div
        style={{
          background: 'var(--color-surface)', borderRadius: '16px', width: '100%',
          maxWidth: hasConditionalField ? '650px' : '520px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          overflow: 'hidden', display: 'flex', flexDirection: 'column',
          maxHeight: '90vh', position: 'relative', animation: 'slideUp 0.2s ease-out',
          transition: 'max-width 0.25s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — matches Task Update Progress */}
        <div style={{
          padding: '24px 32px 20px', borderBottom: '1px solid #f1f5f9',
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
        }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(4, 169, 131, 0.3)',
            }}>
              <Activity color="white" size={24} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#0f172a' }}>
                Update Progress
              </h2>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                Follow-up: <strong style={{ color: '#0f172a' }}>{followUp.title}</strong>
              </p>
            </div>
          </div>
          <button
            type="button" onClick={onClose} disabled={submitting}
            style={{
              background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '4px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.background = '#fee2e2'; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'none'; }}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px', display: 'flex', flexDirection: 'column', gap: 24 }}>
            {isTerminal ? (
              <div style={{ padding: 16, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 13, color: '#64748b' }}>
                This follow-up is already <strong>{followUp.status.replace(/_/g, ' ')}</strong> and cannot be updated further.
              </div>
            ) : (
              <>
                {/* Top row: Status (+ Hours when not cancelled) */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isCancelled ? '1fr' : '1fr 1fr',
                    gap: 24,
                    transition: 'grid-template-columns 0.25s ease',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                    <FloatingInput
                      name="status"
                      label="Status"
                      value={formData.status}
                      onChange={handleChange}
                      isSelect
                      options={statusOptions}
                      required
                    />

                    {!isCancelled && (
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label required" style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 8, display: 'block' }}>
                          Completion %
                        </label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', height: '35px' }}>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={Math.max(formData.completion_percentage, currentProgress)}
                            onChange={(e) => handleProgressChange(parseInt(e.target.value, 10))}
                            onInput={(e) => handleProgressChange(parseInt((e.target as HTMLInputElement).value, 10))}
                            style={{ flex: 1, accentColor: 'var(--primary-color, #04A983)' }}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.max(formData.completion_percentage, currentProgress)}
                          />
                          <span style={{ fontSize: '14px', fontWeight: 600, color: '#0F172A', minWidth: '40px' }}>
                            {Math.max(formData.completion_percentage, currentProgress)}%
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {!isCancelled && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                      <div style={{ position: 'relative' }}>
                        <FloatingInput
                          type="number"
                          name="hours_spent"
                          label="Hours Worked Today"
                          value={formData.hours_spent}
                          onChange={handleChange}
                          placeholder="e.g. 1.5"
                          required={hoursRequired && hasProjectContext}
                          min={0}
                          step="0.01"
                        />
                        {hoursRequired && hasProjectContext && (
                          <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: 8, fontSize: 12 }}>
                            This will automatically create a Time Log for this follow-up.
                          </small>
                        )}
                        {!hasProjectContext && (
                          <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: 8, fontSize: 12 }}>
                            Hours are optional for standalone follow-ups. Entering hours still creates a time log (no project).
                          </small>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Expanding conditional sections */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateRows: hasConditionalField ? '1fr' : '0fr',
                    transition: 'grid-template-rows 0.28s ease',
                  }}
                >
                  <div style={{ overflow: 'hidden', minHeight: 0 }}>
                    <div style={{
                      display: 'flex', flexDirection: 'column', gap: 16,
                      paddingTop: hasConditionalField ? 4 : 0,
                      opacity: hasConditionalField ? 1 : 0,
                      transition: 'opacity 0.22s ease, padding 0.22s ease',
                    }}>
                      {isCompleted && (
                        <FloatingInput
                          name="completion_notes"
                          label="Completion Notes"
                          value={formData.completion_notes}
                          onChange={handleChange}
                          asTextarea
                          placeholder="Optional notes about what was completed…"
                        />
                      )}
                      {isCancelled && (
                        <FloatingInput
                          name="cancellation_reason"
                          label="Reason for Cancellation"
                          value={formData.cancellation_reason}
                          onChange={handleChange}
                          asTextarea
                          required
                          placeholder="Why is this follow-up being cancelled?"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div style={{
            display: 'flex', gap: 12, justifyContent: 'flex-end',
            padding: '16px 32px', borderTop: '1px solid #f1f5f9',
          }}>
            <button
              type="button"
              className="btn"
              onClick={onClose}
              disabled={submitting}
              style={{
                padding: '10px 24px', fontWeight: 600, border: '1px solid #e2e8f0',
                background: 'transparent', borderRadius: '8px', color: '#64748b',
              }}
            >
              Cancel
            </button>
            {!isTerminal && (
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
                style={{ padding: '10px 24px', fontWeight: 600, borderRadius: '8px' }}
              >
                {submitting ? 'Saving…' : 'Save Progress'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
