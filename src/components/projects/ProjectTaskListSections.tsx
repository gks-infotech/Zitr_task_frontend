import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, ChevronDown, ChevronRight, Edit2, Layers, MoreVertical, Trash2, User } from 'lucide-react';
import { api } from '../../lib/api';
import { Pagination } from '../ui/Pagination';
import { canModifySubtask, canModifyTask, type CanModifyUser } from '../../utils/canModifyTask';
import { useOrgFormatters } from '../../hooks/useOrgFormatters';
import { usePermission } from '../../hooks/usePermission';

export const STAGE_TASK_PAGE_SIZE = 15;

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  created:             { label: 'Created',             bg: 'rgba(148,163,184,0.15)', color: '#64748b' },
  in_progress:         { label: 'In Progress',         bg: 'rgba(59,130,246,0.12)',  color: '#3b82f6' },
  on_hold:             { label: 'On Hold',             bg: 'rgba(245,158,11,0.12)',  color: '#f59e0b' },
  blocked:             { label: 'Blocked',             bg: 'rgba(239,68,68,0.12)',   color: '#ef4444' },
  waiting_for_client:  { label: 'Waiting for Client', bg: 'rgba(139,92,246,0.12)', color: '#8b5cf6' },
  under_review:        { label: 'Under Review',        bg: 'rgba(236,72,153,0.12)', color: '#ec4899' },
  completed:           { label: 'Completed',           bg: 'rgba(16,185,129,0.12)', color: '#10b981' },
  cancelled:           { label: 'Cancelled',           bg: 'rgba(107,114,128,0.12)', color: '#6b7280' },
};

export type TaskRowHandlers = {
  openDropdownId: string | null;
  setOpenDropdownId: (id: string | null) => void;
  setProgressTask: (t: any) => void;
  /** Progress updater for nested action items (API: subtasks). */
  setProgressSubtask: (s: any) => void;
  setDeletingTaskId: (id: string | null) => void;
  expandedTasks: Record<string, boolean>;
  setExpandedTasks: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  showStageBadge?: boolean;
  /** Active search string — used to auto-expand parents with matching sub-tasks */
  searchQuery?: string;
  /** Current user + project/stage ownership for canModifyTask */
  currentUser?: CanModifyUser;
  project?: { owner?: string | null; owner_id?: string | null } | null;
  /** Stage owner for this section (when rendering a stage group) */
  stage?: { owner?: string | null; owner_id?: string | null; id?: string } | null;
  /** Lookup of stages by id for flat/unassigned lists */
  stagesById?: Record<string, { owner?: string | null; owner_id?: string | null }>;
};

function matchesSearch(value: unknown, query: string): boolean {
  if (!query) return false;
  return String(value || '').toLowerCase().includes(query.toLowerCase());
}

export function ProjectTaskRow({ task, handlers }: { task: any; handlers: TaskRowHandlers }) {
  const navigate = useNavigate();
  const { formatDate } = useOrgFormatters();
  const {
    openDropdownId, setOpenDropdownId, setProgressTask, setProgressSubtask, setDeletingTaskId,
    expandedTasks, setExpandedTasks, showStageBadge, searchQuery = '',
    currentUser, project, stage, stagesById,
  } = handlers;

  const statusCfg = STATUS_CONFIG[task.status] || { label: task.status, bg: 'rgba(148,163,184,0.15)', color: '#64748b' };
  const pct = Number(task.completion_percentage) || 0;
  const taskSubtasks: any[] = Array.isArray(task.subtasks) ? task.subtasks : [];
  const subtaskCount = Number(task.subtask_count ?? taskSubtasks.length) || 0;
  const hasSubtasks = subtaskCount > 0;
  const trimmedSearch = (searchQuery || '').trim();
  // Strict default collapsed — StageTasksSection auto-sets true when search hits a child
  const isExpanded = expandedTasks[task.id] === true;

  const resolvedStage =
    stage
    || (task.stage_instance && stagesById ? stagesById[String(task.stage_instance)] : null)
    || null;
  const allowModify = canModifyTask(currentUser, project, resolvedStage, task);
  const { canEditTask, canDeleteTask } = usePermission();
  const showEdit = allowModify && canEditTask;
  const showDelete = allowModify && canDeleteTask;
  const showTaskMenu = showEdit || showDelete;

  const visibleSubtasks = trimmedSearch
    ? [...taskSubtasks].sort((a, b) => {
        const aMatch = matchesSearch(a.title, trimmedSearch) || matchesSearch(a.subtask_code, trimmedSearch) || matchesSearch(a.assignee_name, trimmedSearch);
        const bMatch = matchesSearch(b.title, trimmedSearch) || matchesSearch(b.subtask_code, trimmedSearch) || matchesSearch(b.assignee_name, trimmedSearch);
        return Number(bMatch) - Number(aMatch);
      })
    : taskSubtasks;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div
        onClick={() => navigate(`/tasks/view/${task.id}`)}
        className="hover-card-effect"
        style={{
          position: 'relative', zIndex: openDropdownId === task.id ? 10 : 1,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px', background: 'var(--color-surface)', border: '1px solid #e2e8f0',
          borderRadius: 12, flexWrap: 'wrap', gap: 16, transition: 'all 0.2s', cursor: 'pointer',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 240, flex: 2 }}>
          {hasSubtasks ? (
            <button
              type="button"
              className="icon-btn"
              title={isExpanded ? 'Hide Actions' : 'Show Actions'}
              aria-expanded={isExpanded}
              onClick={(e) => {
                e.stopPropagation();
                setExpandedTasks((prev) => ({ ...prev, [task.id]: !prev[task.id] }));
              }}
              style={{
                width: 28,
                height: 28,
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                background: isExpanded ? '#eff6ff' : '#f8fafc',
                color: isExpanded ? '#2563eb' : '#64748b',
              }}
            >
              {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
          ) : (
            <div style={{ width: 8, height: 40, borderRadius: 4, background: statusCfg.color, flexShrink: 0 }} />
          )}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {showStageBadge && task.stage_name && (
                <span style={{ fontSize: 11, fontWeight: 600, color: '#8b5cf6', background: '#f3e8ff', padding: '2px 8px', borderRadius: 6 }}>{task.stage_name}</span>
              )}
              <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: 6 }}>{task.task_code || 'TSK'}</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{task.title}</span>
              {hasSubtasks && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#2563eb',
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    padding: '2px 8px',
                    borderRadius: 999,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                  title={`${subtaskCount} nested action${subtaskCount === 1 ? '' : 's'}`}
                >
                  <Layers size={11} />
                  Actions: {subtaskCount}
                </span>
              )}
              {(task.is_additional || task.task_type === 'additional') && (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#d97706', background: '#fef3c7', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  ⚡ Additional Task
                </span>
              )}
            </div>
            {task.assignee_name && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#64748b', marginTop: 4 }}>
                <User size={12} color="#94a3b8" /> {task.assignee_name}
                {task.due_date && (() => {
                  const isRescheduled = (((task as any).reschedule_count && (task as any).reschedule_count > 0) || ((task as any).original_due_date && (task as any).original_due_date !== task.due_date));
                  const formattedDate = formatDate(task.due_date);
                  const tooltipText = isRescheduled && (task as any).original_due_date
                    ? `Rescheduled (Initial: ${formatDate((task as any).original_due_date)})`
                    : '';
                  return isRescheduled ? (
                    <span
                      style={{
                        marginLeft: 12,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 600,
                        color: '#B45309',
                        background: '#FEF3C7',
                        border: '1px solid #FDE68A',
                        padding: '1px 6px',
                        borderRadius: 4
                      }}
                      title={tooltipText}
                    >
                      <Calendar size={11} color="#B45309" />
                      {formattedDate}
                    </span>
                  ) : (
                    <span style={{ marginLeft: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Calendar size={12} color="#94a3b8" />
                      {formattedDate}
                    </span>
                  );
                })()}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flex: 1, minWidth: 180 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 600, color: '#475569', marginBottom: 4 }}>
              <span>Progress</span>
              <span>{pct}%</span>
            </div>
            <div style={{ height: 6, background: '#f1f5f9', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${pct}%`, background: pct === 100 ? '#10b981' : 'var(--primary-color)', borderRadius: 3 }} />
            </div>
          </div>
          <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: statusCfg.bg, color: statusCfg.color, whiteSpace: 'nowrap' }}>
            {statusCfg.label}
          </span>
        </div>

        {allowModify && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative' }}>
            <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); setProgressTask(task); }}>
              Update Progress
            </button>
            {showTaskMenu && (
            <>
            <button className="icon-btn" onClick={(e) => { e.stopPropagation(); setOpenDropdownId(openDropdownId === task.id ? null : task.id); }} title="Actions">
              <MoreVertical size={16} />
            </button>
            {openDropdownId === task.id && (
              <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 101, minWidth: 160, textAlign: 'left' }} onClick={e => e.stopPropagation()}>
                {showEdit && (
                <button className="dropdown-item" onClick={(e) => { e.stopPropagation(); setOpenDropdownId(null); navigate(`/tasks/view/${task.id}`, { state: { isEditing: true } }); }}>
                  <Edit2 size={14} /> Edit
                </button>
                )}
                {showDelete && (
                <button className="dropdown-item danger" onClick={() => { setOpenDropdownId(null); setDeletingTaskId(task.id); }}>
                  <Trash2 size={14} /> Delete
                </button>
                )}
              </div>
            )}
            </>
            )}
          </div>
        )}
      </div>

      {isExpanded && hasSubtasks && (
        <div style={{ marginLeft: 32, paddingLeft: 16, borderLeft: '2px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 8 }}>
          {visibleSubtasks.length === 0 ? (
            <div style={{ padding: '10px 14px', fontSize: 12, color: '#64748b', background: '#f8fafc', border: '1px dashed #e2e8f0', borderRadius: 8 }}>
              Actions are linked to this parent task. Open the task to manage them.
            </div>
          ) : (
            visibleSubtasks.map((s: any) => {
              const subStatus = STATUS_CONFIG[s.status] || STATUS_CONFIG.created;
              const subPct = Number(s.completion_percentage) || 0;
              const isSearchHit = !!trimmedSearch && (
                matchesSearch(s.title, trimmedSearch)
                || matchesSearch(s.subtask_code, trimmedSearch)
                || matchesSearch(s.assignee_name, trimmedSearch)
              );
              return (
                <div
                  key={s.id}
                  onClick={() => navigate(`/subtasks/view/${s.id}`)}
                  className="hover-card-effect"
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                    flexWrap: 'nowrap',
                    padding: '10px 16px',
                    minHeight: 48,
                    background: isSearchHit ? '#eff6ff' : '#f8fafc',
                    border: isSearchHit ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                    borderRadius: 8,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0, flex: 1, overflow: 'hidden' }}>
                    <span style={{ fontSize: 9, fontWeight: 800, background: '#8b5cf6', color: '#fff', padding: '2px 6px', borderRadius: 4, flexShrink: 0 }}>SUB</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.title}</span>
                    <span style={{ fontSize: 11, color: '#64748b', whiteSpace: 'nowrap', flexShrink: 0 }}>{s.subtask_code || 'ACT'}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#64748b', whiteSpace: 'nowrap', flexShrink: 0 }}>
                      <User size={12} color="#94a3b8" />
                      {s.assignee_name || 'Unassigned'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 16, flexShrink: 0, marginLeft: 'auto' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>{subPct}%</span>
                      <div style={{ width: 60, height: 4, background: '#e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{ width: `${subPct}%`, height: '100%', background: '#8b5cf6', borderRadius: 2 }} />
                      </div>
                    </div>
                    <span style={{ padding: '2px 8px', borderRadius: 12, fontSize: 10, fontWeight: 600, background: subStatus.bg, color: subStatus.color, whiteSpace: 'nowrap' }}>
                      {subStatus.label}
                    </span>
                    {canModifySubtask(currentUser, project, resolvedStage, task, s) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ whiteSpace: 'nowrap' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setProgressSubtask(s);
                        }}
                      >
                        Update Progress
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

/** Server-paginated task list for one stage (or unassigned / flat project list). */
export function StageTasksSection({
  projectId,
  stageId,
  stageName,
  stageOwnerId,
  unassigned = false,
  flat = false,
  search = '',
  handlers,
  isCollapsed: controlledCollapsed,
  onToggleCollapse,
}: {
  projectId: string;
  stageId?: string;
  stageName?: string;
  stageOwnerId?: string | null;
  unassigned?: boolean;
  /** Flat project-wide list (task-based projects, no stage grouping). */
  flat?: boolean;
  search?: string;
  handlers: TaskRowHandlers;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const [page, setPage] = useState(1);
  const fallbackStorageKey = `zitrflow_stage_collapsed_${projectId}_${stageId || (unassigned ? 'unassigned' : 'flat')}`;
  const [internalCollapsed, setInternalCollapsed] = useState(() => {
    try {
      return localStorage.getItem(fallbackStorageKey) === 'true';
    } catch (e) {
      return false;
    }
  });
  const trimmedSearch = (search || '').trim();
  const isCollapsed = controlledCollapsed !== undefined ? controlledCollapsed : (!trimmedSearch && internalCollapsed);

  const handleToggleCollapse = () => {
    if (onToggleCollapse) {
      onToggleCollapse();
    } else {
      setInternalCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem(fallbackStorageKey, String(next));
        } catch (e) {}
        return next;
      });
    }
  };

  React.useEffect(() => {
    setPage(1);
  }, [trimmedSearch]);

  const { data, isLoading } = useQuery({
    queryKey: ['project_stage_tasks', projectId, flat ? 'all' : (unassigned ? 'unassigned' : stageId), page, trimmedSearch],
    queryFn: async () => {
      const params = new URLSearchParams({
        project: projectId,
        page: String(page),
        page_size: String(STAGE_TASK_PAGE_SIZE),
      });
      if (trimmedSearch) {
        params.set('search', trimmedSearch);
      }
      if (!flat) {
        if (unassigned) params.set('unassigned', 'true');
        else if (stageId) params.set('stage_instance', stageId);
      }
      // Nested subtasks needed for expand/collapse rows (lean list omits them by default)
      params.set('include_subtasks', 'true');
      const res = await api.get(`/tasks/v1/tasks-list/?${params.toString()}`);
      return res.data;
    },
    enabled: !!projectId && (flat || unassigned || !!stageId),
    staleTime: 0,
    refetchOnMount: 'always',
    placeholderData: (prev) => prev,
  });

  const tasks: any[] = data?.results || (Array.isArray(data) ? data : []);
  const total = Number(data?.count) || tasks.length;

  // Auto-expand parents whose nested sub-tasks match the active search
  React.useEffect(() => {
    if (!trimmedSearch || tasks.length === 0) return;
    const q = trimmedSearch.toLowerCase();
    const toExpand: Record<string, boolean> = {};
    for (const t of tasks) {
      const subs: any[] = Array.isArray(t.subtasks) ? t.subtasks : [];
      const childHit = subs.some((s) =>
        String(s.title || '').toLowerCase().includes(q)
        || String(s.subtask_code || '').toLowerCase().includes(q)
        || String(s.assignee_name || '').toLowerCase().includes(q)
      );
      if (childHit) toExpand[t.id] = true;
    }
    if (Object.keys(toExpand).length === 0) return;
    handlers.setExpandedTasks((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [id, val] of Object.entries(toExpand)) {
        if (next[id] !== val) {
          next[id] = val;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [trimmedSearch, data, handlers.setExpandedTasks]);

  // Hide empty unassigned groups entirely, and hide empty stages when searching
  if (!isLoading && total === 0 && (unassigned || !!trimmedSearch)) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {stageName && (
        <div
          onClick={handleToggleCollapse}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleToggleCollapse();
            }
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            margin: '16px 0 4px 0',
            borderBottom: '2px solid #e2e8f0',
            paddingBottom: 6,
            cursor: 'pointer',
            userSelect: 'none',
          }}
          title={isCollapsed ? `Click to show tasks for ${stageName}` : `Click to hide tasks for ${stageName}`}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#334155', margin: 0 }}>
              {stageName}
            </h3>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8' }}>
              ({isLoading && !data ? '…' : total})
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isCollapsed && total > 0 && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: '#64748b',
                  background: '#f1f5f9',
                  padding: '2px 8px',
                  borderRadius: 12,
                }}
              >
                {total} task{total !== 1 ? 's' : ''} hidden
              </span>
            )}
            <button
              type="button"
              className="stage-collapse-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleCollapse();
              }}
              aria-label={isCollapsed ? `Expand ${stageName}` : `Collapse ${stageName}`}
              title={isCollapsed ? `Show ${stageName} tasks` : `Hide ${stageName} tasks`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 28,
                height: 28,
                borderRadius: 6,
                border: '1px solid #e2e8f0',
                background: isCollapsed ? '#f1f5f9' : '#ffffff',
                color: '#475569',
                cursor: 'pointer',
                transition: 'all 0.15s ease-in-out',
              }}
            >
              <ChevronDown
                size={16}
                style={{
                  transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease',
                }}
              />
            </button>
          </div>
        </div>
      )}

      {!isCollapsed && (
        <>
          {isLoading && tasks.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#94a3b8' }}>Loading tasks…</div>
          ) : tasks.length === 0 ? (
            <div style={{ padding: 16, fontSize: 13, color: '#94a3b8' }}>
              {trimmedSearch ? `No tasks found matching "${trimmedSearch}".` : 'No tasks in this stage.'}
            </div>
          ) : (
            tasks.map((t: any) => (
              <ProjectTaskRow
                key={t.id}
                task={t}
                handlers={{
                  ...handlers,
                  searchQuery: trimmedSearch,
                  stage: stageId
                    ? { id: stageId, owner: stageOwnerId ?? handlers.stage?.owner ?? null }
                    : handlers.stage,
                }}
              />
            ))
          )}

          {total > STAGE_TASK_PAGE_SIZE && (
            <div style={{ borderRadius: 12, border: '1px solid #E2E8F0', overflow: 'hidden', background: '#fff' }}>
              <Pagination
                currentPage={page}
                totalItems={total}
                pageSize={STAGE_TASK_PAGE_SIZE}
                onPageChange={setPage}
                itemName="tasks"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
