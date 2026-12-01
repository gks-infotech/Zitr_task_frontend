import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { ArrowLeft, Clock, Calendar, User, Edit2, Save, FileText, CheckCircle, AlertCircle, Layers } from 'lucide-react';
import { FloatingInput, SearchableSelect } from '../components/SubtaskModal';
import { useAuth } from '../contexts/AuthContext';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { SubtaskProgressModal } from '../components/SubtaskProgressModal';
import { CommentThread } from '../components/CommentThread';
import { invalidateAllTaskQueries } from '../utils/invalidateTasks';
import { formatHours } from '../utils/formatHours';
import {
  validateSubtaskDates,
  hasSubtaskDateErrors,
  parentBoundsFromTask,
  type SubtaskDateErrors,
} from '../utils/validateSubtaskDates';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import { usePermission } from '../hooks/usePermission';

const SubtaskViewPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { canEditSubtask } = usePermission();
  const { formatDate, formatDateTime } = useOrgFormatters();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';
  
  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [dateErrors, setDateErrors] = useState<SubtaskDateErrors>({});

  // Fetch Subtask
  const { data: subtask, isLoading, refetch } = useQuery({
    queryKey: ['subtask', id],
    queryFn: async () => {
      const res = await api.get(`/tasks/v1/subtasks-retrieve-update-destroy/${id}/`);
      return res.data;
    },
    enabled: !!id
  });

  const [formData, setFormData] = useState<any>({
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
    days_of_week: [],
    days_of_month: [],
    custom_interval: 1,
    custom_interval_unit: 'days',
    end_type: 'never',
    end_after_count: 10,
    end_on_date: '',
    recurring_status: 'active',
  });

  useEffect(() => {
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
        days_of_week: subtask.recurrence_rule?.days_of_week || ([] as number[]),
        days_of_month: subtask.recurrence_rule?.days_of_month || ([] as number[]),
        custom_interval: subtask.recurrence_rule?.custom_interval || 1,
        custom_interval_unit: subtask.recurrence_rule?.custom_interval_unit || 'days',
        end_type: subtask.recurrence_rule?.end_type || 'never',
        end_after_count: subtask.recurrence_rule?.end_after_count || 10,
        end_on_date: subtask.recurrence_rule?.end_on_date ? String(subtask.recurrence_rule.end_on_date).substring(0, 10) : '',
        recurring_status: subtask.recurrence_rule?.is_ended ? 'ended' : (subtask.recurrence_rule?.is_paused ? 'paused' : 'active'),
      });
      setDateErrors({});
    }
  }, [subtask]);

  // Lookups
  const { data: projectsData } = useQuery({
    queryKey: ['subtask_view_projects'],
    queryFn: async () => {
      const res = await api.get('/projects/v1/projects-options/?active_only=true');
      return res.data;
    }
  });

  const { data: tasksData } = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => {
      const res = await api.get('/tasks/v1/tasks-options/');
      return res.data;
    }
  });

  const { users } = useUsersQuery();

  const projects = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const tasks = tasksData?.results || (Array.isArray(tasksData) ? tasksData : []);
  const datesInvalid = hasSubtaskDateErrors(dateErrors);

  useEffect(() => {
    if (!formData.task || !tasks.length) return;
    const parent = tasks.find((t: any) => String(t.id) === String(formData.task));
    setDateErrors(validateSubtaskDates(formData, parentBoundsFromTask(parent)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.task, tasks.length, formData.planned_start_date, formData.due_date, formData.reschedule_date]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev: any) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev: any) => {
        const newState = { ...prev, [name]: value };
        if (['planned_start_date', 'due_date', 'reschedule_date'].includes(name)) {
          const parent = tasks.find((t: any) => String(t.id) === String(newState.task));
          setDateErrors(validateSubtaskDates(newState, parentBoundsFromTask(parent)));
        }
        return newState;
      });
    }
  };

  const isOverdue = subtask?.due_date && new Date(subtask.due_date) < new Date(new Date().toDateString());
  const originalDueDate = subtask?.due_date ? String(subtask.due_date).substring(0, 10) : '';
  const isCompleted = formData.status === 'completed';
  
  const isChangingDueDate = !!subtask && !isCompleted && (
    (formData.due_date !== originalDueDate && !!formData.due_date && !!originalDueDate) || 
    (isOverdue && !!formData.reschedule_date && formData.reschedule_date !== originalDueDate && !!originalDueDate)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title) {
      toast.error('Title is required');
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
      if (!payload.planned_start_date) payload.planned_start_date = null;
      if (!payload.due_date) payload.due_date = null;
      if (!payload.estimated_hours) payload.estimated_hours = null;
      if (!payload.reschedule_date) payload.reschedule_date = null;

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

      if (formData.reschedule_date && formData.reschedule_date !== formData.due_date) {
        payload.due_date = formData.reschedule_date;
      }

      // PATCH: remove immutable fields
      delete payload.subtask_code;
      delete payload.task;
      delete payload.project;

      const res = await api.patch(`/tasks/v1/subtasks-retrieve-update-destroy/${id}/`, payload);
      if (res.data?.status === 'failed') {
        toast.error(res.data?.message || 'Failed to update action');
        setSubmitting(false);
        return;
      }
      toast.success(`Action "${formData.title}" updated successfully.`);
      setIsEditing(false);
      // PATCH envelope has no entity payload — update Overview hours from form, then refetch
      queryClient.setQueryData(['subtask', id], (old: any) => ({
        ...(old || {}),
        estimated_hours: formData.estimated_hours || null,
        planned_start_date: formData.planned_start_date || null,
        due_date: formData.due_date || old?.due_date,
        status: formData.status || old?.status,
        title: formData.title || old?.title,
      }));
      await refetch();
      const parentTask = tasks.find((t: any) => String(t.id) === String(formData.task || subtask?.task));
      const cacheProjectId = formData.project || subtask?.project || parentTask?.project;
      invalidateAllTaskQueries(queryClient, { projectId: cacheProjectId, taskId: subtask?.task, subtaskId: subtask?.id });
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to update action');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return <div style={{ padding: 40, textAlign: 'center' }}>Loading action details...</div>;
  }

  if (!subtask) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#ef4444' }}>Action not found.</div>;
  }

  // Prefer denormalized names from retrieve — options lists are scoped/active-filtered
  // and often omit the linked project/parent task for Manager/Employee on deployed envs.
  const assignedUser = users.find((u: any) => String(u.id) === String(subtask.assignee));
  const projectObj = projects.find((p: any) => String(p.id) === String(subtask.project));
  const parentTaskObj = tasks.find((t: any) => String(t.id) === String(subtask.task));
  const projectDisplayName = subtask.project_name || projectObj?.name || '-';
  const parentTaskDisplayName = subtask.task_title || parentTaskObj?.title || '-';
  const assigneeDisplayName = subtask.assignee_name || assignedUser?.full_name || assignedUser?.email || '-';

  return (
    <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <div style={{ width: 48, height: 48, background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
            <Layers size={24} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h1 className="page-title">{formData?.title || subtask?.title || 'Action'}</h1>
            </div>
            <p className="page-subtitle">View and manage action details.</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-secondary" onClick={() => navigate(-1)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ArrowLeft size={16} /> Back
          </button>
          {!isEditing ? (
            <>
              {(subtask?.status !== 'completed' && subtask?.status !== 'under_review') && (
                <button className="btn btn-primary" onClick={() => setShowProgressModal(true)} style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#04A983', color: '#fff', border: 'none' }}>
                  <CheckCircle size={16} /> Update Progress
                </button>
              )}
              {canEditSubtask && (subtask?.status !== 'completed' && subtask?.status !== 'under_review') && (
                <button className="btn btn-secondary" onClick={() => setIsEditing(true)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Edit2 size={16} /> Edit
                </button>
              )}
            </>
          ) : (
            <>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  setIsEditing(false);
                  setDateErrors({});
                  // Restore form from last fetched subtask
                  if (subtask) {
                    setFormData((prev: any) => ({
                      ...prev,
                      title: subtask.title || '',
                      assignee: subtask.assignee || '',
                      priority: subtask.priority || 'medium',
                      planned_start_date: subtask.planned_start_date ? String(subtask.planned_start_date).substring(0, 10) : '',
                      due_date: subtask.due_date ? String(subtask.due_date).substring(0, 10) : '',
                      estimated_hours: subtask.estimated_hours || '',
                      status: subtask.status || 'created',
                      description: subtask.description || '',
                      reschedule_date: (subtask.reschedule_date && subtask.reschedule_date !== subtask.due_date) ? String(subtask.reschedule_date).substring(0, 10) : '',
                      reschedule_comment: '',
                    }));
                  }
                }}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting || datesInvalid} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Save size={16} /> Save
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '24px', alignItems: 'start' }}>
        {/* Left Column: Form */}
        <div style={{ background: 'var(--color-surface)', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 600, margin: 0 }}>Action Information</h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <FloatingInput name="title" label="Action Title" value={formData.title} onChange={handleInputChange} required={true} disabled={!isEditing} />
            <FloatingInput name="subtask_code" label="Action Code" value={formData.subtask_code} onChange={handleInputChange} disabled={true} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            {/* Project & Parent Task are immutable — always static read-only on this page */}
            <FloatingInput name="project_ro" label="Project" value={projectDisplayName} onChange={() => {}} disabled={true} readOnly={true} />
            <FloatingInput name="task_ro" label="Parent Task" value={parentTaskDisplayName} onChange={() => {}} disabled={true} readOnly={true} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            {isEditing ? (
              <SearchableSelect label="Assignee" options={users.map((u: any) => ({ id: u.id, label: u.full_name || u.email }))} value={formData.assignee} onChange={(val) => setFormData({ ...formData, assignee: val })} />
            ) : (
              <FloatingInput name="assignee_ro" label="Assignee" value={assigneeDisplayName} onChange={() => {}} disabled={true} readOnly={true} />
            )}
            <FloatingInput
              name="priority"
              label="Priority"
              value={formData.priority}
              onChange={handleInputChange}
              isSelect={true}
              disabled={!isEditing}
              readOnly={!isEditing}
              options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'critical', label: 'Critical' }]}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <FloatingInput name="planned_start_date" label="Start Date" value={formData.planned_start_date} onChange={handleInputChange} type="date" disabled={!isEditing} readOnly={!isEditing} errorMsg={dateErrors.planned_start_date} />
            <FloatingInput name="due_date" label="End Date" value={formData.due_date} onChange={handleInputChange} type="date" disabled={!isEditing} readOnly={!isEditing} errorMsg={dateErrors.due_date} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <FloatingInput name="estimated_hours" label="Est. Hours" value={formData.estimated_hours} onChange={handleInputChange} type="number" min={0} step="0.01" disabled={!isEditing} readOnly={!isEditing} />
            <FloatingInput
              name="status"
              label="Status"
              value={formData.status}
              onChange={handleInputChange}
              isSelect={true}
              required={true}
              disabled={!isEditing}
              readOnly={!isEditing}
              options={[
                { value: 'created', label: 'Created' },
                { value: 'in_progress', label: 'In Progress' },
                { value: 'on_hold', label: 'On Hold' },
                { value: 'blocked', label: 'Blocked' },
                { value: 'waiting_for_client', label: 'Waiting for Client' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' }
              ]}
            />
          </div>

          {formData.status === 'on_hold' && (
            <FloatingInput name="on_hold_reason" label="On Hold Reason" value={formData.on_hold_reason} onChange={handleInputChange} asTextarea={true} disabled={!isEditing} required={true} />
          )}

          {formData.status === 'blocked' && (
            <FloatingInput name="blocked_reason" label="Blocked Reason" value={formData.blocked_reason} onChange={handleInputChange} asTextarea={true} disabled={!isEditing} required={true} />
          )}

          {formData.status === 'cancelled' && (
            <FloatingInput name="cancellation_reason" label="Cancellation Reason" value={formData.cancellation_reason} onChange={handleInputChange} asTextarea={true} disabled={!isEditing} required={true} />
          )}

          {subtask && !isCompleted && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: '#fffbeb', padding: '16px', borderRadius: '12px', border: '1px solid #fde68a' }}>
              {(((subtask as any).reschedule_count && (subtask as any).reschedule_count > 0) || ((subtask as any).original_due_date && (subtask as any).original_due_date !== subtask.due_date)) && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: '#FEF3C7', borderRadius: 8, fontSize: 12, color: '#92400E', flexWrap: 'wrap', gap: 6 }}>
                  <span><strong>Initial Due Date:</strong> {(subtask as any).original_due_date || subtask.due_date}</span>
                  <span><strong>Current:</strong> {subtask.due_date} {(subtask as any).reschedule_count > 0 && `(${(subtask as any).reschedule_count}x)`}</span>
                  {subtask.reschedule_comment && <div style={{ width: '100%', fontSize: 11, fontStyle: 'italic', color: '#78350F' }}>Last Reason: "{subtask.reschedule_comment}"</div>}
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                <FloatingInput name="reschedule_date" label="Reschedule To (New Due Date)" value={formData.reschedule_date} onChange={handleInputChange} type="date" disabled={!isEditing} errorMsg={dateErrors.reschedule_date} />
                {(isChangingDueDate || (!!formData.reschedule_date && formData.reschedule_date !== formData.due_date)) && (
                  <FloatingInput name="reschedule_comment" label="Reason for Reschedule *" value={formData.reschedule_comment} onChange={handleInputChange} required={true} asTextarea={true} disabled={!isEditing} />
                )}
              </div>
            </div>
          )}

          <FloatingInput name="description" label="Description (Optional)" value={formData.description} onChange={handleInputChange} asTextarea={true} disabled={!isEditing} />

          {/* Recurrence is typically inherited or handled but here is the ui for it if needed */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px 0', borderTop: '1px solid #f1f5f9', marginTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
              <div style={{ fontWeight: 600, color: '#334155' }}>Recurring Action</div>
              <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px' }}>
                <input
                  type="checkbox"
                  name="is_recurring"
                  checked={formData.is_recurring}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                  style={{ opacity: 0, width: 0, height: 0 }}
                />
                <span style={{
                  position: 'absolute', cursor: !isEditing ? 'not-allowed' : 'pointer',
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', background: '#f8fafc', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: 16 }}>
              <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#0f172a' }}>Recurrence Settings</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <SearchableSelect
                  label="Repeat Frequency"
                  options={[
                    { id: 'daily', label: 'Daily' },
                    { id: 'weekly', label: 'Weekly' },
                    { id: 'monthly', label: 'Monthly' },
                    { id: 'custom', label: 'Custom' },
                  ]}
                  value={formData.repeat_type || 'weekly'}
                  onChange={(val) => setFormData({ ...formData, repeat_type: val })}
                  disabled={!isEditing}
                />
                <FloatingInput
                  name="recurring_status" label="Status" value={formData.recurring_status || 'active'} onChange={handleInputChange}
                  isSelect={true} disabled={!isEditing}
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'paused', label: 'Paused' },
                    { value: 'ended', label: 'Ended' }
                  ]}
                />
              </div>

              {formData.repeat_type === 'weekly' && (
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px', display: 'block' }}>Repeat on days</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(day => {
                      const isSelected = (formData.days_of_week || []).includes(day);
                      return (
                        <button
                          key={day}
                          onClick={() => {
                            if (!isEditing) return;
                            const current = formData.days_of_week || [];
                            const updated = isSelected ? current.filter((d: string) => d !== day) : [...current, day];
                            setFormData({ ...formData, days_of_week: updated });
                          }}
                          disabled={!isEditing}
                          style={{
                            padding: '6px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 600, textTransform: 'capitalize', cursor: !isEditing ? 'not-allowed' : 'pointer', border: 'none', transition: 'all 0.2s',
                            background: isSelected ? '#04A983' : '#e2e8f0', color: isSelected ? '#fff' : '#475569'
                          }}
                        >
                          {day.substring(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {formData.repeat_type === 'monthly' && (
                <div>
                  <label style={{ fontSize: '13px', color: '#64748b', marginBottom: '8px', display: 'block' }}>Repeat On Dates</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '8px' }}>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map(date => {
                      const daysArr = Array.isArray(formData.days_of_month) ? formData.days_of_month : [];
                      const isSelected = daysArr.includes(date);
                      return (
                        <div
                          key={date}
                          onClick={() => {
                            if (!isEditing) return;
                            if (isSelected) {
                              setFormData({ ...formData, days_of_month: daysArr.filter((d: number) => d !== date) });
                            } else {
                              setFormData({ ...formData, days_of_month: [...daysArr, date] });
                            }
                          }}
                          style={{
                            padding: '8px', textAlign: 'center', fontSize: '13px', borderRadius: '6px',
                            background: isSelected ? '#10b981' : '#f8fafc',
                            color: isSelected ? '#fff' : '#64748b',
                            border: `1px solid ${isSelected ? '#10b981' : '#e2e8f0'}`,
                            cursor: !isEditing ? 'not-allowed' : 'pointer'
                          }}
                        >
                          {date}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {formData.repeat_type === 'custom' && (
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <span style={{ fontSize: '14px', color: '#334155' }}>Repeat every</span>
                  <div style={{ width: '80px' }}>
                    <FloatingInput name="custom_interval" label="" value={formData.custom_interval || 1} onChange={handleInputChange} type="number" min={1} disabled={!isEditing} />
                  </div>
                  <div style={{ width: '120px' }}>
                    <SearchableSelect
                      label=""
                      options={[
                        { id: 'days', label: 'Days' },
                        { id: 'weeks', label: 'Weeks' },
                        { id: 'months', label: 'Months' }
                      ]}
                      value={formData.custom_interval_unit || 'days'}
                      onChange={(val) => setFormData({ ...formData, custom_interval_unit: val })}
                      disabled={!isEditing}
                    />
                  </div>
                </div>
              )}

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '16px', marginTop: '8px' }}>
                <h5 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 600, color: '#475569' }}>End Condition</h5>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: !isEditing ? 'not-allowed' : 'pointer' }}>
                      <input type="radio" name="end_type" value="never" checked={!formData.end_type || formData.end_type === 'never'} onChange={handleInputChange} disabled={!isEditing} style={{ accentColor: '#04A983' }} />
                      <span style={{ fontSize: '14px', color: '#334155' }}>Never</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: !isEditing ? 'not-allowed' : 'pointer' }}>
                      <input type="radio" name="end_type" value="after_n" checked={formData.end_type === 'after_n'} onChange={handleInputChange} disabled={!isEditing} style={{ accentColor: '#04A983' }} />
                      <span style={{ fontSize: '14px', color: '#334155' }}>After X Occurrences</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: !isEditing ? 'not-allowed' : 'pointer' }}>
                      <input type="radio" name="end_type" value="on_date" checked={formData.end_type === 'on_date'} onChange={handleInputChange} disabled={!isEditing} style={{ accentColor: '#04A983' }} />
                      <span style={{ fontSize: '14px', color: '#334155' }}>On Date</span>
                    </label>
                  </div>
                  <div>
                    {formData.end_type === 'on_date' && (
                      <div style={{ width: '100%' }}>
                        <FloatingInput name="end_on_date" label="End Date" value={formData.end_on_date} onChange={handleInputChange} type="date" disabled={!isEditing} />
                      </div>
                    )}
                    {formData.end_type === 'after_n' && (
                      <div style={{ width: '100%' }}>
                        <FloatingInput name="end_after_count" label="Occurrences Count" value={formData.end_after_count || 1} onChange={handleInputChange} type="number" min={1} disabled={!isEditing} />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {isEditing && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting || datesInvalid}>
                Save
              </button>
            </div>
          )}

          {/* Comments Section */}
          <div id="comments-section" style={{ marginTop: '24px', background: 'var(--card-bg, #fff)', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 600, margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
              Comments
            </h3>
            <CommentThread
              contentType="subtask"
              objectId={subtask.id}
              currentUserId={user?.id}
            />
          </div>
        </div>

        {/* Right Column: Metadata */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div style={{ background: 'var(--color-surface)', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: '15px', fontWeight: 600, margin: 0 }}>Overview</h3>
              {(((subtask as any).reschedule_count && (subtask as any).reschedule_count > 0) || ((subtask as any).original_due_date && (subtask as any).original_due_date !== subtask.due_date)) && (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#B45309', background: '#FEF3C7', border: '1px solid #FDE68A', padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap' }}>
                  Rescheduled{(subtask as any).reschedule_count > 1 ? ` (${(subtask as any).reschedule_count}x)` : ''}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Status</span>
                <span style={{ padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', background: 'var(--primary-color-light)', color: 'var(--primary-color)' }}>
                  {subtask.status?.replace('_', ' ')}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Project</span>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{projectDisplayName}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Parent Task</span>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{parentTaskDisplayName}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Assignee</span>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{assigneeDisplayName}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Due Date</span>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                    <span style={{ 
                      fontSize: 13, 
                      fontWeight: 700,
                      color: (((subtask as any).reschedule_count && (subtask as any).reschedule_count > 0) || ((subtask as any).original_due_date && (subtask as any).original_due_date !== subtask.due_date)) ? '#B45309' : 'inherit'
                    }}>
                      {subtask.due_date ? formatDate(subtask.due_date) : '-'}
                    </span>
                  </div>
                  {(subtask as any).original_due_date && (subtask as any).original_due_date !== subtask.due_date && (
                    <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 2 }}>
                      Initial: {formatDate((subtask as any).original_due_date)}
                    </div>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Progress</span>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{subtask.completion_percentage || 0}%</span>
              </div>

              {/* Hours — same layout/styles as Task Detail "Estimated / Recorded Hours" rows */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 4, borderTop: '1px solid #F1F5F9' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}>
                    <Clock size={16} color="#64748B" />
                  </div>
                  <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Estimated Hours</span>
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#3B82F6' }}>
                    {formData.estimated_hours || subtask.estimated_hours
                      ? formatHours(formData.estimated_hours || subtask.estimated_hours)
                      : '-'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}>
                    <Clock size={16} color="#64748B" />
                  </div>
                  <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Recorded Hours</span>
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#0F172A' }}>
                    {formatHours(subtask.total_actual_hours)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div style={{ background: 'var(--color-surface)', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
              <Clock size={18} color="var(--primary-color)" />
              <h3 style={{ fontSize: '15px', fontWeight: 600, margin: 0 }}>Timeline</h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Calendar size={14} color="var(--text-secondary)" />
                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Created On</span>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{formatDateTime(subtask.created_at)}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Clock size={14} color="var(--text-secondary)" />
                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Last Updated</span>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{formatDateTime(subtask.updated_at || subtask.created_at)}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <User size={14} color="var(--text-secondary)" style={{ marginTop: 2 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Created By</span>
                    <span style={{ fontSize: 13, fontWeight: 500 }}>{subtask.created_by_name || 'System'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Created Date</span>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{formatDate(subtask.created_at)}</span>
                  </div>
                </div>
              </div>
              {(subtask.status === 'completed' || subtask.completion_date) && (
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <CheckCircle size={14} color="#10b981" style={{ marginTop: 2 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Completed By</span>
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#10b981' }}>
                        {subtask.completed_by_name != null ? subtask.completed_by_name : (subtask.completion_date ? 'System' : 'N/A')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Completion Date</span>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{subtask.completion_date ? formatDate(subtask.completion_date) : 'N/A'}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {subtask && (
        <SubtaskProgressModal
          isOpen={showProgressModal}
          onClose={() => setShowProgressModal(false)}
          onSuccess={async () => {
            // Refetch so Recorded Hours updates immediately after logging time
            await refetch();
            invalidateAllTaskQueries(queryClient, { projectId: subtask?.project, taskId: subtask?.task, subtaskId: subtask?.id });
          }}
          subtask={subtask}
        />
      )}
    </div>
  );
};

export default SubtaskViewPage;
