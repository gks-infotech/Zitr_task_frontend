import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatHours } from '../utils/formatHours';
import { useUsersQuery } from '../hooks/useUsersQuery';
import toast from 'react-hot-toast';
import { ChevronDown, X, Layers, Trash2, SplitSquareHorizontal, AlertCircle } from 'lucide-react';
import { SuccessModal } from './SuccessModal';
import { useAuth } from '../contexts/AuthContext';
import { invalidateAllTaskQueries } from '../utils/invalidateTasks';
import {
  validateSubtaskDates,
  hasSubtaskDateErrors,
  parentBoundsFromTask,
  type SubtaskDateErrors,
} from '../utils/validateSubtaskDates';
import {
  DUPLICATE_CODE_MSG,
  getNextUniqueEntityCode,
  isDuplicateCodeError,
} from '../utils/entityCodes';
import {
  blockNegativeNumberKeyDown,
  isHoursFieldName,
  nonNegativeHoursOnChange,
  validateHoursNonNegative,
} from '../utils/hoursInput';


interface SubtaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  subtask?: any;
  viewOnly?: boolean;
  prefillData?: any;
}

export const FloatingInput = ({
  name, label, value, errorMsg, onChange, onSpecialChange,
  type = "text", required = false, isSelect = false, options = [],
  asTextarea = false, placeholder = " ", maxLength, disabled = false, readOnly = false, min, max, step,
}: any) => {
  const [isFocused, setIsFocused] = useState(false);
  const hasError = !!errorMsg;

  const isLocked = disabled || readOnly;
  const selectLabel = isSelect
    ? (options.find((opt: any) => String(opt.value) === String(value))?.label ?? value ?? '')
    : value;

  const inputStyles = {
    width: '100%', padding: '12px 16px', fontSize: '14px',
    border: `1px solid ${hasError ? '#ef4444' : (isFocused && !isLocked ? '#04A983' : '#e2e8f0')}`, borderRadius: '12px',
    outline: 'none', transition: 'all 0.2s',
    background: isLocked ? '#f8fafc' : '#fff', color: '#0f172a',
    fontFamily: 'inherit', resize: 'none' as const,
    boxShadow: (isFocused && !isLocked) ? (hasError ? '0 0 0 3px rgba(239, 68, 68, 0.1)' : '0 0 0 3px rgba(4, 169, 131, 0.1)') : 'none',
  };

  const shouldFloat = value || isFocused || type === 'date' || (isSelect && isLocked);

  const labelStyles = {
    position: 'absolute' as const, left: '16px', top: '12px',
    fontSize: '14px', color: hasError ? '#ef4444' : (isFocused && !isLocked ? '#04A983' : '#64748b'), pointerEvents: 'none' as const,
    transition: 'all 0.2s', transformOrigin: 'left top',
    ...(shouldFloat ? { transform: 'translateY(-20px) scale(0.85)', color: hasError ? '#ef4444' : (isFocused && !isLocked ? '#04A983' : '#64748b'), background: isLocked ? '#f8fafc' : '#fff', padding: '0 4px', zIndex: 1 } : {})
  };

  const handleFocus = () => { if (!isLocked) setIsFocused(true); };
  const handleBlur = () => setIsFocused(false);

  const hoursLike = type === 'number' && (isHoursFieldName(name) || min === 0 || min === '0');
  const resolvedMin = hoursLike && (min === undefined || min === null) ? 0 : min;
  const numberOnChange = hoursLike ? nonNegativeHoursOnChange(onChange) : onChange;

  return (
    <div style={{ position: 'relative' }}>
      {isSelect && isLocked ? (
        <div style={{ ...inputStyles, cursor: 'default', minHeight: 46, display: 'flex', alignItems: 'center' }}>
          {selectLabel || '—'}
        </div>
      ) : isSelect ? (
        <select
          name={name} value={value} onChange={onSpecialChange || onChange}
          style={{ ...inputStyles, appearance: 'none', cursor: 'pointer' }} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={false}
        >
          <option value="" disabled={!!required} hidden={!!required} style={{ color: '#94a3b8' }}>{required ? '' : '— None —'}</option>
          {options.map((opt: any) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ) : asTextarea ? (
        <textarea
          name={name} value={value} onChange={onChange} rows={3} maxLength={maxLength}
          placeholder={isFocused && !isLocked ? placeholder : " "} style={{ ...inputStyles, cursor: isLocked ? 'default' : 'text' }} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled} readOnly={readOnly}
        />
      ) : (
        <input
          type={type} name={name} value={value} onChange={numberOnChange} maxLength={maxLength}
          min={resolvedMin} max={max} step={step}
          onKeyDown={hoursLike ? blockNegativeNumberKeyDown : undefined}
          placeholder={isFocused && !isLocked ? placeholder : " "} style={{ ...inputStyles, cursor: isLocked ? 'default' : 'text' }} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled} readOnly={readOnly}
        />
      )}
      <label style={labelStyles}>{label}{required && <span style={{ color: '#ef4444' }}> *</span>}</label>
      {isSelect && !isLocked && <ChevronDown size={16} color="#64748b" style={{ position: 'absolute', right: '16px', top: '14px', pointerEvents: 'none' }} />}
      {hasError && <span style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'block' }}>{errorMsg}</span>}
    </div>
  );
};

export const SearchableSelect = ({
  label,
  options,
  value,
  onChange,
  placeholder = " ",
  disabled = false,
  required = false,
}: {
  label: string,
  options: { id: string, label: string }[],
  value: string,
  onChange: (val: string) => void,
  placeholder?: string,
  disabled?: boolean,
  required?: boolean
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find(o => o.id === value);
  const displayValue = isOpen ? search : (selectedOption ? selectedOption.label : '');
  const filteredOptions = options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()));

  const inputStyles = {
    width: '100%', padding: '12px 16px', fontSize: '14px',
    border: `1px solid ${!disabled && (isFocused || isOpen) ? '#04A983' : '#e2e8f0'}`, borderRadius: '12px',
    outline: 'none', transition: 'all 0.2s',
    background: disabled ? '#f8fafc' : '#fff', color: '#0f172a',
    fontFamily: 'inherit', cursor: disabled ? 'default' : 'text',
    boxShadow: !disabled && (isFocused || isOpen) ? '0 0 0 3px rgba(4, 169, 131, 0.1)' : 'none',
  };

  const labelStyles = {
    position: 'absolute' as const, left: '16px', top: '12px',
    fontSize: '14px', color: (!disabled && (isFocused || isOpen)) ? '#04A983' : '#64748b', pointerEvents: 'none' as const,
    transition: 'all 0.2s', transformOrigin: 'left top',
    ...(value || isOpen || isFocused ? { transform: 'translateY(-20px) scale(0.85)', color: (!disabled && (isFocused || isOpen)) ? '#04A983' : '#64748b', background: disabled ? '#f8fafc' : '#fff', padding: '0 4px', zIndex: 1 } : {})
  };

  return (
    <div style={{ position: 'relative' }} ref={wrapperRef}>
        <div style={{ position: 'relative' }}>
        <label style={labelStyles}>{label}{required && <span style={{ color: '#ef4444' }}> *</span>}</label>
          {!disabled && !required && value && (
            <span
              style={{ position: 'absolute', right: 16, top: 14, cursor: 'pointer', zIndex: 2, color: '#94a3b8', display: 'flex', alignItems: 'center' }}
              title="Clear selection"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange('');
                setIsOpen(false);
                setSearch('');
              }}
            >
              ✕
            </span>
          )}
          <input
            type="text"
            placeholder={(isFocused || isOpen) && !disabled ? (selectedOption ? selectedOption.label : placeholder) : " "}
            value={displayValue}
            onChange={e => {
              if (disabled) return;
              setSearch(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onClick={() => {
              if (!disabled) setIsOpen(true);
            }}
            onFocus={() => { if (!disabled) setIsFocused(true); }}
            onBlur={() => setIsFocused(false)}
            disabled={disabled}
            readOnly={disabled}
            style={inputStyles}
            required={required && !value}
          />
          {!disabled && (!(!required && value)) && <ChevronDown size={16} style={{ position: 'absolute', right: 16, top: 14, color: '#64748b', pointerEvents: 'none' }} />}
        </div>

      {isOpen && !disabled && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0,
          backgroundColor: 'var(--color-surface)', border: '1px solid #e2e8f0', borderRadius: '12px',
          marginTop: '4px', zIndex: 50, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
          maxHeight: '250px', display: 'flex', flexDirection: 'column', overflowY: 'auto'
        }}>
          {!required && (
            <div
              style={{ padding: '8px 16px', cursor: 'pointer', fontSize: 14, color: '#94a3b8', fontStyle: 'italic', transition: 'background-color 0.2s', borderBottom: '1px solid #f1f5f9', backgroundColor: !value ? '#f1f5f9' : 'transparent' }}
              onMouseEnter={e => { if (value) (e.target as HTMLDivElement).style.backgroundColor = '#f8fafc'; }}
              onMouseLeave={e => { if (value) (e.target as HTMLDivElement).style.backgroundColor = 'transparent'; }}
              onClick={() => {
                onChange('');
                setIsOpen(false);
                setSearch('');
              }}
            >
              — None —
            </div>
          )}
          {filteredOptions.length > 0 ? filteredOptions.map(o => (
            <div
              key={o.id}
              style={{ padding: '8px 16px', cursor: 'pointer', fontSize: 14, transition: 'background-color 0.2s' }}
              onMouseEnter={e => (e.target as HTMLDivElement).style.backgroundColor = '#f8fafc'}
              onMouseLeave={e => (e.target as HTMLDivElement).style.backgroundColor = 'transparent'}
              onClick={() => {
                onChange(o.id);
                setIsOpen(false);
                setSearch('');
              }}
            >
              {o.label}
            </div>
          )) : (
            <div style={{ padding: '8px 16px', fontSize: 14, color: '#64748b', textAlign: 'center' }}>No results found</div>
          )}
        </div>
      )}
    </div>
  );
};

export const SubtaskModal: React.FC<SubtaskModalProps> = ({ isOpen, onClose, onSuccess, subtask, viewOnly = false, prefillData }) => {
  const { activeBranchId } = useAuth();
  const queryClient = useQueryClient();
  const isEditing = !!subtask;

  const [formData, setFormData] = useState({
    title: '',
    subtask_code: '',
    description: '',
    project: '',
    task: '',
    assignee: '',
    priority: 'medium',
    planned_start_date: '',
    due_date: '',
    estimated_hours: '',
    status: 'created',
    on_hold_reason: '',
    blocked_reason: '',
    cancellation_reason: '',
    reschedule_date: '',
    reschedule_comment: '',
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
  });
  const [isCodeManual, setIsCodeManual] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [titleError, setTitleError] = useState('');
  const [dateErrors, setDateErrors] = useState<SubtaskDateErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessData] = useState<{ title: string, message: string } | null>(null);

  const isOverdue = subtask?.due_date && new Date(subtask.due_date) < new Date(new Date().toDateString());
  const originalDueDate = subtask?.due_date ? String(subtask.due_date).substring(0, 10) : '';
  const isCompleted = formData.status === 'completed';

  const isChangingDueDate = !!subtask && !isCompleted && (
    (formData.due_date !== originalDueDate && !!formData.due_date && !!originalDueDate) ||
    (isOverdue && !!formData.reschedule_date && formData.reschedule_date !== originalDueDate && !!originalDueDate)
  );

  const { data: allSubtasksData } = useQuery({
    queryKey: ['all_subtasks_code_check_modal'],
    queryFn: async () => {
      const res = await api.get('/tasks/v1/subtasks-options/');
      return res.data;
    },
    enabled: isOpen,
    staleTime: 0,
  });
  const allSubtasks = allSubtasksData?.results || (Array.isArray(allSubtasksData) ? allSubtasksData : []);
  const nextSubtaskNumber = (allSubtasksData?.count || (Array.isArray(allSubtasks) ? allSubtasks.length : 0)) + 1;

  const { data: projectsData } = useQuery({
    queryKey: ['subtask_modal_projects', activeBranchId],
    queryFn: async () => {
      const res = await api.get('/projects/v1/projects-options/?active_only=true');
      return res.data;
    },
    enabled: isOpen,
  });

  const { data: tasksData, isLoading: isTasksLoading } = useQuery({
    queryKey: ['subtask_modal_tasks', activeBranchId, formData.project],
    queryFn: async () => {
      const res = await api.get(`/tasks/v1/tasks-options/?project=${formData.project}`);
      return res.data;
    },
    enabled: isOpen && !!formData.project,
  });

  const { users } = useUsersQuery({ enabled: isOpen });

  const projects = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const tasks = tasksData?.results || (Array.isArray(tasksData) ? tasksData : []);

  useEffect(() => {
    if (isOpen) {
      if (subtask) {
        setFormData({
          title: subtask.title || '',
          subtask_code: subtask.subtask_code || '',
          description: subtask.description || '',
          project: subtask.project || '',
          task: subtask.task || '',
          assignee: subtask.assignee || '',
          priority: subtask.priority || 'medium',
          planned_start_date: subtask.planned_start_date ? String(subtask.planned_start_date).substring(0, 10) : '',
          due_date: subtask.due_date ? String(subtask.due_date).substring(0, 10) : (subtask.created_at ? String(subtask.created_at).substring(0, 10) : ''),
          estimated_hours: subtask.estimated_hours || '',
          status: subtask.status || 'created',
          on_hold_reason: subtask.on_hold_reason || '',
          blocked_reason: subtask.blocked_reason || '',
          cancellation_reason: subtask.cancellation_reason || '',
          reschedule_date: (subtask.reschedule_date && subtask.reschedule_date !== subtask.due_date) ? String(subtask.reschedule_date).substring(0, 10) : '',
          reschedule_comment: '',
          is_recurring: subtask.is_recurring || false,
          repeat_type: subtask.recurrence_rule?.repeat_type || 'daily',
          days_of_week: subtask.recurrence_rule?.days_of_week || [],
          days_of_month: subtask.recurrence_rule?.days_of_month || [],
          custom_interval: subtask.recurrence_rule?.custom_interval || 1,
          custom_interval_unit: subtask.recurrence_rule?.custom_interval_unit || 'days',
          end_type: subtask.recurrence_rule?.end_type || 'never',
          end_after_count: subtask.recurrence_rule?.end_after_count || 10,
          end_on_date: subtask.recurrence_rule?.end_on_date || '',
          recurring_status: subtask.recurrence_rule?.is_ended ? 'ended' : (subtask.recurrence_rule?.is_paused ? 'paused' : 'active'),
        });
        setIsCodeManual(true);
        setCodeError('');
        setTitleError('');
        setDateErrors({});
      } else {
        setFormData({
          title: '', subtask_code: '', description: '', project: prefillData?.project || '', task: prefillData?.task || '', assignee: prefillData?.assignee || '', priority: 'medium', planned_start_date: '', due_date: '', estimated_hours: '',
          status: 'created', on_hold_reason: '', blocked_reason: '', cancellation_reason: '', reschedule_date: '', reschedule_comment: '',
          is_recurring: false, repeat_type: 'daily', days_of_week: [], days_of_month: [], custom_interval: 1, custom_interval_unit: 'days',
          end_type: 'never', end_after_count: 10, end_on_date: '', recurring_status: 'active'
        });
        setIsCodeManual(false);
        setCodeError('');
        setTitleError('');
        setDateErrors({});
      }
      setSuccessData(null);
    }
  }, [isOpen, subtask]);

  // Re-validate when parent task list finishes loading for a prefilled/selected task
  useEffect(() => {
    if (!isOpen || !formData.task || !tasks.length) return;
    const parent = tasks.find((t: any) => String(t.id) === String(formData.task));
    setDateErrors(validateSubtaskDates(formData, parentBoundsFromTask(parent)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, formData.task, tasks.length]);

  const resetCreateForm = () => {
    setFormData({
      title: '', subtask_code: '', description: '', project: prefillData?.project || '', task: prefillData?.task || '', assignee: prefillData?.assignee || '', priority: 'medium', planned_start_date: '', due_date: '', estimated_hours: '',
      status: 'created', on_hold_reason: '', blocked_reason: '', cancellation_reason: '', reschedule_date: '', reschedule_comment: '',
      is_recurring: false, repeat_type: 'daily', days_of_week: [], days_of_month: [], custom_interval: 1, custom_interval_unit: 'days',
      end_type: 'never', end_after_count: 10, end_on_date: '', recurring_status: 'active'
    });
    setIsCodeManual(false);
    setCodeError('');
    setTitleError('');
    setDateErrors({});
    setSuccessData(null);
  };

  const handleClose = () => {
    if (!subtask && !viewOnly) {
      resetCreateForm();
    }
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

  const INACTIVE_TASK_STATUSES = ['completed', 'cancelled', 'archived'];

  const projectOptions: { id: string, label: string }[] = projects.map((p: any) => ({ id: p.id, label: p.name }));
  if (subtask?.project && !projectOptions.some(p => p.id === subtask.project)) {
    projectOptions.push({ id: subtask.project, label: subtask.project_name || 'Current project' });
  }

  const filteredTasks = formData.project
    ? tasks.filter((t: any) =>
      t.project === formData.project &&
      (t.id === formData.task || !INACTIVE_TASK_STATUSES.includes(t.status))
    )
    : [];
  const hasNoParentTasks = !isEditing && !!formData.project && !isTasksLoading && filteredTasks.length === 0;
  const datesInvalid = hasSubtaskDateErrors(dateErrors);

  const handleInputChange = (e: any) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const newState = { ...prev, [name]: value };
      if (['planned_start_date', 'due_date', 'reschedule_date', 'task'].includes(name)) {
        const parent = name === 'task'
          ? tasks.find((t: any) => String(t.id) === String(value))
          : tasks.find((t: any) => String(t.id) === String(newState.task));
        setDateErrors(validateSubtaskDates(newState, parentBoundsFromTask(parent)));
      }
      return newState;
    });
  };

  const calculateNextOccurrenceDate = () => {
    if (!subtask?.due_date || !formData.is_recurring) return 'N/A';
    if (formData.recurring_status === 'ended') return 'Ended';

    const base = new Date(subtask.due_date);
    if (isNaN(base.getTime())) return 'Invalid Date';

    if (formData.repeat_type === 'daily') {
      base.setDate(base.getDate() + 1);
    } else if (formData.repeat_type === 'weekly') {
      base.setDate(base.getDate() + 7);
    } else if (formData.repeat_type === 'monthly') {
      if (formData.days_of_month && formData.days_of_month.length > 0) {
        const currentDay = base.getDate();
        const sortedDays = [...formData.days_of_month].sort((a, b) => a - b);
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
    } else if (formData.repeat_type === 'custom') {
      const interval = formData.custom_interval || 1;
      if (formData.custom_interval_unit === 'days') base.setDate(base.getDate() + interval);
      else if (formData.custom_interval_unit === 'weeks') base.setDate(base.getDate() + interval * 7);
      else if (formData.custom_interval_unit === 'months') base.setMonth(base.getMonth() + interval);
    }

    if (formData.end_type === 'on_date' && formData.end_on_date) {
      if (base > new Date(formData.end_on_date)) return 'None (Ends before next)';
    }

    return base.toLocaleDateString();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Shared required fields — whitespace-only titles count as empty
    const trimmedTitle = String(formData.title || '').trim();
    if (!trimmedTitle) {
      setTitleError('Action Title is required');
      setCodeError('');
      toast.error('Action Title is required');
      return;
    }
    setTitleError('');

    const hoursErr = validateHoursNonNegative(formData.estimated_hours);
    if (hoursErr) {
      toast.error(hoursErr);
      return;
    }

    if (formData.subtask_code && formData.subtask_code.trim()) {
      const normalized = formData.subtask_code.trim().toLowerCase().replace(/\s+/g, '');
      const isDup = allSubtasks.some((s: any) =>
        s.subtask_code &&
        String(s.subtask_code).trim().toLowerCase().replace(/\s+/g, '') === normalized &&
        s.id !== subtask?.id
      );
      if (isDup) {
        setCodeError(DUPLICATE_CODE_MSG);
        toast.error(DUPLICATE_CODE_MSG);
        return;
      }
    }
    // Create-only required fields
    if (!isEditing && !formData.task) {
      toast.error('Parent Task is required');
      return;
    }

    const parent = tasks.find((t: any) => String(t.id) === String(formData.task));
    const nextDateErrors = validateSubtaskDates(formData, parentBoundsFromTask(parent));
    setDateErrors(nextDateErrors);
    if (hasSubtaskDateErrors(nextDateErrors)) {
      const firstError = nextDateErrors.planned_start_date || nextDateErrors.due_date || nextDateErrors.reschedule_date;
      if (firstError) toast.error(firstError);
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = { ...formData, title: trimmedTitle };
      if (payload.subtask_code) {
        payload.subtask_code = String(payload.subtask_code).replace(/\s+/g, '');
      }
      if (formData.reschedule_date && formData.reschedule_date !== formData.due_date) {
        payload.due_date = formData.reschedule_date;
        payload.reschedule_date = formData.reschedule_date;
      }
      if (!payload.planned_start_date) payload.planned_start_date = null;
      if (!payload.due_date) payload.due_date = null;
      if (!payload.estimated_hours) payload.estimated_hours = null;
      if (!payload.reschedule_date) payload.reschedule_date = null;

      if (isChangingDueDate && !formData.reschedule_comment) {
        toast.error('Reschedule comment is required when changing the due date');
        return;
      }

      if (formData.reschedule_date && formData.reschedule_date !== formData.due_date && !formData.reschedule_comment) {
        toast.error('Reschedule comment is required when you provide a new reschedule date');
        return;
      }

      if (formData.is_recurring) {
        payload.recurrence_rule = {
          repeat_type: formData.repeat_type,
          days_of_week: formData.repeat_type === 'weekly' ? formData.days_of_week : [],
          days_of_month: formData.repeat_type === 'monthly' ? formData.days_of_month : [],
          custom_interval: formData.repeat_type === 'custom' ? formData.custom_interval : null,
          custom_interval_unit: formData.repeat_type === 'custom' ? formData.custom_interval_unit : null,
          end_type: formData.end_type,
          end_after_count: formData.end_type === 'after_n' ? formData.end_after_count : null,
          end_on_date: formData.end_type === 'on_date' ? formData.end_on_date : null,
          is_paused: formData.recurring_status === 'paused',
          is_ended: formData.recurring_status === 'ended',
        };
      } else {
        payload.recurrence_rule = null;
      }

      delete payload.repeat_type;
      delete payload.days_of_week;
      delete payload.days_of_month;
      delete payload.custom_interval;
      delete payload.custom_interval_unit;
      delete payload.end_type;
      delete payload.end_after_count;
      delete payload.end_on_date;
      delete payload.recurring_status;



      if (isEditing) {
        // PATCH: remove immutable fields
        delete payload.task;

        const res = await api.patch(`/tasks/v1/subtasks-retrieve-update-destroy/${subtask.id}/`, payload);
        queryClient.setQueryData(['all_subtasks_code_check_modal'], (old: any) => {
          if (!old) return old;
          const results = Array.isArray(old.results)
            ? old.results.map((s: any) => (s.id === subtask.id ? { ...s, ...res.data } : s))
            : old.results;
          return { ...old, results };
        });
        queryClient.invalidateQueries({ queryKey: ['all_subtasks_code_check_modal'] });
        queryClient.invalidateQueries({ queryKey: ['subtasks'] });
        const parentTask = tasks.find((t: any) => String(t.id) === String(formData.task));
        const cacheProjectId = formData.project || parentTask?.project || subtask?.project || res.data?.project;
        invalidateAllTaskQueries(queryClient, { projectId: cacheProjectId, taskId: formData.task, subtaskId: subtask?.id });

        toast.success('Action updated successfully');
        onSuccess();
        onClose();
      } else {
        const res = await api.post('/tasks/v1/subtasks-list/', payload);
        if (res.data?.status === 'failed') {
          const failMsg = res.data?.message || 'Failed to create action';
          if (isDuplicateCodeError(res.data, 'subtask_code') || /code already exists/i.test(String(failMsg))) {
            setCodeError(DUPLICATE_CODE_MSG);
            toast.error(DUPLICATE_CODE_MSG);
          } else {
            toast.error(failMsg);
          }
          setSubmitting(false);
          return;
        }
        queryClient.setQueryData(['all_subtasks_code_check_modal'], (old: any) => {
          if (!old) return { count: 1, results: [res.data] };
          const results = Array.isArray(old.results) ? [res.data, ...old.results] : [res.data];
          return {
            ...old,
            count: (old.count || 0) + 1,
            results,
          };
        });
        queryClient.invalidateQueries({ queryKey: ['all_subtasks_code_check_modal'] });
        queryClient.invalidateQueries({ queryKey: ['subtasks'] });
        const parentTask = tasks.find((t: any) => String(t.id) === String(formData.task));
        const cacheProjectId = formData.project || parentTask?.project || res.data?.project;
        invalidateAllTaskQueries(queryClient, { projectId: cacheProjectId, taskId: formData.task, subtaskId: res.data?.id });

        setSuccessData({
          title: 'Action Created Successfully',
          message: `Action "${formData.title}" (${formData.subtask_code}) has been created.`
        });
      }
    } catch (err: any) {
      let errorMsg = `Failed to ${subtask ? 'update' : 'create'} action`;
      const errData = err?.response?.data;
      if (isDuplicateCodeError(errData, 'subtask_code')) {
        setCodeError(DUPLICATE_CODE_MSG);
        errorMsg = DUPLICATE_CODE_MSG;
      } else if (errData) {
        if (typeof errData === 'string') {
          errorMsg = errData;
        } else if (errData.detail) {
          errorMsg = errData.detail;
        } else if (typeof errData === 'object') {
          if (errData.title) {
            errorMsg = Array.isArray(errData.title) ? errData.title[0] : errData.title;
          } else {
            const firstKey = Object.keys(errData)[0];
            errorMsg = Array.isArray(errData[firstKey]) ? errData[firstKey][0] : errData[firstKey];
          }
        }
      }
      if (typeof errorMsg === 'string' && errorMsg.trim() && errorMsg !== DUPLICATE_CODE_MSG) {
        const trimmed = errorMsg.trim();
        errorMsg = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
      }
      toast.error(errorMsg);

      setTimeout(() => {
        const errorField = document.querySelector('.border-danger');
        if (errorField) {
          errorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
          (errorField as HTMLElement).focus();
        } else {
          const titleInput = document.querySelector('input[name="title"]');
          if (titleInput && errData && errData.title) {
            titleInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            (titleInput as HTMLElement).focus();
          }
        }
      }, 100);

    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div
        className="modal-overlay"
        style={{
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px'
        }}
      >
        <div
          style={{
            background: 'var(--color-surface)', width: '100%', maxWidth: '600px', borderRadius: '16px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            display: 'flex', flexDirection: 'column',
            maxHeight: '90vh', overflowY: 'hidden', position: 'relative',
            animation: 'slideUp 0.2s ease-out'
          }}
          onClick={e => e.stopPropagation()}
        >

          {/* Header */}
          <div style={{
            padding: '24px 32px 20px',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start'
          }}>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(4, 169, 131, 0.3)'
              }}>
                <Layers color="white" size={24} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#0f172a' }}>
                    {viewOnly || isEditing ? (formData?.title || subtask?.title || 'Action') : 'New Action'}
                  </h2>
                </div>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                  {viewOnly ? 'View the details of this action.' : isEditing ? 'Update action details and assignments.' : 'Fill in the details to assign a new action.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: '8px',
                color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center',
                borderRadius: '8px', transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94a3b8'; }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Body */}
          <div className="hide-scrollbar" style={{ padding: '32px', overflowY: 'auto', flex: 1, backgroundColor: '#f8fafc' }}>

            {hasNoParentTasks && (
              <div style={{ color: '#ef4444', backgroundColor: '#fef2f2', padding: '16px', borderRadius: '12px', fontSize: '14px', marginBottom: '24px' }}>
                This project has no open Parent Task. Create a Parent Task in this project before you can create an Action.
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ background: 'var(--color-surface)', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '24px' }}>

                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
                  <FloatingInput
                    name="title"
                    label="Action Title"
                    value={formData.title}
                    onChange={(e: any) => {
                      const val = e.target.value;
                      const trimmed = val.trim();
                      if (trimmed) setTitleError('');
                      else if (titleError) setTitleError('Action Title is required');
                      const newState = { ...formData, title: val };
                      if (!isEditing && !isCodeManual) {
                        if (trimmed.length >= 3) {
                          newState.subtask_code = getNextUniqueEntityCode(trimmed, allSubtasks, 'subtask_code', subtask?.id);
                          setCodeError('');
                        } else {
                          newState.subtask_code = '';
                          setCodeError('');
                        }
                      }
                      setFormData(newState);
                    }}
                    required
                    maxLength={100}
                    disabled={viewOnly}
                    errorMsg={titleError}
                  />
                  <FloatingInput
                    name="subtask_code"
                    label="Action Code"
                    value={formData.subtask_code}
                    onChange={(e: any) => {
                      const cleaned = String(e.target.value || '').replace(/\s+/g, '');
                      setIsCodeManual(true);
                      setFormData(prev => ({ ...prev, subtask_code: cleaned }));
                      if (cleaned.trim()) {
                        const normalized = cleaned.trim().toLowerCase();
                        const isDup = allSubtasks.some((s: any) =>
                          s.subtask_code &&
                          String(s.subtask_code).trim().toLowerCase().replace(/\s+/g, '') === normalized &&
                          s.id !== subtask?.id
                        );
                        setCodeError(isDup ? DUPLICATE_CODE_MSG : '');
                      } else {
                        setCodeError('');
                      }
                    }}
                    disabled={viewOnly}
                    errorMsg={codeError}
                    maxLength={50}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <SearchableSelect
                    label="Project"
                    options={projectOptions}
                    value={formData.project}
                    onChange={(projectId) => {
                      setFormData({ ...formData, project: projectId, task: '' });
                      setDateErrors({});
                    }}
                    placeholder="Select Project"
                    disabled={isEditing || viewOnly}
                    required={!isEditing}
                  />

                  <SearchableSelect
                    label="Parent Task"
                    options={filteredTasks.map((t: any) => ({ id: t.id, label: t.title }))}
                    value={formData.task}
                    onChange={(taskId) => {
                      const selectedTask = tasks.find((t: any) => t.id === taskId);
                      const newState = {
                        ...formData,
                        task: taskId,
                        project: selectedTask?.project || formData.project,
                        assignee: selectedTask?.assignee || formData.assignee
                      };
                      setFormData(newState);
                      setDateErrors(validateSubtaskDates(newState, parentBoundsFromTask(selectedTask)));
                    }}
                    placeholder={formData.project ? "Search" : "Select a project first"}
                    disabled={isEditing || viewOnly || !formData.project}
                    required={!isEditing}
                  />
                </div>

                {formData.task && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
                    <FloatingInput
                      name="stage"
                      label="Stage (Inherited)"
                      value={tasks.find((t: any) => t.id === formData.task)?.stage_name || 'N/A'}
                      onChange={() => { }}
                      disabled={true}
                    />
                  </div>
                )}

                <FloatingInput
                  name="description"
                  label="Description (Optional)"
                  value={formData.description}
                  onChange={(e: any) => setFormData({ ...formData, description: e.target.value })}
                  asTextarea
                  maxLength={500}
                  disabled={viewOnly}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <SearchableSelect
                    label="Assignee (Optional)"
                    options={users.map((u: any) => ({ id: u.id, label: u.full_name || u.email }))}
                    value={formData.assignee}
                    onChange={(userId) => setFormData({ ...formData, assignee: userId })}
                    placeholder="Defaults to Parent Task Assignee..."
                    disabled={viewOnly}
                  />
                  <FloatingInput
                    name="priority"
                    label="Priority (Optional)"
                    value={formData.priority}
                    onChange={(e: any) => setFormData({ ...formData, priority: e.target.value })}
                    isSelect
                    options={[
                      { value: 'low', label: 'Low' },
                      { value: 'medium', label: 'Medium' },
                      { value: 'high', label: 'High' },
                      { value: 'critical', label: 'Critical' },
                    ]}
                    placeholder="Defaults to Parent Task Priority..."
                    disabled={viewOnly}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <FloatingInput
                    name="planned_start_date"
                    label="Start Date"
                    type="date"
                    value={formData.planned_start_date}
                    onChange={handleInputChange}
                    disabled={viewOnly}
                    errorMsg={dateErrors.planned_start_date}
                  />
                  <FloatingInput
                    name="due_date"
                    label="End Date"
                    type="date"
                    value={formData.due_date}
                    onChange={handleInputChange}
                    disabled={viewOnly}
                    errorMsg={dateErrors.due_date}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <FloatingInput
                    name="estimated_hours"
                    label="Estimated Hours"
                    type="number"
                    min={0}
                    step="0.01"
                    value={formData.estimated_hours}
                    onChange={(e: any) => setFormData({ ...formData, estimated_hours: e.target.value })}
                    placeholder="e.g. 2.5"
                    disabled={viewOnly}
                  />
                  <FloatingInput
                    name="status"
                    label="Status"
                    value={formData.status}
                    onChange={handleInputChange}
                    isSelect={true}
                    required={true}
                    disabled={viewOnly}
                    options={[
                      { value: 'created', label: 'Created' },
                      { value: 'in_progress', label: 'In Progress' },
                      { value: 'on_hold', label: 'On Hold' },
                      { value: 'blocked', label: 'Blocked' },
                      { value: 'waiting_for_client', label: 'Waiting for Client' },
                      { value: 'done', label: 'Done' },
                      { value: 'cancelled', label: 'Cancelled' }
                    ]}
                  />
                </div>

                {formData.status === 'on_hold' && (
                  <FloatingInput
                    name="on_hold_reason" label="On Hold Reason" value={formData.on_hold_reason} onChange={handleInputChange}
                    asTextarea={true} maxLength={250} disabled={viewOnly} required={true}
                  />
                )}

                {formData.status === 'blocked' && (
                  <FloatingInput
                    name="blocked_reason" label="Blocked Reason" value={formData.blocked_reason} onChange={handleInputChange}
                    asTextarea={true} maxLength={250} disabled={viewOnly} required={true}
                  />
                )}

                {formData.status === 'cancelled' && (
                  <FloatingInput
                    name="cancellation_reason" label="Cancellation Reason" value={formData.cancellation_reason} onChange={handleInputChange}
                    asTextarea={true} maxLength={250} disabled={viewOnly} required={true}
                  />
                )}

                {subtask && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: '#fffbeb', padding: '16px', borderRadius: '12px', border: '1px solid #fde68a' }}>
                    {(((subtask as any).reschedule_count && (subtask as any).reschedule_count > 0) || ((subtask as any).original_due_date && (subtask as any).original_due_date !== subtask.due_date)) && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: '#FEF3C7', borderRadius: 8, fontSize: 12, color: '#92400E', flexWrap: 'wrap', gap: 6 }}>
                        <span><strong>Initial Due Date:</strong> {(subtask as any).original_due_date || subtask.due_date}</span>
                        <span><strong>Current:</strong> {subtask.due_date} {(subtask as any).reschedule_count > 0 && `(${(subtask as any).reschedule_count}x)`}</span>
                        {subtask.reschedule_comment && <div style={{ width: '100%', fontSize: 11, fontStyle: 'italic', color: '#78350F' }}>Last Reason: "{subtask.reschedule_comment}"</div>}
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <FloatingInput
                        name="reschedule_date"
                        label="Reschedule To (New Due Date)"
                        value={formData.reschedule_date}
                        onChange={handleInputChange}
                        type="date" disabled={viewOnly} required={false}
                        errorMsg={dateErrors.reschedule_date}
                      />
                      {(isChangingDueDate || (!!formData.reschedule_date && formData.reschedule_date !== formData.due_date)) && (
                        <FloatingInput
                          name="reschedule_comment"
                          label="Reason for Reschedule *"
                          value={formData.reschedule_comment}
                          onChange={handleInputChange}
                          asTextarea={true} maxLength={250}
                          disabled={viewOnly}
                          required={true}
                        />
                      )}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px 0', borderTop: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                    <div style={{ fontWeight: 600, color: '#334155' }}>Recurring Action</div>
                    <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px' }}>
                      <input
                        type="checkbox"
                        checked={formData.is_recurring}
                        onChange={e => setFormData({ ...formData, is_recurring: e.target.checked })}
                        disabled={viewOnly}
                        style={{ opacity: 0, width: 0, height: 0 }}
                      />
                      <span style={{
                        position: 'absolute', cursor: viewOnly ? 'not-allowed' : 'pointer',
                        top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: formData.is_recurring ? '#04A983' : '#cbd5e1',
                        transition: '.4s', borderRadius: '24px'
                      }}>
                        <span style={{
                          position: 'absolute', content: '""', height: '18px', width: '18px',
                          left: formData.is_recurring ? '22px' : '4px', bottom: '3px',
                          backgroundColor: 'var(--color-surface)', transition: '.4s', borderRadius: '50%'
                        }}></span>
                      </span>
                    </label>
                    <div style={{ fontSize: 13, color: '#64748b' }}>Turn on to configure recurrence</div>
                  </div>
                </div>

                {formData.is_recurring && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', background: '#f8fafc', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#0f172a' }}>Recurrence Settings</h4>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                      <SearchableSelect
                        label="Repeat Frequency"
                        options={[
                          { id: 'daily', label: 'Daily' },
                          { id: 'weekly', label: 'Weekly' },
                          { id: 'monthly', label: 'Monthly' },
                          { id: 'custom', label: 'Custom Interval' },
                        ]}
                        value={formData.repeat_type}
                        onChange={v => setFormData({ ...formData, repeat_type: v })}
                        disabled={viewOnly}
                      />

                      {formData.repeat_type === 'custom' && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                          <FloatingInput
                            name="custom_interval"
                            label="Interval"
                            type="number"
                            value={formData.custom_interval}
                            onChange={handleInputChange}
                            disabled={viewOnly}
                          />
                          <SearchableSelect
                            label="Unit"
                            options={[
                              { id: 'days', label: 'Days' },
                              { id: 'weeks', label: 'Weeks' },
                              { id: 'months', label: 'Months' },
                            ]}
                            value={formData.custom_interval_unit}
                            onChange={v => setFormData({ ...formData, custom_interval_unit: v })}
                            disabled={viewOnly}
                          />
                        </div>
                      )}

                      {formData.repeat_type === 'monthly' && (
                        <div>
                          <label style={{ fontSize: 12, color: '#64748b', marginBottom: 8, display: 'block' }}>Repeat On Dates</label>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
                            {Array.from({ length: 31 }, (_, i) => i + 1).map(date => {
                              const daysArr = Array.isArray(formData.days_of_month) ? formData.days_of_month : [];
                              const isSelected = daysArr.includes(date);
                              return (
                                <div
                                  key={date}
                                  onClick={() => {
                                    if (viewOnly) return;
                                    if (isSelected) {
                                      setFormData({ ...formData, days_of_month: daysArr.filter((d: number) => d !== date) });
                                    } else {
                                      setFormData({ ...formData, days_of_month: [...daysArr, date] });
                                    }
                                  }}
                                  style={{
                                    padding: '8px', textAlign: 'center', fontSize: 13, borderRadius: 6,
                                    background: isSelected ? '#10b981' : '#f8fafc',
                                    color: isSelected ? '#fff' : '#64748b',
                                    border: `1px solid ${isSelected ? '#10b981' : '#e2e8f0'}`,
                                    cursor: viewOnly ? 'default' : 'pointer'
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

                    {formData.repeat_type === 'weekly' && (
                      <div>
                        <label style={{ fontSize: 12, color: '#64748b', marginBottom: 8, display: 'block' }}>Repeat On Days</label>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => {
                            const daysArr = Array.isArray(formData.days_of_week) ? formData.days_of_week : [];
                            const isSelected = daysArr.includes(idx);
                            return (
                              <div
                                key={day}
                                onClick={() => {
                                  if (viewOnly) return;
                                  if (isSelected) {
                                    setFormData({ ...formData, days_of_week: daysArr.filter(d => d !== idx) });
                                  } else {
                                    setFormData({ ...formData, days_of_week: [...daysArr, idx] });
                                  }
                                }}
                                style={{
                                  padding: '6px 12px', fontSize: 13, borderRadius: 20, cursor: viewOnly ? 'not-allowed' : 'pointer',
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
                            <label key={opt.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#334155', cursor: viewOnly ? 'not-allowed' : 'pointer' }}>
                              <input
                                type="radio"
                                name="end_type"
                                value={opt.id}
                                checked={formData.end_type === opt.id}
                                onChange={e => setFormData({ ...formData, end_type: e.target.value })}
                                disabled={viewOnly}
                                style={{ accentColor: '#04A983' }}
                              />
                              {opt.label}
                            </label>
                          ))}
                        </div>
                      </div>

                      <div>
                        {formData.end_type === 'after_n' && (
                          <FloatingInput
                            name="end_after_count"
                            label="Occurrences Count"
                            type="number"
                            value={formData.end_after_count}
                            onChange={handleInputChange}
                            disabled={viewOnly}
                          />
                        )}
                        {formData.end_type === 'on_date' && (
                          <FloatingInput
                            name="end_on_date"
                            label="End Date"
                            type="date"
                            value={formData.end_on_date}
                            onChange={handleInputChange}
                            disabled={viewOnly}
                          />
                        )}
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid #e2e8f0', margin: '8px 0' }}></div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                      <SearchableSelect
                        label="Recurring Status"
                        options={[
                          { id: 'active', label: 'Active' },
                          { id: 'paused', label: 'Paused' },
                          { id: 'ended', label: 'Ended' }
                        ]}
                        value={formData.recurring_status}
                        onChange={v => setFormData({ ...formData, recurring_status: v })}
                        disabled={viewOnly}
                      />
                    </div>

                    {subtask && formData.is_recurring && (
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
                              {subtask.occurrence_number
                                ? `${subtask.occurrence_number}${['st', 'nd', 'rd'][(((subtask.occurrence_number % 100) >= 11 && (subtask.occurrence_number % 100) <= 13) ? 0 : (subtask.occurrence_number % 10)) - 1] || 'th'} in series`
                                : 'N/A'}
                            </div>
                          </div>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <div style={{ fontSize: 11, color: '#94a3b8' }}>Recurrence Series ID</div>
                            <div style={{ fontSize: 13, color: '#334155', fontWeight: 500, fontFamily: 'monospace' }}>{subtask.parent_series_id || 'N/A'}</div>
                          </div>
                        </div>
                      </div>
                    )}

                  </div>
                )}

                {viewOnly && subtask && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', marginTop: 16 }}>
                    <div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>Total Actual Hours</div>
                      <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: 500 }}>{formatHours(subtask.total_actual_hours)}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>Reschedule Count</div>
                      <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: 500 }}>{subtask.reschedule_count || 0}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>Completed By / Date</div>
                      <div style={{ fontSize: '13px', color: '#0f172a', fontWeight: 500 }}>
                        {subtask.completed_by_name != null ? subtask.completed_by_name : (subtask.completion_date ? 'System' : 'N/A')}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{subtask.completion_date ? new Date(subtask.completion_date).toLocaleDateString() : ''}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>Created By / Date</div>
                      <div style={{ fontSize: '13px', color: '#0f172a', fontWeight: 500 }}>{subtask.created_by_name != null ? subtask.created_by_name : 'System'}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{subtask.created_at ? new Date(subtask.created_at).toLocaleDateString() : ''}</div>
                    </div>
                  </div>
                )}



                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', paddingTop: '24px', borderTop: '1px solid #e2e8f0' }}>
                  <div></div>
                  <div style={{ display: 'flex', gap: '16px' }}>
                    <button
                      type="button"
                      onClick={handleClose}
                      style={{ padding: '10px 24px', borderRadius: '10px', fontSize: '14px', fontWeight: 600, color: '#64748b', background: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer', transition: 'all 0.2s' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.color = '#64748b'; }}
                    >
                      {viewOnly ? 'Close' : 'Cancel'}
                    </button>
                    {!viewOnly && (
                      <button
                        type="submit"
                        disabled={submitting || hasNoParentTasks || datesInvalid}
                        style={{
                          padding: '10px 24px', borderRadius: '10px', fontSize: '14px', fontWeight: 600, color: '#fff',
                          background: submitting || hasNoParentTasks || datesInvalid ? '#94a3b8' : '#04A983',
                          border: 'none', cursor: submitting || hasNoParentTasks || datesInvalid ? 'not-allowed' : 'pointer',
                          boxShadow: submitting || hasNoParentTasks || datesInvalid ? 'none' : '0 4px 12px rgba(4, 169, 131, 0.2)', transition: 'all 0.2s'
                        }}
                      >
                        {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Action'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Required CSS for modal and scrollbar */}
      <style dangerouslySetInnerHTML={{
        __html: `
      .hide-scrollbar::-webkit-scrollbar { width: 6px; }
      .hide-scrollbar::-webkit-scrollbar-track { background: transparent; }
      .hide-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
    `}} />
    </>
  );
};
