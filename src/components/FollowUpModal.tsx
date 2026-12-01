import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { X, ChevronDown, Bell } from 'lucide-react';
import { SearchableSelect } from './common/SearchableSelect';
import { useUsersQuery } from '../hooks/useUsersQuery';

const FloatingInput = ({ 
  name, label, value, errorMsg, onChange, onSpecialChange, 
  type = "text", required = false, isSelect = false, isSearchableSelect = false, options = [], 
  asTextarea = false, placeholder = " ", maxLength, disabled = false
}: any) => {
  const [isFocused, setIsFocused] = useState(false);
  const hasError = !!errorMsg;

  const inputStyles = {
    width: '100%', padding: '12px 16px', fontSize: '14px',
    border: `1px solid ${hasError ? '#ef4444' : (isFocused ? '#04A983' : '#e2e8f0')}`, borderRadius: '12px',
    outline: 'none', transition: 'all 0.2s',
    background: '#fff', color: '#0f172a',
    fontFamily: 'inherit', resize: 'none' as const,
    boxShadow: isFocused ? (hasError ? '0 0 0 3px rgba(239, 68, 68, 0.1)' : '0 0 0 3px rgba(4, 169, 131, 0.1)') : 'none',
  };

  const shouldFloat = (value !== '' && value !== null && value !== undefined) || isFocused || type === 'date' || type === 'time';

  const labelStyles = {
    position: 'absolute' as const, left: '16px', top: '12px',
    fontSize: '14px', color: hasError ? '#ef4444' : (isFocused ? '#04A983' : '#64748b'), pointerEvents: 'none' as const,
    transition: 'all 0.2s', transformOrigin: 'left top',
    ...(shouldFloat ? { transform: 'translateY(-20px) scale(0.85)', color: hasError ? '#ef4444' : (isFocused ? '#04A983' : '#64748b'), background: '#fff', padding: '0 4px', zIndex: 1 } : {})
  };

  const handleFocus = () => setIsFocused(true);
  const handleBlur = () => setIsFocused(false);

  return (
    <div style={{ position: 'relative' }}>
      {isSearchableSelect ? (
        <SearchableSelect
          name={name}
          options={options}
          value={value}
          onChange={(val) => {
            const ev = { target: { name, value: val } };
            if (onSpecialChange) onSpecialChange(ev);
            else if (onChange) onChange(ev);
          }}
          onFocus={handleFocus}
          onBlur={handleBlur}
          disabled={disabled}
          required={required}
          placeholder={isFocused && !disabled ? placeholder : " "}
          style={{ ...inputStyles, padding: '10px 16px', minHeight: '45px' }}
        />
      ) : isSelect ? (
        <select 
          name={name} value={value} onChange={onSpecialChange || onChange}
          style={{...inputStyles, appearance: 'none', cursor: disabled ? 'not-allowed' : 'pointer'}} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled}
        >
          <option value="" disabled={!!required} hidden={!!required} style={{ color: '#94a3b8' }}>{required ? '' : '— None —'}</option>
          {options.map((opt: any) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ) : asTextarea ? (
        <textarea 
          name={name} value={value} onChange={onChange} rows={3} maxLength={maxLength} data-gramm="false"
          placeholder={isFocused && !disabled ? placeholder : " "} style={{...inputStyles, cursor: disabled ? 'not-allowed' : 'text'}} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled}
        />
      ) : (
        <input 
          type={type} name={name} value={value} onChange={onChange} maxLength={maxLength} data-gramm="false"
          placeholder={isFocused && !disabled ? placeholder : " "} style={{...inputStyles, cursor: disabled ? 'not-allowed' : 'text'}} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled}
        />
      )}
      <label style={labelStyles}>{label}{required && <span style={{ color: '#ef4444' }}> *</span>}</label>
      {isSelect && !isSearchableSelect && <ChevronDown size={16} color="#64748b" style={{ position: 'absolute', right: '16px', top: '14px', pointerEvents: 'none' }} />}
      {hasError && <span style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'block' }}>{errorMsg}</span>}
    </div>
  );
};

interface FollowUp {
  id: string;
  title: string;
  follow_up_code?: string;
  description: string;
  follow_up_type_id?: string | null;
  follow_up_type_name?: string | null;
  linked_object_type: string;
  object_id?: string;
  assignee: string;
  priority: string;
  due_date: string;
  due_time?: string;
  reminder: string;
  status: string;
  is_recurring?: boolean;
  recurrence_rule?: any;
}

interface FollowUpModalProps {
  isOpen: boolean;
  followUp?: FollowUp | null;
  prefillData?: Partial<FollowUp>;
  onClose: () => void;
  onSuccess: () => void;
}

const EMPTY_FORM = {
  title: '',
  follow_up_code: '',
  description: '',
  follow_up_type_id: '',
  linked_object_type: 'none',
  object_id: '',
  content_type: null as number | null,
  assignee: '',
  priority: 'medium',
  due_date: '',
  due_time: '',
  reminder: 'none',
  is_recurring: false,
  repeat_type: 'daily',
  days_of_week: [] as number[],
  days_of_month: [] as number[],
  custom_interval: 1,
  custom_interval_unit: 'days',
  end_type: 'never',
  end_after_count: 10,
  end_on_date: '',
  recurring_status: 'active',
};

export const FollowUpModal: React.FC<FollowUpModalProps> = ({
  isOpen, followUp, prefillData, onClose, onSuccess,
}) => {
  const isEdit = !!followUp;
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [submitting, setSubmitting] = useState(false);
  const [isCodeManual, setIsCodeManual] = useState(false);

  // Fetch follow-ups for count
  const { data: followUpsData } = useQuery({
    queryKey: ['followups-list-count'],
    queryFn: async () => (await api.get('/follow-ups/v1/follow-ups-list/?page_size=1')).data,
    enabled: isOpen && !isEdit,
  });
  const nextFollowUpNumber = (followUpsData?.count || 0) + 1;

  const buildFollowUpCodeFromTitle = (title: string) => {
    // Use letters/digits only so codes never contain spaces (e.g. "SS Probe" → "SSP-065").
    const prefix = (title || '').toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 3);
    if (prefix.length < 3) return '';
    return `${prefix}-${nextFollowUpNumber.toString().padStart(3, '0')}`;
  };

  const normalizeFollowUpCode = (code: string) =>
    (code || '').toUpperCase().replace(/\s+/g, '').trim();

  // Reset form when modal opens/changes
  useEffect(() => {
    if (!isOpen) return;
    if (followUp) {
      setForm({
        title: followUp.title || '',
        follow_up_code: followUp.follow_up_code || '',
        description: followUp.description || '',
        follow_up_type_id: followUp.follow_up_type_id || '',
        linked_object_type: followUp.linked_object_type || 'none',
        object_id: followUp.object_id || '',
        content_type: null,
        assignee: followUp.assignee || '',
        priority: followUp.priority || 'medium',
        due_date: followUp.due_date || '',
        due_time: followUp.due_time || '',
        reminder: followUp.reminder || 'none',
        is_recurring: followUp.is_recurring || false,
        repeat_type: followUp.recurrence_rule?.repeat_type || 'daily',
        days_of_week: followUp.recurrence_rule?.days_of_week || [],
        days_of_month: followUp.recurrence_rule?.days_of_month || [],
        custom_interval: followUp.recurrence_rule?.custom_interval || 1,
        custom_interval_unit: followUp.recurrence_rule?.custom_interval_unit || 'days',
        end_type: followUp.recurrence_rule?.end_type || 'never',
        end_after_count: followUp.recurrence_rule?.end_after_count || 10,
        end_on_date: followUp.recurrence_rule?.end_on_date || '',
        recurring_status: followUp.recurrence_rule?.is_ended ? 'ended' : (followUp.recurrence_rule?.is_paused ? 'paused' : 'active'),
      });
    } else {
      const initialCode = prefillData?.title
        ? buildFollowUpCodeFromTitle(prefillData.title)
        : '';
      setForm({
        ...EMPTY_FORM,
        ...prefillData,
        follow_up_type_id: prefillData?.follow_up_type_id || '',
        follow_up_code: initialCode
      });
      setIsCodeManual(false);
    }
  }, [isOpen, followUp]);

  const handleClose = () => {
    if (!isEdit) {
      setForm({
        ...EMPTY_FORM,
        ...prefillData,
        follow_up_type_id: prefillData?.follow_up_type_id || '',
      });
      setIsCodeManual(false);
    }
    onClose();
  };

  // Lookup data
  const { data: projectsData } = useQuery({
    queryKey: ['projects-list'],
    queryFn: async () => (await api.get('/projects/v1/projects-options/')).data,
    enabled: isOpen,
  });
  const { data: tasksData } = useQuery({
    queryKey: ['tasks-list'],
    queryFn: async () => (await api.get('/tasks/v1/tasks-options/')).data,
    enabled: isOpen && form.linked_object_type === 'task',
  });
  const { users } = useUsersQuery({ enabled: isOpen, activeOnly: true });

  const { data: followUpTypesData } = useQuery({
    queryKey: ['product-follow-up-types', 'active'],
    queryFn: async () => {
      const res = await api.get('/product-types/v1/product-follow-up-types-list/');
      const payload = res.data;
      if (Array.isArray(payload)) return payload;
      if (Array.isArray(payload?.results)) return payload.results;
      if (Array.isArray(payload?.data?.results)) return payload.data.results;
      if (Array.isArray(payload?.data)) return payload.data;
      return [];
    },
    enabled: isOpen,
  });
  const followUpTypes = Array.isArray(followUpTypesData) ? followUpTypesData : [];

  const { data: stagesData } = useQuery({
    queryKey: ['stages-list'],
    queryFn: async () => (await api.get('/projects/v1/stage-instances-options/')).data,
    enabled: isOpen && form.linked_object_type === 'stage',
  });
  const { data: subtasksData } = useQuery({
    queryKey: ['subtasks-list'],
    queryFn: async () => (await api.get('/tasks/v1/subtasks-options/')).data,
    enabled: isOpen && form.linked_object_type === 'subtask',
  });
  const { data: reviewsData } = useQuery({
    queryKey: ['reviews-list'],
    queryFn: async () => (await api.get('/reviews/v1/reviews-options/')).data,
    enabled: isOpen && form.linked_object_type === 'review',
  });

  const projects = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const tasks = tasksData?.results || (Array.isArray(tasksData) ? tasksData : []);
  const stages = stagesData?.results || (Array.isArray(stagesData) ? stagesData : []);
  const subtasks = subtasksData?.results || (Array.isArray(subtasksData) ? subtasksData : []);
  const reviews = reviewsData?.results || (Array.isArray(reviewsData) ? reviewsData : []);
  if (!isOpen) return null;

  const set = (key: string, value: any) => setForm(prev => ({ ...prev, [key]: value }));

  const calculateNextOccurrenceDate = () => {
    if (!form.due_date || !form.is_recurring) return 'N/A';
    if (form.recurring_status === 'ended') return 'Ended';
    
    const base = new Date(form.due_date);
    if (isNaN(base.getTime())) return 'Invalid Date';
    
    if (form.repeat_type === 'daily') {
      base.setDate(base.getDate() + 1);
    } else if (form.repeat_type === 'weekly') {
      base.setDate(base.getDate() + 7);
    } else if (form.repeat_type === 'monthly') {
      if (form.days_of_month && form.days_of_month.length > 0) {
        const currentDay = base.getDate();
        const sortedDays = [...form.days_of_month].sort((a, b) => a - b);
        const nextDay = sortedDays.find(d => d > currentDay);
        if (nextDay !== undefined) {
          base.setDate(nextDay);
        } else {
          base.setMonth(base.getMonth() + 1);
          base.setDate(sortedDays[0]);
        }
      } else {
        base.setMonth(base.getMonth() + 1);
      }
    } else if (form.repeat_type === 'custom') {
      const interval = form.custom_interval || 1;
      if (form.custom_interval_unit === 'days') base.setDate(base.getDate() + interval);
      else if (form.custom_interval_unit === 'weeks') base.setDate(base.getDate() + interval * 7);
      else if (form.custom_interval_unit === 'months') base.setMonth(base.getMonth() + interval);
    }
    
    if (form.end_type === 'on_date' && form.end_on_date) {
      if (base > new Date(form.end_on_date)) return 'None (Ends before next)';
    }
    
    return base.toLocaleDateString();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Follow-up Title is required'); return; }
    if (!form.assignee) { toast.error('Assignee is required'); return; }
    if (!form.due_date) { toast.error('Due Date is required'); return; }
    if (form.linked_object_type !== 'none' && !form.object_id) {
      toast.error('Please select the linked object'); return;
    }

    setSubmitting(true);
    try {
      // Resolve content_type for the linked object
      let payload: Record<string, any> = {
        title: form.title.trim(),
        description: form.description.trim(),
        follow_up_type_id: form.follow_up_type_id || null,
        linked_object_type: form.linked_object_type,
        assignee: form.assignee,
        priority: form.priority,
        due_date: form.due_date,
        due_time: form.due_time || null,
        reminder: form.reminder,
        is_recurring: form.is_recurring,
      };

      if (form.is_recurring) {
        payload.recurrence_rule = {
          repeat_type: form.repeat_type,
          days_of_week: form.repeat_type === 'weekly' ? form.days_of_week : [],
          days_of_month: form.repeat_type === 'monthly' ? form.days_of_month : [],
          custom_interval: form.repeat_type === 'custom' ? form.custom_interval : null,
          custom_interval_unit: form.repeat_type === 'custom' ? form.custom_interval_unit : null,
          end_type: form.end_type,
          end_after_count: form.end_type === 'after_n' ? form.end_after_count : null,
          end_on_date: form.end_type === 'on_date' ? form.end_on_date : null,
          is_paused: form.recurring_status === 'paused',
          is_ended: form.recurring_status === 'ended',
        };
      } else {
        payload.recurrence_rule = null;
      }

      if (form.linked_object_type !== 'none' && form.object_id) {
        payload.object_id = form.object_id;
        // Backend resolves content_type from linked_object_type
      } else {
        payload.object_id = null;
        payload.content_type = null;
      }

      if (isEdit && followUp) {
        await api.patch(`/follow-ups/v1/follow-ups-retrieve-update-destroy/${followUp.id}/`, payload);
        toast.success('Follow-up updated successfully');
      } else {
        const code = normalizeFollowUpCode(form.follow_up_code);
        if (!code) {
          toast.error('Follow-up code is required. Enter a title of at least 3 letters/numbers, or type a code.');
          setSubmitting(false);
          return;
        }
        payload.follow_up_code = code;
        await api.post('/follow-ups/v1/follow-ups-list/', payload);
        toast.success('Follow-up created successfully');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      const data = err?.response?.data;
      if (data && typeof data === 'object') {
        const msgs = Object.entries(data).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        toast.error(msgs[0] || 'Failed to save follow-up');
      } else {
        toast.error('Failed to save follow-up');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div 
      className="modal-overlay" 
      style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }} 
    >
      <div style={{
        background: 'var(--color-surface)', borderRadius: '16px', width: '100%', maxWidth: '600px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        overflow: 'hidden', display: 'flex', flexDirection: 'column',
        maxHeight: '90vh', position: 'relative', animation: 'slideUp 0.2s ease-out'
      }} onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div style={{ 
          padding: '24px 32px 20px', borderBottom: '1px solid #f1f5f9', 
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' 
        }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(4, 169, 131, 0.3)'
            }}>
              <Bell color="white" size={24} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#0f172a' }}>
                  {isEdit ? (form?.title || followUp?.title || 'Edit Follow-up') : 'New Follow-up'}
                </h2>
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                Schedule reminders and follow-up activities
              </p>
            </div>
          </div>
          <button 
            type="button" onClick={handleClose} disabled={submitting}
            style={{ 
              background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '4px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', transition: 'all 0.2s'
            }}
            onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.background = '#fee2e2'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'none'; }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <form id="followup-form" onSubmit={handleSubmit} style={{ flex: 1, overflowY: 'auto', padding: '24px 32px', display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Title and Code */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24 }}>
            <FloatingInput
              name="fu-title"
              label="Follow-up Title"
              placeholder="e.g. Call client re drawing approval"
              value={form.title}
              onChange={(e: any) => {
                const val = e.target.value;
                const newState = { ...form, title: val };
                if (!isEdit && !isCodeManual) {
                  newState.follow_up_code = buildFollowUpCodeFromTitle(val);
                }
                setForm(newState);
              }}
              required
            />
            <FloatingInput
              name="fu-code"
              label="Follow-up Code"
              value={form.follow_up_code}
              onChange={(e: any) => {
                if (!isEdit) {
                  setIsCodeManual(true);
                  setForm({ ...form, follow_up_code: normalizeFollowUpCode(e.target.value) });
                }
              }}
              disabled={isEdit}
              required={!isEdit}
            />
          </div>

          {/* Description */}
          <FloatingInput
            name="fu-description"
            label="Description (Optional)"
            asTextarea
            placeholder="Context or instructions for whoever is responsible…"
            value={form.description}
            onChange={(e: any) => set('description', e.target.value)}
          />

          {/* Follow Up Type + Linked To (side-by-side) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <FloatingInput
              name="fu-type"
              label="Follow Up Type"
              isSearchableSelect
              value={form.follow_up_type_id || ''}
              onChange={(e: any) => set('follow_up_type_id', e.target.value)}
              options={followUpTypes.map((t: any) => ({
                value: t.id,
                label: t.name,
              }))}
              placeholder={followUpTypes.length ? 'Select type' : 'No types configured — add in Master Data'}
            />
            <FloatingInput
              name="fu-linked-type"
              label="Linked To"
              isSearchableSelect
              value={form.linked_object_type}
              onChange={(e: any) => { set('linked_object_type', e.target.value); set('object_id', ''); }}
              options={[
                { value: 'none', label: 'None (Standalone)' },
                { value: 'project', label: 'Project' },
                { value: 'stage', label: 'Stage' },
                { value: 'task', label: 'Task' },
                { value: 'subtask', label: 'Action' },
                { value: 'review', label: 'Review' }
              ]}
            />
          </div>

          {/* Linked object picker (when not standalone) */}
          {form.linked_object_type !== 'none' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              {form.linked_object_type === 'project' && (
                <FloatingInput
                  name="fu-linked-project"
                  label="Select Project"
                  isSearchableSelect
                  value={form.object_id || ''}
                  onChange={(e: any) => set('object_id', e.target.value)}
                  required
                  options={projects.map((p: any) => ({ value: p.id, label: p.name }))}
                />
              )}
              {form.linked_object_type === 'task' && (
                <FloatingInput
                  name="fu-linked-task"
                  label="Select Task"
                  isSearchableSelect
                  value={form.object_id || ''}
                  onChange={(e: any) => set('object_id', e.target.value)}
                  required
                  options={tasks.map((t: any) => ({ value: t.id, label: t.name || t.title }))}
                />
              )}
              {form.linked_object_type === 'stage' && (
                <FloatingInput
                  name="fu-linked-stage"
                  label="Select Stage"
                  isSearchableSelect
                  value={form.object_id || ''}
                  onChange={(e: any) => set('object_id', e.target.value)}
                  required
                  options={stages.map((s: any) => ({ value: s.id, label: s.name || `Stage ${s.id}` }))}
                />
              )}
              {form.linked_object_type === 'subtask' && (
                <FloatingInput
                  name="fu-linked-subtask"
                  label="Select Action"
                  isSearchableSelect
                  value={form.object_id || ''}
                  onChange={(e: any) => set('object_id', e.target.value)}
                  required
                  options={subtasks.map((st: any) => ({ value: st.id, label: st.title || st.subtask_code || `Action ${st.id}` }))}
                />
              )}
              {form.linked_object_type === 'review' && (
                <FloatingInput
                  name="fu-linked-review"
                  label="Select Review"
                  isSearchableSelect
                  value={form.object_id || ''}
                  onChange={(e: any) => set('object_id', e.target.value)}
                  required
                  options={reviews.map((r: any) => ({ value: r.id, label: r.review_code || `Review ${r.id}` }))}
                />
              )}
            </div>
          )}

          {/* Assignee + Priority */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <FloatingInput
              name="fu-assignee"
              label="Assigned To"
              isSearchableSelect
              value={form.assignee || ''}
              onChange={(e: any) => set('assignee', e.target.value)}
              required
              options={users.map((u: any) => ({ value: u.id, label: u.full_name }))}
            />
            <FloatingInput
              name="fu-priority"
              label="Priority"
              isSelect
              value={form.priority}
              onChange={(e: any) => set('priority', e.target.value)}
              options={[
                { value: 'critical', label: 'Critical' },
                { value: 'high', label: 'High' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Low' }
              ]}
            />
          </div>

          {/* Due Date + Due Time */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <FloatingInput
              name="fu-due-date"
              label="Due Date"
              type="date"
              value={form.due_date}
              onChange={(e: any) => set('due_date', e.target.value)}
              required
            />
            <FloatingInput
              name="fu-due-time"
              label="Due Time (Optional)"
              type="time"
              value={form.due_time}
              onChange={(e: any) => set('due_time', e.target.value)}
            />
          </div>

          {/* Reminder */}
          <FloatingInput
            name="fu-reminder"
            label="Reminder"
            isSelect
            value={form.reminder}
            onChange={(e: any) => set('reminder', e.target.value)}
            options={[
              { value: 'none', label: 'No Reminder' },
              { value: 'at_due_time', label: 'At Due Time' },
              { value: '2h_before', label: '2 Hours Before' },
              { value: '1d_before', label: '1 Day Before' }
            ]}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px 0', borderTop: '1px solid #f1f5f9', marginTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
              <div style={{ fontWeight: 600, color: '#334155' }}>Recurring Follow-up</div>
              <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px' }}>
                <input 
                  type="checkbox" 
                  checked={form.is_recurring}
                  onChange={e => set('is_recurring', e.target.checked)}
                  style={{ opacity: 0, width: 0, height: 0 }} 
                />
                <span style={{
                  position: 'absolute', cursor: 'pointer',
                  top: 0, left: 0, right: 0, bottom: 0,
                  backgroundColor: form.is_recurring ? '#04A983' : '#cbd5e1',
                  transition: '.4s', borderRadius: '24px'
                }}>
                  <span style={{
                    position: 'absolute', content: '""', height: '18px', width: '18px',
                    left: form.is_recurring ? '22px' : '4px', bottom: '3px',
                    backgroundColor: 'var(--color-surface)', transition: '.4s', borderRadius: '50%'
                  }}></span>
                </span>
              </label>
              <div style={{ fontSize: 13, color: '#64748b' }}>Turn on to configure recurrence</div>
            </div>
          </div>

          {form.is_recurring && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', background: '#f8fafc', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: 16 }}>
              <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#0f172a' }}>Recurrence Settings</h4>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <FloatingInput
                  name="fu-repeat-type"
                  label="Repeat Frequency"
                  isSelect
                  options={[
                    { value: 'daily', label: 'Daily' },
                    { value: 'weekly', label: 'Weekly' },
                    { value: 'monthly', label: 'Monthly' },
                    { value: 'custom', label: 'Custom Interval' },
                  ]}
                  value={form.repeat_type}
                  onChange={(e: any) => set('repeat_type', e.target.value)}
                />

                {form.repeat_type === 'custom' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <FloatingInput
                      name="custom_interval"
                      label="Interval"
                      type="number"
                      value={form.custom_interval}
                      onChange={(e: any) => set('custom_interval', e.target.value)}
                    />
                    <FloatingInput
                      name="fu-custom-unit"
                      label="Unit"
                      isSelect
                      options={[
                        { value: 'days', label: 'Days' },
                        { value: 'weeks', label: 'Weeks' },
                        { value: 'months', label: 'Months' },
                      ]}
                      value={form.custom_interval_unit}
                      onChange={(e: any) => set('custom_interval_unit', e.target.value)}
                    />
                  </div>
                )}

                {form.repeat_type === 'monthly' && (
                  <div>
                    <label style={{ fontSize: 12, color: '#64748b', marginBottom: 8, display: 'block' }}>Repeat On Dates</label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
                      {Array.from({ length: 31 }, (_, i) => i + 1).map(date => {
                        const daysArr = Array.isArray(form.days_of_month) ? form.days_of_month : [];
                        const isSelected = daysArr.includes(date);
                        return (
                          <div 
                            key={date}
                            onClick={() => {
                              if (isSelected) {
                                set('days_of_month', daysArr.filter((d: number) => d !== date));
                              } else {
                                set('days_of_month', [...daysArr, date]);
                              }
                            }}
                            style={{
                              padding: '8px', textAlign: 'center', fontSize: 13, borderRadius: 6,
                              background: isSelected ? '#10b981' : '#f8fafc',
                              color: isSelected ? '#fff' : '#64748b',
                              border: `1px solid ${isSelected ? '#10b981' : '#e2e8f0'}`,
                              cursor: 'pointer'
                            }}
                          >
                            {date}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {form.repeat_type === 'weekly' && (
                <div>
                  <label style={{ fontSize: 12, color: '#64748b', marginBottom: 8, display: 'block' }}>Repeat On Days</label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => {
                      const daysArr = Array.isArray(form.days_of_week) ? form.days_of_week : [];
                      const isSelected = daysArr.includes(idx);
                      return (
                        <div 
                          key={day}
                          onClick={() => {
                            if (isSelected) {
                              set('days_of_week', daysArr.filter(d => d !== idx));
                            } else {
                              set('days_of_week', [...daysArr, idx]);
                            }
                          }}
                          style={{
                            padding: '6px 12px', fontSize: 13, borderRadius: 20, cursor: 'pointer',
                            background: isSelected ? '#04A983' : '#fff',
                            color: isSelected ? '#fff' : '#64748b',
                            border: `1px solid ${isSelected ? '#04A983' : '#cbd5e1'}`
                          }}
                        >
                          {day}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div style={{ borderTop: '1px solid #e2e8f0', margin: '8px 0' }}></div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <label style={{ fontSize: 12, color: '#64748b', margin: 0, display: 'block' }}>End Condition</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    { id: 'never', label: 'Never' },
                    { id: 'after_n', label: 'After X Occurrences' },
                    { id: 'on_date', label: 'On Date' }
                  ].map(opt => (
                    <label key={opt.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#334155', cursor: 'pointer' }}>
                      <input 
                        type="radio" 
                        name="end_type" 
                        value={opt.id} 
                        checked={form.end_type === opt.id}
                        onChange={e => set('end_type', e.target.value)}
                        style={{ accentColor: '#04A983' }}
                      />
                      {opt.label}
                    </label>
                  ))}
                  </div>
                </div>

                <div>
                  {form.end_type === 'after_n' && (
                    <FloatingInput
                      name="end_after_count"
                      label="Occurrences Count"
                      type="number"
                      value={form.end_after_count}
                      onChange={(e: any) => set('end_after_count', e.target.value)}
                    />
                  )}
                  {form.end_type === 'on_date' && (
                    <FloatingInput
                      name="end_on_date"
                      label="End Date"
                      type="date"
                      value={form.end_on_date}
                      onChange={(e: any) => set('end_on_date', e.target.value)}
                    />
                  )}
                </div>
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', margin: '8px 0' }}></div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <FloatingInput
                  name="fu-recurring-status"
                  label="Recurring Status"
                  isSelect
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'paused', label: 'Paused' },
                    { value: 'ended', label: 'Ended' }
                  ]}
                  value={form.recurring_status}
                  onChange={(e: any) => set('recurring_status', e.target.value)}
                />
              </div>

              {isEdit && form.is_recurring && (
                <div style={{ background: 'var(--color-surface)', border: '1px solid #e2e8f0', borderRadius: 8, padding: 16, marginTop: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 12, textTransform: 'uppercase' }}>System Info (Reference)</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>Next Occurrence Date</div>
                      <div style={{ fontSize: 14, color: '#334155', fontWeight: 500 }}>{calculateNextOccurrenceDate()}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>Occurrence Number</div>
                      <div style={{ fontSize: 14, color: '#334155', fontWeight: 500 }}>
                        {followUp?.recurrence_rule?.occurrence_number || '1'} of {followUp?.recurrence_rule?.occurrence_total || '∞'}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Footer */}
        <div style={{
          display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 8, paddingTop: 16, borderTop: '1px solid #f1f5f9', padding: '16px 32px'
        }}>
          <button type="button" className="btn" onClick={handleClose} disabled={submitting} style={{ padding: '10px 24px', fontWeight: 600, border: '1px solid #e2e8f0', background: 'transparent', borderRadius: '8px', color: '#64748b' }}>
            Cancel
          </button>
          <button
            type="submit"
            form="followup-form"
            className="btn btn-primary"
            disabled={submitting}
            style={{ padding: '10px 24px', fontWeight: 600, borderRadius: '8px' }}
          >
            {submitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Follow-up'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
