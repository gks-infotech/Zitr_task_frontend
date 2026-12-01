import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatHours } from '../utils/formatHours';
import { isSameAssignee, secondaryAssigneeOptions } from '../utils/assignees';
import { useUsersQuery } from '../hooks/useUsersQuery';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Edit2, Activity, Save, X, AlertCircle, MoreVertical,
  Clock, Calendar, User, CheckCircle2, Paperclip, Trash2, ChevronRight,
  Check, FileText, Link, RefreshCw, Hash, FolderKanban
} from 'lucide-react';
import { FloatingInput, SearchableSelect } from '../components/TaskModal';
import { useAuth } from '../contexts/AuthContext';
import { TaskProgressModal } from '../components/TaskProgressModal';
import { CommentThread, CommentsHistoryModal } from '../components/CommentThread';
import { TaskDetailOverview } from '../components/TaskDetailOverview';
import { invalidateAllTaskQueries } from '../utils/invalidateTasks';
import { normalizePayloadDates, toApiDate } from '../utils/localDate';
import { canModifyTask } from '../utils/canModifyTask';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import { usePermission } from '../hooks/usePermission';

/* ─── helpers ───────────────────────────────────────────── */
const STATUS_COLOR: Record<string, { bg: string; color: string }> = {
  created:             { bg: '#F1F5F9', color: '#64748B' },
  in_progress:         { bg: '#EFF6FF', color: '#3B82F6' },
  on_hold:             { bg: '#FFF7ED', color: '#F59E0B' },
  blocked:             { bg: '#FEF2F2', color: '#EF4444' },
  waiting_for_client:  { bg: '#F5F3FF', color: '#8B5CF6' },
  under_review:        { bg: '#F0FDF4', color: '#16A34A' },
  revision_needed:     { bg: '#FFF7ED', color: '#EA580C' },
  completed:           { bg: '#ECFDF5', color: '#10B981' },
  cancelled:           { bg: '#F1F5F9', color: '#6B7280' },
};
const PRIORITY_COLOR: Record<string, { bg: string; color: string }> = {
  low:      { bg: '#F0FDF4', color: '#16A34A' },
  medium:   { bg: '#FFF7ED', color: '#D97706' },
  high:     { bg: '#FEF2F2', color: '#DC2626' },
  critical: { bg: '#FDF2F8', color: '#9333EA' },
};
function fmtLabel(s: string) {
  return s ? s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '-';
}
function daysRemaining(start?: string | null, end?: string | null) {
  if (!start || !end) return null;
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  const today = Date.now();
  const total = e - s;
  const elapsed = Math.max(0, today - s);
  const pct = total > 0 ? Math.min(100, Math.round((elapsed / total) * 100)) : 0;
  const remaining = Math.max(0, Math.round((e - today) / 86400000));
  return { pct, remaining };
}

/* ─── ExpandableText ──────────────────────────────────────── */
function ExpandableText({ text, style, maxLines = 2 }: { text: string; style?: React.CSSProperties; maxLines?: number }) {
  const [expanded, setExpanded] = React.useState(false);
  if (!text) return null;
  const clampStyle: React.CSSProperties = expanded ? {} : {
    display: '-webkit-box',
    WebkitLineClamp: maxLines,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden'
  };
  return (
    <div>
      <p style={{ margin: 0, wordBreak: 'break-all', overflowWrap: 'anywhere', ...style, ...clampStyle }}>
        {text}
      </p>
      {text.length > 100 && !expanded && (
        <button 
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setExpanded(true); }}
          style={{ background: 'none', border: 'none', color: '#10B981', fontSize: 13, fontWeight: 700, padding: '4px 0 0 0', cursor: 'pointer', display: 'inline-flex' }}
        >
          ... To name but a few
        </button>
      )}
      {text.length > 100 && expanded && (
        <button 
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setExpanded(false); }}
          style={{ background: 'none', border: 'none', color: '#9333EA', fontSize: 13, fontWeight: 700, padding: '4px 0 0 0', cursor: 'pointer', display: 'inline-flex' }}
        >
          Show less
        </button>
      )}
    </div>
  );
}

/* ─── Avatar ─────────────────────────────────────────────── */
function Avatar({ name, size = 32, color = '#10B981' }: { name?: string; size?: number; color?: string }) {
  const initials = (name || 'U').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', background: color,
      color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.38, fontWeight: 700, flexShrink: 0
    }}>{initials}</div>
  );
}

/* ─── Row ────────────────────────────────────────────────── */
function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid #F1F5F9' }}>
      <span style={{ minWidth: 140, fontSize: 13, color: '#64748B', fontWeight: 500 }}>{label}</span>
      <span style={{ fontSize: 14, color: '#0F172A', fontWeight: 500, flex: 1 }}>{children}</span>
    </div>
  );
}

/* ─── Main ───────────────────────────────────────────────── */
const TaskViewPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { canEditTask, canCreateSubtask } = usePermission();
  const { formatDate: fmtDate, formatDateTime: fmtDateTime } = useOrgFormatters();
  const queryClient = useQueryClient();
  const isAdminOrManager = user?.role === 'admin' || user?.role === 'manager';

  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [commentsModalOpen, setCommentsModalOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [commentMenuId, setCommentMenuId] = useState<string | null>(null);
  const commentRef = useRef<HTMLTextAreaElement>(null);

  /* ── Task fetch ── */
  const { data: task, isLoading, refetch } = useQuery({
    queryKey: ['task', id],
    queryFn: async () => {
      const res = await api.get(`/tasks/v1/tasks-retrieve-update-destroy/${id}/`);
      return res.data;
    },
    enabled: !!id,
  });

  /* ── Action items (subtasks) for detail overview ── */
  const { data: actionItemsData, refetch: refetchActionItems } = useQuery({
    queryKey: ['task-action-items', id],
    queryFn: async () => {
      const res = await api.get(`/tasks/v1/subtasks-list/?task=${id}&page_size=200`);
      return res.data;
    },
    enabled: !!id,
  });
  const actionItems: any[] = (() => {
    if (!actionItemsData) return [];
    if (Array.isArray(actionItemsData)) return actionItemsData;
    if (Array.isArray(actionItemsData?.results)) return actionItemsData.results;
    if (Array.isArray(actionItemsData?.data)) return actionItemsData.data;
    return [];
  })();

  /* ── Comments fetch ── */
  const { data: commentsData, refetch: refetchComments } = useQuery({
    queryKey: ['task-comments', id],
    queryFn: async () => {
      // Filter by object_id only — backend get_queryset handles this.
      // content_type=task (string) doesn't work; filterset expects numeric ContentType ID.
      const res = await api.get(`/comments/v1/comments-list/?object_id=${id}`);
      return res.data;
    },
    enabled: !!id,
  });
  // Backend wraps list in { data: [...] } — unwrap it properly
  const comments: any[] = (() => {
    if (!commentsData) return [];
    const raw = commentsData?.data ?? commentsData;
    return Array.isArray(raw) ? raw : (raw?.results ?? []);
  })();

  /* ── Activity fetch ── */
  const { data: activityData } = useQuery({
    queryKey: ['task-activity', id],
    queryFn: async () => {
      // Filter by object_id to get only activities for this specific task
      const res = await api.get(`/activity-log/v1/activity-logs-list/?object_id=${id}&ordering=-created_at`);
      return res.data;
    },
    enabled: !!id,
  });
  // Backend may return { results: [...], count: N } or a plain array
  const activities: any[] = (() => {
    if (!activityData) return [];
    if (Array.isArray(activityData)) return activityData;
    if (Array.isArray(activityData?.results)) return activityData.results;
    if (Array.isArray(activityData?.data)) return activityData.data;
    return [];
  })();
  // Use backend count if paginated, otherwise use array length
  const activityTotal: number = activityData?.count ?? activities.length;

  React.useEffect(() => {
    if (location.hash === '#comments-section') {
      const el = document.getElementById('comments-section');
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 200);
      }
    }
  }, [location.hash, commentsData]);

  /* ── Lookups ── */
  const { data: projectsData } = useQuery({
    queryKey: ['task_view_projects'],
    queryFn: async () => (await api.get('/projects/v1/projects-options/?active_only=true')).data,
  });
  const { users } = useUsersQuery();
  const { data: stagesData } = useQuery({
    queryKey: ['stages', task?.project],
    queryFn: async () => (await api.get(`/projects/v1/stage-instances-options/?project=${task?.project}`)).data,
    enabled: !!task?.project,
  });

  const projects = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const stages = stagesData?.results || (Array.isArray(stagesData) ? stagesData : []);

  /* ── Form state ── */
  const [formData, setFormData] = useState<any>({
    title: '', task_code: '', description: '', project: '', assignee: '',
    secondary_assignee: '', reviewer: '', priority: 'medium',
    planned_start_date: '', due_date: '', original_due_date: '', estimated_hours: '',
    recommended_hours: '', revision_hours: '', completion_percentage: '',
    is_recurring: false, stage_instance: '', task_type: 'ad_hoc', status: 'created',
    reschedule_date: '', reschedule_comment: '',
    repeat_type: 'daily', days_of_week: [], days_of_month: [],
    custom_interval: 1, custom_interval_unit: 'days',
    end_type: 'never', end_after_count: 10, end_on_date: '', recurring_status: 'active',
  });

  const [dateErrors, setDateErrors] = useState<Record<string, string>>({});

  const resetFormData = () => {
    if (task) {
      setFormData({
        title: task.title || '',
        task_code: task.task_code || '',
        description: task.description || '',
        project: task.project || '',
        assignee: task.assignee || '',
        secondary_assignee: task.secondary_assignee || '',
        reviewer: task.reviewer || '',
        priority: task.priority || 'medium',
        planned_start_date: task.planned_start_date ? String(task.planned_start_date).substring(0, 10) : (task.created_at ? String(task.created_at).substring(0, 10) : ''),
        due_date: task.due_date ? String(task.due_date).substring(0, 10) : '',
        original_due_date: task.original_due_date ? String(task.original_due_date).substring(0, 10) : '',
        estimated_hours: task.estimated_hours || '',
        recommended_hours: task.task_time_hours || task.recommended_hours || '',
        revision_hours: task.revision_time_hours || '',
        completion_percentage: task.completion_percentage ?? '',
        is_recurring: task.is_recurring || false,
        stage_instance: task.stage_instance || '',
        task_type: task.task_type || 'ad_hoc',
        status: task.status || 'created',
        reschedule_date: '',
        reschedule_comment: '',
        repeat_type: task.recurrence_rule?.repeat_type || 'daily',
        days_of_week: task.recurrence_rule?.days_of_week || [],
        days_of_month: task.recurrence_rule?.days_of_month || [],
        custom_interval: task.recurrence_rule?.custom_interval || 1,
        custom_interval_unit: task.recurrence_rule?.custom_interval_unit || 'days',
        end_type: task.recurrence_rule?.end_type || 'never',
        end_after_count: task.recurrence_rule?.end_after_count || 10,
        end_on_date: task.recurrence_rule?.end_on_date ? String(task.recurrence_rule.end_on_date).substring(0, 10) : '',
        recurring_status: task.recurrence_rule?.is_ended ? 'ended' : (task.recurrence_rule?.is_paused ? 'paused' : 'active'),
      });
    }
  };

  useEffect(() => {
    resetFormData();
  }, [task]);

  useEffect(() => {
    if (!task) return;
    const permitted = canModifyTask(
      user,
      { owner: task.project_owner_id ?? null, owner_id: task.project_owner_id ?? null },
      { owner: task.stage_owner_id ?? null, owner_id: task.stage_owner_id ?? null },
      task,
    );
    if (location.state?.isEditing && permitted) {
      setIsEditing(true);
    } else if (!permitted) {
      setIsEditing(false);
    }
  }, [task, user, location.state?.isEditing]);

  const handleCancelEdit = () => {
    resetFormData();
    setIsEditing(false);
  };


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
      // Keep this for due date validation if it's beyond boundary, but we can't edit it directly anymore.
      // newErrors.due_date = `Due date cannot be later than ${boundaryName} end date (${boundaryEnd})`;
    }

    return newErrors;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev: any) => {
      const updated = { ...prev, [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value };

      if (['planned_start_date', 'due_date', 'reschedule_date', 'stage_instance', 'project'].includes(name)) {
        const errors = validateDates(updated);
        setDateErrors(err => ({
          ...err,
          planned_start_date: errors.planned_start_date || '',
          reschedule_date: errors.reschedule_date || '',
          due_date: errors.due_date || ''
        }));
      }

      return updated;
    });
  };

  const isOverdue = task?.due_date && new Date(task.due_date) < new Date(new Date().toDateString());
  const originalDueDate = task?.due_date ? String(task.due_date).substring(0, 10) : '';
  const isCompleted = formData.status === 'completed' || Number(formData.completion_percentage) === 100;
  const isRescheduling = !!formData.reschedule_date && formData.reschedule_date !== formData.due_date;
  const isChangingDueDate = !!task && !isCompleted && (
    isRescheduling ||
    (formData.due_date !== originalDueDate && !!formData.due_date && !!originalDueDate) ||
    (isOverdue && !!formData.reschedule_date && formData.reschedule_date !== originalDueDate && !!originalDueDate)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.project || !formData.assignee || !formData.planned_start_date || !formData.due_date) {
      toast.error('Title, Project, Assignee, Start Date, and Due Date are required');
      return;
    }

    const errors = validateDates(formData);
    if (Object.keys(errors).length > 0) {
      toast.error(Object.values(errors)[0]);
      setDateErrors(errors);
      return;
    }

    const selectedProject = projects.find((p: any) => p.id === formData.project);
    const isProjectCompleted = selectedProject?.status === 'completed';
    const isAdditionalTask = isProjectCompleted || formData.task_type === 'additional' || (formData as any).is_additional || formData.is_recurring;

    if (selectedProject && selectedProject.planned_end_date) {
      if (!isAdditionalTask && formData.due_date > selectedProject.planned_end_date) {
        toast.error(`Task due date cannot be beyond the project's due date (${selectedProject.planned_end_date})`);
        return;
      }
      if (!isAdditionalTask && formData.reschedule_date && formData.reschedule_date > selectedProject.planned_end_date) {
        toast.error(`Rescheduled due date cannot be beyond the project's due date (${selectedProject.planned_end_date})`);
        return;
      }
    }

    if (isRescheduling && !formData.reschedule_comment?.trim()) {
      toast.error('Reason for Reschedule is required when providing a new reschedule date');
      return;
    }
    if (isChangingDueDate && !formData.reschedule_comment?.trim()) {
      toast.error('Reschedule comment is required when changing the due date');
      return;
    }
    setSubmitting(true);
    try {
      const payload: any = { ...formData };
      if (isRescheduling) {
        // Keep due_date + reschedule_date as YYYY-MM-DD for the API
        const nextDue = toApiDate(formData.reschedule_date);
        payload.due_date = nextDue;
        payload.reschedule_date = nextDue;
      }
      if (isProjectCompleted || isAdditionalTask) {
        payload.is_additional = true;
        payload.task_type = 'additional';
      }
      if (!payload.secondary_assignee || isSameAssignee(users, payload.assignee, payload.secondary_assignee)) payload.secondary_assignee = null;
      if (!payload.reviewer) payload.reviewer = null;
      if (!payload.stage_instance) payload.stage_instance = null;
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
      if (Number(payload.completion_percentage) === 100 && payload.status !== 'completed' && payload.status !== 'under_review') {
        payload.status = 'under_review';
        payload.completion_percentage = 100;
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
      ['repeat_type','days_of_week','days_of_month','custom_interval','custom_interval_unit','end_type','end_after_count','end_on_date','recurring_status'].forEach(k => delete payload[k]);

      const res = await api.patch(`/tasks/v1/tasks-retrieve-update-destroy/${id}/`, payload);
      if (res.data?.status === 'failed') { toast.error(res.data?.message || 'Failed to update task'); return; }
      toast.success('Task updated successfully.');
      setIsEditing(false);
      refetch();
      invalidateAllTaskQueries(queryClient, { projectId: task?.project, taskId: task?.id });
    } catch (err: any) {
      const errData = err?.response?.data;
      const errorMsg = errData?.detail || errData?.message || (typeof errData === 'string' ? errData : 'Failed to update task');
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Comment handlers ── */
  const handlePostComment = async () => {
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      await api.post('/comments/v1/comments-list/', { body: commentText.trim(), content_type: 'task', object_id: id });
      setCommentText('');
      refetchComments();
    } catch { toast.error('Failed to post comment'); }
    finally { setPostingComment(false); }
  };

  const handleEditComment = async (commentId: string) => {
    if (!editingCommentText.trim()) return;
    try {
      await api.patch(`/comments/v1/comments-retrieve-update-destroy/${commentId}/`, { body: editingCommentText.trim() });
      setEditingCommentId(null);
      refetchComments();
    } catch { toast.error('Failed to update comment'); }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await api.delete(`/comments/v1/comments-retrieve-update-destroy/${commentId}/`);
      refetchComments();
    } catch { toast.error('Failed to delete comment'); }
  };

  if (isLoading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: '#64748b', fontSize: 15 }}>
      Loading task details...
    </div>
  );
  if (!task) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: '#ef4444', fontSize: 15 }}>
      Task not found.
    </div>
  );

  const assignedUser = users.find((u: any) => u.id === task.assignee);
  const secondaryUser = users.find((u: any) => u.id === task.secondary_assignee);
  const reviewerUser = users.find((u: any) => u.id === task.reviewer);
  const projectObj = projects.find((p: any) => p.id === task.project);
  const stageObj = stages.find((s: any) => s.id === task.stage_instance);
  const allowModify = canModifyTask(
    user,
    {
      owner: projectObj?.owner ?? task.project_owner_id ?? null,
      owner_id: projectObj?.owner ?? task.project_owner_id ?? null,
    },
    {
      owner: (stageObj as any)?.owner ?? task.stage_owner_id ?? null,
      owner_id: (stageObj as any)?.owner ?? task.stage_owner_id ?? null,
    },
    task,
  );
  const timeline = daysRemaining(formData.planned_start_date, formData.due_date);
  const statusStyle = STATUS_COLOR[task.status] || STATUS_COLOR.created;
  const priorityStyle = PRIORITY_COLOR[task.priority] || PRIORITY_COLOR.medium;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0, minHeight: '100%', minWidth: 0 }}
      onClick={() => setCommentMenuId(null)}>

      
      {/* ─ Top nav bar ─ */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 0 20px 0' }}>
        <button
          onClick={() => navigate(-1)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: '#0F172A', fontSize: 14, fontWeight: 700, cursor: 'pointer', padding: '6px 0' }}
        >
          <ArrowLeft size={16} /> Back to Tasks
        </button>

        <div style={{ display: 'flex', gap: 12 }}>
          {allowModify && !isEditing && (
            <>
              {task.status !== 'completed' && task.status !== 'under_review' && (
                <button
                  className="btn"
                  onClick={() => setShowProgressModal(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, padding: '8px 16px', borderRadius: 6, background: '#04A983', color: '#fff', border: 'none' }}
                >
                  <Activity size={15} /> Update Progress
                </button>
              )}
              {canEditTask && (isAdminOrManager || task.status !== 'completed') && (
                <button
                  className="btn btn-secondary"
                  onClick={() => setIsEditing(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, padding: '8px 16px', borderRadius: 6, background: '#fff', border: '1px solid #E2E8F0', color: '#0F172A' }}
                >
                  <Edit2 size={15} /> Edit
                </button>
              )}
            </>
          )}
          {allowModify && isEditing && (
            <>
              <button
                className="btn btn-secondary"
                onClick={handleCancelEdit}
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '8px 16px', borderRadius: 8 }}
              >
                <X size={15} /> Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={submitting}
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, padding: '8px 16px', borderRadius: 8 }}
              >
                <Save size={15} /> {submitting ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* ─ Main Content ─ */}
      {!(allowModify && isEditing) ? (
        <TaskDetailOverview
          task={{
            ...task,
            project_name: task.project_name || projectObj?.name,
            stage_name: task.stage_name || (stageObj as any)?.name,
          }}
          actionItems={actionItems}
          users={users}
          currentUserId={user?.id}
          canAddActionItem={!!(allowModify && canCreateSubtask && task.status !== 'completed' && task.status !== 'under_review')}
          onActionItemsChanged={() => {
            refetch();
            refetchActionItems();
            invalidateAllTaskQueries(queryClient, { projectId: task?.project, taskId: task?.id });
          }}
          onRefreshComments={() => { refetchComments(); }}
          activityLogs={activities}
        />
      ) : (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24, alignItems: 'stretch' }}>
        
        {/* ─── LEFT COLUMN ─── */}
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div className="card" style={{ padding: '24px', borderRadius: 14 }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <FloatingInput name="title" label="Task Title" value={formData.title} onChange={handleInputChange} required={true} />
                  <FloatingInput name="task_code" label="Task Code (Auto-generated)" value={formData.task_code} onChange={handleInputChange} disabled={true} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <SearchableSelect label="Project" options={projects.map((p: any) => ({ id: p.id, label: p.name }))} value={formData.project} onChange={(val) => setFormData({ ...formData, project: val, stage_instance: '' })} required={true} />
                  <SearchableSelect label="Stage (Optional)" options={stages.map((s: any) => ({ id: s.id, label: s.name }))} value={formData.stage_instance} onChange={(val) => setFormData({ ...formData, stage_instance: val })} disabled={stages.length === 0} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <FloatingInput name="task_type" label="Task Type" value={formData.task_type} onChange={handleInputChange} isSelect={true} required={true} options={[{ value: 'ad_hoc', label: 'Ad-hoc Task' }, { value: 'predefined', label: 'Predefined Task' }]} />
                  <SearchableSelect label="Assigned Employee" options={users.map((u: any) => ({ id: u.id, label: u.full_name || u.email }))} value={formData.assignee} onChange={(val) => setFormData({ ...formData, assignee: val, secondary_assignee: isSameAssignee(users, val, formData.secondary_assignee) ? '' : formData.secondary_assignee })} required={true} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <SearchableSelect label="Secondary Assignee" options={secondaryAssigneeOptions(users, formData.assignee).map((u: any) => ({ id: u.id, label: u.full_name || u.email }))} value={formData.secondary_assignee} onChange={(val) => setFormData({ ...formData, secondary_assignee: val })} />
                  <div>
                    <SearchableSelect label="Reviewer" options={users.map((u: any) => ({ id: u.id, label: u.full_name || u.email }))} value={formData.reviewer} onChange={(val) => setFormData({ ...formData, reviewer: val })} />
                    {formData.assignee && formData.reviewer && formData.assignee === formData.reviewer && (
                      <div style={{ fontSize: 12, color: '#EAB308', marginTop: 5, display: 'flex', gap: 5 }}>
                        <AlertCircle size={13} style={{ flexShrink: 0 }} /> Assignee and Reviewer are the same person.
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                  <FloatingInput name="priority" label="Priority" value={formData.priority} onChange={handleInputChange} isSelect={true} required={true} options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'critical', label: 'Critical' }]} />
                  <FloatingInput name="planned_start_date" label="Start Date" value={formData.planned_start_date} onChange={handleInputChange} type="date" required={true} errorMsg={dateErrors.planned_start_date} />
                  <FloatingInput name="due_date" label="Due Date" value={formData.due_date} onChange={handleInputChange} type="date" required={true} disabled={true} errorMsg={dateErrors.due_date} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 16 }}>
                  <FloatingInput name="estimated_hours" label="Est. Hours" value={formData.estimated_hours} onChange={handleInputChange} type="number" min={0} step="0.01" />
                  <FloatingInput name="recommended_hours" label="Rec. Hours" value={formData.recommended_hours} onChange={handleInputChange} type="number" min={0} step="0.01" />
                  <FloatingInput name="completion_percentage" label="Completion %" value={formData.completion_percentage} onChange={handleInputChange} type="number" min="0" max="100" />
                  <FloatingInput name="status" label="Status" value={formData.status} onChange={handleInputChange} isSelect={true} required={true} options={[
                    { value: 'created', label: 'Created' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'on_hold', label: 'On Hold' },
                    { value: 'blocked', label: 'Blocked' },
                    { value: 'waiting_for_client', label: 'Waiting for Client' },
                    { value: 'completed', label: 'Completed' },
                    { value: 'cancelled', label: 'Cancelled' },
                    ...(formData.status === 'under_review' ? [{ value: 'under_review', label: 'Under Review' }] : []),
                    ...(formData.status === 'revision_needed' ? [{ value: 'revision_needed', label: 'Revision Needed' }] : []),
                  ]} />
                </div>
                {!isCompleted && (
                  <div style={{ background: '#FFFBEB', padding: 16, borderRadius: 12, border: '1px solid #FDE68A', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {((task?.reschedule_count && task.reschedule_count > 0) || (task?.original_due_date && task.original_due_date !== task.due_date)) && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#FEF3C7', borderRadius: 8, fontSize: 12, color: '#92400E', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontWeight: 600 }}>Initial Due Date:</span>
                          <span style={{ fontWeight: 700, color: '#0F172A' }}>{fmtDate(task.original_due_date || originalDueDate)}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontWeight: 600 }}>Current (Rescheduled):</span>
                          <span style={{ fontWeight: 700, color: '#0F172A' }}>{fmtDate(task.due_date)}</span>
                          {task.reschedule_count > 0 && (
                            <span style={{ background: '#F59E0B', color: '#fff', fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 10 }}>
                              {task.reschedule_count}x
                            </span>
                          )}
                        </div>
                        {task.reschedule_comment && (
                          <div style={{ width: '100%', fontSize: 11, color: '#78350F', fontStyle: 'italic', marginTop: 2 }}>
                            Last Reason: "{task.reschedule_comment}"
                          </div>
                        )}
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                      <FloatingInput name="reschedule_date" label="Reschedule To (New Due Date)" value={formData.reschedule_date} onChange={handleInputChange} type="date" errorMsg={dateErrors.reschedule_date} />
                      {(isChangingDueDate || (!!formData.reschedule_date && formData.reschedule_date !== formData.due_date)) && (
                        <FloatingInput name="reschedule_comment" label="Reason for Reschedule *" value={formData.reschedule_comment} onChange={handleInputChange} required={true} asTextarea={true} />
                      )}
                    </div>
                  </div>
                )}
                <FloatingInput name="description" label="Description (Optional)" value={formData.description} onChange={handleInputChange} asTextarea={true} />

                {/* â”€â”€ Recurring Task UI â”€â”€ */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px 0', borderTop: '1px solid #f1f5f9', marginTop: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                    <div style={{ fontWeight: 600, color: '#334155' }}>Recurring Task</div>
                    <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px' }}>
                      <input
                        type="checkbox"
                        checked={formData.is_recurring}
                        onChange={e => setFormData({ ...formData, is_recurring: e.target.checked })}
                        style={{ opacity: 0, width: 0, height: 0 }}
                      />
                      <span style={{
                        position: 'absolute', cursor: 'pointer',
                        top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: formData.is_recurring ? '#10B981' : '#cbd5e1',
                        transition: '.4s', borderRadius: '24px'
                      }}>
                        <span style={{
                          position: 'absolute', content: '""', height: '18px', width: '18px',
                          left: formData.is_recurring ? '22px' : '4px', bottom: '3px',
                          backgroundColor: '#fff', transition: '.4s', borderRadius: '50%'
                        }}></span>
                      </span>
                    </label>
                    <div style={{ fontSize: 13, color: '#64748b' }}>Turn on to configure recurrence</div>
                  </div>
                </div>

                {formData.is_recurring && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', background: '#f8fafc', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: 16 }}>
                    <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#0f172a' }}>Recurrence Settings</h4>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', alignItems: 'start' }}>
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
                      />

                      <SearchableSelect
                        label="Status"
                        options={[
                          { id: 'active', label: 'Active' },
                          { id: 'paused', label: 'Paused' },
                          { id: 'ended', label: 'Ended' },
                        ]}
                        value={formData.recurring_status}
                        onChange={v => setFormData({ ...formData, recurring_status: v })}
                      />
                    </div>

                    {formData.repeat_type === 'custom' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: 16 }}>
                        <FloatingInput
                          name="custom_interval"
                          label="Interval"
                          type="number"
                          value={formData.custom_interval}
                          onChange={handleInputChange}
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
                        />
                      </div>
                    )}

                    {formData.repeat_type === 'monthly' && (
                      <div style={{ marginTop: 16 }}>
                        <label style={{ fontSize: 12, color: '#64748b', marginBottom: 8, display: 'block' }}>Repeat On Dates</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
                          {Array.from({ length: 31 }, (_, i) => i + 1).map(date => {
                            const daysArr = Array.isArray(formData.days_of_month) ? formData.days_of_month : [];
                            const isSelected = daysArr.includes(date);
                            return (
                              <div
                                key={date}
                                onClick={() => {
                                  if (isSelected) {
                                    setFormData({ ...formData, days_of_month: daysArr.filter((d: number) => d !== date) });
                                  } else {
                                    setFormData({ ...formData, days_of_month: [...daysArr, date] });
                                  }
                                }}
                                style={{
                                  padding: '8px', textAlign: 'center', fontSize: 13, borderRadius: 6,
                                  background: isSelected ? '#10B981' : '#f8fafc',
                                  color: isSelected ? '#fff' : '#64748b',
                                  border: `1px solid ${isSelected ? '#10B981' : '#e2e8f0'}`,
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

                    {formData.repeat_type === 'weekly' && (
                      <div style={{ marginTop: 16 }}>
                        <label style={{ fontSize: 12, color: '#64748b', marginBottom: 8, display: 'block' }}>Repeat On Days</label>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => {
                            const daysArr = Array.isArray(formData.days_of_week) ? formData.days_of_week : [];
                            const isSelected = daysArr.includes(idx);
                            return (
                              <div
                                key={day}
                                onClick={() => {
                                  if (isSelected) {
                                    setFormData({ ...formData, days_of_week: daysArr.filter((d: number) => d !== idx) });
                                  } else {
                                    setFormData({ ...formData, days_of_week: [...daysArr, idx] });
                                  }
                                }}
                                style={{
                                  padding: '6px 12px', fontSize: 13, borderRadius: 20, cursor: 'pointer',
                                  background: isSelected ? '#10B981' : '#fff',
                                  color: isSelected ? '#fff' : '#64748b',
                                  border: `1px solid ${isSelected ? '#10B981' : '#e2e8f0'}`,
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
                                checked={formData.end_type === opt.id}
                                onChange={e => setFormData({ ...formData, end_type: e.target.value })}
                                style={{ accentColor: '#10B981' }}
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
                          />
                        )}
                        {formData.end_type === 'on_date' && (
                          <FloatingInput
                            name="end_on_date"
                            label="End On Date"
                            type="date"
                            value={formData.end_on_date}
                            onChange={handleInputChange}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}
                {/* End Recurring Task UI */}
              </div>

            </div>
        </div>

        {/* ─── RIGHT SIDEBAR ─── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
          
          {/* Task Details Card */}
          <div className="card" style={{ padding: '20px', borderRadius: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Calendar size={18} color="#10B981" />
                <h3 style={{ fontSize: 15, fontWeight: 800, margin: 0, color: '#0F172A' }}>Task Details</h3>
              </div>
              {((task.reschedule_count && task.reschedule_count > 0) || (task.original_due_date && task.original_due_date !== task.due_date)) && (
                <span style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#B45309',
                  background: '#FEF3C7',
                  border: '1px solid #FDE68A',
                  padding: '3px 8px',
                  borderRadius: 6,
                  whiteSpace: 'nowrap'
                }}>
                  Rescheduled{task.reschedule_count > 1 ? ` (${task.reschedule_count}x)` : ''}
                </span>
              )}
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20, paddingBottom: 20, borderBottom: '1px solid #F1F5F9' }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <Calendar size={16} color="#64748B" style={{ marginTop: 2, flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 12, color: '#64748B', marginBottom: 2 }}>Start Date</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>{fmtDate(formData.planned_start_date)}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Calendar size={16} color="#64748B" style={{ marginTop: 2, flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: '#64748B', marginBottom: 2 }}>Due Date</div>
                  <div style={{ 
                    fontSize: 14, 
                    fontWeight: 700, 
                    color: ((task.reschedule_count && task.reschedule_count > 0) || (task.original_due_date && task.original_due_date !== task.due_date)) ? '#B45309' : '#0F172A' 
                  }}>
                    {fmtDate(task.due_date || formData.due_date)}
                  </div>
                  {task.original_due_date && task.original_due_date !== (task.due_date || formData.due_date) && (
                    <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                      <span style={{ color: '#94A3B8' }}>Initial:</span> {fmtDate(task.original_due_date)}
                    </div>
                  )}
                  {timeline && <div style={{ fontSize: 11, color: '#3B82F6', marginTop: 4 }}>{timeline.remaining} days remaining</div>}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}><FolderKanban size={16} color="#64748B" /></div>
                <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Project</span>
                {(() => {
                  const projectName = task.project_name
                    || projects.find((p: any) => String(p.id) === String(task.project || formData.project))?.name
                    || '-';
                  const projectId = task.project || formData.project;
                  if (projectId && projectName !== '-') {
                    return (
                      <button
                        type="button"
                        onClick={() => navigate(`/projects/${projectId}`)}
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: 'var(--color-primary, #10B981)',
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          textAlign: 'left',
                          maxWidth: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={projectName}
                      >
                        {projectName}
                      </button>
                    );
                  }
                  return <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{projectName}</span>;
                })()}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></div>
                <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Priority</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: priorityStyle.color }} />
                  {fmtLabel(task.priority)}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}><Hash size={16} color="#64748B" /></div>
                <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Task Code</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{task.task_code || formData.task_code || '-'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}><User size={16} color="#64748B" /></div>
                <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Assigned To</span>
                {assignedUser ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Avatar name={assignedUser.full_name} size={20} color="#10B981" />
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{assignedUser.full_name}</span>
                  </div>
                ) : <span style={{ fontSize: 13, color: '#0F172A' }}>-</span>}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}><span style={{ fontSize: 16, color: '#64748B', fontWeight: 800 }}>@</span></div>
                <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Secondary Assignee</span>
                <span style={{ fontSize: 13, fontWeight: 500, color: '#0F172A' }}>{secondaryUser ? secondaryUser.full_name : '-'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}><CheckCircle2 size={16} color="#64748B" /></div>
                <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Reviewer</span>
                <span style={{ fontSize: 13, fontWeight: 500, color: '#0F172A' }}>{reviewerUser ? reviewerUser.full_name : '-'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}><Clock size={16} color="#64748B" /></div>
                <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Estimated Hours</span>
                <span style={{ fontSize: 13, fontWeight: 500, color: '#3B82F6' }}>{task.estimated_hours ? formatHours(task.estimated_hours) : '-'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 16, display: 'flex', justifyContent: 'center' }}><Clock size={16} color="#64748B" /></div>
                <span style={{ width: 130, fontSize: 13, color: '#64748B' }}>Recorded Hours</span>
                <span style={{ fontSize: 13, fontWeight: 500, color: '#0F172A' }}>{formatHours(task.total_actual_hours)}</span>
              </div>
            </div>
          </div>

          {/* Time Tracking Card */}
          <div className="card" style={{ padding: '20px', borderRadius: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <Clock size={18} color="#10B981" />
              <h3 style={{ fontSize: 15, fontWeight: 800, margin: 0, color: '#0F172A' }}>Time Tracking</h3>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <div style={{ paddingRight: 16, borderRight: '1px solid #F1F5F9' }}>
                <div style={{ fontSize: 12, color: '#64748B', marginBottom: 4 }}>Total Time Spent</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>{formatHours(task.total_actual_hours)}</div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#64748B', marginBottom: 4 }}>Rework Time</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
                  {formatHours(task.revision_time_hours ?? formData.revision_hours ?? 0)}
                </div>
              </div>
            </div>
            {(() => {
              const totalHrs = Number(task.total_actual_hours) || 0;
              const reworkHrs = Number(task.revision_time_hours ?? formData.revision_hours) || 0;
              const reworkPct = totalHrs > 0 ? Math.min(100, Math.round((reworkHrs / totalHrs) * 100)) : 0;
              return (
                <div style={{ height: 6, background: '#E2E8F0', borderRadius: 3, marginBottom: 8 }}>
                  <div style={{ height: '100%', width: `${reworkPct}%`, background: '#EF4444', borderRadius: 3 }} />
                </div>
              );
            })()}
            <div style={{ textAlign: 'center', fontSize: 11, color: '#3B82F6', fontWeight: 700 }}>
              {timeline ? `${timeline.remaining} days remaining` : ''}
            </div>
          </div>


          {/* Task Health */}
          <div className="card" style={{ padding: '20px', borderRadius: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <Activity size={18} color="#10B981" />
              <h3 style={{ fontSize: 15, fontWeight: 800, margin: 0, color: '#0F172A' }}>Task Health</h3>
            </div>
            {(() => {
              const isOnTrack = !isOverdue;
              return (
                <div style={{ background: isOnTrack ? '#ECFDF5' : '#FEF2F2', padding: '12px 16px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: isOnTrack ? '#10B981' : '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {isOnTrack ? <Check size={16} color="#fff" /> : <X size={16} color="#fff" />}
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: isOnTrack ? '#065F46' : '#991B1B' }}>
                      {isOnTrack ? 'On Track' : 'Off Track'}
                    </div>
                    <div style={{ fontSize: 12, color: isOnTrack ? '#065F46' : '#991B1B', opacity: 0.8 }}>
                      {isOnTrack ? 'The task is progressing as planned.' : 'The task is behind schedule.'}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Dependencies */}
          <div
            className="card"
            role="button"
            tabIndex={0}
            onClick={() => toast('Coming Soon')}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toast('Coming Soon'); } }}
            style={{ padding: '20px', borderRadius: 12, cursor: 'pointer' }}
            title="Coming Soon"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Paperclip size={18} color="#10B981" />
              <h3 style={{ fontSize: 15, fontWeight: 800, margin: 0, color: '#0F172A' }}>Dependencies</h3>
            </div>
            <div style={{ fontSize: 13, color: '#64748B' }}>No dependencies</div>
          </div>

          {/* Blockers */}
          <div
            className="card"
            role="button"
            tabIndex={0}
            onClick={() => toast('Coming Soon')}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toast('Coming Soon'); } }}
            style={{ padding: '20px', borderRadius: 12, cursor: 'pointer' }}
            title="Coming Soon"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <AlertCircle size={18} color="#EF4444" />
              <h3 style={{ fontSize: 15, fontWeight: 800, margin: 0, color: '#0F172A' }}>Blockers</h3>
            </div>
            <div style={{ fontSize: 13, color: '#64748B' }}>No blockers reported</div>
          </div>

          {/* Quick Actions */}
          <div className="card" style={{ padding: '20px', borderRadius: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
              <h3 style={{ fontSize: 15, fontWeight: 800, margin: 0, color: '#0F172A' }}>Quick Actions</h3>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px', background: '#FFFBEB', border: '1px solid #FEF3C7', borderRadius: 8, color: '#D97706', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                Add Comment
              </button>
              <button style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px', background: '#EFF6FF', border: '1px solid #DBEAFE', borderRadius: 8, color: '#2563EB', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                <Clock size={14} />
                Log Time
              </button>
              <button style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 8, color: '#475569', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                <Paperclip size={14} />
                Add Attachment
              </button>
            </div>
          </div>
          
        </div>
      </div>
      )}

      {/* Progress modal */}
      {task && (
        <TaskProgressModal
          isOpen={showProgressModal}
          onClose={() => setShowProgressModal(false)}
          onSuccess={() => {
            refetch();
            refetchComments();
            refetchActionItems();
            setShowProgressModal(false);
            invalidateAllTaskQueries(queryClient, { projectId: task?.project, taskId: task?.id });
          }}
          task={task}
        />
      )}
    </div>
  );
};

export default TaskViewPage;
