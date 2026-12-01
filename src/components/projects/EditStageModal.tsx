import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Save, Layers } from 'lucide-react';
import { api } from '../../lib/api';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { useUsersQuery } from '../../hooks/useUsersQuery';
import { ConfirmDialog } from '../ConfirmDialog';
import { getActualDateConfirmInfo } from '../../utils/actualDateConfirm';

interface EditStageModalProps {
  isOpen: boolean;
  onClose: () => void;
  stageId: string;
  stageData: any;
  project?: any;
}

// ── InputField defined OUTSIDE the modal component so React never re-creates
// the element type on re-render (which would unmount/remount the input and
// clear whatever the user was typing).
interface InputFieldProps {
  label: string;
  name: string;
  value: any;
  type?: string;
  required?: boolean;
  isReadOnly?: boolean;
  isSelect?: boolean;
  placeholder?: string;
  errors?: Record<string, any>;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}

const InputField: React.FC<InputFieldProps> = ({
  label, name, value, type = 'text', required = false,
  isReadOnly = false, isSelect = false, placeholder = ' ',
  errors = {}, onChange, children, style: customStyle,
}) => {
  const hasValue = value !== '' && value !== null && value !== undefined;
  const shouldFloat = hasValue || type === 'date' || isSelect;

  const baseStyle: React.CSSProperties = {
    width: '100%', padding: '12px 16px', fontSize: '14px',
    border: `1px solid ${errors[name] ? '#ef4444' : '#e2e8f0'}`, borderRadius: '12px',
    outline: 'none', transition: 'all 0.2s',
    background: '#f8fafc', color: '#0f172a',
    cursor: isReadOnly ? 'default' : 'auto',
    boxSizing: 'border-box',
    ...customStyle,
  };

  const onFocus = (e: React.FocusEvent<any>) => {
    if (!isReadOnly) {
      e.target.style.background = '#fff';
      e.target.style.borderColor = '#04A983';
      e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
    }
  };
  const onBlur = (e: React.FocusEvent<any>) => {
    if (!isReadOnly) {
      e.target.style.background = '#f8fafc';
      e.target.style.borderColor = '#e2e8f0';
      e.target.style.boxShadow = 'none';
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      {isSelect ? (
        <select name={name} value={value} onChange={onChange} disabled={isReadOnly}
          style={baseStyle} onFocus={onFocus} onBlur={onBlur}>
          {children}
        </select>
      ) : type === 'textarea' ? (
        <textarea name={name} value={value} onChange={onChange} placeholder={placeholder}
          readOnly={isReadOnly}
          style={{ ...baseStyle, minHeight: '80px', resize: 'vertical' }}
          onFocus={onFocus} onBlur={onBlur} />
      ) : (
        <input type={type} name={name} value={value} onChange={onChange}
          placeholder={placeholder} readOnly={isReadOnly}
          style={baseStyle} onFocus={onFocus} onBlur={onBlur} />
      )}
      <label style={{
        position: 'absolute', left: '16px', top: '12px',
        fontSize: '14px', color: errors[name] ? '#ef4444' : '#64748b', pointerEvents: 'none',
        transition: 'all 0.2s', transformOrigin: 'left top', whiteSpace: 'nowrap',
        ...(shouldFloat ? { transform: 'translateY(-20px) scale(0.85)', color: errors[name] ? '#ef4444' : '#0f172a', background: '#fff', padding: '0 4px', zIndex: 1 } : {}),
      }}>
        {label} {required && <span style={{ color: '#ef4444' }}>*</span>}
      </label>
      {errors[name] && typeof errors[name] === 'string' && (
        <div style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
          {errors[name]}
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────

export const EditStageModal: React.FC<EditStageModalProps> = ({
  isOpen, onClose, stageId, stageData, project,
}) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Permission: Admin, Manager, or the user who owns this stage can edit notes
  const canEditNotes =
    user?.role === 'admin' ||
    user?.role === 'manager' ||
    (stageData?.owner && String(stageData.owner) === String(user?.id));

  const { users } = useUsersQuery({ enabled: isOpen });

  const { data: statusReasonsData } = useQuery({
    queryKey: ['status-reasons'],
    queryFn: async () => {
      const res = await api.get('/product-types/v1/status-reasons-list/');
      return res.data;
    },
    enabled: isOpen,
  });
  const statusReasons = Array.isArray(statusReasonsData) ? statusReasonsData : (statusReasonsData?.results || []);

  const [formData, setFormData] = useState({
    owner: '',
    planned_start_date: '',
    planned_end_date: '',
    actual_start_date: '',
    actual_end_date: '',
    on_hold_reason: '',
    on_hold_reason_text: '',
    invoice_status: 'not_invoiced',
    client_approval_status: '',
    completion_notes: '',
  });

  const [errors, setErrors] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');

  // Track whether we've seeded the form from stageData for this open session
  const seededRef = useRef(false);

  useEffect(() => {
    if (stageData && isOpen && !seededRef.current) {
      const projStart = stageData.project_planned_start_date || stageData.project?.planned_start_date || project?.planned_start_date;
      const projEnd = stageData.project_planned_end_date || stageData.project?.planned_end_date || project?.planned_end_date;

      setFormData({
        owner: stageData.owner || '',
        planned_start_date: stageData.planned_start_date ? String(stageData.planned_start_date).substring(0, 10) : (projStart ? String(projStart).substring(0, 10) : ''),
        planned_end_date: stageData.planned_end_date ? String(stageData.planned_end_date).substring(0, 10) : (projEnd ? String(projEnd).substring(0, 10) : ''),
        actual_start_date: stageData.actual_start_date ? String(stageData.actual_start_date).substring(0, 10) : '',
        actual_end_date: stageData.actual_end_date ? String(stageData.actual_end_date).substring(0, 10) : '',
        on_hold_reason: stageData.on_hold_reason || '',
        on_hold_reason_text: stageData.on_hold_reason_text || '',
        invoice_status: stageData.invoice_status || 'not_invoiced',
        client_approval_status: stageData.client_approval_status || '',
        completion_notes: stageData.completion_notes || '',
      });
      setErrors({});
      setConfirmOpen(false);
      seededRef.current = true;
    }
    if (!isOpen) {
      seededRef.current = false;
      setConfirmOpen(false);
    }
  }, [stageData, isOpen, project]);

  // ── Real-time date validation ──────────────────────────────────────────────
  const validateDates = useCallback(
    (data: typeof formData) => {
      const newErrors: Record<string, string> = {};

      const projStart = stageData?.project_planned_start_date || stageData?.project?.planned_start_date || project?.planned_start_date;
      const projEnd   = stageData?.project_planned_end_date   || stageData?.project?.planned_end_date   || project?.planned_end_date;

      if (data.planned_start_date && data.planned_end_date) {
        if (new Date(data.planned_end_date) < new Date(data.planned_start_date)) {
          newErrors.planned_end_date = 'Stage End Date cannot be earlier than Start Date.';
        }
      }

      if (data.actual_start_date && data.actual_end_date) {
        if (new Date(data.actual_end_date) < new Date(data.actual_start_date)) {
          newErrors.actual_end_date = 'Actual End Date cannot be earlier than Actual Start Date.';
        }
      }

      if (projStart && data.planned_start_date &&
          String(data.planned_start_date).substring(0, 10) < String(projStart).substring(0, 10)) {
        newErrors.planned_start_date = `Stage start date cannot be earlier than project start date (${String(projStart).substring(0, 10)})`;
      }

      if (projEnd && data.planned_end_date &&
          String(data.planned_end_date).substring(0, 10) > String(projEnd).substring(0, 10)) {
        newErrors.planned_end_date = `Stage end date cannot be later than project end date (${String(projEnd).substring(0, 10)})`;
      }

      return newErrors;
    },
    [stageData, project],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const { name, value } = e.target;
      setFormData(prev => {
        const updated = { ...prev, [name]: value };

        // Run date validation in real-time whenever a date field changes
        if (
          name === 'planned_start_date'
          || name === 'planned_end_date'
          || name === 'actual_start_date'
          || name === 'actual_end_date'
        ) {
          const dateErrors = validateDates(updated);
          setErrors(prevErr => ({
            ...prevErr,
            planned_start_date: dateErrors.planned_start_date ?? '',
            planned_end_date: dateErrors.planned_end_date ?? '',
            actual_start_date: dateErrors.actual_start_date ?? '',
            actual_end_date: dateErrors.actual_end_date ?? '',
          }));
        } else {
          setErrors(prevErr => ({ ...prevErr, [name]: '' }));
        }

        return updated;
      });
    },
    [validateDates],
  );

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const payload = { ...data };
      if (payload.client_approval_status === 'approved' && stageData.client_approval_status !== 'approved') {
        payload.client_approval_date = new Date().toISOString();
      }
      if (!payload.owner) payload.owner = null;
      if (!payload.on_hold_reason) payload.on_hold_reason = null;

      const res = await api.patch(
        `/projects/v1/stage-instances-retrieve-update-destroy/${stageId}/`,
        payload,
      );
      if (res.data && (res.data.status === 'failed' || res.data.status_code >= 400)) {
        throw new Error(res.data.message || res.data.error || 'Failed to update stage');
      }
      return res.data;
    },
    onSuccess: () => {
      // Invalidate query keys so UI refreshes immediately
      queryClient.invalidateQueries({ queryKey: ['stage'] });
      queryClient.invalidateQueries({ queryKey: ['stage-instance'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['project'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['project_tasks'] });
      queryClient.invalidateQueries({ queryKey: ['project_stage_tasks'] });
      toast.success('Stage updated successfully');
      onClose();
    },
    onError: (err: any) => {
      const data = err?.response?.data;
      let msg = err?.message || 'Failed to update stage';
      if (data) {
        if (typeof data === 'string') msg = data;
        else if (data.message) msg = data.message;
        else if (data.detail) msg = data.detail;
        else if (data.planned_start_date) msg = Array.isArray(data.planned_start_date) ? data.planned_start_date[0] : data.planned_start_date;
        else if (data.planned_end_date) msg = Array.isArray(data.planned_end_date) ? data.planned_end_date[0] : data.planned_end_date;
        else {
          const firstKey = Object.keys(data)[0];
          msg = Array.isArray(data[firstKey]) ? data[firstKey][0] : String(data[firstKey]);
        }
      }
      toast.error(String(msg));
    },
  });

  const persistSave = async () => {
    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        actual_start_date: formData.actual_start_date || null,
        actual_end_date: formData.actual_end_date || null,
      };
      await mutation.mutateAsync(payload);
      setConfirmOpen(false);
    } catch {
      setConfirmOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    // Required field checks
    if (!formData.planned_start_date) newErrors.planned_start_date = 'Planned Start Date is required';
    if (!formData.planned_end_date)   newErrors.planned_end_date   = 'Planned End Date is required';

    // Reuse the same validation logic used in real-time
    const dateErrors = validateDates(formData);
    Object.assign(newErrors, dateErrors);

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast.error(Object.values(newErrors)[0]);
      return;
    }

    const confirmInfo = getActualDateConfirmInfo({
      plannedStart: formData.planned_start_date,
      plannedEnd: formData.planned_end_date,
      originalActualStart: stageData?.actual_start_date,
      originalActualEnd: stageData?.actual_end_date,
      nextActualStart: formData.actual_start_date,
      nextActualEnd: formData.actual_end_date,
    });
    if (confirmInfo.needsConfirm) {
      setConfirmMessage(confirmInfo.message);
      setConfirmOpen(true);
      return;
    }

    await persistSave();
  };

  if (!isOpen || !stageData) return null;

  const totalTasks = (stageData.tasks?.length || 0) + (stageData.predefined_tasks?.length || 0);
  const completedTasks = stageData.task_summary?.completed || 0;

  let daysVariance = 0;
  const varianceActualEnd = formData.actual_end_date || stageData.actual_end_date;
  const variancePlannedEnd = formData.planned_end_date || stageData.planned_end_date;
  if (varianceActualEnd && variancePlannedEnd) {
    const actual = new Date(varianceActualEnd).getTime();
    const planned = new Date(variancePlannedEnd).getTime();
    daysVariance = Math.round((actual - planned) / (1000 * 3600 * 24));
  }

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(15, 23, 42, 0.4)', zIndex: 1100, backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div style={{
        background: 'var(--color-surface)', width: '100%', maxWidth: 850, maxHeight: '90vh',
        borderRadius: '24px', display: 'flex', flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{ padding: '24px 32px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', background: 'var(--color-surface)' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '12px', background: '#04A983',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
              boxShadow: '0 4px 6px -1px rgba(4, 169, 131, 0.2)',
            }}>
              <Layers size={24} />
            </div>
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: 600, color: '#0f172a', margin: 0, marginBottom: '4px' }}>
                {stageData?.name || 'Edit Stage'}
              </h2>
              <div style={{ fontSize: '13px', color: '#64748b' }}>
                Update the details of this workflow stage.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: '8px',
              color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: '8px', transition: 'all 0.2s',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94a3b8'; }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="hide-scrollbar" style={{ padding: '32px', overflowY: 'auto', flex: 1, backgroundColor: '#f8fafc' }}>
          <form id="edit-stage-form" onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

            <div style={{ background: 'var(--color-surface)', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '24px' }}>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <InputField label="Stage Name" name="name" value={stageData.name || ''} isReadOnly onChange={handleChange} />
                <InputField label="Stage Sequence" name="order" value={stageData.order || 0} isReadOnly onChange={handleChange} />
                <InputField label="Stage Status" name="status" value={String(stageData.status || '').replace('_', ' ')} isReadOnly style={{ textTransform: 'capitalize' }} onChange={handleChange} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <InputField label="Stage Owner (Optional)" name="owner" value={formData.owner} isSelect errors={errors} onChange={handleChange}>
                  <option value="">Unassigned</option>
                  {users?.map((u: any) => (
                    <option key={u.id} value={u.id}>{u.full_name}</option>
                  ))}
                </InputField>
                <InputField label="Planned Start Date" name="planned_start_date" type="date" value={formData.planned_start_date} required errors={errors} onChange={handleChange} />
                <InputField label="Planned End Date" name="planned_end_date" type="date" value={formData.planned_end_date} required errors={errors} onChange={handleChange} />
              </div>

              {stageData.status === 'on_hold' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '16px' }}>
                  <InputField label="On Hold Reason" name="on_hold_reason" value={formData.on_hold_reason} isSelect errors={errors} onChange={handleChange}>
                    <option value="">Select Reason...</option>
                    {statusReasons?.map((r: any) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </InputField>
                  <InputField label="Reason Text" name="on_hold_reason_text" value={formData.on_hold_reason_text} errors={errors} onChange={handleChange} />
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <InputField label="Invoice Status" name="invoice_status" value={formData.invoice_status} isSelect errors={errors} onChange={handleChange}>
                  <option value="not_invoiced">Not Invoiced</option>
                  <option value="invoice_sent">Invoice Sent</option>
                  <option value="payment_received">Payment Received</option>
                </InputField>
                <InputField label="Client Approval" name="client_approval_status" value={formData.client_approval_status} isSelect errors={errors} onChange={handleChange}>
                  <option value="">No Approval Required</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </InputField>
              </div>

              {/* Completion Notes — editable for Admin, Manager, or stage owner */}
              <div>
                <InputField
                  label="Completion Notes"
                  name="completion_notes"
                  type="textarea"
                  value={formData.completion_notes}
                  isReadOnly={!canEditNotes}
                  errors={errors}
                  onChange={handleChange}
                />
                {!canEditNotes && (
                  <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: 6, marginLeft: 4 }}>
                    Only Admins, Managers, or the assigned stage owner can add completion notes.
                  </p>
                )}
              </div>
            </div>

            {/* Read-only stats panel */}
            <div style={{ background: 'var(--color-surface)', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <InputField label="Completion Percentage" name="completion" value={`${stageData.completion_percentage || 0}%`} isReadOnly onChange={handleChange} />
                <InputField label="Total Tasks" name="total_tasks" value={totalTasks} isReadOnly onChange={handleChange} />
                <InputField label="Completed Tasks" name="completed_tasks" value={completedTasks} isReadOnly onChange={handleChange} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <InputField
                  label="Actual Start Date"
                  name="actual_start_date"
                  type="date"
                  value={formData.actual_start_date}
                  errors={errors}
                  onChange={handleChange}
                />
                <InputField
                  label="Actual End Date"
                  name="actual_end_date"
                  type="date"
                  value={formData.actual_end_date}
                  errors={errors}
                  onChange={handleChange}
                />
                <InputField label="Days Variance" name="days_variance" value={daysVariance > 0 ? `+${daysVariance} days` : `${daysVariance} days`} isReadOnly onChange={handleChange} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <InputField label="Client Approval Date" name="client_approval_date" value={stageData.client_approval_date ? new Date(stageData.client_approval_date).toLocaleDateString() : '-'} isReadOnly onChange={handleChange} />
                <InputField label="Completed By" name="completed_by" value={stageData.completed_by_name || '-'} isReadOnly onChange={handleChange} />
                <InputField label="Completed Date" name="completed_date" value={stageData.completed_date ? new Date(stageData.completed_date).toLocaleDateString() : '-'} isReadOnly onChange={handleChange} />
              </div>
            </div>

          </form>
        </div>

        <div style={{ padding: '24px 32px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: '12px', background: 'var(--color-surface)' }}>
          <button type="button" onClick={onClose} style={{ padding: '10px 20px', borderRadius: '8px', border: '1px solid #e2e8f0', background: 'var(--color-surface)', color: '#64748b', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}>
            Cancel
          </button>
          <button type="submit" form="edit-stage-form" disabled={isSubmitting} style={{ padding: '10px 24px', borderRadius: '8px', border: 'none', background: '#04A983', color: '#fff', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}>
            <Save size={18} />
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>

      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        title="Planned date has passed"
        message={confirmMessage}
        confirmText="Confirm / Update"
        cancelText="Cancel"
        onCancel={() => { if (!isSubmitting) setConfirmOpen(false); }}
        onConfirm={persistSave}
      />
    </div>
  );
};
