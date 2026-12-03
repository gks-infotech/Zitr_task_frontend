import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useViewMode } from '../hooks/useViewMode';
import { usePersistentState, useUpdateEffect } from '../hooks/usePersistentState';
import { useTenant } from '../contexts/TenantContext';
import { useAuth } from '../contexts/AuthContext';
import { TaskModal } from '../components/TaskModal';
import { TaskProgressModal } from '../components/TaskProgressModal';
import { TaskChecklistModal } from '../components/TaskChecklistModal';
import { ListChecks, Filter, Eye, Trash2, Edit2, Search, MoreHorizontal, LayoutGrid, List, Square, GripHorizontal, Archive, CheckCircle, Upload, UploadCloud, ChevronDown, ChevronRight, ClipboardList, User, FileText, Calendar, Users, Flag, Activity } from 'lucide-react';
import { TaskActionItemsPanel } from '../components/TaskActionItemsPanel';
import { Pagination } from '../components/ui/Pagination';
import BulkImportModal from '../components/BulkImportModal';
import { TaskFilterPanel } from '../components/TaskFilterPanel';
import { ActiveFiltersBar, FilterCountBadge, countActiveFilters } from '../components/filters/filterHelpers';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useUserTableColumns } from '../hooks/useUserTableColumns';
import { useResizableTableColumns } from '../hooks/useResizableTableColumns';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import { DEFAULT_TABLE_COLUMNS } from '../lib/tableColumns';
import { TruncatedText } from '../components/common/TruncatedText';
import { useExcelFilters } from '../hooks/useExcelFilters';
import { ExcelFilterHeader } from '../components/common/ExcelFilterHeader';
import { SortableTableHeader } from '../components/common/SortableTableHeader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import toast from 'react-hot-toast';
import { canModifyTask } from '../utils/canModifyTask';
import PermissionGate from '../lib/permissions/PermissionGate';
import { usePermission } from '../hooks/usePermission';
import { TASK_IN_PROGRESS_STATUS_PARAM } from '../lib/taskStatus';
import {
  normalizeListResponse,
  isSoftListFailure,
  emptyListPage,
  clearStaleBranchSelection,
} from '../lib/listQuery';

interface Task {
  id: string;
  title: string;
  description?: string;
  priority: string;
  status: string;
  completion_percentage: string | number;
  planned_start_date?: string | null;
  due_date: string | null;
  project: string; // ID
  project_name?: string;
  created_at?: string;
  checklists?: any[];
  assignee_name?: string;
  assignee_initials?: string;
  reviewer_name?: string | null;
  reviewer_initials?: string | null;
  secondary_assignee_name?: string | null;
  secondary_assignee_initials?: string | null;
  project_planned_end_date?: string | null;
  original_due_date?: string | null;
  reschedule_date?: string | null;
  reschedule_count?: number;
  can_modify_task?: boolean;
  can_edit_task?: boolean;
  can_edit?: boolean;
  project_owner_id?: string | null;
  stage_owner_id?: string | null;
  assignee?: string | null;
  secondary_assignee?: string | null;
  reviewer?: string | null;
  subtask_count?: number;
  incomplete_subtask_count?: number;
  subtasks?: any[];
  /** Enriched for filter/sort against column ids */
  task?: string;
  responsible?: string;
  action?: string;
  timeline?: string;
  reporting_to?: string;
  supported_by?: string;
}

const TASK_COL_WIDTH_DEFAULTS: Record<string, number> = {
  task: 220,
  responsible: 160,
  action: 220,
  timeline: 170,
  reporting_to: 160,
  supported_by: 150,
  priority: 110,
  progress: 160,
};

const TASK_COL_WIDTH_MINS: Record<string, number> = {
  task: 140,
  responsible: 110,
  action: 120,
  timeline: 120,
  reporting_to: 110,
  supported_by: 100,
  priority: 80,
  progress: 120,
};

/** Column header icons — Execution Board capsule header */
const TASK_HEADER_ICONS: Record<string, React.ReactNode> = {
  task: <ClipboardList size={14} strokeWidth={2.25} />,
  responsible: <User size={14} strokeWidth={2.25} />,
  action: <FileText size={14} strokeWidth={2.25} />,
  timeline: <Calendar size={14} strokeWidth={2.25} />,
  reporting_to: <User size={14} strokeWidth={2.25} />,
  supported_by: <Users size={14} strokeWidth={2.25} />,
  priority: <Flag size={14} strokeWidth={2.25} />,
  progress: <Activity size={14} strokeWidth={2.25} />,
};

function taskHeaderLabel(col: { id: string; label: string }) {
  const icon = TASK_HEADER_ICONS[col.id];
  return (
    <span className="tile-th-label">
      {icon}
      {col.label}
    </span>
  );
}

function stripActionMeta(description?: string | null): string {
  if (!description) return '';
  return description
    .replace(/\n*\s*Supported By:\s*.+$/gim, '')
    .replace(/\n*\s*Tags:\s*.+$/gim, '')
    .replace(/\n*\s*Notes:\s*.+$/gim, '')
    .trim();
}

function parseSupportedNames(description?: string | null): string[] {
  if (!description) return [];
  const match = description.match(/Supported By:\s*(.+?)(?:\n|$)/i);
  if (!match) return [];
  return match[1].split(',').map((s) => s.trim()).filter(Boolean);
}

function initialsFromName(name?: string | null): string {
  if (!name) return '';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function PersonCell({
  name,
  initials,
  empty = '—',
}: {
  name?: string | null;
  initials?: string | null;
  empty?: string;
}) {
  const display = name?.trim() || '';
  if (!display) {
    return <span style={{ color: '#94A3B8' }}>{empty}</span>;
  }
  const mark = (initials && initials.trim()) || initialsFromName(display);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      {mark ? (
        <div
          style={{
            width: 20,
            height: 20,
            borderRadius: '50%',
            background: '#F1F5F9',
            color: '#475569',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 10,
            fontWeight: 700,
            flexShrink: 0,
          }}
        >
          {mark}
        </div>
      ) : null}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={display}>
        {display}
      </span>
    </div>
  );
}


const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  created:       { label: 'CREATED',       bg: 'rgba(148,163,184,0.15)', color: '#64748b' },
  in_progress:   { label: 'IN PROGRESS',   bg: 'rgba(59,130,246,0.12)',  color: '#3b82f6' },
  pending:       { label: 'PENDING',       bg: 'rgba(245,158,11,0.12)',  color: '#f59e0b' },
  completed:     { label: 'COMPLETED',     bg: 'rgba(16,185,129,0.12)',  color: '#10b981' },
  archived:      { label: 'ARCHIVED',      bg: 'rgba(100,116,139,0.15)', color: '#64748b' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  low:      { label: 'LOW',      color: '#10b981' },
  medium:   { label: 'MEDIUM',   color: '#3b82f6' },
  high:     { label: 'HIGH',     color: '#f97316' },
  critical: { label: 'CRITICAL', color: '#ef4444' },
};

const ICON_COLORS = ['#10b981', '#f97316', '#8b5cf6', '#3b82f6', '#ef4444'];

function SortableTaskTile({ task, index, openDropdownId, setOpenDropdownId, setEditTask, setDeleteTask, setArchiveTask, setProgressTask }: any) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { canEditTask, canDeleteTask } = usePermission();
  const { formatDate } = useOrgFormatters();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const allowModify = canModifyTask(user, null, null, task);
  const showEditActions = allowModify && canEditTask;
  const showDelete = allowModify && canDeleteTask;
  const showMenu = showEditActions || showDelete;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.8 : 1,
  };

  const sc = STATUS_CONFIG[task.status] || { label: task.status.replace(/_/g, ' ').toUpperCase(), bg: 'rgba(148,163,184,0.15)', color: '#64748b' };
  const pc = PRIORITY_CONFIG[task.priority] || { label: task.priority.toUpperCase(), color: '#64748b' };
  const iconColor = ICON_COLORS[index % ICON_COLORS.length];

  return (
    <div ref={setNodeRef} style={style} className="task-tile-sortable">
      <div
        className="project-tile task-tile"
        onClick={() => navigate(`/tasks/view/${task.id}`)}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
          <div style={{ display: 'flex', gap: '12px', maxWidth: '85%' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: iconColor + '15', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Square size={20} style={{ color: iconColor }} />
            </div>
            <div style={{ overflow: 'hidden', display: 'flex', alignItems: 'center', height: '100%' }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '15px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{task.title}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {allowModify && (
              <div {...attributes} {...listeners} onClick={e => e.stopPropagation()} style={{ color: 'var(--text-secondary)', cursor: 'grab', padding: '4px' }} title="Drag to reorder">
                <GripHorizontal size={16} />
              </div>
            )}
            {showMenu && (
            <div style={{ position: 'relative' }}>
              <div onClick={e => { e.stopPropagation(); setOpenDropdownId(openDropdownId === task.id ? null : task.id); }} style={{ color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px', flexShrink: 0 }}>
                <MoreHorizontal size={18} />
              </div>
              {openDropdownId === task.id && (
                <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 10 }} onClick={e => e.stopPropagation()}>
                  {showEditActions && task.status !== 'archived' && (
                    <>
                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); navigate(`/tasks/view/${task.id}`, { state: { isEditing: true } }); }}>
                        <Edit2 size={14} /> Edit
                      </button>
                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setProgressTask(task); }}>
                        <ListChecks size={14} /> Update Progress
                      </button>
                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setArchiveTask({ id: task.id, title: task.title, isArchived: false }); }}>
                        <Archive size={14} /> Archive
                      </button>
                    </>
                  )}
                  {showEditActions && task.status === 'archived' && (
                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setArchiveTask({ id: task.id, title: task.title, isArchived: true }); }}>
                      <CheckCircle size={14} /> Reactivate
                    </button>
                  )}
                  {showDelete && (
                    <button className="dropdown-item danger" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setDeleteTask(task); }}>
                      <Trash2 size={14} /> Delete
                    </button>
                  )}
                </div>
              )}
            </div>
            )}
          </div>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginBottom: '12px' }}>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Due Date
            </div>
            {(() => {
              const isRescheduled = !!((task.reschedule_count && task.reschedule_count > 0) || (task.original_due_date && task.original_due_date !== task.due_date));
              const displayDate = task.due_date
                ? formatDate(task.due_date)
                : (task.project_planned_end_date ? formatDate(task.project_planned_end_date) : 'N/A');
              const tooltipText = isRescheduled && task.original_due_date
                ? `Rescheduled (Initial Due Date: ${formatDate(task.original_due_date)})`
                : (task.due_date ? formatDate(task.due_date) : '');
              return (
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: isRescheduled ? 600 : 500,
                    color: isRescheduled ? '#B45309' : 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                  title={tooltipText}
                >
                  {displayDate}
                </div>
              );
            })()}
          </div>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '6px' }}>
              Assignee
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
               {task.assignee_initials ? (
                  <div style={{ width: 16, height: 16, borderRadius: '50%', background: '#F1F5F9', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', fontWeight: 700, flexShrink: 0 }}>
                    {task.assignee_initials}
                  </div>
               ) : null}
               <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={task.assignee_name || 'Unassigned'}>
                 {task.assignee_name ? (task.assignee_name.length > 10 ? `${task.assignee_name.substring(0, 10)}...` : task.assignee_name) : 'Unassigned'}
               </div>
            </div>
          </div>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '6px' }}>
              Project
            </div>
            <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={task.project_name || '—'}>
              {task.project_name ? (task.project_name.length > 10 ? `${task.project_name.substring(0, 10)}...` : task.project_name) : '—'}
            </div>
          </div>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginTop: 'auto' }}>
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Priority</div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: pc.color }}>{pc.label}</div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Status</div>
            <div>
              <span style={{ padding: '3px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 600, background: sc.bg, color: sc.color, whiteSpace: 'nowrap' }}>
                {sc.label}
              </span>
            </div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Progress</div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>{task.completion_percentage}%</div>
              <div style={{ width: '100%', height: '4px', background: 'var(--border-color)', borderRadius: '2px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${task.completion_percentage}%`, background: 'var(--primary-color)', borderRadius: '2px', transition: 'width 0.3s ease' }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface TasksPageProps {
  hideHeader?: boolean;
  hideWrapper?: boolean;
  forceAssignee?: string;
}

const TASKS_PAGE_SIZE = 15;

export const TasksPage: React.FC<TasksPageProps> = ({ hideHeader, hideWrapper, forceAssignee }) => {
  const { projectLabel, company } = useTenant();
  const { user, activeBranchId } = useAuth();
  const { canEditTask, canDeleteTask, canCreateTask } = usePermission();
  const { formatDate } = useOrgFormatters();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';

  const enableColumnReordering = company?.preferences?.project_defaults?.enable_column_reordering || false;

  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.tasks, []);
  const { columns: preferredColumns, visibleColumns, saveColumns } = useUserTableColumns('tasks', defaultColumns);
  const columns = visibleColumns;
  const columnIds = useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  // Stable refs — inline objects here re-trigger useResizableTableColumns setWidths every render.
  const taskColWidthDefaults = TASK_COL_WIDTH_DEFAULTS;
  const taskColWidthMins = TASK_COL_WIDTH_MINS;
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'tasks',
    userId: user?.id,
    columnIds,
    defaults: taskColWidthDefaults,
    mins: taskColWidthMins,
  });

  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = preferredColumns.findIndex((i) => i.id === active.id);
    const newIndex = preferredColumns.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const newOrder = arrayMove(preferredColumns, oldIndex, newIndex);
    saveColumns(newOrder).catch(() => toast.error('Failed to save column order'));
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const urlFilter = searchParams.get('filter');
  const filterScope = forceAssignee ? 'myTasks' : 'tasks';
  type QuickTab = 'all' | 'my' | 'due' | 'this_week' | 'completed';
  const urlToQuickTab = (filter: string | null): QuickTab | null => {
    if (!filter) return null;
    if (filter === 'overdue' || filter === 'deadline') return 'due';
    if (filter === 'completed' || filter === 'my_completed' || filter === 'on_time') return 'completed';
    if (filter === 'this_week' || filter === 'week') return 'this_week';
    if (filter === 'my' || filter === 'my_tasks') return 'my';
    return null;
  };
  const [quickTab, setQuickTab] = usePersistentState<QuickTab>(
    `${filterScope}:quickTab`,
    urlToQuickTab(urlFilter) || (forceAssignee ? 'my' : 'all'),
  );
  const [search, setSearch] = usePersistentState(`${filterScope}:search`, '');
  const [statusFilter, setStatusFilter] = usePersistentState(`${filterScope}:status`, 'active');
  const [isModalOpen, setIsModalOpen] = useState(false); // kept for edit modal only
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [progressTask, setProgressTask] = useState<Task | null>(null);
  const [checklistTask, setChecklistTask] = useState<Task | null>(null);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [deleteTask, setDeleteTask] = useState<Task | null>(null);
  const [archiveTask, setArchiveTask] = useState<{ id: string; title: string; isArchived: boolean } | null>(null);

  const [viewMode, setViewMode] = useViewMode('tasksPage', 'tile');
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const defaultFilters = {
    taskName: '',
    taskNames: [] as string[],
    project: '',
    projects: [] as string[],
    priorities: [] as string[],
    statuses: [] as string[],
    dateRange: { start: '', end: '' },
    assignee: '',
    assignees: [] as string[],
    progressRanges: [] as string[],
    sortBy: { field: 'created_at', order: 'desc' }
  };
  const [advancedFilters, setAdvancedFilters] = usePersistentState(`${filterScope}:advanced`, defaultFilters);
  const activeFilterCount = countActiveFilters(advancedFilters, defaultFilters);
  const [page, setPage] = usePersistentState(`${filterScope}:page`, 1);
  const hasAnyFilter = !!search || statusFilter !== 'active' || activeFilterCount > 0 || !!urlFilter || quickTab !== 'all';
  const clearAllFilters = () => {
    setSearch('');
    setStatusFilter('active');
    setQuickTab(forceAssignee ? 'my' : 'all');
    setExpandedTasks({});
    setAdvancedFilters(defaultFilters);
    clearColumnFilters();
    setPage(1);
    if (urlFilter) {
      const params = new URLSearchParams(searchParams);
      params.delete('filter');
      setSearchParams(params, { replace: true });
    }
  };

  // Sync dashboard deep-links (?filter=overdue etc.) into the quick tabs
  useEffect(() => {
    const mapped = urlToQuickTab(urlFilter);
    if (mapped && mapped !== quickTab) setQuickTab(mapped);
    // Dashboard "In Progress" KPI → status dropdown + API status=in_progress,...
    if (urlFilter === 'in_progress' && statusFilter !== 'in_progress') {
      setStatusFilter('in_progress');
    }
  }, [urlFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Collapse any expanded row when switching filter tabs
  useEffect(() => {
    setExpandedTasks({});
  }, [quickTab]);

  useUpdateEffect(() => setPage(1), [search, statusFilter, urlFilter, quickTab, advancedFilters, activeBranchId]);

  const weekRange = useMemo(() => {
    const now = new Date();
    const day = now.getDay(); // 0 Sun
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(now.getDate() + mondayOffset);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const iso = (d: Date) => d.toISOString().substring(0, 10);
    return { start: iso(start), end: iso(end) };
  }, []);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      if (canCreateTask) {
        navigate('/tasks/new');
        return;
      }
      const params = new URLSearchParams(searchParams);
      params.delete('action');
      setSearchParams(params, { replace: true });
    }
  }, [searchParams, setSearchParams, canCreateTask, navigate]);

  // Legacy notification links used /tasks?taskId=... — send them to the detail page
  useEffect(() => {
    const taskId = searchParams.get('taskId');
    if (taskId) {
      navigate(`/tasks/view/${taskId}`, { replace: true });
    }
  }, [searchParams, navigate]);

  useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const [customOrder, setCustomOrder] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('task_custom_order');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const buildQuery = (overrides?: { page?: number; forCount?: boolean; tab?: QuickTab }) => {
    const params = new URLSearchParams();
    const tab = overrides?.tab ?? quickTab;
    if (search && !overrides?.forCount) params.set('search', search);

    let effectiveStatus = statusFilter;
    if (tab === 'completed' || urlFilter === 'completed' || urlFilter === 'my_completed' || urlFilter === 'on_time') {
      effectiveStatus = 'completed';
    } else if (urlFilter === 'in_progress' || statusFilter === 'in_progress') {
      // Match dashboard "In Progress" KPI: started work only (excludes Created).
      effectiveStatus = TASK_IN_PROGRESS_STATUS_PARAM;
    } else if (tab === 'due' || tab === 'this_week') {
      // Keep active (non-archived) for due / this-week views unless advanced statuses override
      if (effectiveStatus === 'all') effectiveStatus = 'active';
    }

    if (effectiveStatus !== 'all') {
      if (effectiveStatus === 'active') {
        params.set('include_archived', 'false');
      } else {
        params.set('status', effectiveStatus);
      }
    } else {
      params.set('include_archived', 'true');
    }

    if (tab === 'due' || urlFilter === 'overdue' || urlFilter === 'deadline') {
      params.set('date_filter', 'overdue');
    } else if (urlFilter === 'today' || urlFilter === 'on_time') {
      params.set('date_filter', urlFilter);
    }

    if (tab === 'this_week') {
      params.set('due_date_after', weekRange.start);
      params.set('due_date_before', weekRange.end);
      params.set('include_archived', 'false');
      if (!params.get('status')) {
        // Exclude completed from "This Week" so it focuses on upcoming work
        params.delete('status');
        params.set('include_archived', 'false');
      }
    }

    if (forceAssignee) {
      params.set('assignee', forceAssignee === 'me' && user?.id ? user.id.toString() : forceAssignee);
    } else if (tab === 'my' || urlFilter === 'my_completed') {
      if (user?.id) params.set('assignee', user.id.toString());
    } else {
      const assigneeIds = Array.isArray(advancedFilters.assignees) && advancedFilters.assignees.length
        ? advancedFilters.assignees
        : (advancedFilters.assignee ? [advancedFilters.assignee] : []);
      if (assigneeIds.length) {
        params.set('assignee', assigneeIds.join(','));
      } else if (tab === 'all') {
        // All Tasks — no assignee restriction (admins/managers see company list)
      } else if (!isAdmin && user?.id) {
        // Non-admins default to assigned work when not on All/My tabs
        params.set('assignee', user.id.toString());
      }
    }

    const taskNames = Array.isArray(advancedFilters.taskNames) && advancedFilters.taskNames.length
      ? advancedFilters.taskNames
      : (advancedFilters.taskName ? [advancedFilters.taskName] : []);
    if (taskNames.length) params.set('name', taskNames.join(','));

    const projectIds = Array.isArray(advancedFilters.projects) && advancedFilters.projects.length
      ? advancedFilters.projects
      : (advancedFilters.project ? [advancedFilters.project] : []);
    if (projectIds.length) params.set('project', projectIds.join(','));
    if (advancedFilters.priorities.length > 0) params.set('priority', advancedFilters.priorities.join(','));

    // Status is overridden by the Advanced Filter regardless of quick-filter
    if (advancedFilters.statuses.length > 0) {
      params.set('status', advancedFilters.statuses.join(','));
    }

    if (tab !== 'this_week') {
      if (advancedFilters.dateRange.start) params.set('due_date_after', advancedFilters.dateRange.start);
      if (advancedFilters.dateRange.end) params.set('due_date_before', advancedFilters.dateRange.end);
    }

    if (advancedFilters.progressRanges.length > 0) {
      params.set('progress_range', advancedFilters.progressRanges.join(','));
    }

    if (advancedFilters.sortBy.field) {
      const orderPrefix = advancedFilters.sortBy.order === 'desc' ? '-' : '';
      params.set('ordering', `${orderPrefix}${advancedFilters.sortBy.field}`);
    }

    params.set('page', String(overrides?.page ?? page));
    params.set('page_size', overrides?.forCount ? '1' : String(TASKS_PAGE_SIZE));
    return params.toString();
  };

  const fetchTabCount = async (tab: QuickTab) => {
    const params = new URLSearchParams(buildQuery({ forCount: true, page: 1, tab }));
    params.set('include_subtasks', 'false');
    const res = await api.get(`/tasks/v1/tasks-list/?${params}`);
    return Number(res.data?.count ?? 0);
  };

  const { data: tabCounts } = useQuery({
    queryKey: ['tasks-tab-counts', forceAssignee, activeBranchId, user?.id, weekRange.start, weekRange.end],
    queryFn: async () => {
      const [all, my, due, thisWeek, completed] = await Promise.all([
        fetchTabCount('all'),
        fetchTabCount('my'),
        fetchTabCount('due'),
        fetchTabCount('this_week'),
        fetchTabCount('completed'),
      ]);
      return { all, my, due, this_week: thisWeek, completed };
    },
    staleTime: 60_000,
  });

  const { data: tasksData, isLoading, isFetching, isError, refetch, error: tasksError } = useQuery<{ results: Task[], count: number }>({
    queryKey: ['tasks', search, statusFilter, urlFilter, quickTab, page, forceAssignee, advancedFilters, activeBranchId, user?.id, weekRange.start],
    queryFn: async ({ queryKey: qk }) => {
      // Read tab/page from the query key so tab switches never use a stale closure.
      const tabFromKey = qk[4] as QuickTab;
      const pageFromKey = Number(qk[5]) || 1;
      const fetchPage = async (pageNum: number) => {
        const params = new URLSearchParams(buildQuery({ page: pageNum, tab: tabFromKey }));
        params.set('include_subtasks', 'true');
        const res = await api.get(`/tasks/v1/tasks-list/?${params}`);
        return normalizeListResponse<Task>(res.data);
      };

      try {
        let data = await fetchPage(pageFromKey);
        const count = data?.count ?? 0;
        const maxPage = Math.max(1, Math.ceil(count / TASKS_PAGE_SIZE) || 1);
        if (pageFromKey > maxPage) {
          setPage(maxPage);
          data = await fetchPage(maxPage);
        }
        return data;
      } catch (err: any) {
        // Stuck session page beyond last page → DRF 404 "Invalid page."
        if (err?.response?.status === 404 && pageFromKey !== 1) {
          setPage(1);
          return await fetchPage(1);
        }
        // Live: stale branch / soft 403 → empty list, not "Could not load"
        if (isSoftListFailure(err)) {
          clearStaleBranchSelection(err);
          return emptyListPage<Task>();
        }
        throw err;
      }
    },
    placeholderData: (prev) => prev,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const rawTasks = useMemo(() => {
    const rows: Task[] = tasksData?.results || (Array.isArray(tasksData) ? tasksData : []);
    return rows.map((t) => {
      const actionText = stripActionMeta(t.description);
      const fromSecondary = t.secondary_assignee_name?.trim() || '';
      const fromDesc = parseSupportedNames(t.description);
      const supportedLabel = fromSecondary
        || (fromDesc.length ? fromDesc.join(', ') : '');
      const start = t.planned_start_date ? formatDate(t.planned_start_date) : '';
      const end = t.due_date
        ? formatDate(t.due_date)
        : (t.project_planned_end_date ? formatDate(t.project_planned_end_date) : '');
      let timelineLabel = '—';
      if (start && end) timelineLabel = `${start} → ${end}`;
      else if (end) timelineLabel = end;
      else if (start) timelineLabel = start;

      return {
        ...t,
        task: t.title || '',
        responsible: t.assignee_name || '',
        action: actionText,
        timeline: timelineLabel,
        reporting_to: t.reviewer_name || '',
        supported_by: supportedLabel,
      };
    });
  }, [tasksData, formatDate]);

  const {
    filteredData: tasks,
    filters,
    clearFilters: clearColumnFilters,
    updateFilter,
    sortConfig,
    handleSort,
    getUniqueValues,
    isFilterModeActive,
    toggleFilterMode
  } = useExcelFilters(rawTasks);

  const filteredTasks = [...tasks];
  const totalItems = tasksData?.count || 0;

  if (!sortConfig) {
    filteredTasks.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  }

  const sortedTasks = React.useMemo(() => {
    return [...filteredTasks].sort((a, b) => {
      const indexA = customOrder.indexOf(a.id);
      const indexB = customOrder.indexOf(b.id);
      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return -1;
      if (indexB === -1) return 1;
      return indexA - indexB;
    });
  }, [filteredTasks, customOrder]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const currentIds = sortedTasks.map(t => t.id);
      const oldIndex = currentIds.indexOf(active.id as string);
      const newIndex = currentIds.indexOf(over.id as string);
      const newOrder = arrayMove(currentIds, oldIndex, newIndex);
      setCustomOrder(newOrder);
      localStorage.setItem('task_custom_order', JSON.stringify(newOrder));
    }
  };

  const handleDelete = async () => {
    if (!deleteTask?.id) return;
    try {
      await api.delete(`/tasks/v1/tasks-retrieve-update-destroy/${deleteTask.id}/`);
      toast.success(`Task "${deleteTask.title}" has been deleted.`);
      refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to delete task');
    } finally {
      setDeleteTask(null);
    }
  };

  const content = (
    <>
      {!hideHeader && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Tasks</h1>
            <p className="page-subtitle">View and manage all tasks across {projectLabel.toLowerCase()}s.</p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <PermissionGate permission="canCreateTask">
              <button className="btn btn-secondary" onClick={() => setIsImportModalOpen(true)}>
                <UploadCloud size={16} /> Bulk Upload
              </button>
            </PermissionGate>
            <PermissionGate permission="canCreateTask">
              <button className="btn btn-primary" onClick={() => navigate('/tasks/new')}>
                + New Task
              </button>
            </PermissionGate>
          </div>
        </div>
      )}

      {/* Quick filter tabs — above search */}
      {!forceAssignee && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {([
            { id: 'all' as QuickTab, label: 'All Task', count: tabCounts?.all, activeBg: '#ECFDF5', activeColor: '#047857', activeBorder: '#A7F3D0' },
            { id: 'my' as QuickTab, label: 'My Task', count: tabCounts?.my, activeBg: '#ECFDF5', activeColor: '#047857', activeBorder: '#A7F3D0' },
            { id: 'due' as QuickTab, label: 'Due', count: tabCounts?.due, activeBg: '#FEF2F2', activeColor: '#DC2626', activeBorder: '#FECACA' },
            { id: 'this_week' as QuickTab, label: 'This Week', count: tabCounts?.this_week, activeBg: '#ECFDF5', activeColor: '#047857', activeBorder: '#A7F3D0' },
            { id: 'completed' as QuickTab, label: 'Completed', count: tabCounts?.completed, activeBg: '#ECFDF5', activeColor: '#047857', activeBorder: '#A7F3D0' },
          ]).map((tab) => {
            const active = quickTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (tab.id === quickTab) return;
                  setExpandedTasks({});
                  setOpenDropdownId(null);
                  setPage(1);
                  setQuickTab(tab.id);
                  if (urlFilter) {
                    const params = new URLSearchParams(searchParams);
                    params.delete('filter');
                    setSearchParams(params, { replace: true });
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  border: `1px solid ${active ? tab.activeBorder : '#E2E8F0'}`,
                  background: active ? tab.activeBg : '#fff',
                  color: active ? tab.activeColor : '#64748B',
                  borderRadius: 999,
                  padding: '7px 14px',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                  opacity: isFetching && !active ? 0.85 : 1,
                }}
              >
                {tab.label}
                <span style={{
                  background: active
                    ? (tab.id === 'due' ? '#FEE2E2' : '#D1FAE5')
                    : '#F1F5F9',
                  color: active ? tab.activeColor : '#64748B',
                  borderRadius: 999,
                  padding: '1px 8px',
                  fontSize: 12,
                  fontWeight: 800,
                  minWidth: 22,
                  textAlign: 'center',
                }}>
                  {typeof tab.count === 'number' ? tab.count : '—'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="list-toolbar" style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 200, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={16} style={{ position: 'absolute', left: 10, color: 'var(--text-secondary)' }} />
          <input
            type="text"
            className="form-control"
            style={{ paddingLeft: 34 }}
            placeholder="Search"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <button 
            onClick={() => setIsFilterPanelOpen(true)}
            className="icon-btn" 
            style={{ 
              background: isFilterPanelOpen || activeFilterCount > 0 ? 'var(--primary-color-light)' : 'transparent', 
              color: isFilterPanelOpen || activeFilterCount > 0 ? 'var(--primary-color)' : 'var(--text-tertiary)', 
              flexShrink: 0,
              position: 'relative'
            }}
            title={activeFilterCount > 0 ? `Advanced Filters (${activeFilterCount} applied)` : 'Advanced Filters'}
          >
            <Filter size={18} />
            <FilterCountBadge count={activeFilterCount} />
          </button>
          
          <div style={{ display: 'flex', background: 'var(--surface-color)', border: '1px solid var(--border-color)', borderRadius: '6px', overflow: 'hidden', flexShrink: 0 }}>
            <button
              onClick={() => setViewMode('tile')}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, flexShrink: 0,
                background: viewMode === 'tile' ? 'var(--primary-color-light)' : 'transparent',
                color: viewMode === 'tile' ? 'var(--primary-color)' : 'var(--text-secondary)',
                border: 'none', cursor: 'pointer',
              }}
              title="Tile View"
            >
              <LayoutGrid size={14} />
            </button>
            <div style={{ width: 1, background: 'var(--border-color)' }} />
            <button
              onClick={() => setViewMode('table')}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, flexShrink: 0,
                background: viewMode === 'table' ? 'var(--primary-color-light)' : 'transparent',
                color: viewMode === 'table' ? 'var(--primary-color)' : 'var(--text-secondary)',
                border: 'none', cursor: 'pointer',
              }}
              title="Table View"
            >
              <List size={14} />
            </button>
          </div>
          <select 
            id="select-status-filter"
            className="form-control"
            style={{ width: 160, height: '36px', padding: '4px 12px', fontSize: '13px', flexShrink: 0 }}
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value;
              setStatusFilter(next);
              // Leaving dashboard deep-link when user picks another status manually
              if (urlFilter === 'in_progress' && next !== 'in_progress') {
                const params = new URLSearchParams(searchParams);
                params.delete('filter');
                setSearchParams(params, { replace: true });
              }
            }}
          >
            <option value="active">Active</option>
            <option value="all">All Statuses</option>
            <option value="created">Created</option>
            <option value="in_progress">In Progress</option>
            <option value="waiting_for_client">Waiting for Client</option>
            <option value="under_review">Under Review</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>
      <ActiveFiltersBar active={hasAnyFilter || Object.keys(filters).length > 0} onClear={clearAllFilters} resultCount={isLoading ? null : totalItems} />

      <div>
        {isLoading && !tasksData ? (
          <div style={{ padding: 40, textAlign: 'center' }}>Loading tasks...</div>
        ) : isError && !tasksData ? (
          <div className="empty-state" style={{ padding: 40 }}>
            <h3 className="empty-state-title">No Task Found</h3>
            <p className="empty-state-desc">
              {(tasksError as any)?.message?.includes('Network')
                ? 'Unable to reach the server. Check your connection and try again.'
                : 'Something went wrong fetching the task list.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={() => refetch()} style={{ marginTop: 12 }}>
              Retry
            </button>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="empty-state" style={{ padding: 40 }}>
            <h3 className="empty-state-title">No Task Found</h3>
            <p className="empty-state-desc">
              {search || statusFilter !== 'active' || urlFilter || quickTab !== 'all'
                ? 'No tasks match the current filters.'
                : 'There are no tasks yet.'}
            </p>
          </div>
        ) : viewMode === 'table' ? (
          <div
            className="table-scroll-x"
            style={{
              width: '100%',
              maxWidth: '100%',
              overflowX: 'auto',
              overflowY: 'visible',
              paddingBottom: 16,
              WebkitOverflowScrolling: 'touch',
            }}
          >
            <table className="tile-table" style={{ width: 'max-content', minWidth: `max(100%, ${totalMinWidth}px)`, tableLayout: 'fixed' }}>
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
                  <SortableContext items={columns.map((c: any) => c.id)} strategy={horizontalListSortingStrategy}>
                    <thead>
                      <tr>
                        {columns.map((col: any) => {
                          if (col.id === 'progress') {
                            return (
                              <SortableTableHeader
                                key={col.id}
                                id={col.id}
                                enabled={enableColumnReordering}
                                width={colStyle(col.id).width as number}
                                onResizeStart={startResize}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
                                  {taskHeaderLabel(col)}
                                </div>
                              </SortableTableHeader>
                            );
                          }
                          return (
                            <SortableTableHeader
                              key={col.id}
                              id={col.id}
                              enabled={enableColumnReordering}
                              width={colStyle(col.id).width as number}
                              onResizeStart={startResize}
                            >
                              <ExcelFilterHeader
                                label={taskHeaderLabel(col)}
                                columnKey={col.id}
                                uniqueValues={getUniqueValues(col.id)}
                                filters={filters}
                                showFilterIcon={isFilterModeActive}
                                onFilterChange={updateFilter}
                                onSort={handleSort}
                                as="div"
                              />
                            </SortableTableHeader>
                          );
                        })}
                      </tr>
                    </thead>
                  </SortableContext>
                </DndContext>
                <tbody>
                  {sortedTasks.map((task: Task) => {
                    const actionItems = Array.isArray(task.subtasks) ? task.subtasks : [];
                    const isExpanded = !!expandedTasks[task.id];

                    return (
                      <React.Fragment key={task.id}>
                      <tr
                        onClick={() => navigate(`/tasks/view/${task.id}`)}
                        style={{ cursor: 'pointer' }}
                        className="hover-row"
                      >
                        {columns.map((col: any) => {
                          switch (col.id) {
                            case 'task':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), fontWeight: 500, whiteSpace: 'normal', wordBreak: 'break-word', overflow: 'hidden' }}>
                                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                    <button
                                      type="button"
                                      title={isExpanded ? 'Collapse' : 'Expand'}
                                      aria-expanded={isExpanded}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedTasks((prev) => (
                                          prev[task.id] ? {} : { [task.id]: true }
                                        ));
                                      }}
                                      style={{
                                        width: 22,
                                        height: 22,
                                        marginTop: 1,
                                        flexShrink: 0,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        borderRadius: 6,
                                        border: '1px solid #E2E8F0',
                                        background: isExpanded ? '#ECFDF5' : '#F8FAFC',
                                        color: isExpanded ? '#047857' : '#64748B',
                                        cursor: 'pointer',
                                        padding: 0,
                                      }}
                                    >
                                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                    </button>
                                    <div style={{ minWidth: 0 }}>
                                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{task.title}</div>
                                    </div>
                                  </div>
                                </td>
                              );
                            case 'responsible':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', overflow: 'hidden' }}>
                                  <PersonCell
                                    name={task.assignee_name}
                                    initials={task.assignee_initials}
                                    empty="Unassigned"
                                  />
                                </td>
                              );
                            case 'action': {
                              const actionText = task.action || stripActionMeta(task.description) || '—';
                              return (
                                <td
                                  key={col.id}
                                  style={{ ...colStyle(col.id), color: 'var(--text-secondary)', whiteSpace: 'normal', wordBreak: 'break-word', overflow: 'hidden' }}
                                  title={actionText === '—' ? undefined : actionText}
                                >
                                  <TruncatedText text={actionText} maxLength={80} />
                                </td>
                              );
                            }
                            case 'timeline': {
                              const isRescheduled = (task.reschedule_count && task.reschedule_count > 0)
                                || (task.original_due_date && task.original_due_date !== task.due_date);
                              const label = task.timeline || '—';
                              const tooltipText = isRescheduled && task.original_due_date
                                ? `Rescheduled (Initial Due Date: ${formatDate(task.original_due_date)})`
                                : label;
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', whiteSpace: 'nowrap' }} title={tooltipText}>
                                  {isRescheduled ? (
                                    <span
                                      style={{
                                        display: 'inline-block',
                                        fontSize: 12,
                                        fontWeight: 600,
                                        color: '#B45309',
                                        background: '#FEF3C7',
                                        border: '1px solid #FDE68A',
                                        padding: '3px 8px',
                                        borderRadius: 6,
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {label}
                                    </span>
                                  ) : (
                                    <span>{label}</span>
                                  )}
                                </td>
                              );
                            }
                            case 'reporting_to':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', overflow: 'hidden' }}>
                                  <PersonCell
                                    name={task.reviewer_name}
                                    initials={task.reviewer_initials}
                                  />
                                </td>
                              );
                            case 'supported_by': {
                              const names = (task.supported_by || '')
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean);
                              if (!names.length && task.secondary_assignee_name) {
                                names.push(task.secondary_assignee_name);
                              }
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', overflow: 'hidden' }}>
                                  {names.length === 0 ? (
                                    <span style={{ color: '#94A3B8' }}>—</span>
                                  ) : names.length === 1 ? (
                                    <PersonCell
                                      name={names[0]}
                                      initials={
                                        task.secondary_assignee_name === names[0]
                                          ? task.secondary_assignee_initials
                                          : initialsFromName(names[0])
                                      }
                                    />
                                  ) : (
                                    <div style={{ display: 'flex', alignItems: 'center' }} title={names.join(', ')}>
                                      {names.slice(0, 3).map((name, i) => (
                                        <div
                                          key={`${name}-${i}`}
                                          style={{
                                            marginLeft: i === 0 ? 0 : -6,
                                            width: 22,
                                            height: 22,
                                            borderRadius: '50%',
                                            background: ['#04A983', '#6366F1', '#F97316'][i % 3],
                                            color: '#fff',
                                            border: '2px solid #fff',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontSize: 9,
                                            fontWeight: 700,
                                          }}
                                        >
                                          {initialsFromName(name)}
                                        </div>
                                      ))}
                                      {names.length > 3 && (
                                        <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, color: '#64748B' }}>
                                          +{names.length - 3}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </td>
                              );
                            }
                            case 'priority': {
                              const pc = PRIORITY_CONFIG[task.priority] || { label: String(task.priority || '').toUpperCase(), color: '#64748b' };
                              return (
                                <td key={col.id} style={colStyle(col.id)}>
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 5,
                                      fontSize: 12,
                                      fontWeight: 700,
                                      color: pc.color,
                                    }}
                                  >
                                    <Flag size={12} />
                                    {pc.label}
                                  </span>
                                </td>
                              );
                            }
                            case 'progress': {
                              const pct = Number(task.completion_percentage) || 0;
                              const rowCanModify = canModifyTask(user, null, null, task);
                              const rowCanEdit = rowCanModify && canEditTask;
                              const rowCanDelete = rowCanModify && canDeleteTask;
                              const showRowMenu = rowCanEdit || rowCanDelete;
                              return (
                                <td
                                  key={col.id}
                                  onClick={(e) => e.stopPropagation()}
                                  style={{ ...colStyle(col.id), position: 'relative', overflow: 'visible' }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <div style={{ width: 72, height: 6, background: 'var(--border-color)', borderRadius: 3, overflow: 'hidden', flexShrink: 0 }}>
                                      <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, pct))}%`, background: 'var(--primary-color)', borderRadius: 3 }} />
                                    </div>
                                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', minWidth: 32 }}>{pct}%</span>
                                    {showRowMenu ? (
                                      <>
                                        <button
                                          className="icon-btn"
                                          onClick={() => setOpenDropdownId(openDropdownId === task.id ? null : task.id)}
                                          title="Actions"
                                          style={{ marginLeft: 'auto' }}
                                        >
                                          <MoreHorizontal size={16} />
                                        </button>
                                        {openDropdownId === task.id && (
                                          <div
                                            className="dropdown-menu"
                                            style={{ position: 'absolute', right: 0, top: '100%', marginTop: 4, zIndex: 101, minWidth: 160, textAlign: 'left' }}
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            {rowCanEdit && task.status !== 'archived' && (
                                              <>
                                                <button className="dropdown-item" onClick={(e) => { e.stopPropagation(); setOpenDropdownId(null); navigate(`/tasks/view/${task.id}`, { state: { isEditing: true } }); }}>
                                                  <Edit2 size={14} /> Edit
                                                </button>
                                                <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); setProgressTask(task); }}>
                                                  <ListChecks size={14} /> Update Progress
                                                </button>
                                                <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); setArchiveTask({ id: task.id, title: task.title, isArchived: false }); }}>
                                                  <Archive size={14} /> Archive
                                                </button>
                                              </>
                                            )}
                                            {rowCanEdit && task.status === 'archived' && (
                                              <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); setArchiveTask({ id: task.id, title: task.title, isArchived: true }); }}>
                                                <CheckCircle size={14} /> Reactivate
                                              </button>
                                            )}
                                            {rowCanDelete && (
                                              <button className="dropdown-item danger" onClick={() => { setOpenDropdownId(null); setDeleteTask(task); }}>
                                                <Trash2 size={14} /> Delete
                                              </button>
                                            )}
                                          </div>
                                        )}
                                      </>
                                    ) : null}
                                  </div>
                                </td>
                              );
                            }
                            default: {
                              const raw = (task as any)[col.id]
                                ?? (task as any).custom_fields?.[col.id];
                              const display = raw == null || raw === ''
                                ? '—'
                                : (typeof raw === 'object'
                                  ? (raw.full_name || raw.name || raw.title || JSON.stringify(raw))
                                  : String(raw));
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', whiteSpace: 'normal', wordBreak: 'break-word', overflow: 'hidden' }}>
                                  {display}
                                </td>
                              );
                            }
                          }
                        })}
                      </tr>
                      {isExpanded && (
                        <TaskActionItemsPanel
                          taskId={task.id}
                          task={task}
                          items={actionItems}
                          colSpan={columns.length}
                          canAdd={canModifyTask(user, null, null, task) && canEditTask}
                          onChanged={() => {
                            refetch();
                            queryClient.invalidateQueries({ queryKey: ['tasks'] });
                            queryClient.invalidateQueries({ queryKey: ['tasks-tab-counts'] });
                          }}
                        />
                      )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={sortedTasks.map(t => t.id)} strategy={rectSortingStrategy}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px', paddingBottom: '20px' }}>
                {sortedTasks.map((task, index) => (
                  <SortableTaskTile
                    key={task.id}
                    task={task}
                    index={index}
                    openDropdownId={openDropdownId}
                    setOpenDropdownId={setOpenDropdownId}
                    setEditTask={setEditTask}
                    setDeleteTask={setDeleteTask}
                    setArchiveTask={setArchiveTask}
                    setProgressTask={setProgressTask}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
        {totalItems > 0 && (
          <Pagination
            currentPage={page}
            totalItems={totalItems}
            pageSize={15}
            onPageChange={setPage}
          />
        )}
      </div>

      <TaskModal 
        isOpen={!!editTask} 
        onClose={() => { 
          setIsModalOpen(false); 
          setEditTask(null); 
          if (searchParams.has('taskId')) {
            const newParams = new URLSearchParams(searchParams);
            newParams.delete('taskId');
            setSearchParams(newParams, { replace: true });
          }
        }} 
        onSuccess={() => { setPage(1); refetch(); }}
        task={editTask || undefined}
        viewOnly={false}
      />

      <TaskProgressModal
        isOpen={!!progressTask}
        onClose={() => setProgressTask(null)}
        onSuccess={() => refetch()}
        task={progressTask}
      />

      <TaskChecklistModal
        isOpen={!!checklistTask}
        onClose={() => setChecklistTask(null)}
        onSuccess={() => refetch()}
        task={checklistTask}
      />

      <ConfirmDialog
        isOpen={!!deleteTask}
        title="Delete Task"
        message={`Are you sure you want to delete "${deleteTask?.title}"? This action cannot be undone.`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTask(null)}
      />

      <ConfirmDialog
        isOpen={!!archiveTask}
        title={archiveTask?.isArchived ? "Archive Task" : "Reactivate Task"}
        message={archiveTask?.isArchived
          ? `Are you sure you want to archive "${archiveTask?.title}"? It will be moved to the archived tasks list.`
          : `Are you sure you want to reactivate "${archiveTask?.title}"? It will be moved back to the active tasks list.`
        }
        confirmText={archiveTask?.isArchived ? "Archive" : "Reactivate"}
        isDestructive={archiveTask?.isArchived}
        onConfirm={async () => {
          if (!archiveTask) return;
          try {
            const endpoint = archiveTask.isArchived ? 'reactivate' : 'archive';
            await api.post(`/tasks/v1/task-${endpoint}/${archiveTask.id}/`);
            toast.success(`Task ${archiveTask.isArchived ? 'reactivated' : 'archived'} successfully`);
            refetch();
          } catch (err: any) {
            toast.error(err.response?.data?.detail || `Failed to ${archiveTask.isArchived ? 'reactivate' : 'archive'} task`);
          } finally {
            setArchiveTask(null);
          }
        }}
        onCancel={() => setArchiveTask(null)}
      />

      <BulkImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        importType="tasks"
        onSuccess={(count) => {
          setIsImportModalOpen(false);
          toast.success(`Successfully imported ${count} tasks.`);
          refetch();
          queryClient.invalidateQueries({ queryKey: ['dashboard_all_tasks'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard_my_tasks'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard_summary'] });
          queryClient.invalidateQueries({ queryKey: ['employee_perf_summary'] });
        }}
      />

      <TaskFilterPanel
        isOpen={isFilterPanelOpen}
        onClose={() => setIsFilterPanelOpen(false)}
        filters={advancedFilters}
        onApply={(newFilters) => {
          setAdvancedFilters(newFilters);
          setPage(1);
        }}
        onReset={() => {
          setAdvancedFilters(defaultFilters);
          setPage(1);
          setIsFilterPanelOpen(false);
        }}
      />
    </>
  );

  return hideWrapper ? content : <div>{content}</div>;
};

export default TasksPage;
