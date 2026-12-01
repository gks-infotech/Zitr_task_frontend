import React, { useState, useRef, useEffect } from 'react';
import { useParams, Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useUsersQuery } from '../../hooks/useUsersQuery';
import {
  ChevronLeft, Edit2, RotateCcw, Users, Activity, LayoutList, Info, Calendar,
  Tag, Building,
  CheckSquare, Flag, GitFork, FileText, PieChart, Upload, Plus, UserPlus,
  FileSpreadsheet, BarChart2, Settings, ListTodo, Workflow, MoreVertical, UserCheck
} from 'lucide-react';
import toast from 'react-hot-toast';
import ProjectStagesView from './ProjectStagesView';
import { ArchiveIcon } from '../../components/icons/ArchiveIcon';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ProjectModal } from '../../components/ProjectModal';
import { TaskModal } from '../../components/TaskModal';
import { DocumentList } from '../../components/documents/DocumentList';
import { ProjectHoldCancelModal, ProjectHoldCancelTarget } from '../../components/projects/ProjectHoldCancelModal';
import { useOrgFormatters } from '../../hooks/useOrgFormatters';
import { usePermission } from '../../hooks/usePermission';

// ─── Status Config ────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  draft: { label: 'Draft', bg: 'rgba(148,163,184,0.15)', color: '#64748b' },
  active: { label: 'Active', bg: 'rgba(59,130,246,0.12)', color: '#3b82f6' },
  not_started: { label: 'Not Started', bg: 'rgba(148,163,184,0.15)', color: '#64748b' },
  in_progress: { label: 'In Progress', bg: 'rgba(139,92,246,0.12)', color: '#8b5cf6' },
  on_hold: { label: 'On Hold', bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
  completed: { label: 'Completed', bg: 'rgba(16,185,129,0.12)', color: '#10b981' },
  skipped: { label: 'Skipped', bg: 'rgba(148,163,184,0.15)', color: '#94a3b8' },
  archived: { label: 'Archived', bg: 'rgba(107,114,128,0.12)', color: '#6b7280' },
  cancelled: { label: 'Cancelled', bg: 'rgba(239,68,68,0.12)', color: '#ef4444' },
};

const GANTT_BAR_COLOR: Record<string, string> = {
  not_started: '#94A3B8',
  created: '#94A3B8',
  draft: '#94A3B8',
  active: '#3B82F6',
  in_progress: '#8B5CF6',
  on_hold: '#F59E0B',
  completed: '#10B981',
  skipped: '#CBD5E1',
  cancelled: '#EF4444',
  archived: '#64748B',
};

const PRIORITY_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  low: { label: 'Low', bg: 'rgba(16,185,129,0.12)', color: '#10b981' },
  medium: { label: 'Medium', bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
  high: { label: 'High', bg: 'rgba(239,68,68,0.12)', color: '#ef4444' },
  urgent: { label: 'Urgent', bg: 'rgba(220,38,38,0.15)', color: '#dc2626' },
};

const TABS = [
  { id: 'overview', label: 'Overview', icon: <Info size={15} /> },
  { id: 'stages', label: 'Stages', icon: <LayoutList size={15} /> },
  { id: 'team', label: 'Team', icon: <Users size={15} /> },
  { id: 'timeline', label: 'Timeline', icon: <Calendar size={15} /> },
  { id: 'activity', label: 'Activity', icon: <Activity size={15} /> },
  { id: 'documents', label: 'Documents', icon: <FileText size={15} /> },
  { id: 'reports', label: 'Reports', icon: <PieChart size={15} /> },
];

// ─── Team Tab ─────────────────────────────────────────────────────────────────
const SOURCE_STYLES: Record<string, { bg: string; color: string }> = {
  'Project Owner': { bg: '#eff6ff', color: '#3b82f6' },
  'Team Member': { bg: '#f0fdf4', color: '#16a34a' },
  'Task Assignee': { bg: '#faf5ff', color: '#7c3aed' },
  'Action Assignee': { bg: '#eef2ff', color: '#4f46e5' },
  'Task Reviewer': { bg: '#fff7ed', color: '#c2410c' },
};
const getSourceStyle = (source: string) => {
  if (source.startsWith('Stage Owner')) return { bg: '#ecfdf5', color: '#059669' };
  return SOURCE_STYLES[source] || { bg: '#f8fafc', color: '#64748b' };
};

const TeamTab: React.FC<{ project: any; isAdmin: boolean; onRefresh: () => void }> = ({ project, isAdmin, onRefresh }) => {
  const navigate = useNavigate();
  const [addingUser, setAddingUser] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{ id: string; name: string } | null>(null);

  const { users: allUsers } = useUsersQuery({ activeOnly: true });
  const members: any[] = project.team_members_details || [];
  const memberIds = members.map((m: any) => m.id);
  const availableUsers = allUsers.filter((u: any) => !memberIds.includes(u.id));

  const handleAdd = async () => {
    if (!addingUser) return;
    setSubmitting(true);
    try {
      await api.post(`/projects/v1/project-add-team-member/${project.id}/`, { user_id: addingUser });
      toast.success('Team member added');
      setAddingUser('');
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to add member');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async () => {
    if (!memberToRemove) return;
    try {
      await api.post(`/projects/v1/project-remove-team-member/${project.id}/`, { user_id: memberToRemove.id });
      toast.success(`${memberToRemove.name} removed from team`);
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to remove member');
    } finally {
      setMemberToRemove(null);
    }
  };

  const handleMemberClick = (memberId: string) => {
    navigate(`/time-logs?project=${project.id}&user=${memberId}`);
  };

  return (
    <div className="card" style={{ padding: 24 }}>
      <ConfirmDialog
        isOpen={!!memberToRemove}
        title="Remove Team Member"
        message={`Remove ${memberToRemove?.name} from this project?`}
        confirmText="Remove"
        onConfirm={handleRemove}
        onCancel={() => setMemberToRemove(null)}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h3 style={{ margin: 0 }}>Team Members <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 400 }}>({members.length})</span></h3>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>Includes project owner, stage owners, and task/action assignees</div>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', gap: 8 }}>
            <select className="form-control" style={{ width: 200 }} value={addingUser} onChange={e => setAddingUser(e.target.value)}>
              <option value="">Add member...</option>
              {availableUsers.map((u: any) => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
            </select>
            <button className="btn btn-primary" onClick={handleAdd} disabled={!addingUser || submitting}>Add</button>
          </div>
        )}
      </div>
      {members.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>
          <Users size={32} style={{ marginBottom: 12, opacity: 0.4 }} />
          <p>No team members assigned yet.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {members.map((member: any) => {
            const srcStyle = getSourceStyle(member.source || 'Team Member');
            return (
              <div
                key={member.id}
                onClick={() => handleMemberClick(member.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
                  background: 'var(--bg-color)', borderRadius: 8, border: '1px solid var(--border-color)',
                  cursor: 'pointer', transition: 'background-color 0.2s ease'
                }}
                onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--hover-bg)'}
                onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-color)'}
              >
                <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'linear-gradient(135deg, var(--primary-color), var(--accent-color))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 15, flexShrink: 0 }}>
                  {(member.full_name || member.email || '?')[0].toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{member.full_name || member.email}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{member.email} {member.department ? `· ${member.department}` : ''}</div>
                </div>
                {/* Source badge — shows how this person is involved */}
                <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 600, background: srcStyle.bg, color: srcStyle.color, whiteSpace: 'nowrap' }}>
                  {member.source || 'Team Member'}
                </span>
                <span style={{ padding: '2px 10px', borderRadius: 12, fontSize: 11, background: 'var(--color-surface)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  {member.role?.replace('_', ' ')}
                </span>
                {/* Remove button only for manually added members */}
                {isAdmin && !project.is_archived && member.is_manual && (
                  <button
                    className="icon-btn"
                    style={{ color: 'var(--color-danger)' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setMemberToRemove({ id: member.id, name: member.full_name });
                    }}
                    title="Remove member"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ─── Timeline / Gantt Tab ─────────────────────────────────────────────────────
const parseGanttDate = (value: any): Date | null => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
};

const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));

const TimelineTab: React.FC<{ project: any }> = ({ project }) => {
  const { formatDate } = useOrgFormatters();
  const stages: any[] = [...(project.stage_instances || [])].sort((a, b) => (a.order || 0) - (b.order || 0));

  const projectStart = parseGanttDate(project.planned_start_date)
    || parseGanttDate(project.actual_start_date)
    || parseGanttDate(project.created_at)
    || new Date();
  const projectEnd = parseGanttDate(project.planned_end_date)
    || parseGanttDate(project.actual_end_date)
    || (() => { const d = new Date(projectStart); d.setDate(d.getDate() + 30); return d; })();

  const rowItems = stages.length > 0
    ? stages.map((stage: any) => {
        const start = parseGanttDate(stage.planned_start_date)
          || parseGanttDate(stage.actual_start_date)
          || projectStart;
        const end = parseGanttDate(stage.planned_end_date)
          || parseGanttDate(stage.actual_end_date)
          || projectEnd;
        return {
          id: stage.id,
          name: stage.name,
          status: stage.status || 'not_started',
          start: start <= end ? start : end,
          end: end >= start ? end : start,
          pct: Number(stage.completion_percentage) || 0,
          meta: `${stage.task_summary?.completed || 0}/${stage.task_summary?.total || 0} tasks`,
        };
      })
    : [{
        id: project.id,
        name: project.name || 'Project',
        status: project.status || 'active',
        start: projectStart,
        end: projectEnd,
        pct: Number(project.completion_percentage) || 0,
        meta: 'Project timeline',
      }];

  const rangeStart = new Date(Math.min(
    projectStart.getTime(),
    ...rowItems.map((r) => r.start.getTime()),
  ));
  const rangeEnd = new Date(Math.max(
    projectEnd.getTime(),
    ...rowItems.map((r) => r.end.getTime()),
  ));
  // Pad 1 day on each side so edge bars stay visible.
  rangeStart.setDate(rangeStart.getDate() - 1);
  rangeEnd.setDate(rangeEnd.getDate() + 1);
  const totalDays = Math.max(daysBetween(rangeStart, rangeEnd), 1);

  const today = parseGanttDate(new Date())!;
  const todayOffset = Math.min(Math.max(daysBetween(rangeStart, today) / totalDays, 0), 1) * 100;
  const showToday = today >= rangeStart && today <= rangeEnd;

  const tickCount = Math.min(6, totalDays + 1);
  const ticks = Array.from({ length: tickCount }, (_, i) => {
    const d = new Date(rangeStart);
    d.setDate(d.getDate() + Math.round((totalDays * i) / Math.max(tickCount - 1, 1)));
    return d;
  });

  return (
    <div className="card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Project Gantt</h3>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
            Stage schedule across the project date range
          </p>
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12 }}>
          <span><strong>Planned:</strong> {formatDate(project.planned_start_date) || '—'} → {formatDate(project.planned_end_date) || '—'}</span>
          <span><strong>Progress:</strong> {project.completion_percentage || 0}%</span>
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <div style={{ minWidth: 640 }}>
          {/* Date axis */}
          <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 12, marginBottom: 8 }}>
            <div />
            <div style={{ position: 'relative', height: 28, borderBottom: '1px solid #E2E8F0' }}>
              {ticks.map((tick, i) => (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: `${(daysBetween(rangeStart, tick) / totalDays) * 100}%`,
                    transform: 'translateX(-50%)',
                    fontSize: 10,
                    color: '#64748B',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatDate(tick.toISOString())}
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {rowItems.map((row) => {
              const left = (daysBetween(rangeStart, row.start) / totalDays) * 100;
              const width = Math.max((daysBetween(row.start, row.end) / totalDays) * 100, 1.5);
              const color = GANTT_BAR_COLOR[row.status] || '#3B82F6';
              return (
                <div key={row.id} style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 12, alignItems: 'center' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.name}>
                      {row.name}
                    </div>
                    <div style={{ fontSize: 10, color: '#64748B' }}>
                      {STATUS_CONFIG[row.status]?.label || row.status} · {row.meta}
                    </div>
                  </div>
                  <div style={{ position: 'relative', height: 36, background: '#F8FAFC', borderRadius: 8, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                    {showToday && (
                      <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${todayOffset}%`, width: 2, background: '#10B981', zIndex: 2 }} title="Today" />
                    )}
                    <div
                      title={`${row.name}: ${formatDate(row.start.toISOString())} → ${formatDate(row.end.toISOString())}`}
                      style={{
                        position: 'absolute',
                        top: 8,
                        left: `${left}%`,
                        width: `${width}%`,
                        height: 20,
                        borderRadius: 6,
                        background: color,
                        boxShadow: '0 1px 2px rgba(15,23,42,0.12)',
                        display: 'flex',
                        alignItems: 'center',
                        padding: '0 8px',
                        overflow: 'hidden',
                      }}
                    >
                      <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.22)', width: `${Math.min(Math.max(row.pct, 0), 100)}%` }} />
                      <span style={{ position: 'relative', fontSize: 10, fontWeight: 700, color: '#fff', whiteSpace: 'nowrap' }}>
                        {Math.round(row.pct)}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 16, fontSize: 11, color: '#64748B' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#8B5CF6' }} /> In Progress</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#10B981' }} /> Completed</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#F59E0B' }} /> On Hold</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#94A3B8' }} /> Not Started</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 2, height: 12, background: '#10B981' }} /> Today</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Activity Tab ─────────────────────────────────────────────────────────────
type ActivityFilterId =
  | 'All'
  | 'Project'
  | 'Stage'
  | 'Task'
  | 'Action'
  | 'Team/Users'
  | 'Documents'
  | 'Reports';

const ACTIVITY_FILTERS: ActivityFilterId[] = [
  'All',
  'Project',
  'Stage',
  'Task',
  'Action',
  'Team/Users',
  'Documents',
  'Reports',
];

const TEAM_ACTIONS = new Set(['team_member_added', 'team_member_removed']);

/** Map audit payload → Activity filter category. */
const getActivityCategory = (entry: { object_type?: string; action?: string }): Exclude<ActivityFilterId, 'All'> => {
  const action = entry.action || '';
  if (TEAM_ACTIONS.has(action)) return 'Team/Users';

  const type = (entry.object_type || '').toLowerCase();
  if (type === 'project') return 'Project';
  if (type === 'stageinstance' || type === 'stage') return 'Stage';
  if (type === 'task') return 'Task';
  if (type === 'subtask') return 'Action';
  if (type === 'document' || type === 'documentversion') return 'Documents';
  if (type === 'report' || type.includes('report')) return 'Reports';
  // User/assignment-ish project rows without dedicated type
  if (action.includes('assign') || action.includes('user')) return 'Team/Users';
  return 'Project';
};

const ActivityTab: React.FC<{ projectId: string }> = ({ projectId }) => {
  const [activeFilter, setActiveFilter] = useState<ActivityFilterId>('All');
  const { formatDateTime } = useOrgFormatters();

  const { data: history, isLoading } = useQuery({
    queryKey: ['project_activity', projectId],
    queryFn: async () => (await api.get(`/projects/v1/project-activity-history/${projectId}/`)).data,
  });

  const activityLogs: any[] = Array.isArray(history) ? history : [];
  const filteredLogs = activityLogs.filter(
    (log) => activeFilter === 'All' || getActivityCategory(log) === activeFilter,
  );

  const getActionLabel = (action: string, objectType: string) => {
    const type = objectType || 'Project';
    const typeLabel = type === 'StageInstance' ? 'Stage' : type;
    switch (action) {
      case 'created': return { label: `${typeLabel} Created`, color: '#10b981' };
      case 'updated': return { label: `${typeLabel} Updated`, color: '#3b82f6' };
      case 'archived': return { label: `${typeLabel} Archived`, color: '#6b7280' };
      case 'reopened': return { label: `${typeLabel} Reopened`, color: '#8b5cf6' };
      case 'status_changed': return { label: 'Status Changed', color: '#f59e0b' };
      case 'updated_stage': return { label: `${typeLabel} Status Changed`, color: '#f59e0b' };
      case 'team_member_added': return { label: 'Team Member Added', color: '#10b981' };
      case 'team_member_removed': return { label: 'Team Member Removed', color: '#ef4444' };
      default: return { label: action ? action.replace(/_/g, ' ') : 'Unknown', color: '#64748b' };
    }
  };

  if (isLoading) return <div className="card" style={{ padding: 40, textAlign: 'center' }}>Loading activity...</div>;

  return (
    <div className="card" style={{ padding: 24 }}>
      <h3 style={{ margin: '0 0 16px' }}>Activity History</h3>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {ACTIVITY_FILTERS.map((filter) => {
          const isActive = activeFilter === filter;
          return (
            <button
              key={filter}
              type="button"
              onClick={() => setActiveFilter(filter)}
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: '6px 14px',
                borderRadius: 999,
                border: isActive ? 'none' : '1px solid var(--border-color)',
                background: isActive ? '#1e293b' : 'var(--bg-color)',
                color: isActive ? '#fff' : 'var(--text-secondary)',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                lineHeight: 1.2,
              }}
            >
              {filter}
            </button>
          );
        })}
      </div>

      {activityLogs.length > 0 && (
        <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 12 }}>
          Showing <strong style={{ color: 'var(--text-primary)' }}>{filteredLogs.length}</strong>{' '}
          {filteredLogs.length === 1 ? 'entry' : 'entries'}
          {activeFilter !== 'All' ? ` in "${activeFilter}"` : ''}
        </div>
      )}

      {!activityLogs.length ? (
        <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>
          <Activity size={32} style={{ marginBottom: 12, opacity: 0.4 }} />
          <p>No activity recorded yet.</p>
        </div>
      ) : !filteredLogs.length ? (
        <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>
          <Activity size={32} style={{ marginBottom: 12, opacity: 0.4 }} />
          <p>No {activeFilter} activity found.</p>
        </div>
      ) : (
        <div className="activity-log-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 'min(70vh, 640px)', overflowY: 'auto', overflowX: 'hidden', minWidth: 0 }}>
          {filteredLogs.map((entry: any) => {
            const ac = getActionLabel(entry.action, entry.object_type);

            const getVal = (v: any) => {
              if (v === null || v === undefined) return null;
              if (typeof v === 'string') return v;
              if (typeof v === 'object') return v.status || v.state || Object.values(v)[0];
              return String(v);
            };

            const rawOld = getVal(entry.previous_value) || getVal(entry.before_value);
            const rawNew = getVal(entry.new_value) || getVal(entry.after_value);

            const formatStatusName = (val: any) => {
              if (!val || typeof val !== 'string') return null;
              return val.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
            };

            const oldStatusText = formatStatusName(rawOld);
            const newStatusText = formatStatusName(rawNew);

            const isStatusChange = entry.action === 'status_changed' || entry.action === 'updated_stage' || entry.field_changed === 'Status';
            
            const statusTransitionBadge = isStatusChange && (oldStatusText || newStatusText) ? (
              <span style={{ marginLeft: 6, padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: '#FEF3C7', color: '#D97706', border: '1px solid #FCD34D', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                {oldStatusText && newStatusText ? `${oldStatusText} → ${newStatusText}` : (newStatusText || oldStatusText)}
              </span>
            ) : null;

            const reason = entry.change_reason || entry.reason || null;

            return (
              <div key={entry.id} style={{ display: 'flex', gap: 12, padding: '12px 16px', background: 'var(--bg-color)', borderRadius: 8, border: '1px solid var(--border-color)', minWidth: 0 }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: `${ac.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Activity size={14} color={ac.color} />
                </div>
                <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, minWidth: 0, flex: 1 }}>
                      <span style={{ fontWeight: 600, fontSize: 13 }}>{entry.actor || 'System'}</span>
                      <span style={{ padding: '1px 8px', borderRadius: 10, fontSize: 11, fontWeight: 600, background: `${ac.color}20`, color: ac.color }}>{ac.label}</span>
                      {statusTransitionBadge}
                      {entry.object_repr && (
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                          {entry.object_type}: <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{entry.object_repr}</span>
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 'auto', flexShrink: 0 }}>
                      {formatDateTime(entry.timestamp)}
                    </span>
                  </div>
                  {reason && (
                    <div style={{ marginTop: 6, fontSize: 12, color: 'var(--text-secondary)', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {reason}
                    </div>
                  )}
                  {(entry.field_changed && (rawOld || rawNew) && !isStatusChange) && (
                    <div style={{ marginTop: 4, fontSize: 12, color: 'var(--text-secondary)', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {entry.field_changed}: {rawOld || '—'} → {rawNew || '—'}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ─── Documents Tab ─────────────────────────────────────────────────────────────
const DocumentsTab: React.FC<{ project: any }> = ({ project }) => {
  return (
    <div className="card" style={{ padding: 24 }}>
      <DocumentList projectId={project.id} />
    </div>
  );
};

// ─── Reports Tab ─────────────────────────────────────────────────────────────
const ReportsTab: React.FC<{ project: any }> = ({ project }) => {
  return (
    <div className="card" style={{ padding: 24 }}>
      <h3 style={{ margin: '0 0 20px', fontSize: 16, fontWeight: 700 }}>Project Reports & Analytics</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        <div style={{ padding: 20, background: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 12, color: '#64748B', marginBottom: 4 }}>Completion Rate</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#10B981' }}>{project.completion_percentage || 0}%</div>
        </div>
        <div style={{ padding: 20, background: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 12, color: '#64748B', marginBottom: 4 }}>Total Stages</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#3B82F6' }}>{project.stage_instances?.length || 0}</div>
        </div>
        <div style={{ padding: 20, background: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 12, color: '#64748B', marginBottom: 4 }}>Team Members</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#8B5CF6' }}>{project.team_members_details?.length || 0}</div>
        </div>
      </div>
    </div>
  );
};

// ─── Overview Tab (New Redesigned Layout) ───────────────────────────────────
const OverviewTab: React.FC<{ project: any; isAdmin: boolean; setActiveTab: (tab: string) => void; setShowEditModal: (open: boolean) => void }> = ({ project, isAdmin, setActiveTab, setShowEditModal }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { formatDate, formatDateTime, formatCurrency } = useOrgFormatters();
  const {
    canCreateTask,
    canCreateStages,
    canEditProject: matrixEditProject,
    canCreateDocument,
  } = usePermission();
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [selectedUpcomingTask, setSelectedUpcomingTask] = useState<any>(null);
  const [isCompletedWarningOpen, setIsCompletedWarningOpen] = useState(false);

  const handleAddTaskClick = () => {
    if (project?.status === 'completed') {
      setIsCompletedWarningOpen(true);
    } else {
      setIsTaskModalOpen(true);
    }
  };

  const stageInstances: any[] = project.stage_instances || [];
  const completedStages = stageInstances.filter((s: any) => s.status === 'completed').length;
  const totalStages = stageInstances.length;

  const members: any[] = project.team_members_details || [];
  const toDay = (value: any): Date | null => {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    d.setHours(0, 0, 0, 0);
    return d;
  };

  const dayLabel = (n: number) => `${n} day${n !== 1 ? 's' : ''}`;

  // Display fallbacks for older rows missing stamped actual dates.
  const actualStartDisplay =
    project.actual_start_date
    || (['active', 'in_progress', 'on_hold', 'completed', 'archived'].includes(project.status)
      ? (project.planned_start_date || project.created_at)
      : null);
  const actualEndDisplay =
    project.actual_end_date
    || (project.status === 'completed'
      ? (project.completed_at || project.updated_at)
      : null);

  const getTimelineSummary = (): { kind: 'early' | 'overdue' | 'ontime' | 'left' | 'due'; text: string } | null => {
    const plannedDue = toDay(project.planned_end_date);
    if (!plannedDue) return null;

    const isCompleted = project.status === 'completed';
    if (isCompleted) {
      const actualEnd = toDay(actualEndDisplay) || toDay(new Date()) || new Date();
      const diffDays = Math.round((plannedDue.getTime() - actualEnd.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays > 0) return { kind: 'early', text: `Completed ${dayLabel(diffDays)} early` };
      if (diffDays < 0) return { kind: 'overdue', text: `Overdue by ${dayLabel(Math.abs(diffDays))}` };
      return { kind: 'ontime', text: 'Completed on time' };
    }

    const today = toDay(new Date())!;
    const diffDays = Math.round((plannedDue.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { kind: 'overdue', text: `Overdue by ${dayLabel(Math.abs(diffDays))}` };
    if (diffDays === 0) return { kind: 'due', text: 'Due today' };
    return { kind: 'left', text: `${dayLabel(diffDays)} left` };
  };

  const timelineSummary = getTimelineSummary();
  const timelineIsOverdue = timelineSummary?.kind === 'overdue';
  const timelineIsPositive = timelineSummary?.kind === 'early' || timelineSummary?.kind === 'ontime' || timelineSummary?.kind === 'left';

  // Overview preview caps — full lists live on Tasks / Activity / Team tabs via View All.
  const OVERVIEW_PREVIEW_LIMIT = 15;
  const TERMINAL_STATUSES = 'completed,cancelled,archived';

  const activityQuery = useQuery({
    queryKey: ['project_activity_overview', project.id, OVERVIEW_PREVIEW_LIMIT],
    queryFn: async () =>
      (await api.get(`/projects/v1/project-activity-history/${project.id}/?limit=${OVERVIEW_PREVIEW_LIMIT}`)).data,
    staleTime: 60_000,
  });
  const activities: any[] = (activityQuery.data || []).slice(0, OVERVIEW_PREVIEW_LIMIT);

  // Lightweight upcoming deadlines only (does NOT share the Tasks-tab 500-item cache).
  const deadlinesQuery = useQuery({
    queryKey: ['project_upcoming_deadlines', project.id, OVERVIEW_PREVIEW_LIMIT],
    queryFn: async () => {
      const q = `project=${project.id}&page_size=${OVERVIEW_PREVIEW_LIMIT}&exclude_status=${TERMINAL_STATUSES}&ordering=due_date`;
      const [tasksRes, subRes] = await Promise.all([
        api.get(`/tasks/v1/tasks-list/?${q}`),
        api.get(`/tasks/v1/subtasks-list/?${q}`),
      ]);
      const tasks = tasksRes.data?.results || (Array.isArray(tasksRes.data) ? tasksRes.data : []);
      const subtasks = subRes.data?.results || (Array.isArray(subRes.data) ? subRes.data : []);
      return { tasks, subtasks };
    },
    staleTime: 60_000,
  });
  const previewTasks: any[] = deadlinesQuery.data?.tasks || [];
  const previewSubtasks: any[] = deadlinesQuery.data?.subtasks || [];

  // KPI counts from project detail payload (avoids loading hundreds of tasks on Overview).
  const taskTotalFromProject = Number(project.total_tasks) || 0;
  const taskCompletedFromProject = Number(project.completed_tasks) || 0;

  // Cheap pagination counts for action summary card (page_size=1 → use `count` only).
  const subtaskStatsQuery = useQuery({
    queryKey: ['project_subtask_stats', project.id],
    queryFn: async () => {
      const [allRes, doneRes] = await Promise.all([
        api.get(`/tasks/v1/subtasks-list/?project=${project.id}&page_size=1`),
        api.get(`/tasks/v1/subtasks-list/?project=${project.id}&status=completed&page_size=1`),
      ]);
      return {
        total: Number(allRes.data?.count) || 0,
        completed: Number(doneRes.data?.count) || 0,
      };
    },
    staleTime: 60_000,
  });
  const totalSubtasks = subtaskStatsQuery.data?.total || 0;
  const completedSubtasksCount = subtaskStatsQuery.data?.completed || 0;
  const pendingSubtasks = Math.max(0, totalSubtasks - completedSubtasksCount);
  const subtaskCompletionPct = totalSubtasks > 0 ? (completedSubtasksCount / totalSubtasks) * 100 : 0;

  const totalTasks = taskTotalFromProject + totalSubtasks;
  const completedTasks = taskCompletedFromProject + completedSubtasksCount;
  // Same source as Projects tile/table: backend Project.completion_percentage rollup.
  const completionPct = parseFloat(project.completion_percentage) || 0;

  // Task-progress card (task-based projects): limited preview list only.
  const taskProgressPreviewQuery = useQuery({
    queryKey: ['project_task_progress_preview', project.id, OVERVIEW_PREVIEW_LIMIT],
    queryFn: async () => {
      const res = await api.get(
        `/tasks/v1/tasks-list/?project=${project.id}&page_size=${OVERVIEW_PREVIEW_LIMIT}&ordering=-created_at`,
      );
      return res.data?.results || (Array.isArray(res.data) ? res.data : []);
    },
    enabled: !project.workflow_name,
    staleTime: 60_000,
  });
  const allTasks: any[] = project.workflow_name
    ? previewTasks
    : (taskProgressPreviewQuery.data || []).slice(0, OVERVIEW_PREVIEW_LIMIT);

  // Build combined upcoming items (tasks + subtasks) — already capped at fetch time; re-sort + slice.
  const sortDateItems = (items: any[]) => items
    .filter((t: any) => t.status !== 'completed' && t.status !== 'cancelled' && t.status !== 'archived')
    .sort((a: any, b: any) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const getCategory = (item: any) => {
        const displayDate = item.due_date || item.project_planned_end_date;
        if (!displayDate) return 3;
        const dueDate = new Date(displayDate);
        dueDate.setHours(0, 0, 0, 0);
        if (dueDate.getTime() < today.getTime()) return 1;
        return 2;
      };
      const catA = getCategory(a);
      const catB = getCategory(b);
      if (catA !== catB) return catA - catB;
      if (catA === 1 || catA === 2) {
        const dateA = a.due_date || a.project_planned_end_date;
        const dateB = b.due_date || b.project_planned_end_date;
        return new Date(dateA).getTime() - new Date(dateB).getTime();
      }
      return 0;
    });

  const upcomingItems = sortDateItems([
    ...previewTasks.map((t: any) => ({ ...t, _itemType: 'task' })),
    ...previewSubtasks.map((s: any) => ({ ...s, _itemType: 'subtask' })),
  ]).slice(0, OVERVIEW_PREVIEW_LIMIT);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* 1. Top Row: Stat KPI Header Bar (Matches Reference UI) */}
      <div className="card pd-kpi-bar" style={{ padding: '24px 28px', minHeight: 124, background: 'var(--color-surface)', borderRadius: 16, border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>

        {/* Column 1: Overall Progress */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 56, height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg viewBox="0 0 38 38" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
              <circle cx="19" cy="19" r="15.9155" fill="none" stroke="#E2E8F0" strokeWidth="5" />
              <circle cx="19" cy="19" r="15.9155" fill="none" stroke="#10B981" strokeWidth="5" strokeDasharray={`${completionPct}, 100`} strokeLinecap="round" />
            </svg>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap' }}>Overall Progress</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#10B981', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{completionPct.toFixed(2)}%</div>
            <div style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap' }}>
              - {project.workflow_name ? `${completedStages} of ${totalStages} stages` : `${completedTasks} of ${totalTasks} items`} done
            </div>
          </div>
        </div>

        <div style={{ width: 1, height: 80, background: '#F1F5F9' }} />

        {/* Column 2: Tasks */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: '#F0FDF4', color: '#16A34A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <ListTodo size={18} />
          </div>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, color: '#0F172A', fontWeight: 700, whiteSpace: 'nowrap' }}>Tasks & Actions</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{completedTasks} / {totalTasks}</div>
            <div style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap' }}>Completed / Total</div>
          </div>
        </div>

        <div style={{ width: 1, height: 80, background: '#F1F5F9' }} />

        {/* Column 3: Team Members */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Users size={18} />
          </div>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, color: '#0F172A', fontWeight: 700, whiteSpace: 'nowrap' }}>Team Members</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{members.length}</div>
            <div style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap' }}>Active members</div>
          </div>
        </div>

        <div style={{ width: 1, height: 80, background: '#F1F5F9' }} />

        {/* Column 4: Planned Dates */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: '#F0FDF4', color: '#16A34A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Calendar size={18} />
          </div>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: 12, color: '#0F172A', fontWeight: 700, whiteSpace: 'nowrap' }}>Planned Dates</div>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap', lineHeight: 1 }}>{formatDate(project.planned_start_date)}</div>
            <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap' }}>Start Date</div>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap', lineHeight: 1 }}>{formatDate(project.planned_end_date)}</div>
            <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap' }}>Due Date</div>
          </div>
        </div>



        <div style={{ width: 1, height: 80, background: '#F1F5F9' }} />

        {/* Column 5: Project Owner */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <UserCheck size={18} />
          </div>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, color: '#0F172A', fontWeight: 700, whiteSpace: 'nowrap' }}>Project Owner</div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 140 }} title={project.owner_name || 'Unassigned'}>
              {project.owner_name || '—'}
            </div>
            <div style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap' }}>Project Lead</div>
          </div>
        </div>

        <div style={{ width: 1, height: 80, background: '#F1F5F9' }} />

        {/* Column 6: Workflow */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: '#FAF5FF', color: '#9333EA', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Workflow size={18} />
          </div>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, color: '#0F172A', fontWeight: 700, whiteSpace: 'nowrap' }}>Workflow</div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#9333EA', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 140 }}>{project.workflow_name || 'None'}</div>
            <div style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap' }}>{project.workflow_name ? '(Workflow-Based)' : '(Task-Based)'}</div>
          </div>
        </div>



      </div>

      {/* 2. Middle Row (4 Grid Columns) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 16 }}>

        {/* Column 1: Progress Overview */}
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <h4 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Progress Overview</h4>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 16, justifyContent: 'center' }}>
            <div style={{ position: 'relative', width: 90, height: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg viewBox="0 0 38 38" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                <circle cx="19" cy="19" r="15.9155" fill="none" stroke="#F1F5F9" strokeWidth="4" />
                <circle cx="19" cy="19" r="15.9155" fill="none" stroke="#10B981" strokeWidth="4" strokeDasharray={`${completionPct}, 100`} strokeLinecap="round" />
              </svg>
              <div style={{ position: 'absolute', textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', lineHeight: 1 }}>{completionPct.toFixed(2)}%</div>
                <div style={{ fontSize: 8, color: '#64748B', marginTop: 2 }}>Overall Progress</div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#475569', whiteSpace: 'nowrap' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981', flexShrink: 0 }} />
                <span style={{ fontWeight: 700, color: '#0F172A' }}>{completedTasks}</span> Completed
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#475569', whiteSpace: 'nowrap' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#3B82F6', flexShrink: 0 }} />
                <span style={{ fontWeight: 700, color: '#0F172A' }}>{totalTasks - completedTasks}</span> Pending
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#475569', whiteSpace: 'nowrap' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#94A3B8', flexShrink: 0 }} />
                <span style={{ fontWeight: 700, color: '#0F172A' }}>{totalTasks}</span> Total Items
              </div>
            </div>
          </div>
        </div>

        {/* Column 2: Timeline */}
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <h4 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Timeline</h4>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, position: 'relative', paddingLeft: 12 }}>
              <div style={{ position: 'absolute', left: 16, top: 8, bottom: 8, width: 2, background: '#E2E8F0' }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', border: '2px solid #94A3B8', background: 'var(--color-surface)', zIndex: 1, flexShrink: 0 }} />
                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', fontSize: 11, minWidth: 0, gap: 8 }}>
                  <span style={{ color: '#475569', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Planned Start</span>
                  <span style={{ color: '#64748B', whiteSpace: 'nowrap', flexShrink: 0 }}>{formatDate(project.planned_start_date) || '—'}</span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', border: '2px solid #3B82F6', background: 'var(--color-surface)', zIndex: 1, flexShrink: 0 }} />
                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', fontSize: 11, minWidth: 0, gap: 8 }}>
                  <span style={{ color: '#475569', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Actual Start</span>
                  <span style={{ color: '#64748B', whiteSpace: 'nowrap', flexShrink: 0 }}>{formatDate(actualStartDisplay) || '—'}</span>
                </div>
              </div>

              {project.status !== 'completed' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#10B981', zIndex: 1, flexShrink: 0 }} />
                  <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', fontSize: 11, minWidth: 0, gap: 8 }}>
                    <span style={{ color: '#10B981', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Today</span>
                    <span style={{ color: '#10B981', fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}>{formatDate(new Date().toISOString())}</span>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', border: '2px solid #94A3B8', background: 'var(--color-surface)', zIndex: 1, flexShrink: 0 }} />
                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', fontSize: 11, minWidth: 0, gap: 8 }}>
                  <span style={{ color: '#475569', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Planned Due</span>
                  <span style={{ color: '#64748B', whiteSpace: 'nowrap', flexShrink: 0 }}>{formatDate(project.planned_end_date) || '—'}</span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
                <div style={{
                  width: 10, height: 10, borderRadius: '50%', zIndex: 1, flexShrink: 0,
                  border: actualEndDisplay ? '2px solid #10B981' : '2px solid #CBD5E1',
                  background: actualEndDisplay ? '#10B981' : 'var(--color-surface)',
                }} />
                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', fontSize: 11, minWidth: 0, gap: 8 }}>
                  <span style={{ color: '#475569', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Actual End</span>
                  <span style={{ color: '#64748B', whiteSpace: 'nowrap', flexShrink: 0 }}>{formatDate(actualEndDisplay) || '—'}</span>
                </div>
              </div>
            </div>

            <div style={{
              marginTop: 14,
              background: timelineIsOverdue ? '#FEF2F2' : (timelineIsPositive ? '#ECFDF5' : '#F8FAFC'),
              borderRadius: 8, padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap'
            }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6, fontSize: 11,
                color: timelineIsOverdue ? '#991B1B' : (timelineIsPositive ? '#047857' : '#475569'),
                fontWeight: 600, whiteSpace: 'nowrap'
              }}>
                <Calendar size={13} style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {timelineSummary ? timelineSummary.text : 'No planned due date'}
                </span>
              </div>
              {timelineSummary && (
                <span style={{
                  background: timelineIsOverdue ? '#EF4444' : (timelineSummary.kind === 'early' || timelineSummary.kind === 'ontime' ? '#10B981' : (timelineSummary.kind === 'left' || timelineSummary.kind === 'due' ? '#3B82F6' : '#94A3B8')),
                  color: '#fff', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 10, whiteSpace: 'nowrap'
                }}>
                  {timelineSummary.text}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Column 3: Stage Progress */}
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <h4 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {project.workflow_name ? 'Stage Progress' : 'Task Progress'}
          </h4>
          {project.workflow_name ? (
            stageInstances.length > 0 ? (
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', maxHeight: 160, paddingRight: 4 }}>
                {stageInstances.map((s: any) => (
                  <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, padding: '6px 8px', background: '#F8FAFC', borderRadius: 6, gap: 8 }}>
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1, textAlign: 'left' }}>{s.name}</span>
                    <span style={{ fontWeight: 700, color: '#10B981', flexShrink: 0 }}>{s.completion_percentage || 0}%</span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 0' }}>
                <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3B82F6', marginBottom: 8, flexShrink: 0 }}>
                  <LayoutList size={22} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', marginBottom: 4 }}>No stages created yet</div>
                <div style={{ fontSize: 10, color: '#64748B', maxWidth: 180, marginBottom: 12 }}>Create and manage project stages to track progress.</div>
                {isAdmin && canCreateStages && (
                  <button className="btn hover-elevate" style={{ background: 'var(--color-surface)', border: '1px solid #10B981', color: '#10B981', fontSize: 11, fontWeight: 700, padding: '4px 14px', borderRadius: 20 }} onClick={() => setActiveTab('stages')}>
                    + Add Stage
                  </button>
                )}
              </div>
            )
          ) : (
            allTasks.length > 0 ? (
              <div style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                overflowY: 'auto',
                maxHeight: 180,
                paddingRight: 6,
                scrollbarWidth: 'thin',
                scrollbarColor: '#CBD5E1 transparent'
              }}>
                {allTasks.map((t: any) => {
                  const isCompleted = t.status === 'completed';
                  const pct = Number(t.completion_percentage) || (isCompleted ? 100 : 0);
                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedUpcomingTask(t)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12,
                        padding: '6px 10px',
                        background: '#F8FAFC',
                        borderRadius: 6,
                        gap: 8,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        border: '1px solid #E2E8F0'
                      }}
                      onMouseOver={(e) => {
                        e.currentTarget.style.background = '#F1F5F9';
                        e.currentTarget.style.borderColor = '#CBD5E1';
                      }}
                      onMouseOut={(e) => {
                        e.currentTarget.style.background = '#F8FAFC';
                        e.currentTarget.style.borderColor = '#E2E8F0';
                      }}
                      title="Click to view task details"
                    >
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1, textAlign: 'left', fontWeight: 600, color: '#0F172A' }}>
                        {t.title || t.name}
                      </span>
                      <span style={{ fontWeight: 700, color: isCompleted ? '#10B981' : '#3B82F6', flexShrink: 0 }}>
                        {Math.round(pct)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 0' }}>
                <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3B82F6', marginBottom: 8, flexShrink: 0 }}>
                  <ListTodo size={22} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', marginBottom: 4 }}>Add tasks to your project</div>
                <div style={{ fontSize: 10, color: '#64748B', maxWidth: 180, marginBottom: 12 }}>Create tasks to track your project's progress.</div>
                {isAdmin && canCreateTask && (
                  <button className="btn hover-elevate" style={{ background: 'var(--color-surface)', border: '1px solid #10B981', color: '#10B981', fontSize: 11, fontWeight: 700, padding: '4px 14px', borderRadius: 20 }} onClick={handleAddTaskClick}>
                    + Add Task
                  </button>
                )}
              </div>
            )
          )}
        </div>

        {/* Column 4: Team Workload */}
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 8 }}>
            <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Team Workload</h4>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: 11, color: '#10B981', fontWeight: 600, padding: 0, flexShrink: 0 }} onClick={() => setActiveTab('team')}>View All</button>
          </div>
          {members.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', maxHeight: 160, paddingRight: 4 }}>
              {members.slice(0, OVERVIEW_PREVIEW_LIMIT).map((m: any) => (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                  <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#10B981', color: '#fff', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {(m.full_name || m.email || '?')[0].toUpperCase()}
                  </div>
                  <span style={{ fontWeight: 600, color: '#0F172A', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.full_name || m.email}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
              <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#F0FDFA', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0D9488', marginBottom: 8 }}>
                <Users size={22} />
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', marginBottom: 4 }}>No team members assigned yet</div>
              <div style={{ fontSize: 10, color: '#64748B', maxWidth: 180, marginBottom: 12 }}>Add team members to see workload distribution.</div>
              {isAdmin && matrixEditProject && (
                <button className="btn hover-elevate" style={{ background: 'var(--color-surface)', border: '1px solid #10B981', color: '#10B981', fontSize: 11, fontWeight: 700, padding: '4px 14px', borderRadius: 20 }} onClick={() => setActiveTab('team')}>
                  + Add Member
                </button>
              )}
            </div>
          )}
        </div>

      </div>

      {/* 3. Bottom Row (4 Grid Columns) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 16 }}>

        {/* Column 1: Recent Activity */}
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Recent Activity</h4>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: 11, color: '#10B981', fontWeight: 600, padding: 0, flexShrink: 0 }} onClick={() => setActiveTab('activity')}>View All</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 220, overflowY: 'auto', paddingRight: 4 }} className="custom-scrollbar">
            {activities.length > 0 ? (
              activities.map((entry: any) => (
                <div key={entry.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#10B98120', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>
                    {(entry.actor || 'P')[0].toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <span style={{ textTransform: 'capitalize' }}>{entry.action?.replace(/_/g, ' ')}</span> {entry.object_type === 'Project' ? '' : entry.object_type}
                    </div>
                    <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {entry.actor || 'System'} {entry.action?.replace(/_/g, ' ')} {entry.object_repr ? <span style={{ fontWeight: 600, color: '#0F172A' }}>{entry.object_repr}</span> : ''}
                    </div>
                  </div>
                  <div style={{ fontSize: 9, color: '#94A3B8', whiteSpace: 'nowrap' }}>
                    {entry.timestamp ? formatDate(entry.timestamp) : '—'}
                  </div>
                </div>
              ))
            ) : (
              <>
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#10B98120', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>P</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#0F172A' }}>Project created</div>
                    <div style={{ fontSize: 10, color: '#64748B' }}>Project {project.name} has been created</div>
                  </div>
                  <div style={{ fontSize: 9, color: '#94A3B8' }}>Today</div>
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#3B82F620', color: '#3B82F6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>A</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#0F172A' }}>Owner assigned</div>
                    <div style={{ fontSize: 10, color: '#64748B' }}>{project.owner_name || 'Admin'} assigned as owner</div>
                  </div>
                  <div style={{ fontSize: 9, color: '#94A3B8' }}>Today</div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Column 2: Upcoming Deadlines (Tasks + Actions) */}
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Upcoming Deadlines</h4>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: 11, color: '#10B981', fontWeight: 600, padding: 0, flexShrink: 0 }} onClick={() => setActiveTab('tasks')}>View All</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 220, overflowY: 'auto', paddingRight: 4 }} className="custom-scrollbar">
            {deadlinesQuery.isLoading ? (
              <div style={{ fontSize: 11, color: '#94A3B8' }}>Loading...</div>
            ) : upcomingItems.length > 0 ? (
              upcomingItems.map((item: any) => {
                const effectiveDueDate = item.due_date || item.project_planned_end_date;
                const isOverdue = effectiveDueDate && new Date(effectiveDueDate).getTime() < new Date().setHours(0,0,0,0);
                const isToday = effectiveDueDate && new Date(effectiveDueDate).toDateString() === new Date().toDateString();
                const daysLeft = effectiveDueDate ? Math.ceil((new Date(effectiveDueDate).getTime() - new Date().setHours(0,0,0,0)) / (1000 * 60 * 60 * 24)) : null;
                const isSubtask = item._itemType === 'subtask';

                let badgeLabel = 'No Date';
                let badgeBg = '#F1F5F9';
                let badgeColor = '#64748B';

                if (effectiveDueDate) {
                  badgeLabel = formatDate(effectiveDueDate);
                  if (isOverdue) { badgeBg = '#FEE2E2'; badgeColor = '#EF4444'; }
                  else if (isToday) { badgeBg = '#ECFDF5'; badgeColor = '#10B981'; }
                  else if (daysLeft !== null) { badgeBg = '#FEF3C7'; badgeColor = '#D97706'; }
                }

                return (
                  <div
                    key={`${item._itemType}-${item.id}`}
                    onClick={() => {
                      if (isSubtask) navigate(`/subtasks/view/${item.id}`);
                      else setSelectedUpcomingTask(item);
                    }}
                    style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', background: isSubtask ? '#F5F3FF' : '#F8FAFC', borderRadius: 8, border: `1px solid ${isSubtask ? '#EDE9FE' : '#F1F5F9'}` }}
                  >
                    <div style={{ width: 32, height: 32, borderRadius: 6, background: isOverdue ? '#EF4444' : (isToday ? '#10B981' : (effectiveDueDate ? '#F59E0B' : '#94A3B8')), color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontSize: 8, fontWeight: 800, flexShrink: 0 }}>
                      {effectiveDueDate ? (
                        <>
                          <span>{new Date(effectiveDueDate).toLocaleString('default', { month: 'short' }).toUpperCase()}</span>
                          <span style={{ fontSize: 11 }}>{new Date(effectiveDueDate).getDate()}</span>
                        </>
                      ) : (
                        <span style={{ fontSize: 11 }}>—</span>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        {isSubtask && (
                          <span style={{ fontSize: 8, fontWeight: 800, background: '#7C3AED', color: '#fff', padding: '1px 4px', borderRadius: 4, flexShrink: 0 }}>ACT</span>
                        )}
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</div>
                      </div>
                      <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {isSubtask ? (item.subtask_code || 'Action') : (item.task_code || 'Task')}
                      </div>
                    </div>
                    <span style={{ background: badgeBg, color: badgeColor, fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 10, flexShrink: 0 }}>{badgeLabel}</span>
                  </div>
                );
              })
            ) : (
              <div style={{ fontSize: 11, color: '#94A3B8' }}>No upcoming deadlines</div>
            )}
          </div>
        </div>

        {/* Column 3: Action Summary */}
        {totalSubtasks > 0 && (
          <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Action Summary</h4>
              <button className="btn btn-ghost btn-sm" style={{ fontSize: 11, color: '#7C3AED', fontWeight: 600, padding: 0, flexShrink: 0 }} onClick={() => navigate('/subtasks')}>View All</button>
            </div>
            {subtaskStatsQuery.isLoading ? (
              <div style={{ fontSize: 11, color: '#94A3B8' }}>Loading actions...</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Progress bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748B', marginBottom: 4 }}>
                    <span>Completion</span>
                    <span style={{ fontWeight: 700, color: '#7C3AED' }}>{subtaskCompletionPct.toFixed(0)}%</span>
                  </div>
                  <div style={{ height: 6, background: '#EDE9FE', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${subtaskCompletionPct}%`, background: '#7C3AED', borderRadius: 3, transition: 'width 0.4s' }} />
                  </div>
                </div>
                {/* Stats row */}
                <div style={{ display: 'flex', gap: 6 }}>
                  <div style={{ flex: 1, background: '#F5F3FF', borderRadius: 8, padding: '8px 10px', textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#7C3AED' }}>{totalSubtasks}</div>
                    <div style={{ fontSize: 9, color: '#6D28D9', fontWeight: 600 }}>Total</div>
                  </div>
                  <div style={{ flex: 1, background: '#F0FDF4', borderRadius: 8, padding: '8px 10px', textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#10B981' }}>{completedSubtasksCount}</div>
                    <div style={{ fontSize: 9, color: '#047857', fontWeight: 600 }}>Done</div>
                  </div>
                  <div style={{ flex: 1, background: '#EFF6FF', borderRadius: 8, padding: '8px 10px', textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#3B82F6' }}>{pendingSubtasks}</div>
                    <div style={{ fontSize: 9, color: '#1D4ED8', fontWeight: 600 }}>Pending</div>
                  </div>
                </div>
                {/* Per-task action listing */}
                {totalSubtasks > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 120, overflowY: 'auto' }}>
                    {previewSubtasks.slice(0, 8).map((s: any) => (
                      <div
                        key={s.id}
                        onClick={() => navigate(`/subtasks/view/${s.id}`)}
                        style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '4px 0' }}
                      >
                        <div style={{
                          width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                          background: s.status === 'completed' ? '#10B981' : (s.status === 'in_progress' ? '#3B82F6' : '#94A3B8')
                        }} />
                        <span style={{ fontSize: 11, color: '#0F172A', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>{s.title}</span>
                        <span style={{ fontSize: 9, color: '#64748B', flexShrink: 0 }}>{s.subtask_code || ''}</span>
                      </div>
                    ))}
                    {totalSubtasks > 8 && (
                      <div style={{ fontSize: 10, color: '#7C3AED', fontWeight: 600, textAlign: 'center' }}>+{totalSubtasks - 8} more</div>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: '#94A3B8', textAlign: 'center', padding: '8px 0' }}>No actions yet for tasks in this project</div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Column 4: Project Information */}
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', minWidth: 0, gridColumn: 'span 1' }}>
          <h4 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Project Information</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11 }}>
            <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #F8FAFC', paddingBottom: 4 }}>
              <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Project Owner</span>
              <span style={{ fontWeight: 700, color: '#0F172A', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.owner_name || '—'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #F8FAFC', paddingBottom: 4 }}>
              <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Project Code</span>
              <span style={{ fontWeight: 600, color: '#0F172A', fontFamily: 'monospace', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.code}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #F8FAFC', paddingBottom: 4 }}>
              <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Client</span>
              <span style={{ fontWeight: 600, color: '#0F172A', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.client_name || '—'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #F8FAFC', paddingBottom: 4 }}>
              <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Product Type</span>
              <span style={{ fontWeight: 600, color: '#0F172A', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.product_type_name || '—'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #F8FAFC', paddingBottom: 4 }}>
              <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Priority</span>
              <span style={{ fontWeight: 600, color: '#0F172A', textTransform: 'capitalize', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.priority || 'Medium'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #F8FAFC', paddingBottom: 4 }}>
              <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Workflow</span>
              <span style={{ fontWeight: 600, color: '#0F172A', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.workflow_name || 'None (Task-Based)'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #F8FAFC', paddingBottom: 4 }}>
              <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Location</span>
              <span style={{ fontWeight: 600, color: '#0F172A', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.project_location || '—'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #F8FAFC', paddingBottom: 4 }}>
              <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Created By</span>
              <span style={{ fontWeight: 600, color: '#0F172A', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.created_by_name || 'Admin'}</span>
            </div>
            {project.estimated_revenue != null && project.estimated_revenue !== '' && (
              <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #F8FAFC', paddingBottom: 4 }}>
                <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Est. Value</span>
                <span style={{ fontWeight: 600, color: '#0F172A', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{formatCurrency(project.estimated_revenue)}</span>
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <span style={{ color: '#64748B', width: 115, flexShrink: 0 }}>Created On</span>
              <span style={{ fontWeight: 600, color: '#0F172A', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{formatDateTime(project.created_at)}</span>
            </div>
          </div>
        </div>

        {/* Column 4: Quick Actions */}
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <h4 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Quick Actions</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6, flex: 1, minWidth: 0 }}>
            {[
              canCreateTask && { label: 'Add Task', icon: <Plus size={14} color="#10B981" />, onClick: handleAddTaskClick },
              canCreateStages && { label: 'Add Stage', icon: <Flag size={14} color="#3B82F6" />, onClick: () => setActiveTab('stages') },
              canCreateDocument && { label: 'Upload Document', icon: <Upload size={14} color="#059669" />, onClick: () => setActiveTab('documents') },
              matrixEditProject && { label: 'Invite Member', icon: <UserPlus size={14} color="#3B82F6" />, onClick: () => setActiveTab('team') },
              { label: 'Generate Report', icon: <FileSpreadsheet size={14} color="#8B5CF6" />, onClick: () => setActiveTab('reports') },
              { label: 'View Gantt', icon: <BarChart2 size={14} color="#3B82F6" />, onClick: () => setActiveTab('timeline') },
              matrixEditProject && { label: 'Project Settings', icon: <Settings size={14} color="#64748B" />, onClick: () => setShowEditModal(true) },
            ].filter(Boolean).map((act: any) => (
              <button key={act.label} className="btn hover-elevate" style={{
                display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start',
                padding: '6px 8px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 8,
                fontSize: '10px', fontWeight: 600, color: '#334155', gap: 6, height: '34px', width: '100%', minWidth: 0
              }} onClick={act.onClick}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{act.icon}</div>
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1, textAlign: 'left' }}>{act.label}</span>
              </button>
            ))}
          </div>
        </div>

      </div>

      {(isTaskModalOpen || selectedUpcomingTask) && (
        <TaskModal
          isOpen={isTaskModalOpen || !!selectedUpcomingTask}
          task={selectedUpcomingTask}
          viewOnly={!!selectedUpcomingTask}
          onClose={() => { setIsTaskModalOpen(false); setSelectedUpcomingTask(null); }}
          onSuccess={() => {
            setIsTaskModalOpen(false);
            setSelectedUpcomingTask(null);
            queryClient.invalidateQueries({ queryKey: ['project', project.id] });
            queryClient.invalidateQueries({ queryKey: ['project_tasks_overview', project.id] });
            queryClient.invalidateQueries({ queryKey: ['project_subtasks_overview', project.id] });
            queryClient.invalidateQueries({ queryKey: ['projects'] });
          }}
          projectId={project.id}
        />
      )}

      <ConfirmDialog
        isOpen={isCompletedWarningOpen}
        title="Project is Completed"
        message='This project is currently marked as Completed. Adding a new task will revert its status back to "In Progress" and decrease the completion percentage. Are you sure you want to proceed?'
        onConfirm={() => {
          setIsCompletedWarningOpen(false);
          setIsTaskModalOpen(true);
        }}
        onCancel={() => setIsCompletedWarningOpen(false)}
        confirmText="Add Task"
        isDestructive={false}
      />
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { formatDate } = useOrgFormatters();
  const isAdminRole = user?.role === 'admin' || user?.role === 'manager';
  const { canEditProject: matrixEditProject } = usePermission();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';
  const tabScrollPositions = useRef<Record<string, number>>({});
  const setActiveTab = (tab: string) => {
    // Save current scroll position for the active tab
    tabScrollPositions.current[activeTab] = window.scrollY;
    setSearchParams({ tab });
    // Restore scroll position for the newly activated tab
    requestAnimationFrame(() => {
      window.scrollTo({ top: tabScrollPositions.current[tab] ?? 0, behavior: 'instant' });
    });
  };
  const [showEditModal, setShowEditModal] = useState(false);
  const [statusChanging, setStatusChanging] = useState(false);
  const [pendingHoldCancel, setPendingHoldCancel] = useState<ProjectHoldCancelTarget | null>(null);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [showReopenConfirm, setShowReopenConfirm] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(event.target as Node)) {
        setShowActionsMenu(false);
      }
    };
    if (showActionsMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showActionsMenu]);

  const { data: project, isLoading, refetch } = useQuery({
    queryKey: ['project', id],
    queryFn: async () => (await api.get(`/projects/v1/projects-retrieve-update-destroy/${id}/`)).data,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  // Assignee-only (implied) access is view-only for project chrome; backend sets can_edit_project.
  // Also require matrix projects.update so Roles & Permissions Create/Edit/Delete stick.
  const projectAclEdit = !!(project?.can_edit_project ?? (isAdminRole && project?.access_level !== 'assignee'));
  const canEditProject = projectAclEdit && matrixEditProject;
  const isAdmin = projectAclEdit; // project membership chrome; individual buttons check matrix
  const isViewOnlyAccess = !!project && !canEditProject;

  // Reuse the same project-tasks cache as the Tasks tab; nested subtasks are
  // already on each task from the serializer — no second company-wide fetch.
  const { data: hasSubtasks } = useQuery({
    queryKey: ['project_has_subtasks', id],
    queryFn: async () => {
      const res = await api.get(`/tasks/v1/subtasks-list/?project=${id}&page_size=1`);
      return res.data;
    },
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: 'always',
    select: (data: any) => {
      if (typeof data?.count === 'number') return data.count > 0;
      const results = data?.results || (Array.isArray(data) ? data : []);
      return results.length > 0;
    },
  });

  const isTaskBased = project?.work_model === 'task_based' || !project?.stage_instances || project?.stage_instances.length === 0;

  const currentTabs = React.useMemo(() => {
    if (!project) return [];
    const baseTabs = [
      ...TABS.slice(0, 2),
      { id: 'tasks', label: hasSubtasks ? 'Tasks / Actions' : 'Tasks', icon: <ListTodo size={15} /> },
      ...TABS.slice(2)
    ];

    return baseTabs.filter(tab => {
      if (tab.id === 'stages' && isTaskBased) return false;
      return true;
    });
  }, [project, isTaskBased, hasSubtasks]);

  // Keyboard navigation: Left/Right arrows switch tabs without conflicting with scroll
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Skip if the user is typing in an input/textarea/select
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const currentIndex = currentTabs.findIndex(t => t.id === activeTab);
      if (e.key === 'ArrowRight' && currentIndex < currentTabs.length - 1) {
        setActiveTab(currentTabs[currentIndex + 1].id);
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        setActiveTab(currentTabs[currentIndex - 1].id);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, currentTabs]);

  if (isLoading) return <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading project...</div>;
  if (!project) return <div style={{ padding: 60, textAlign: 'center' }}>Project not found.</div>;

  const sc = STATUS_CONFIG[project.status] || { label: project.status, bg: '#eee', color: '#666' };
  const pc = PRIORITY_CONFIG[project.priority] || { label: project.priority ? project.priority.replace('_', ' ') : 'Medium', bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' };

  const handleArchive = async () => {
    try {
      await api.post(`/projects/v1/project-archive/${id}/`);
      toast.success('Project archived');
      refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to archive');
    } finally {
      setShowArchiveConfirm(false);
    }
  };

  const handleReopen = async () => {
    try {
      await api.post(`/projects/v1/project-reopen/${id}/`);
      toast.success('Project reopened');
      refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to reopen');
    } finally {
      setShowReopenConfirm(false);
    }
  };

  const refreshAfterStatusChange = async () => {
    await refetch();
    queryClient.invalidateQueries({ queryKey: ['project', id] });
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    queryClient.invalidateQueries({ queryKey: ['project_tasks_overview', id] });
    queryClient.invalidateQueries({ queryKey: ['project_subtasks_overview', id] });
    queryClient.invalidateQueries({ queryKey: ['project-stages', id] });
    queryClient.invalidateQueries({ queryKey: ['stage-instances'] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  const applyStatusChange = async (payload: Record<string, any>) => {
    setStatusChanging(true);
    try {
      const res = await api.post(`/projects/v1/project-update-status/${id}/`, payload);
      const cascaded = res?.data?.cascaded;
      const label = String(payload.status || '').replace(/_/g, ' ');
      const cascadedCount = cascaded
        ? (cascaded.stages || 0) + (cascaded.tasks || 0) + (cascaded.subtasks || 0)
        : 0;
      if (cascadedCount > 0) {
        toast.success(
          `Project ${label}: ${cascaded.stages || 0} stages, ${cascaded.tasks || 0} tasks updated`,
        );
      } else {
        toast.success(`Status updated to ${label}`);
      }
      setPendingHoldCancel(null);
      await refreshAfterStatusChange();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to update status');
    } finally {
      setStatusChanging(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (newStatus === 'on_hold' || newStatus === 'cancelled') {
      setPendingHoldCancel(newStatus);
      return;
    }
    await applyStatusChange({ status: newStatus });
  };

  const handleBack = () => {
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/projects');
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button className="icon-btn" onClick={handleBack} style={{ color: 'var(--text-secondary)' }}>
            <ChevronLeft size={22} />
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{project.name}</h1>
              <span style={{ fontFamily: 'monospace', fontSize: 13, color: 'var(--text-secondary)', background: 'var(--bg-color)', padding: '2px 8px', borderRadius: 6, border: '1px solid var(--border-color)' }}>{project.code}</span>
              <span style={{ padding: '3px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: sc.bg, color: sc.color }}>{sc.label}</span>
              {project.priority && (
                <span style={{ padding: '3px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: pc.bg, color: pc.color, textTransform: 'capitalize' }}>
                  {pc.label}
                </span>
              )}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {project.client_name && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#475569', fontWeight: 600 }}>
                  <Building size={13} color="#6366F1" />
                  <span style={{ color: '#64748B' }}>Client:</span>
                  <span style={{ color: '#0F172A', fontWeight: 700 }}>{project.client_name}</span>
                </span>
              )}
              {project.product_type_name && (
                <>
                  {project.client_name && <span style={{ color: '#cbd5e1' }}>•</span>}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#475569', fontWeight: 600 }}>
                    <Tag size={13} color="#0EA5E9" />
                    <span style={{ color: '#64748B' }}>Product Type:</span>
                    <span style={{ color: '#0F172A', fontWeight: 700 }}>{project.product_type_name}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        {isAdmin && matrixEditProject && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {!project.is_archived && (
              <select className="form-control" style={{ width: 160, fontSize: 13 }} value={project.status} onChange={e => handleStatusChange(e.target.value)} disabled={statusChanging}>
                {project.status === 'draft' && <option value="draft">Draft</option>}
                <option value="active">Active</option>
                <option value="in_progress">In Progress</option>
                <option value="on_hold">On Hold</option>
                {project.status === 'completed' && <option value="completed">Completed</option>}
                <option value="cancelled">Cancelled</option>
              </select>
            )}

            <div style={{ position: 'relative' }} ref={actionsMenuRef}>
              <button
                className="btn btn-secondary"
                style={{ padding: '8px 12px', display: 'flex', alignItems: 'center' }}
                onClick={() => setShowActionsMenu(!showActionsMenu)}
              >
                <MoreVertical size={18} />
              </button>

              {showActionsMenu && (
                <div style={{
                  position: 'absolute', top: '100%', right: 0, marginTop: 4,
                  background: 'var(--bg-color)', border: '1px solid var(--border-color)',
                  borderRadius: 8, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                  minWidth: 160, zIndex: 100, overflow: 'hidden'
                }}>
                  {!project.is_archived && matrixEditProject && (
                    <button
                      style={{ width: '100%', textAlign: 'left', padding: '10px 16px', background: 'transparent', border: 'none', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer', color: 'var(--text-primary)' }}
                      onClick={() => { setShowEditModal(true); setShowActionsMenu(false); }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--hover-bg)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <Edit2 size={16} /> Edit Project
                    </button>
                  )}
                  {matrixEditProject && (project.is_archived ? (
                    <button
                      style={{ width: '100%', textAlign: 'left', padding: '10px 16px', background: 'transparent', border: 'none', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer', color: '#10b981' }}
                      onClick={() => { setShowReopenConfirm(true); setShowActionsMenu(false); }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--hover-bg)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <RotateCcw size={16} /> Reopen Project
                    </button>
                  ) : (
                    <button
                      style={{ width: '100%', textAlign: 'left', padding: '10px 16px', background: 'transparent', border: 'none', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer', color: '#ef4444' }}
                      onClick={() => { setShowArchiveConfirm(true); setShowActionsMenu(false); }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--hover-bg)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <ArchiveIcon size={16} /> Archive Project
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Archived banner */}
      {project.is_archived && (
        <div style={{ background: 'rgba(107,114,128,0.1)', border: '1px solid rgba(107,114,128,0.3)', borderRadius: 8, padding: '10px 16px', marginBottom: 16, fontSize: 13, color: '#6b7280', display: 'flex', alignItems: 'center', gap: 8 }}>
          <ArchiveIcon size={14} /> This project is archived and read-only. Archived on {formatDate(project.archived_at)}.
        </div>
      )}

      {/* Implied assignee access — view-only project chrome */}
      {isViewOnlyAccess && !project.is_archived && (
        <div style={{ background: 'rgba(14,165,233,0.08)', border: '1px solid rgba(14,165,233,0.25)', borderRadius: 8, padding: '10px 16px', marginBottom: 16, fontSize: 13, color: '#0369a1', display: 'flex', alignItems: 'center', gap: 8 }}>
          You have view-only access to this project via task assignment. You can update progress only on tasks and actions you own as assignee (or as stage/project owner).
        </div>
      )}

      {/* Dynamic Tabs */}
      <div style={{ position: 'sticky', top: 0, zIndex: 50, background: 'var(--color-surface, var(--bg-color))', display: 'flex', gap: 4, borderBottom: '1px solid var(--border-color)', marginBottom: 20, overflowX: 'auto', boxShadow: '0 2px 8px -2px rgba(0,0,0,0.06)' }}>
        {currentTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '10px 16px', border: 'none', background: 'transparent', cursor: 'pointer',
              fontSize: 13, fontWeight: activeTab === tab.id ? 700 : 400,
              color: activeTab === tab.id ? 'var(--primary-color)' : 'var(--text-secondary)',
              borderBottom: activeTab === tab.id ? '2px solid var(--primary-color)' : '2px solid transparent',
              whiteSpace: 'nowrap', transition: 'all 0.15s ease',
            }}
          >
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {/* Tabs Content */}
      <div style={{ marginTop: 24 }}>
        {activeTab === 'overview' && <OverviewTab project={project} isAdmin={isAdmin} setActiveTab={setActiveTab} setShowEditModal={setShowEditModal} />}
        {activeTab === 'stages' && <ProjectStagesView projectId={project.id} stages={project.stage_instances} project={project} viewType="stages" canEditProject={canEditProject} />}
        {activeTab === 'tasks' && <ProjectStagesView projectId={project.id} stages={project.stage_instances} project={project} viewType="tasks" canEditProject={canEditProject} />}
        {activeTab === 'team' && <TeamTab project={project} isAdmin={isAdmin} onRefresh={refetch} />}
        {activeTab === 'timeline' && <TimelineTab project={project} />}
        {activeTab === 'activity' && <ActivityTab projectId={project.id} />}
        {activeTab === 'documents' && <DocumentsTab project={project} />}
        {activeTab === 'reports' && <ReportsTab project={project} />}
      </div>

      {showEditModal && (
        <ProjectModal
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          onSuccess={() => { refetch(); queryClient.invalidateQueries({ queryKey: ['projects'] }); }}
          projectId={project.id}
        />
      )}

      <ProjectHoldCancelModal
        open={!!pendingHoldCancel}
        targetStatus={pendingHoldCancel || 'on_hold'}
        projectName={project.name}
        busy={statusChanging}
        onCancel={() => setPendingHoldCancel(null)}
        onConfirm={async (payload) => {
          await applyStatusChange(payload);
        }}
      />

      <ConfirmDialog
        isOpen={showArchiveConfirm}
        title="Archive Project"
        message="Archive this project? It will become read-only."
        confirmText="Archive"
        onConfirm={handleArchive}
        onCancel={() => setShowArchiveConfirm(false)}
        isDestructive={true}
      />

      <ConfirmDialog
        isOpen={showReopenConfirm}
        title="Reopen Project"
        message="Reopen this archived project? It will become active again."
        confirmText="Reopen"
        onConfirm={handleReopen}
        onCancel={() => setShowReopenConfirm(false)}
      />
    </div>
  );
}
