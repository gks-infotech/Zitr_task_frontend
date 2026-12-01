import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { isSameAssignee, secondaryAssigneeOptions } from '../utils/assignees';
import { useUsersQuery } from '../hooks/useUsersQuery';
import toast from 'react-hot-toast';
import {
  ChevronDown, X, Trash2, ClipboardList, AlertCircle, Plus, Check,
  Flag, Calendar, User, Users, FileText, Layers, Tag, Upload, StickyNote,
  ListChecks, Clock, Target
} from 'lucide-react';
import { SuccessModal } from './SuccessModal';
import { ConfirmDialog } from './ConfirmDialog';

import PermissionGate from '../lib/permissions/PermissionGate';
import { useAuth } from '../contexts/AuthContext';
import { useUserTaskDefaults } from '../hooks/useUserTaskDefaults';
import { invalidateAllTaskQueries } from '../utils/invalidateTasks';
import { normalizePayloadDates, toApiDate } from '../utils/localDate';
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

export const FloatingInput = ({
  name, label, value, errorMsg, onChange, onSpecialChange,
  type = "text", required = false, isSelect = false, options = [],
  asTextarea = false, placeholder = " ", maxLength, disabled = false, min, max, readOnly = false, step,
}: any) => {
  const [isFocused, setIsFocused] = useState(false);
  const hasError = !!errorMsg;

  const inputStyles = {
    width: '100%', padding: '12px 16px', fontSize: '14px',
    border: `1px solid ${hasError ? '#ef4444' : (isFocused && !disabled && !readOnly ? '#04A983' : '#e2e8f0')}`, borderRadius: '12px',
    outline: 'none', transition: 'all 0.2s',
    background: '#fff', color: '#0f172a',
    fontFamily: 'inherit', resize: 'none' as const,
    boxShadow: (isFocused && !disabled && !readOnly) ? (hasError ? '0 0 0 3px rgba(239, 68, 68, 0.1)' : '0 0 0 3px rgba(4, 169, 131, 0.1)') : 'none',
  };

  const shouldFloat = (value !== '' && value !== null && value !== undefined) || isFocused || type === 'date';

  const labelStyles = {
    position: 'absolute' as const, left: '16px', top: '12px',
    fontSize: '14px', color: hasError ? '#ef4444' : (isFocused ? '#04A983' : '#64748b'), pointerEvents: 'none' as const,
    transition: 'all 0.2s', transformOrigin: 'left top',
    ...(shouldFloat ? { transform: 'translateY(-20px) scale(0.85)', color: hasError ? '#ef4444' : (isFocused ? '#04A983' : '#64748b'), background: '#fff', padding: '0 4px', zIndex: 1 } : {})
  };

  const handleFocus = () => setIsFocused(true);
  const handleBlur = () => setIsFocused(false);

  const hoursLike = type === 'number' && (isHoursFieldName(name) || min === 0 || min === '0');
  const resolvedMin = hoursLike && (min === undefined || min === null) ? 0 : min;
  const numberOnChange = hoursLike ? nonNegativeHoursOnChange(onChange) : onChange;

  return (
    <div style={{ position: 'relative' }}>
      {isSelect ? (
        <select
          name={name} value={value} onChange={onSpecialChange || onChange}
          style={{ ...inputStyles, appearance: 'none', cursor: (disabled || readOnly) ? 'not-allowed' : 'pointer' }} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled}
        >
          <option value="" disabled={!!required} hidden={!!required} style={{ color: '#94a3b8' }}>{required ? '' : '— None —'}</option>
          {options.map((opt: any) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ) : asTextarea ? (
        <textarea
          name={name} value={value} onChange={onChange} rows={3} maxLength={maxLength}
          placeholder={isFocused && !disabled && !readOnly ? placeholder : " "} style={{ ...inputStyles, cursor: (disabled || readOnly) ? 'not-allowed' : 'text' }} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled} readOnly={readOnly}
        />
      ) : (
        <input
          type={type} name={name} value={value} onChange={numberOnChange} maxLength={maxLength} min={resolvedMin} max={max} step={step}
          onKeyDown={hoursLike ? blockNegativeNumberKeyDown : undefined}
          placeholder={isFocused && !disabled && !readOnly ? placeholder : " "} style={{ ...inputStyles, cursor: (disabled || readOnly) ? 'not-allowed' : 'text' }} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled} readOnly={readOnly}
        />
      )}
      <label style={labelStyles}>{label}{required && <span style={{ color: '#ef4444' }}> *</span>}</label>
      {isSelect && <ChevronDown size={16} color="#64748b" style={{ position: 'absolute', right: '16px', top: '14px', pointerEvents: 'none' }} />}
      {hasError && <span style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'block' }}>{typeof errorMsg === 'string' && errorMsg ? errorMsg.charAt(0).toUpperCase() + errorMsg.slice(1) : errorMsg}</span>}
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
  hideLabel = false,
}: {
  label: string,
  options: { id: string, label: string }[],
  value: string,
  onChange: (val: string) => void,
  placeholder?: string,
  disabled?: boolean,
  required?: boolean,
  hideLabel?: boolean,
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
    border: `1px solid ${isFocused || isOpen ? '#04A983' : '#e2e8f0'}`, borderRadius: '12px',
    outline: 'none', transition: 'all 0.2s',
    background: '#fff', color: '#0f172a',
    fontFamily: 'inherit', cursor: disabled ? 'not-allowed' : 'text',
    boxShadow: isFocused || isOpen ? '0 0 0 3px rgba(4, 169, 131, 0.1)' : 'none',
  };

  const labelStyles = {
    position: 'absolute' as const, left: '16px', top: '12px',
    fontSize: '14px', color: (isFocused || isOpen) ? '#04A983' : '#64748b', pointerEvents: 'none' as const,
    transition: 'all 0.2s', transformOrigin: 'left top',
    ...(value || isOpen || isFocused ? { transform: 'translateY(-20px) scale(0.85)', color: (isFocused || isOpen) ? '#04A983' : '#64748b', background: '#fff', padding: '0 4px', zIndex: 1 } : {})
  };

  const showFloatingLabel = !hideLabel;
  const emptyPlaceholder = hideLabel ? (placeholder || 'Select...') : (isFocused && !disabled ? placeholder : ' ');

  return (
    <div style={{ position: 'relative' }} ref={wrapperRef}>
        <div style={{ position: 'relative' }}>
        {showFloatingLabel && (
          <label style={labelStyles}>{label}{required && <span style={{ color: '#ef4444' }}> *</span>}</label>
        )}
          {!required && value && (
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
              âœ•
            </span>
          )}
          <input
            type="text"
            placeholder={
              hideLabel
                ? (isOpen ? search || emptyPlaceholder : (selectedOption ? selectedOption.label : emptyPlaceholder))
                : ((isFocused || isOpen) && !disabled ? (selectedOption ? selectedOption.label : placeholder) : " ")
            }
            value={hideLabel && !isOpen ? (selectedOption ? selectedOption.label : '') : displayValue}
            onChange={e => {
              setSearch(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onClick={() => {
              if (!disabled) setIsOpen(true);
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            disabled={disabled}
            style={inputStyles}
            required={required && !value}
          />
          {(!(!required && value)) && <ChevronDown size={16} style={{ position: 'absolute', right: 16, top: 14, color: '#64748b', pointerEvents: 'none' }} />}
        </div>

      {isOpen && !disabled && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0,
          backgroundColor: 'var(--color-surface)', border: '1px solid #e2e8f0', borderRadius: '12px',
          marginTop: '4px', zIndex: 50, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
          maxHeight: '250px', display: 'flex', flexDirection: 'column', overflowY: 'auto', overflowX: 'hidden'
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

/** Multi-user searchable dropdown (Supported By, etc.) — same look as SearchableSelect. */
export const MultiSearchableSelect = ({
  options,
  values,
  onChange,
  placeholder = 'Select users',
  disabled = false,
}: {
  options: { id: string; label: string }[];
  values: string[];
  onChange: (vals: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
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

  const selected = options.filter((o) => values.includes(o.id));
  const filteredOptions = options.filter((o) =>
    o.label.toLowerCase().includes(search.toLowerCase()),
  );

  const toggle = (id: string) => {
    if (disabled) return;
    onChange(values.includes(id) ? values.filter((v) => v !== id) : [...values, id]);
  };

  const remove = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    onChange(values.filter((v) => v !== id));
  };

  return (
    <div style={{ position: 'relative' }} ref={wrapperRef}>
      <div
        onClick={() => { if (!disabled) setIsOpen(true); }}
        style={{
          width: '100%',
          minHeight: 46,
          padding: selected.length ? '8px 40px 8px 10px' : '10px 40px 10px 14px',
          fontSize: 14,
          border: `1px solid ${isFocused || isOpen ? '#04A983' : '#e2e8f0'}`,
          borderRadius: 12,
          outline: 'none',
          background: '#fff',
          color: '#0f172a',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 6,
          cursor: disabled ? 'not-allowed' : 'text',
          boxShadow: isFocused || isOpen ? '0 0 0 3px rgba(4, 169, 131, 0.1)' : 'none',
          transition: 'all 0.2s',
          boxSizing: 'border-box',
        }}
      >
        {selected.map((s) => (
          <span
            key={s.id}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: '#ECFDF5',
              color: '#04634D',
              border: '1px solid #A7F3D0',
              borderRadius: 999,
              padding: '3px 8px',
              fontSize: 12,
              fontWeight: 600,
              maxWidth: '100%',
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.label}</span>
            {!disabled && (
              <button
                type="button"
                onClick={(e) => remove(s.id, e)}
                style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', color: '#047857', display: 'inline-flex' }}
                aria-label={`Remove ${s.label}`}
              >
                <X size={12} />
              </button>
            )}
          </span>
        ))}
        <input
          type="text"
          value={search}
          disabled={disabled}
          placeholder={selected.length ? 'Add more…' : placeholder}
          onChange={(e) => { setSearch(e.target.value); setIsOpen(true); }}
          onFocus={() => { setIsFocused(true); setIsOpen(true); }}
          onBlur={() => setIsFocused(false)}
          style={{
            border: 'none',
            outline: 'none',
            flex: 1,
            minWidth: 80,
            fontSize: 14,
            background: 'transparent',
            color: '#0f172a',
            padding: '2px 0',
          }}
        />
        <ChevronDown
          size={16}
          style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b', pointerEvents: 'none' }}
        />
      </div>

      {isOpen && !disabled && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0,
          backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: 12,
          marginTop: 4, zIndex: 50, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
          maxHeight: 260, overflowY: 'auto',
        }}>
          {filteredOptions.length === 0 ? (
            <div style={{ padding: '10px 16px', fontSize: 14, color: '#64748b', textAlign: 'center' }}>No users found</div>
          ) : filteredOptions.map((o) => {
            const checked = values.includes(o.id);
            return (
              <div
                key={o.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle(o.id)}
                style={{
                  padding: '9px 14px',
                  cursor: 'pointer',
                  fontSize: 14,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  background: checked ? '#F0FDFA' : 'transparent',
                }}
              >
                <span style={{
                  width: 18, height: 18, borderRadius: 4,
                  border: checked ? 'none' : '1.5px solid #CBD5E1',
                  background: checked ? '#04A983' : '#fff',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  {checked ? <Check size={12} color="#fff" strokeWidth={3} /> : null}
                </span>
                {o.label}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/** Stable row layout — must live outside TaskModal so inputs do not remount on each keystroke (spaces / multi-word titles). */
const CreateTaskFormRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  required?: boolean;
  align?: 'center' | 'start';
  children: React.ReactNode;
}> = ({ icon, label, required = false, align = 'center', children }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: '148px minmax(0, 1fr)',
      gap: '10px 18px',
      alignItems: align,
      width: '100%',
    }}
  >
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontSize: 13,
        fontWeight: 600,
        color: '#334155',
        paddingTop: align === 'start' ? 12 : 0,
        minHeight: align === 'center' ? 42 : undefined,
      }}
    >
      <span style={{ color: '#04A983', display: 'inline-flex', flexShrink: 0 }}>{icon}</span>
      <span>
        {label}
        {required && <span style={{ color: '#ef4444' }}> *</span>}
      </span>
    </div>
    <div style={{ minWidth: 0 }}>{children}</div>
  </div>
);

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  projectId?: string;
  stageInstanceId?: string;
  task?: any;
  prefillData?: any;
  viewOnly?: boolean;
  /** Render as a full page (no overlay) instead of a modal dialog. */
  asPage?: boolean;
}

const getInitialFormState = (projId = '', stageId = '', priority = 'medium') => ({
  title: '',
  task_code: '',
  description: '',
  project: projId || '',
  assignee: '',
  secondary_assignee: '',
  reviewer: '',
  priority,
  planned_start_date: '',
  due_date: '',
  estimated_hours: '',
  recommended_hours: '',
  completion_percentage: 0,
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
  stage_instance: stageId || '',
  task_type: 'ad_hoc',
  status: 'created',
  checklist_template: '',
  is_checklist_mandatory: false,
  completion_notes: '',
  reschedule_date: '',
  reschedule_comment: '',
  on_hold_reason: '',
  blocked_reason: '',
  cancellation_reason: '',
});

export type TaskFormData = {
  title: string;
  task_code: string;
  description: string;
  project: string;
  assignee: string;
  secondary_assignee: string;
  reviewer: string;
  priority: string;
  planned_start_date: string;
  due_date: string;
  estimated_hours: string | number;
  recommended_hours: string | number;
  completion_percentage: string | number;
  is_recurring: boolean;
  repeat_type: string;
  days_of_week: number[];
  days_of_month: number[];
  custom_interval: number;
  custom_interval_unit: string;
  end_type: string;
  end_after_count: number;
  end_on_date: string;
  recurring_status: string;
  stage_instance: string;
  task_type: string;
  status: string;
  checklist_template: string;
  is_checklist_mandatory: boolean;
  completion_notes: string;
  reschedule_date: string;
  reschedule_comment: string;
  on_hold_reason: string;
  blocked_reason: string;
  cancellation_reason: string;
  [key: string]: any;
};

export const TaskModal: React.FC<TaskModalProps> = ({ isOpen, onClose, onSuccess, projectId, stageInstanceId, task, prefillData, viewOnly = false, asPage = false }) => {
  const { user, activeBranchId } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'manager';
  const queryClient = useQueryClient();
  const { defaultTaskPriority } = useUserTaskDefaults();
  const createPriorityDefault = defaultTaskPriority || 'medium';
  const priorityTouchedRef = useRef(false);
  
  const [formData, setFormData] = useState<TaskFormData>(() => getInitialFormState(projectId, stageInstanceId, createPriorityDefault));
  const [submitting, setSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [successData, setSuccessData] = useState<{ title: string, message: string } | null>(null);
  const [dateErrors, setDateErrors] = useState<Record<string, string>>({});
  const [isCodeManual, setIsCodeManual] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [tags, setTags] = useState('');
  const [notes, setNotes] = useState('');
  const [supportedByIds, setSupportedByIds] = useState<string[]>([]);
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [actionItems, setActionItems] = useState<Array<{
    id: string;
    title: string;
    owner: string;
    due_date: string;
    status: string;
  }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isOverdue = task?.due_date && new Date(task.due_date) < new Date(new Date().toDateString());

  const originalDueDate = task?.due_date ? String(task.due_date).substring(0, 10) : '';
  const isCompleted = formData.status === 'completed' || Number(formData.completion_percentage) === 100;
  
  const isChangingDueDate = !!task && !isCompleted && (
    (formData.due_date !== originalDueDate && !!formData.due_date && !!originalDueDate) || 
    (isOverdue && !!formData.reschedule_date && formData.reschedule_date !== originalDueDate && !!originalDueDate)
  );

  // Fetch lookups
  const { data: allTasksData } = useQuery({
    queryKey: ['all_tasks_code_check_modal'],
    queryFn: async () => {
      const res = await api.get('/tasks/v1/tasks-options/');
      return res.data;
    },
    enabled: isOpen,
    staleTime: 0,
  });
  const allTasks = allTasksData?.results || (Array.isArray(allTasksData) ? allTasksData : []);

  // Lean options endpoint for project pickers (id + labels only).
  const { data: projectsData } = useQuery({
    queryKey: ['task_modal_projects', activeBranchId],
    queryFn: async () => {
      const res = await api.get('/projects/v1/projects-options/?active_only=true');
      return res.data;
    },
    enabled: isOpen,
  });

  const { users } = useUsersQuery({ enabled: isOpen });

  const { data: checklistsData } = useQuery({
    queryKey: ['checklists'],
    queryFn: async () => {
      const res = await api.get('/product-types/v1/checklist-repositories-list/');
      return res.data;
    },
    enabled: isOpen && !task,
  });

  const { data: stagesData } = useQuery({
    queryKey: ['stages', formData.project],
    queryFn: async () => {
      const res = await api.get(`/projects/v1/stage-instances-options/?project=${formData.project}`);
      return res.data;
    },
    enabled: isOpen && !!formData.project,
  });

  const projects = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const checklists = checklistsData?.results || (Array.isArray(checklistsData) ? checklistsData : []);
  const stages = stagesData?.results || (Array.isArray(stagesData) ? stagesData : []);

  useEffect(() => {
    if (isOpen) {
      if (task) {
        priorityTouchedRef.current = true; // edit mode — keep stored task priority
        setFormData({
          title: task.title || '',
          task_code: task.task_code || '',
          description: task.description || '',
          project: task.project || projectId || '',
          assignee: task.assignee || '',
          secondary_assignee: task.secondary_assignee || '',
          reviewer: task.reviewer || '',
          priority: task.priority || 'medium',
          planned_start_date: task.planned_start_date ? String(task.planned_start_date).substring(0, 10) : (task.project_planned_start_date ? String(task.project_planned_start_date).substring(0, 10) : ''),
          due_date: task.due_date ? String(task.due_date).substring(0, 10) : (task.project_planned_end_date ? String(task.project_planned_end_date).substring(0, 10) : ''),
          estimated_hours: task.estimated_hours || '',
          recommended_hours: task.total_actual_hours || task.recommended_hours || '',
          completion_percentage: (task.completion_percentage !== undefined && task.completion_percentage !== null) ? task.completion_percentage : '',
          is_recurring: task.is_recurring || false,
          repeat_type: task.recurrence_rule?.repeat_type || 'daily',
          days_of_week: task.recurrence_rule?.days_of_week || ([] as number[]),
          days_of_month: task.recurrence_rule?.days_of_month || ([] as number[]),
          custom_interval: task.recurrence_rule?.custom_interval || 1,
          custom_interval_unit: task.recurrence_rule?.custom_interval_unit || 'days',
          end_type: task.recurrence_rule?.end_type || 'never',
          end_after_count: task.recurrence_rule?.end_after_count || 10,
          end_on_date: task.recurrence_rule?.end_on_date ? String(task.recurrence_rule.end_on_date).substring(0, 10) : '',
          recurring_status: task.recurrence_rule?.is_ended ? 'ended' : (task.recurrence_rule?.is_paused ? 'paused' : 'active'),
          stage_instance: task.stage_instance || '',
          task_type: task.task_type || 'ad_hoc',
          status: task.status || 'created',
          checklist_template: '',
          is_checklist_mandatory: false,
          completion_notes: task.completion_notes || '',
          reschedule_date: (task.reschedule_date && task.reschedule_date !== task.due_date) ? String(task.reschedule_date).substring(0, 10) : '',
          reschedule_comment: '',
          on_hold_reason: task.on_hold_reason || '',
          blocked_reason: task.blocked_reason || '',
          cancellation_reason: task.cancellation_reason || '',
        });
        setIsCodeManual(true);
        setCodeError('');
        setSupportedByIds(task.secondary_assignee ? [String(task.secondary_assignee)] : []);
        setNotes(task.completion_notes || '');
        setTags('');
        setAttachmentFiles([]);
        setActionItems([]);
      } else if (prefillData) {
        priorityTouchedRef.current = true; // prefilled from stage/template — keep that priority
        const prefillTitle = prefillData.name || prefillData.title || '';
        let generatedCode = '';
        if (prefillTitle.length >= 3) {
          generatedCode = getNextUniqueEntityCode(prefillTitle, allTasks, 'task_code', task?.id);
        }
        
        setFormData({
          title: prefillTitle,
          task_code: generatedCode,
          description: prefillData.description || '',
          project: prefillData.project || projectId || '',
          assignee: prefillData.assignee || '',
          secondary_assignee: '',
          reviewer: prefillData.reviewer_id || prefillData.reviewer || '',
          priority: prefillData.priority || createPriorityDefault,
          planned_start_date: '',
          due_date: '',
          estimated_hours: prefillData.estimated_hours || '',
          recommended_hours: '',
          completion_percentage: 0,
          is_recurring: false,
          repeat_type: 'daily',
          days_of_week: [],
          days_of_month: [],
          custom_interval: 1,
          custom_interval_unit: 'days',
          end_type: 'never',
          end_after_count: 10,
          end_on_date: '',
          recurring_status: 'active',
          stage_instance: prefillData.stage_instance || stageInstanceId || '',
          task_type: prefillData.task_type || 'predefined',
          status: 'created',
          checklist_template: '',
          is_checklist_mandatory: false,
          completion_notes: '',
          reschedule_date: '',
          reschedule_comment: '',
          on_hold_reason: '',
          blocked_reason: '',
          cancellation_reason: '',
        });
      } else {
        // Create mode: always start with a clean form (no draft retention)
        priorityTouchedRef.current = false;
        setFormData(getInitialFormState(projectId, stageInstanceId, createPriorityDefault));
        setIsCodeManual(false);
        setCodeError('');
        setDateErrors({});
        setTags('');
        setNotes('');
        setSupportedByIds([]);
        setAttachmentFiles([]);
        setActionItems([]);
      }
      setSuccessData(null);
    }
  }, [isOpen, task, projectId, prefillData, stageInstanceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Apply async-loaded user default priority on create without overriding a manual pick
  useEffect(() => {
    if (!isOpen || task || prefillData || viewOnly || priorityTouchedRef.current) return;
    setFormData((prev) => (
      prev.priority === createPriorityDefault
        ? prev
        : { ...prev, priority: createPriorityDefault }
    ));
  }, [createPriorityDefault, isOpen, task, prefillData, viewOnly]);

  const resetCreateForm = () => {
    priorityTouchedRef.current = false;
    setFormData(getInitialFormState(projectId, stageInstanceId, createPriorityDefault));
    setIsCodeManual(false);
    setCodeError('');
    setDateErrors({});
    setSuccessData(null);
    setTags('');
    setNotes('');
    setSupportedByIds([]);
    setAttachmentFiles([]);
    setActionItems([]);
    // Clear any leftover drafts from older builds
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith('zitrflow_task_draft_'))
        .forEach((k) => sessionStorage.removeItem(k));
    } catch (e) {}
  };

  const handleClose = () => {
    if (!task && !prefillData && !viewOnly) {
      resetCreateForm();
    }
    onClose();
  };

  useEffect(() => {
    if (isOpen && !task && formData.project && projects.length > 0) {
      if (!formData.planned_start_date || !formData.due_date) {
        const selectedProject = projects.find((p: any) => p.id === formData.project);
        if (selectedProject) {
          setFormData(prev => ({
            ...prev,
            planned_start_date: prev.planned_start_date || (selectedProject.planned_start_date ? String(selectedProject.planned_start_date).substring(0, 10) : ''),
            due_date: prev.due_date || (selectedProject.planned_end_date ? String(selectedProject.planned_end_date).substring(0, 10) : '')
          }));
        }
      }
    }
  }, [isOpen, task, formData.project, projects]);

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

  const calculateNextOccurrenceDate = () => {
    if (!task?.due_date || !formData.is_recurring) return 'N/A';
    if (formData.recurring_status === 'ended') return 'Ended';

    const base = new Date(task.due_date);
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
    if (!formData.title || !formData.assignee || !formData.description?.trim() || !formData.planned_start_date || !formData.due_date || !formData.reviewer) {
      toast.error('Task, Responsible, Action, Timeline, and Reporting To are required');
      return;
    }

    if (formData.task_code && formData.task_code.trim()) {
      const normalized = formData.task_code.trim().toLowerCase().replace(/\s+/g, '');
      const isDup = allTasks.some((t: any) =>
        t.task_code
        && t.task_code.trim().toLowerCase().replace(/\s+/g, '') === normalized
        && t.id !== task?.id
      );
      if (isDup) {
        setCodeError(DUPLICATE_CODE_MSG);
        toast.error(DUPLICATE_CODE_MSG);
        return;
      }
    }

    const hoursErr =
      validateHoursNonNegative(formData.estimated_hours) ||
      validateHoursNonNegative(formData.recommended_hours);
    if (hoursErr) {
      toast.error(hoursErr);
      return;
    }

    const errors = validateDates(formData);
    if (Object.keys(errors).length > 0) {
      toast.error(Object.values(errors)[0]);
      setDateErrors(errors);
      return;
    }

    const parentDue = toApiDate(formData.due_date) || String(formData.due_date || '').substring(0, 10);
    const invalidActionDue = actionItems.find((item) => {
      if (!item.title?.trim() || !item.due_date) return false;
      const itemDue = toApiDate(item.due_date) || String(item.due_date).substring(0, 10);
      return !!(parentDue && itemDue && itemDue > parentDue);
    });
    if (invalidActionDue) {
      toast.error(
        "The task's due date is earlier, so the additional action item's due date cannot go past it.",
      );
      return;
    }

    const selectedProject = formData.project
      ? projects.find((p: any) => p.id === formData.project)
      : null;
    const isProjectCompleted = selectedProject?.status === 'completed';
    const isAdditionalTask = isProjectCompleted || formData.task_type === 'additional' || (formData as any).is_additional || formData.is_recurring || task?.is_additional || task?.task_type === 'additional';

    // Project date bounds only apply when a project is linked
    if (selectedProject) {
      if (selectedProject.planned_start_date && formData.planned_start_date < selectedProject.planned_start_date) {
        toast.error(`Task start date cannot be earlier than the project's start date (${selectedProject.planned_start_date})`);
        return;
      }

      if (!isAdditionalTask && selectedProject.planned_end_date && formData.due_date > selectedProject.planned_end_date) {
        toast.error(`Task due date cannot be beyond the project's due date (${selectedProject.planned_end_date})`);
        return;
      }

      if (!isAdditionalTask && selectedProject.planned_end_date && formData.reschedule_date && formData.reschedule_date > selectedProject.planned_end_date) {
        toast.error(`Rescheduled due date cannot be beyond the project's due date (${selectedProject.planned_end_date})`);
        return;
      }
    }

    if (formData.stage_instance && stages.length > 0) {
      const selectedStage = stages.find((s: any) => String(s.id) === String(formData.stage_instance));
      if (selectedStage) {
        const stageStart = selectedStage.planned_start_date ? String(selectedStage.planned_start_date).substring(0, 10) : '';
        const stageEnd = selectedStage.planned_end_date ? String(selectedStage.planned_end_date).substring(0, 10) : '';
        if (stageStart && formData.planned_start_date < stageStart) {
          toast.error(`Task planned start date cannot be earlier than stage '${selectedStage.name}' start date (${stageStart})`);
          return;
        }
        if (!isAdditionalTask && stageEnd && formData.due_date > stageEnd) {
          toast.error(`Task due date cannot be later than stage '${selectedStage.name}' end date (${stageEnd})`);
          return;
        }
      }
    }

    if (isChangingDueDate && !formData.reschedule_comment) {
      toast.error('Reschedule comment is required when changing the due date');
      return;
    }

    if (formData.reschedule_date && formData.reschedule_date !== formData.due_date && !formData.reschedule_comment) {
      toast.error('Reschedule comment is required when you provide a new reschedule date');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = { ...formData };
      if (payload.task_code) {
        payload.task_code = String(payload.task_code).replace(/\s+/g, '');
      }
      // Tags / Notes / Supported By (extra create-form fields)
      const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean);
      if (tagList.length) {
        const tagLine = `Tags: ${tagList.join(', ')}`;
        payload.description = payload.description
          ? `${payload.description}\n\n${tagLine}`
          : tagLine;
      }
      if (notes.trim()) {
        payload.completion_notes = notes.trim();
      }
      const supporters = supportedByIds.filter((id) => id && !isSameAssignee(users, formData.assignee, id));
      payload.secondary_assignee = supporters[0] || null;
      if (supporters.length > 0) {
        const names = supporters
          .map((id) => userOptions.find((u) => u.id === id)?.label || id)
          .filter(Boolean);
        const supportLine = `Supported By: ${names.join(', ')}`;
        payload.description = payload.description
          ? `${payload.description}\n\n${supportLine}`
          : supportLine;
      }
      if (formData.reschedule_date && formData.reschedule_date !== formData.due_date) {
        const nextDue = toApiDate(formData.reschedule_date);
        payload.due_date = nextDue;
        payload.reschedule_date = nextDue;
      }
      if (isProjectCompleted || isAdditionalTask) {
        payload.is_additional = true;
        payload.task_type = 'additional';
      }
      delete payload.checklist_template;
      delete payload.is_checklist_mandatory;
      if (!payload.project) payload.project = null;
      if (!payload.secondary_assignee || isSameAssignee(users, payload.assignee, payload.secondary_assignee)) payload.secondary_assignee = null;
      if (!payload.reviewer) payload.reviewer = null;
      if (!payload.stage_instance) payload.stage_instance = null;
      if (!payload.recommended_hours) payload.recommended_hours = null;
      if (!payload.estimated_hours) payload.estimated_hours = null;
      // DRF DateField rejects "" — always send YYYY-MM-DD or null
      normalizePayloadDates(payload, [
        'planned_start_date',
        'due_date',
        'original_due_date',
        'reschedule_date',
        'actual_start_date',
        'actual_end_date',
        'end_on_date',
      ]);
      if (payload.status === 'completed' || Number(payload.completion_percentage) === 100) {
        payload.completion_percentage = 100;
        payload.status = isAdmin ? 'completed' : 'under_review';
      } else if (payload.completion_percentage === '') {
        payload.completion_percentage = 0;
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
          end_on_date: formData.end_type === 'on_date' ? toApiDate(formData.end_on_date) : null,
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



      if (task) {
        const res = await api.patch(`/tasks/v1/tasks-retrieve-update-destroy/${task.id}/`, payload);
        // Backend returns HTTP 200 for both success AND logical failures — must check status field
        if (res.data?.status === 'failed') {
          toast.error(res.data?.message || 'Failed to update task');
          setSubmitting(false);
          return;
        }
        // Immediately update query cache with updated task data
        queryClient.setQueryData(['all_tasks_code_check_modal'], (old: any) => {
          if (!old) return old;
          const results = Array.isArray(old.results)
            ? old.results.map((t: any) => (t.id === task.id ? { ...t, ...res.data } : t))
            : old.results;
          return { ...old, results };
        });
        queryClient.invalidateQueries({ queryKey: ['all_tasks_code_check_modal'] });
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        invalidateAllTaskQueries(queryClient, { projectId: formData.project, taskId: task?.id });

        setSuccessData({
          title: 'Task Updated Successfully',
          message: `Task "${formData.title}" (${formData.task_code}) has been updated.`
        });
      } else {
        const res = await api.post('/tasks/v1/tasks-list/', payload);
        if (res.data?.status === 'failed') {
          const failMsg = res.data?.message || 'Failed to create task';
          if (isDuplicateCodeError(res.data, 'task_code') || /code already exists/i.test(String(failMsg))) {
            setCodeError(DUPLICATE_CODE_MSG);
            toast.error(DUPLICATE_CODE_MSG);
          } else {
            toast.error(failMsg);
          }
          setSubmitting(false);
          return;
        }

        // Immediately update query cache with new task code so next task creation has fresh data
        queryClient.setQueryData(['all_tasks_code_check_modal'], (old: any) => {
          if (!old) return { count: 1, results: [res.data] };
          const results = Array.isArray(old.results) ? [res.data, ...old.results] : [res.data];
          return {
            ...old,
            count: (old.count || 0) + 1,
            results,
          };
        });
        queryClient.invalidateQueries({ queryKey: ['all_tasks_code_check_modal'] });
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        invalidateAllTaskQueries(queryClient, { projectId: formData.project, taskId: res.data?.id });

        if (formData.checklist_template) {
          await api.post(`/tasks/v1/task-assign-checklist/${res.data.id}/`, {
            template_id: formData.checklist_template,
            is_mandatory: formData.is_checklist_mandatory
          });
        }

        const createdTaskId = res.data?.id || res.data?.data?.id;
        // Persist Additional Action Items as subtasks
        for (const item of actionItems) {
          if (!item.title?.trim()) continue;
          try {
            await api.post('/tasks/v1/subtasks-list/', {
              task: createdTaskId,
              title: item.title.trim(),
              assignee: item.owner || formData.assignee || null,
              due_date: toApiDate(item.due_date) || toApiDate(formData.due_date),
              planned_start_date: toApiDate(formData.planned_start_date),
              status: item.status === 'not_started' ? 'created' : (item.status || 'created'),
              priority: formData.priority || 'medium',
            });
          } catch (subErr) {
            console.warn('Failed to create action item subtask', subErr);
          }
        }

        // Upload attachments linked to the new task
        for (const file of attachmentFiles) {
          try {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('name', file.name);
            if (formData.project) fd.append('project', formData.project);
            fd.append('object_type', 'task');
            fd.append('object_id', String(createdTaskId));
            fd.append('upload_note', 'Attached during task creation');
            await api.post('/documents/', fd);
          } catch (docErr) {
            console.warn('Failed to upload attachment', docErr);
          }
        }

        resetCreateForm();

        setSuccessData({
          title: 'Task Created Successfully',
          message: `Task "${formData.title}" (${formData.task_code || res.data.task_code}) has been created.`
        });
      }
    } catch (err: any) {
      let errorMsg = `Failed to ${task ? 'update' : 'create'} task`;
      const errData = err?.response?.data;
      if (errData) {
        if (typeof errData === 'string') {
          errorMsg = errData;
        } else if (errData.detail) {
          errorMsg = errData.detail;
        } else if (typeof errData === 'object') {
          if (errData.message) {
            errorMsg = errData.message;
          } else if (errData.title) {
             errorMsg = Array.isArray(errData.title) ? errData.title[0] : errData.title;
          } else {
             const firstKey = Object.keys(errData)[0];
             errorMsg = Array.isArray(errData[firstKey]) ? errData[firstKey][0] : errData[firstKey];
          }
        }
      }
      if (typeof errorMsg === 'string' && errorMsg.trim()) {
        const trimmed = errorMsg.trim();
        errorMsg = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
      }
      if (isDuplicateCodeError(errData, 'task_code')) {
        setCodeError(DUPLICATE_CODE_MSG);
        errorMsg = DUPLICATE_CODE_MSG;
      }
      toast.error(errorMsg);
      
      setTimeout(() => {
        const errorField = document.querySelector('.border-danger');
        if (errorField) {
          errorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
          (errorField as HTMLElement).focus();
        } else {
          // Fallback selection if no red border class is used in this component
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

  const handleDelete = async () => {
    if (!task?.id) return;
    try {
      await api.delete(`/tasks/v1/tasks-retrieve-update-destroy/${task.id}/`);
      setSuccessData({
        title: 'Task Deleted Successfully',
        message: `Task "${task.title}" has been deleted.`
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to delete task');
    }
  };

  const nextTaskNumber = (allTasksData?.count || (Array.isArray(allTasks) ? allTasks.length : 0)) + 1;

  const validateDates = (data: any) => {
    const newErrors: Record<string, string> = {};
    const selectedStage = stages.find((s: any) => String(s.id) === String(data.stage_instance));
    const selectedProject = projects.find((p: any) => String(p.id) === String(data.project));

    const boundaryStart = selectedStage?.planned_start_date ? String(selectedStage.planned_start_date).substring(0, 10) : (selectedProject?.planned_start_date ? String(selectedProject.planned_start_date).substring(0, 10) : '');
    const boundaryEnd = selectedStage?.planned_end_date ? String(selectedStage.planned_end_date).substring(0, 10) : (selectedProject?.planned_end_date ? String(selectedProject.planned_end_date).substring(0, 10) : '');
    const boundaryName = selectedStage ? `stage '${selectedStage.name}'` : 'project';

    if (data.planned_start_date && boundaryStart && data.planned_start_date < boundaryStart) {
      newErrors.planned_start_date = `Task start date cannot be earlier than ${boundaryName} start date (${boundaryStart})`;
    }

    if (data.reschedule_date) {
      if (boundaryEnd && data.reschedule_date > boundaryEnd) {
        newErrors.reschedule_date = `Rescheduled due date cannot be later than ${boundaryName} end date (${boundaryEnd})`;
      }
      if (data.planned_start_date && data.reschedule_date < data.planned_start_date) {
        newErrors.reschedule_date = 'Rescheduled date cannot be earlier than Start Date.';
      }
    } else if (data.due_date && boundaryEnd && data.due_date > boundaryEnd) {
       newErrors.due_date = `Due date cannot be later than ${boundaryName} end date (${boundaryEnd})`;
    }

    return newErrors;
  };

  const handleInputChange = (e: any) => {
    let { name, value } = e.target;
    if (name === 'priority') {
      priorityTouchedRef.current = true;
    }
    setFormData(prev => {
      const newState = { ...prev, [name]: value };
      if (name === 'status' && value === 'completed') {
        newState.completion_percentage = '100';
      } else if (name === 'status' && value !== 'completed' && Number(prev.completion_percentage) === 100) {
        newState.completion_percentage = '90';
      } else if (name === 'completion_percentage') {
        if (value !== '' && value !== null && value !== undefined) {
          let valNum = Number(value);
          if (!isNaN(valNum)) {
            if (valNum > 100) { valNum = 100; newState.completion_percentage = '100'; }
            else if (valNum < 0) { valNum = 0; newState.completion_percentage = '0'; }
            if (valNum === 100) {
              newState.status = 'completed';
            } else if ((prev.status === 'completed' || prev.status === 'under_review') && valNum < 100) {
              newState.status = 'in_progress';
            }
          }
        }
      }
      if (name === 'title' && !task && !isCodeManual) {
        if (value.length >= 3) {
          newState.task_code = getNextUniqueEntityCode(value, allTasks, 'task_code', task?.id);
          setCodeError('');
        } else {
          newState.task_code = '';
          setCodeError('');
        }
      }
      if (name === 'task_code') {
        setIsCodeManual(true);
        // Strip spaces from typed codes so they stay API-safe
        const cleaned = String(value || '').replace(/\s+/g, '');
        if (cleaned !== value) {
          newState.task_code = cleaned;
          value = cleaned;
        }
        if (cleaned.trim()) {
          const normalized = cleaned.trim().toLowerCase();
          const isDup = allTasks.some((t: any) =>
            t.task_code
            && t.task_code.trim().toLowerCase().replace(/\s+/g, '') === normalized
            && t.id !== task?.id
          );
          setCodeError(isDup ? DUPLICATE_CODE_MSG : '');
        } else {
          setCodeError('');
        }
      }
      if (name === 'due_date' && prev.reschedule_date === prev.due_date) {
        newState.reschedule_date = value;
      }

      if (['planned_start_date', 'due_date', 'reschedule_date', 'stage_instance', 'project'].includes(name)) {
        const errors = validateDates(newState);
        setDateErrors(err => ({
          ...err,
          planned_start_date: errors.planned_start_date || '',
          reschedule_date: errors.reschedule_date || '',
          due_date: errors.due_date || ''
        }));
      }

      return newState;
    });
  };

  const fieldLabel = (icon: React.ReactNode, text: string, required = false) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 13, fontWeight: 600, color: '#334155' }}>
      <span style={{ color: '#04A983', display: 'inline-flex' }}>{icon}</span>
      <span>{text}{required && <span style={{ color: '#ef4444' }}> *</span>}</span>
    </div>
  );

  const inputBase: React.CSSProperties = {
    width: '100%',
    padding: '11px 14px',
    fontSize: 14,
    border: '1px solid #e2e8f0',
    borderRadius: 10,
    outline: 'none',
    background: '#fff',
    color: '#0f172a',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  };

  const PRIORITY_PILLS = [
    { value: 'critical', label: 'Critical', color: '#ef4444', bg: '#fef2f2', border: '#fecaca' },
    { value: 'high', label: 'High', color: '#f97316', bg: '#fff7ed', border: '#fed7aa' },
    { value: 'medium', label: 'Medium', color: '#04A983', bg: '#ecfdf5', border: '#a7f3d0' },
    { value: 'low', label: 'Low', color: '#3b82f6', bg: '#eff6ff', border: '#bfdbfe' },
  ];

  const STATUS_OPTIONS = [
    { value: 'created', label: 'Created' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'on_hold', label: 'On Hold' },
    { value: 'blocked', label: 'Blocked' },
    { value: 'waiting_for_client', label: 'Waiting for Client' },
    { value: 'under_review', label: 'Under Review' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const ACTION_ITEM_STATUSES = [
    { value: 'created', label: 'Created' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'completed', label: 'Completed' },
  ];

  const userOptions = users.map((u: any) => ({ id: String(u.id), label: u.full_name || u.email }));
  const supporterOptions = userOptions.filter((u) => u.id !== String(formData.assignee || ''));

  const addActionItem = () => {
    if (viewOnly) return;
    setActionItems((prev) => [
      ...prev,
      {
        id: `ai-${Date.now()}-${prev.length}`,
        title: '',
        owner: formData.assignee || '',
        due_date: formData.due_date || '',
        status: 'created',
      },
    ]);
  };

  const updateActionItem = (id: string, patch: Partial<(typeof actionItems)[0]>) => {
    setActionItems((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeActionItem = (id: string) => {
    setActionItems((prev) => prev.filter((row) => row.id !== id));
  };

  const parentTaskDueDate = toApiDate(formData.due_date) || String(formData.due_date || '').substring(0, 10);
  const ACTION_ITEM_DUE_PAST_PARENT_MSG =
    "The task's due date is earlier, so the additional action item's due date cannot go past it.";
  const getActionItemDueError = (dueDate: string) => {
    if (!dueDate || !parentTaskDueDate) return '';
    const itemDue = toApiDate(dueDate) || String(dueDate).substring(0, 10);
    return itemDue > parentTaskDueDate ? ACTION_ITEM_DUE_PAST_PARENT_MSG : '';
  };

  return (
    <>
      <div
        className={asPage ? 'create-task-page' : 'modal-overlay'}
        style={asPage ? {
          width: '100%',
          maxWidth: 1200,
          margin: '0 auto',
          padding: '0 0 32px',
        } : {
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(4px)',
          zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
        }}
      >
        <div
          style={asPage ? {
            background: '#f8fafc',
            borderRadius: 16,
            width: '100%',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          } : {
            background: '#f8fafc',
            borderRadius: 16,
            width: '100%',
            maxWidth: 1120,
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '94vh',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div style={{
            padding: '16px 24px', background: '#fff', borderBottom: '1px solid #e2e8f0',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 10,
                background: 'linear-gradient(135deg, #04A983, #04634D)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <Plus color="#fff" size={18} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#0f172a' }}>
                  {viewOnly ? 'View Task' : task ? 'Edit Task' : 'Create Task'}
                </h2>
                {!viewOnly && !task && (
                  <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>
                    Add a new task with clear responsibility, action, timeline and support.
                  </p>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                style={{
                  padding: '10px 18px', borderRadius: 10, fontSize: 14, fontWeight: 600,
                  color: '#64748b', background: '#fff', border: '1px solid #e2e8f0', cursor: 'pointer',
                }}
              >
                {viewOnly ? 'Close' : 'Cancel'}
              </button>
              {!viewOnly && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={(e) => handleSubmit(e as any)}
                  style={{
                    padding: '10px 18px', borderRadius: 10, fontSize: 14, fontWeight: 600, color: '#fff',
                    background: submitting ? '#94a3b8' : '#04A983',
                    border: 'none', cursor: submitting ? 'not-allowed' : 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                    boxShadow: '0 4px 12px rgba(4,169,131,0.25)',
                  }}
                >
                  <Check size={16} />
                  {submitting ? (task ? 'Saving...' : 'Saving...') : (task ? 'Save Task' : 'Save Task')}
                </button>
              )}
              {!asPage && (
                <button
                  type="button"
                  onClick={handleClose}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 6 }}
                >
                  <X size={20} />
                </button>
              )}
            </div>
          </div>

          {/* Body */}
          <div className="hide-scrollbar" style={{ padding: 20, overflowY: asPage ? 'visible' : 'auto', flex: 1 }}>
            <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.9fr) minmax(260px, 0.78fr)', gap: 20, alignItems: 'start' }}>
              {/* LEFT COLUMN */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <CreateTaskFormRow icon={<Target size={15} />} label="Task" required>
                    <input
                      name="title"
                      value={formData.title}
                      onChange={handleInputChange}
                      disabled={viewOnly}
                      placeholder="Enter the task (what needs to be done)"
                      required
                      style={inputBase}
                    />
                  </CreateTaskFormRow>

                  <CreateTaskFormRow icon={<User size={15} />} label="Responsible" required>
                    <SearchableSelect
                      label="Responsible"
                      hideLabel
                      options={userOptions}
                      value={formData.assignee}
                      onChange={(userId) => {
                        setSupportedByIds((prev) => prev.filter((id) => id !== String(userId || '')));
                        setFormData({
                          ...formData,
                          assignee: userId,
                          secondary_assignee: isSameAssignee(users, userId, formData.secondary_assignee) ? '' : formData.secondary_assignee,
                        });
                      }}
                      required
                      disabled={viewOnly}
                      placeholder="Select responsible person"
                    />
                  </CreateTaskFormRow>

                  <CreateTaskFormRow icon={<FileText size={15} />} label="Action" required align="start">
                    <textarea
                      name="description"
                      value={formData.description}
                      onChange={handleInputChange}
                      disabled={viewOnly}
                      rows={3}
                      maxLength={500}
                      placeholder="Specify the key action(s) to be taken"
                      style={{ ...inputBase, resize: 'vertical' }}
                    />
                    <div style={{ textAlign: 'right', fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
                      {(formData.description || '').length}/500
                    </div>
                  </CreateTaskFormRow>

                  <CreateTaskFormRow icon={<Calendar size={15} />} label="Timeline" required align="start">
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>Start Date</div>
                        <input
                          type="date"
                          name="planned_start_date"
                          value={formData.planned_start_date}
                          onChange={handleInputChange}
                          disabled={viewOnly}
                          required
                          style={inputBase}
                        />
                        {dateErrors.planned_start_date && (
                          <div style={{ color: '#ef4444', fontSize: 12, marginTop: 4 }}>{dateErrors.planned_start_date}</div>
                        )}
                      </div>
                      <div>
                        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>Due Date</div>
                        <input
                          type="date"
                          name="due_date"
                          value={formData.due_date}
                          onChange={handleInputChange}
                          disabled={viewOnly || !!task}
                          required
                          style={inputBase}
                        />
                        {dateErrors.due_date && (
                          <div style={{ color: '#ef4444', fontSize: 12, marginTop: 4 }}>{dateErrors.due_date}</div>
                        )}
                      </div>
                    </div>
                  </CreateTaskFormRow>

                  <CreateTaskFormRow icon={<User size={15} />} label="Reporting To" required>
                    <SearchableSelect
                      label="Reporting To"
                      hideLabel
                      options={userOptions}
                      value={formData.reviewer}
                      onChange={(userId) => setFormData({ ...formData, reviewer: userId })}
                      required
                      disabled={viewOnly}
                      placeholder="Select the person to report to"
                    />
                    {formData.assignee && formData.reviewer && formData.assignee === formData.reviewer && (
                      <div style={{ fontSize: 12.5, color: '#eab308', marginTop: 6, display: 'flex', alignItems: 'flex-start', gap: 6, fontWeight: 500 }}>
                        <AlertCircle size={14} style={{ marginTop: 2, flexShrink: 0 }} />
                        Responsible and Reporting To are the same person.
                      </div>
                    )}
                  </CreateTaskFormRow>

                  <CreateTaskFormRow icon={<Users size={15} />} label="Supported By" align="start">
                    <MultiSearchableSelect
                      options={supporterOptions}
                      values={supportedByIds.filter((id) => id !== String(formData.assignee || ''))}
                      onChange={(vals) => {
                        const cleaned = vals.filter((id) => id !== String(formData.assignee || ''));
                        setSupportedByIds(cleaned);
                        setFormData((prev) => ({
                          ...prev,
                          secondary_assignee: cleaned[0] || '',
                        }));
                      }}
                      disabled={viewOnly}
                      placeholder="Select supporting users"
                    />
                  </CreateTaskFormRow>

                  <CreateTaskFormRow icon={<Flag size={15} />} label="Priority" required>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      {PRIORITY_PILLS.map((p) => {
                        const active = formData.priority === p.value;
                        return (
                          <button
                            key={p.value}
                            type="button"
                            disabled={viewOnly}
                            onClick={() => {
                              priorityTouchedRef.current = true;
                              setFormData({ ...formData, priority: p.value });
                            }}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: 6,
                              padding: '8px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600,
                              color: p.color,
                              background: active ? p.bg : '#fff',
                              border: `1.5px solid ${active ? p.color : p.border}`,
                              cursor: viewOnly ? 'not-allowed' : 'pointer',
                              boxShadow: active ? `0 0 0 3px ${p.bg}` : 'none',
                            }}
                          >
                            <Flag size={13} /> {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </CreateTaskFormRow>
                </div>

                {/* Additional Action Items */}
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#0f172a', fontSize: 15 }}>
                        <ListChecks size={16} color="#04A983" /> Additional Action Items
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                        Add line-by-line action items, owners and due dates.
                      </div>
                    </div>
                    {!viewOnly && (
                      <button
                        type="button"
                        onClick={addActionItem}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 6,
                          background: '#04A983', color: '#fff', border: 'none', borderRadius: 10,
                          padding: '8px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                        }}
                      >
                        <Plus size={14} /> Add Action Item
                      </button>
                    )}
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', color: '#64748b', textAlign: 'left' }}>
                          <th style={{ padding: '10px 8px', fontWeight: 600, width: 36 }}>#</th>
                          <th style={{ padding: '10px 8px', fontWeight: 600 }}>Action Item</th>
                          <th style={{ padding: '10px 8px', fontWeight: 600, width: 160 }}>Owner</th>
                          <th style={{ padding: '10px 8px', fontWeight: 600, width: 140 }}>Due Date</th>
                          <th style={{ padding: '10px 8px', fontWeight: 600, width: 140 }}>Status</th>
                          <th style={{ padding: '10px 8px', fontWeight: 600, width: 40 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {actionItems.length === 0 && (
                          <tr>
                            <td colSpan={6} style={{ padding: 16, color: '#94a3b8', textAlign: 'center' }}>
                              No action items yet. Click &quot;Add Action Item&quot; to begin.
                            </td>
                          </tr>
                        )}
                        {actionItems.map((row, idx) => {
                          const dueError = getActionItemDueError(row.due_date);
                          return (
                          <tr key={row.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '8px', color: '#94a3b8', verticalAlign: 'top' }}>{idx + 1}</td>
                            <td style={{ padding: '8px', verticalAlign: 'top' }}>
                              <input
                                value={row.title}
                                disabled={viewOnly}
                                onChange={(e) => updateActionItem(row.id, { title: e.target.value })}
                                placeholder="Action item"
                                style={{ ...inputBase, padding: '8px 10px' }}
                              />
                            </td>
                            <td style={{ padding: '8px', verticalAlign: 'top' }}>
                              <select
                                value={row.owner}
                                disabled={viewOnly}
                                onChange={(e) => updateActionItem(row.id, { owner: e.target.value })}
                                style={{ ...inputBase, padding: '8px 10px' }}
                              >
                                <option value="">Owner</option>
                                {userOptions.map((u) => (
                                  <option key={u.id} value={u.id}>{u.label}</option>
                                ))}
                              </select>
                            </td>
                            <td style={{ padding: '8px', verticalAlign: 'top' }}>
                              <input
                                type="date"
                                value={row.due_date}
                                disabled={viewOnly}
                                onChange={(e) => updateActionItem(row.id, { due_date: e.target.value })}
                                style={{
                                  ...inputBase,
                                  padding: '8px 10px',
                                  borderColor: dueError ? '#ef4444' : undefined,
                                }}
                                aria-invalid={!!dueError}
                              />
                              {dueError ? (
                                <div style={{ color: '#ef4444', fontSize: 11, marginTop: 4, lineHeight: 1.35 }}>
                                  {dueError}
                                </div>
                              ) : null}
                            </td>
                            <td style={{ padding: '8px', verticalAlign: 'top' }}>
                              <select
                                value={row.status}
                                disabled={viewOnly}
                                onChange={(e) => updateActionItem(row.id, { status: e.target.value })}
                                style={{ ...inputBase, padding: '8px 10px' }}
                              >
                                {ACTION_ITEM_STATUSES.map((s) => (
                                  <option key={s.value} value={s.value}>{s.label}</option>
                                ))}
                              </select>
                            </td>
                            <td style={{ padding: '8px', verticalAlign: 'top' }}>
                              {!viewOnly && (
                                <button
                                  type="button"
                                  onClick={() => removeActionItem(row.id)}
                                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 4 }}
                                  title="Remove"
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Edit-only advanced controls kept available */}
                {task && !isCompleted && (
                  <div style={{ background: '#fffbeb', padding: 16, borderRadius: 12, border: '1px solid #fde68a' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                      <FloatingInput
                        name="reschedule_date"
                        label="Reschedule To (New Due Date)"
                        value={formData.reschedule_date}
                        onChange={handleInputChange}
                        type="date"
                        disabled={viewOnly}
                        errorMsg={dateErrors.reschedule_date}
                      />
                      {(isChangingDueDate || (!!formData.reschedule_date && formData.reschedule_date !== formData.due_date)) && (
                        <FloatingInput
                          name="reschedule_comment"
                          label="Reason for Reschedule *"
                          value={formData.reschedule_comment}
                          onChange={handleInputChange}
                          asTextarea
                          maxLength={250}
                          disabled={viewOnly}
                          required
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Layers size={15} color="#04A983" /> Task Details
                  </div>
                  <div style={{ marginBottom: 14 }}>
                    {fieldLabel(<Layers size={14} />, 'Project')}
                    <SearchableSelect
                      label="Project"
                      hideLabel
                      options={projects.map((p: any) => ({ id: p.id, label: p.name }))}
                      value={formData.project}
                      onChange={(projectId) => setFormData({ ...formData, project: projectId, stage_instance: '' })}
                      disabled={viewOnly}
                      placeholder="Select project (optional)"
                    />
                  </div>
                  <div style={{ marginBottom: 14 }}>
                    {fieldLabel(<Clock size={14} />, 'Status', true)}
                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}
                      disabled={viewOnly}
                      style={inputBase}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                  {stages.length > 0 && (
                    <div>
                      {fieldLabel(<ListChecks size={14} />, 'Stage')}
                      <SearchableSelect
                        label="Stage"
                        hideLabel
                        options={stages.map((s: any) => ({ id: s.id, label: s.name }))}
                        value={formData.stage_instance}
                        onChange={(stageId) => setFormData({ ...formData, stage_instance: stageId })}
                        disabled={viewOnly || stages.length === 0}
                        placeholder="Optional stage"
                      />
                    </div>
                  )}
                </div>

                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
                  {fieldLabel(<Tag size={14} />, 'Tags')}
                  <input
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Add tags (e.g. Website, GTM, Integration)"
                    style={inputBase}
                  />
                </div>

                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
                  {fieldLabel(<Upload size={14} />, 'Attachments')}
                  <div
                    onClick={() => !viewOnly && fileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (viewOnly) return;
                      const files = Array.from(e.dataTransfer.files || []);
                      if (files.length) setAttachmentFiles((prev) => [...prev, ...files]);
                    }}
                    style={{
                      border: '1.5px dashed #cbd5e1',
                      borderRadius: 12,
                      padding: '22px 16px',
                      textAlign: 'center',
                      cursor: viewOnly ? 'default' : 'pointer',
                      background: '#f8fafc',
                    }}
                  >
                    <Upload size={22} color="#04A983" style={{ marginBottom: 8 }} />
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>Upload files or drag and drop</div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>PDF, DOC, XLS, PNG, JPG (Max 10 MB)</div>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    hidden
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      if (files.length) setAttachmentFiles((prev) => [...prev, ...files]);
                      e.target.value = '';
                    }}
                  />
                  {attachmentFiles.length > 0 && (
                    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {attachmentFiles.map((f, i) => (
                        <div key={`${f.name}-${i}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: '#475569' }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '80%' }}>{f.name}</span>
                          {!viewOnly && (
                            <button
                              type="button"
                              onClick={() => setAttachmentFiles((prev) => prev.filter((_, idx) => idx !== i))}
                              style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
                  {fieldLabel(<StickyNote size={14} />, 'Notes / Outcome')}
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={viewOnly}
                    rows={5}
                    maxLength={500}
                    placeholder="Add notes, expected outcome or any additional details..."
                    style={{ ...inputBase, resize: 'vertical' }}
                  />
                  <div style={{ textAlign: 'right', fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
                    {notes.length}/500
                  </div>
                </div>

                {task && !viewOnly && (
                  <PermissionGate permission="canDeleteTask">
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(true)}
                      style={{
                        padding: '10px 16px', borderRadius: 10, fontSize: 14, fontWeight: 500,
                        color: '#ef4444', background: '#fef2f2', border: '1px solid #fee2e2',
                        cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center',
                      }}
                    >
                      <Trash2 size={16} /> Delete Task
                    </button>
                  </PermissionGate>
                )}
              </div>
            </form>

            <ConfirmDialog
              isOpen={showDeleteConfirm}
              title="Delete Task"
              message={`Are you sure you want to delete "${task?.title}"? This action cannot be undone.`}
              confirmText="Delete"
              onConfirm={handleDelete}
              onCancel={() => setShowDeleteConfirm(false)}
            />
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{
        __html: `
        .hide-scrollbar::-webkit-scrollbar { width: 6px; }
        .hide-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .hide-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
        @media (max-width: 900px) {
          form { grid-template-columns: 1fr !important; }
        }
      `}} />
    </>
  );
};
