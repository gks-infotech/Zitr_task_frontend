import React, { useMemo, useState } from 'react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import {
  normalizeListResponse,
  isSoftListFailure,
  emptyListPage,
  clearStaleBranchSelection,
} from '../lib/listQuery';
import { useViewMode } from '../hooks/useViewMode';
import { usePersistentState, useUpdateEffect } from '../hooks/usePersistentState';
import { useTenant } from '../contexts/TenantContext';
import { useAuth } from '../contexts/AuthContext';
import { SubtaskModal } from '../components/SubtaskModal';
import { SubtaskProgressModal } from '../components/SubtaskProgressModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TruncatedText } from '../components/common/TruncatedText';
import { Filter, Edit2, Trash2, Search, MoreHorizontal, LayoutGrid, List, Square, ListChecks, Archive, CheckCircle, GripHorizontal } from 'lucide-react';
import { Pagination } from '../components/ui/Pagination';
import { SubtaskFilterPanel } from '../components/SubtaskFilterPanel';
import { ActiveFiltersBar, FilterCountBadge, countActiveFilters } from '../components/filters/filterHelpers';
import toast from 'react-hot-toast';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useExcelFilters } from '../hooks/useExcelFilters';
import { ExcelFilterHeader } from '../components/common/ExcelFilterHeader';
import { SortableTableHeader } from '../components/common/SortableTableHeader';
import { useUserTableColumns } from '../hooks/useUserTableColumns';
import { useResizableTableColumns } from '../hooks/useResizableTableColumns';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import { DEFAULT_TABLE_COLUMNS } from '../lib/tableColumns';
import PermissionGate from '../lib/permissions/PermissionGate';
import { usePermission } from '../hooks/usePermission';
import { canModifySubtask } from '../utils/canModifyTask';


interface Action {
  id: string;
  title: string;
  subtask_code: string;
  priority: string;
  status: string;
  completion_percentage: string;
  due_date: string | null;
  task: string; // Parent task ID
  task_title?: string;
  project?: string;
  project_name?: string;
  assignee: string;
  assignee_name?: string;
  assignee_initials?: string;
  project_planned_end_date?: string | null;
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

function SortableSubtaskTile({ subtask, index, openDropdownId, setOpenDropdownId, setEditSubtask, setDeleteSubtaskId, setArchiveSubtask, setProgressSubtask, setViewSubtask }: any) {
  const { user } = useAuth();
  const { canEditSubtask, canDeleteSubtask } = usePermission();
  const { formatDate } = useOrgFormatters();
  const allowModify = canModifySubtask(user, null, null, null, subtask);
  const showEditActions = allowModify && canEditSubtask;
  const showDelete = allowModify && canDeleteSubtask;
  const showMenu = showEditActions || showDelete;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: subtask.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.8 : 1,
  };

  const sc = STATUS_CONFIG[subtask.status] || { label: subtask.status.replace(/_/g, ' ').toUpperCase(), bg: 'rgba(148,163,184,0.15)', color: '#64748b' };
  const pc = PRIORITY_CONFIG[subtask.priority] || { label: subtask.priority.toUpperCase(), color: '#64748b' };
  const iconColor = ICON_COLORS[index % ICON_COLORS.length];

  const isRescheduled = !!(((subtask as any).reschedule_count && (subtask as any).reschedule_count > 0)
    || ((subtask as any).original_due_date && (subtask as any).original_due_date !== subtask.due_date));
  const displayDate = subtask.due_date
    ? formatDate(subtask.due_date)
    : (subtask.project_planned_end_date ? formatDate(subtask.project_planned_end_date) : 'N/A');
  const dueTooltip = isRescheduled && (subtask as any).original_due_date
    ? `Rescheduled (Initial Due Date: ${formatDate((subtask as any).original_due_date)})`
    : (subtask.due_date ? formatDate(subtask.due_date) : '');
  const projectName = subtask.project_name || '—';
  const assigneeName = subtask.assignee_name || 'Unassigned';

  const fieldLabelStyle: React.CSSProperties = {
    fontSize: 11,
    color: 'var(--text-secondary)',
    marginBottom: 6,
    lineHeight: 1.2,
    whiteSpace: 'nowrap',
  };
  const fieldValueStyle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--text-primary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    lineHeight: 1.3,
    minHeight: 18,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <div
        className="project-tile"
        onClick={() => setViewSubtask(subtask)}
        style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '16px 20px', gap: 14, minHeight: 196 }}
      >
        {/* Header: title + actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div style={{ display: 'flex', gap: 12, minWidth: 0, flex: 1, alignItems: 'center' }}>
            <div style={{ width: 40, height: 40, borderRadius: 8, background: iconColor + '15', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Square size={20} style={{ color: iconColor }} />
            </div>
            <div style={{ minWidth: 0, overflow: 'hidden' }}>
              <div
                style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                title={subtask.title}
              >
                {subtask.title}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexShrink: 0 }}>
            <div {...attributes} {...listeners} onClick={e => e.stopPropagation()} style={{ color: 'var(--text-secondary)', cursor: 'grab', padding: 4 }} title="Drag to reorder">
              <GripHorizontal size={16} />
            </div>
            {showMenu && (
            <div style={{ position: 'relative' }}>
              <div onClick={e => { e.stopPropagation(); setOpenDropdownId(openDropdownId === subtask.id ? null : subtask.id); }} style={{ color: 'var(--text-secondary)', cursor: 'pointer', padding: 4 }}>
                <MoreHorizontal size={18} />
              </div>
              {openDropdownId === subtask.id && (
                <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: 4, zIndex: 10 }} onClick={e => e.stopPropagation()}>
                  {showEditActions && subtask.status !== 'archived' && (
                    <>
                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setEditSubtask(subtask); }}>
                        <Edit2 size={14} /> Edit Action
                      </button>
                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setProgressSubtask(subtask); }}>
                        <ListChecks size={14} /> Update Progress
                      </button>
                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setArchiveSubtask({ id: subtask.id, title: subtask.title, isArchived: false }); }}>
                        <Archive size={14} /> Archive
                      </button>
                    </>
                  )}
                  {showEditActions && subtask.status === 'archived' && (
                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setArchiveSubtask({ id: subtask.id, title: subtask.title, isArchived: true }); }}>
                      <CheckCircle size={14} /> Reactivate
                    </button>
                  )}
                  {showDelete && (
                    <button className="dropdown-item danger" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setDeleteSubtaskId(subtask.id); }}>
                      <Trash2 size={14} /> Delete
                    </button>
                  )}
                </div>
              )}
            </div>
            )}
          </div>
        </div>

        {/* Meta row: Due Date | Assignee | Project (replaces Action Code) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, alignItems: 'start' }}>
          <div style={{ minWidth: 0, overflow: 'hidden' }}>
            <div style={fieldLabelStyle}>Due Date</div>
            <div
              style={{
                ...fieldValueStyle,
                fontWeight: isRescheduled ? 600 : 500,
                color: isRescheduled ? '#B45309' : 'var(--text-primary)',
              }}
              title={dueTooltip}
            >
              {displayDate}
            </div>
          </div>
          <div style={{ minWidth: 0, overflow: 'hidden' }}>
            <div style={fieldLabelStyle}>Assignee</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, minHeight: 18 }}>
              {subtask.assignee_initials ? (
                <div style={{ width: 16, height: 16, borderRadius: '50%', background: '#F1F5F9', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, flexShrink: 0 }}>
                  {subtask.assignee_initials}
                </div>
              ) : null}
              <div style={{ ...fieldValueStyle, flex: 1 }} title={assigneeName}>
                {assigneeName}
              </div>
            </div>
          </div>
          <div style={{ minWidth: 0, overflow: 'hidden' }}>
            <div style={fieldLabelStyle}>Project</div>
            <div style={fieldValueStyle} title={projectName}>
              {projectName}
            </div>
          </div>
        </div>

        {/* Footer row: Priority | Status | Progress */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginTop: 'auto', alignItems: 'start' }}>
          <div style={{ minWidth: 0 }}>
            <div style={fieldLabelStyle}>Priority</div>
            <div style={{ ...fieldValueStyle, fontWeight: 600, color: pc.color }}>{pc.label}</div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={fieldLabelStyle}>Status</div>
            <div style={{ minHeight: 18 }}>
              <span style={{ padding: '3px 8px', borderRadius: 12, fontSize: 11, fontWeight: 600, background: sc.bg, color: sc.color, whiteSpace: 'nowrap' }}>
                {sc.label}
              </span>
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={fieldLabelStyle}>Progress</div>
            <div style={{ ...fieldValueStyle, fontWeight: 600, marginBottom: 4 }}>{subtask.completion_percentage}%</div>
            <div style={{ width: '100%', height: 4, background: 'var(--border-color)', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${subtask.completion_percentage}%`, background: 'var(--primary-color)', borderRadius: 2, transition: 'width 0.3s ease' }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const SubtasksPage: React.FC = () => {
  const { projectLabel, company } = useTenant();
  const { user, activeBranchId } = useAuth();
  const { canEditSubtask, canDeleteSubtask } = usePermission();
  const { formatDate } = useOrgFormatters();
  const [activeTab, setActiveTab] = usePersistentState<'my' | 'team'>('subtasks:tab', 'my');
  const [search, setSearch] = usePersistentState('subtasks:search', '');
  const [statusFilter, setStatusFilter] = usePersistentState('subtasks:status', 'active');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [progressSubtask, setProgressSubtask] = useState<Action | null>(null);
  const [deleteSubtaskId, setDeleteSubtaskId] = useState<string | null>(null);
  const [archiveSubtask, setArchiveSubtask] = useState<{ id: string; title: string; isArchived: boolean } | null>(null);

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlFilter = searchParams.get('filter'); // dashboard deep-links: overdue | due_today
  const handledSubtaskIdRef = React.useRef<string | null>(null);

  const enableColumnReordering = company?.preferences?.project_defaults?.enable_column_reordering || false;
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.subtasks, []);
  const { columns: preferredColumns, visibleColumns, saveColumns } = useUserTableColumns('subtasks', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'subtasks',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;

  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = preferredColumns.findIndex((i) => i.id === active.id);
    const newIndex = preferredColumns.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const newOrder = arrayMove(preferredColumns, oldIndex, newIndex);
    saveColumns(newOrder).catch(() => toast.error('Failed to save column order'));
  };

  const [viewMode, setViewMode] = useViewMode('subtasksPage', 'tile');
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  
  const defaultFilters = {
    subtaskCode: '',
    subtaskCodes: [] as string[],
    subtaskName: '',
    subtaskNames: [] as string[],
    assignee: '',
    assignees: [] as string[],
    priorities: [] as string[],
    statuses: [] as string[],
    dateRange: { start: '', end: '' },
    progressRanges: [] as string[],
    sortBy: { field: 'created_at', order: 'desc' }
  };
  const [advancedFilters, setAdvancedFilters] = usePersistentState('subtasks:advanced', defaultFilters);
  const activeFilterCount = countActiveFilters(advancedFilters, defaultFilters);
  
  const [page, setPage] = usePersistentState('subtasks:page', 1);
  const [customOrder, setCustomOrder] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('subtask_custom_order');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const currentIds = sortedSubtasks.map(t => t.id);
      const oldIndex = currentIds.indexOf(active.id as string);
      const newIndex = currentIds.indexOf(over.id as string);
      const newOrder = arrayMove(currentIds, oldIndex, newIndex);
      setCustomOrder(newOrder);
      localStorage.setItem('subtask_custom_order', JSON.stringify(newOrder));
    }
  };


  useUpdateEffect(() => setPage(1), [search, statusFilter, activeTab, urlFilter]);

  React.useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const clearUrlFilter = () => {
    if (!urlFilter) return;
    const params = new URLSearchParams(searchParams);
    params.delete('filter');
    setSearchParams(params, { replace: true });
  };

  const buildQuery = () => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    
    if (statusFilter !== 'all') {
      if (statusFilter === 'active') {
        params.set('include_archived', 'false');
      } else {
        params.set('status', statusFilter);
      }
    } else {
      params.set('include_archived', 'true');
    }

    const subtaskCodes = Array.isArray(advancedFilters.subtaskCodes) && advancedFilters.subtaskCodes.length
      ? advancedFilters.subtaskCodes
      : (advancedFilters.subtaskCode ? [advancedFilters.subtaskCode] : []);
    if (subtaskCodes.length) params.set('subtask_code', subtaskCodes.join(','));

    const subtaskNames = Array.isArray(advancedFilters.subtaskNames) && advancedFilters.subtaskNames.length
      ? advancedFilters.subtaskNames
      : (advancedFilters.subtaskName ? [advancedFilters.subtaskName] : []);
    if (subtaskNames.length) params.set('name', subtaskNames.join(','));

    // Dashboard overdue / due-today KPIs are company-wide — do not narrow to My/Team tabs.
    const isDashboardDateDeepLink = urlFilter === 'overdue' || urlFilter === 'due_today';
    const assigneeIds = Array.isArray(advancedFilters.assignees) && advancedFilters.assignees.length
      ? advancedFilters.assignees
      : (advancedFilters.assignee ? [advancedFilters.assignee] : []);
    if (assigneeIds.length) {
      params.set('assignee', assigneeIds.join(','));
    } else if (!isDashboardDateDeepLink && user?.id) {
      // Tab scope: My = assignee=me; Team = exclude_assignee=me.
      if (activeTab === 'my') {
        params.set('assignee', user.id.toString());
      } else {
        params.set('exclude_assignee', user.id.toString());
      }
    }

    if (advancedFilters.priorities.length > 0) params.set('priority', advancedFilters.priorities.join(','));
    
    // Status can be overridden by the Advanced Filter if the quick-filter is set to "all"
    if (statusFilter === 'all' && advancedFilters.statuses.length > 0) {
      params.set('status', advancedFilters.statuses.join(','));
    }

    // Prefer explicit dashboard date deep-links over advanced date range.
    if (urlFilter === 'overdue' || urlFilter === 'due_today') {
      params.set('date_filter', urlFilter === 'due_today' ? 'today' : 'overdue');
      params.delete('due_date_after');
      params.delete('due_date_before');
    } else {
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

    params.set('page', page.toString());
    params.set('page_size', '15');
    return params.toString();
  };

  const { data: subtasksData, isLoading, isError, refetch, error: subtasksError } = useQuery<{ results: Action[], count: number }>({
    queryKey: ['subtasks', activeTab, user?.id, search, statusFilter, page, advancedFilters, urlFilter, activeBranchId],
    queryFn: async () => {
      try {
        const res = await api.get(`/tasks/v1/subtasks-list/?${buildQuery()}`);
        return normalizeListResponse<Action>(res.data);
      } catch (err) {
        if (isSoftListFailure(err)) {
          clearStaleBranchSelection(err);
          return emptyListPage<Action>();
        }
        throw err;
      }
    },
    enabled: !!user?.id,
  });

  const rawSubtasks = subtasksData?.results || (Array.isArray(subtasksData) ? subtasksData : []);
  
  React.useEffect(() => {
    const subtaskId = searchParams.get('subtaskId');
    if (!subtaskId) {
      handledSubtaskIdRef.current = null;
    }
    if (subtaskId && handledSubtaskIdRef.current !== subtaskId && !isLoading) {
      const action = rawSubtasks.find((t: any) => t.id === subtaskId || t.id.toString() === subtaskId);
      if (action) {
        navigate(`/subtasks/view/${action.id}`);
        handledSubtaskIdRef.current = subtaskId;
      } else {
        api.get(`/tasks/v1/subtasks-retrieve-update-destroy/${subtaskId}/`)
          .then(res => {
            const data = res.data?.data || res.data;
            if (data?.id) navigate(`/subtasks/view/${data.id}`);
            handledSubtaskIdRef.current = subtaskId;
          })
          .catch(err => {
            console.error("Failed to load action details", err);
            handledSubtaskIdRef.current = subtaskId;
          });
      }
    }
  }, [searchParams, rawSubtasks, isLoading, navigate]);

  const {
    filteredData: subtasks,
    filters,
    clearFilters: clearColumnFilters,
    updateFilter,
    handleSort,
    getUniqueValues,
    isFilterModeActive,
    toggleFilterMode
  } = useExcelFilters(rawSubtasks);

  const filteredSubtasks = [...subtasks];
  const sortedSubtasks = React.useMemo(() => {
    return [...filteredSubtasks].sort((a, b) => {
      const indexA = customOrder.indexOf(a.id);
      const indexB = customOrder.indexOf(b.id);
      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return -1;
      if (indexB === -1) return 1;
      return indexA - indexB;
    });
  }, [filteredSubtasks, customOrder]);

  const totalItems = subtasksData?.count || 0;

  const handleDelete = async () => {
    if (deleteSubtaskId) {
      try {
        await api.delete(`/tasks/v1/subtasks-retrieve-update-destroy/${deleteSubtaskId}/`);
        refetch();
        setDeleteSubtaskId(null);
      } catch (e) {
        console.error(e);
        alert('Failed to delete action.');
      }
    }
  };

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-start', paddingBottom: 0 }}>
        <div style={{ display: 'flex', width: '100%', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <h1 className="page-title">Actions</h1>
            <p className="page-subtitle">Manage granular deliverables and action items for your tasks.</p>
          </div>
          <PermissionGate permission="canCreateSubtask">
            <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>+ New Action</button>
          </PermissionGate>
        </div>
        <div style={{ display: 'flex', gap: 12, borderBottom: '1px solid var(--border-color)', width: '100%' }}>
          <button
            className={`tab-btn ${activeTab === 'my' ? 'active' : ''}`}
            onClick={() => setActiveTab('my')}
            style={{
              padding: '8px 16px', background: 'none', border: 'none', fontSize: 14, fontWeight: 600,
              color: activeTab === 'my' ? 'var(--primary-color)' : 'var(--text-secondary)',
              borderBottom: activeTab === 'my' ? '2px solid var(--primary-color)' : '2px solid transparent',
              cursor: 'pointer', marginBottom: -1,
            }}
          >
            My Actions
          </button>
          <button
            className={`tab-btn ${activeTab === 'team' ? 'active' : ''}`}
            onClick={() => setActiveTab('team')}
            style={{
              padding: '8px 16px', background: 'none', border: 'none', fontSize: 14, fontWeight: 600,
              color: activeTab === 'team' ? 'var(--primary-color)' : 'var(--text-secondary)',
              borderBottom: activeTab === 'team' ? '2px solid var(--primary-color)' : '2px solid transparent',
              cursor: 'pointer', marginBottom: -1,
            }}
          >
            Assigned/Team Actions
          </button>
        </div>
      </div>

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
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="active">Active</option>
            <option value="all">All Statuses</option>
            <option value="created">Created</option>
            <option value="in_progress">In Progress</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>
      <ActiveFiltersBar
        active={!!search || statusFilter !== 'active' || activeFilterCount > 0 || Object.keys(filters).length > 0 || !!urlFilter}
        resultCount={isLoading ? null : totalItems}
        onClear={() => {
          setSearch('');
          setStatusFilter('active');
          setAdvancedFilters(defaultFilters);
          clearColumnFilters();
          setPage(1);
          clearUrlFilter();
        }}
      />

      <div>
        {isLoading ? (
          <div style={{ padding: 40, textAlign: 'center' }}>Loading actions...</div>
        ) : isError && !subtasksData ? (
          <div className="empty-state" style={{ padding: 40 }}>
            <h3 className="empty-state-title">No Action Found</h3>
            <p className="empty-state-desc">
              {(subtasksError as any)?.message?.includes('Network')
                ? 'Unable to reach the server. Check your connection and try again.'
                : 'Something went wrong fetching the action list.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={() => refetch()} style={{ marginTop: 12 }}>
              Retry
            </button>
          </div>
        ) : filteredSubtasks.length === 0 ? (
          <div className="empty-state" style={{ padding: 40 }}>
            <h3 className="empty-state-title">No Action Found</h3>
            <p className="empty-state-desc">
              {search || statusFilter !== 'active' || urlFilter
                ? 'No actions match the current filters.'
                : 'There are no actions yet.'}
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
                <SortableContext items={columns.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
                  <thead>
                    <tr>
                      {columns.map((col) => {
                        if (col.id === 'progress' || col.id === 'actions') {
                          return (
                            <SortableTableHeader key={col.id} id={col.id} enabled={enableColumnReordering} width={(colStyle(col.id).width as number)} onResizeStart={startResize}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: col.id === 'actions' ? 'center' : 'flex-start' }}>
                                <span style={{ textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.05em' }}>{col.label}</span>
                              </div>
                            </SortableTableHeader>
                          );
                        }
                        return (
                          <SortableTableHeader key={col.id} id={col.id} enabled={enableColumnReordering} width={(colStyle(col.id).width as number)} onResizeStart={startResize}>
                            <ExcelFilterHeader
                              label={col.label}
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
                {filteredSubtasks.map((subtask: Action) => (
                  <tr key={subtask.id} className="hover-row" style={{ cursor: 'pointer' }} onClick={() => navigate(`/subtasks/view/${subtask.id}`)}>
                    {columns.map((col) => {
                      switch (col.id) {
                        case 'subtask_code':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>{subtask.subtask_code || '—'}</span>
                            </td>
                          );
                        case 'title':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                              <span style={{ fontWeight: 500 }}>
                                <TruncatedText text={subtask.title} maxLength={25} />
                              </span>
                            </td>
                          );
                        case 'project_name':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', overflow: 'hidden' }} title={subtask.project_name || ''}>
                              <TruncatedText text={subtask.project_name || '—'} maxLength={22} />
                            </td>
                          );
                        case 'task_title':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', overflow: 'hidden' }} title={subtask.task_title || ''}>
                              <TruncatedText text={subtask.task_title || '—'} maxLength={24} />
                            </td>
                          );
                        case 'assignee_name':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {subtask.assignee_initials && (
                                  <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#F1F5F9', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, flexShrink: 0 }}>
                                    {subtask.assignee_initials}
                                  </div>
                                )}
                                <span style={{ fontSize: 13, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {subtask.assignee_name || 'Unassigned'}
                                </span>
                              </div>
                            </td>
                          );
                        case 'priority':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              <span style={{
                                fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 12,
                                background: subtask.priority === 'high' || subtask.priority === 'critical' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                                color: subtask.priority === 'high' || subtask.priority === 'critical' ? '#EF4444' : '#F59E0B',
                              }}>
                                {subtask.priority.toUpperCase()}
                              </span>
                            </td>
                          );
                        case 'due_date': {
                          const isRescheduled = (((subtask as any).reschedule_count && (subtask as any).reschedule_count > 0) || ((subtask as any).original_due_date && (subtask as any).original_due_date !== subtask.due_date));
                          const displayDueDate = subtask.due_date
                            ? formatDate(subtask.due_date)
                            : (subtask.project_planned_end_date ? formatDate(subtask.project_planned_end_date) : 'N/A');
                          const tooltipText = isRescheduled && (subtask as any).original_due_date
                            ? `Rescheduled (Initial Due Date: ${formatDate((subtask as any).original_due_date)})`
                            : '';
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              {isRescheduled ? (
                                <span
                                  title={tooltipText}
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
                                  {displayDueDate}
                                </span>
                              ) : (
                                <span>{displayDueDate}</span>
                              )}
                            </td>
                          );
                        }
                        case 'status':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                                {subtask.status.replace(/_/g, ' ').toUpperCase()}
                              </span>
                            </td>
                          );
                        case 'progress':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ width: 80, height: 6, background: 'var(--border-color)', borderRadius: 3, overflow: 'hidden' }}>
                                  <div style={{ height: '100%', width: `${subtask.completion_percentage}%`, background: 'var(--primary-color)', borderRadius: 3 }} />
                                </div>
                                <span style={{ fontSize: 12, color: 'var(--text-secondary)', minWidth: 32 }}>{subtask.completion_percentage}%</span>
                              </div>
                            </td>
                          );
                        case 'actions': {
                          const rowCanModify = canModifySubtask(user, null, null, null, subtask);
                          const rowCanEdit = rowCanModify && canEditSubtask;
                          const rowCanDelete = rowCanModify && canDeleteSubtask;
                          const showRowMenu = rowCanEdit || rowCanDelete;
                          return (
                            <td key={col.id} onClick={e => e.stopPropagation()} style={{ ...colStyle(col.id), textAlign: 'center', position: 'relative', overflow: 'visible' }}>
                              <div style={{ display: 'flex', justifyContent: 'center' }}>
                                {showRowMenu ? (
                                <>
                                <button
                                  className="icon-btn"
                                  onClick={() => setOpenDropdownId(openDropdownId === subtask.id ? null : subtask.id)}
                                  title="Actions"
                                >
                                  <MoreHorizontal size={16} />
                                </button>
                                {openDropdownId === subtask.id && (
                                  <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 101, minWidth: 160, textAlign: 'left' }} onClick={e => e.stopPropagation()}>
                                    {rowCanEdit && subtask.status !== 'archived' && (
                                      <>
                                        <button className="dropdown-item" onClick={(e) => { e.stopPropagation(); setOpenDropdownId(null); navigate(`/subtasks/view/${subtask.id}`); }}>
                                          <Edit2 size={14} /> Edit
                                        </button>
                                        <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); setProgressSubtask(subtask); }}>
                                          <ListChecks size={14} /> Update Progress
                                        </button>
                                        <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); setArchiveSubtask({ id: subtask.id, title: subtask.title, isArchived: false }); }}>
                                          <Archive size={14} /> Archive
                                        </button>
                                      </>
                                    )}
                                    {rowCanEdit && subtask.status === 'archived' && (
                                      <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); setArchiveSubtask({ id: subtask.id, title: subtask.title, isArchived: true }); }}>
                                        <CheckCircle size={14} /> Reactivate
                                      </button>
                                    )}
                                    {rowCanDelete && (
                                      <button className="dropdown-item danger" onClick={() => { setOpenDropdownId(null); setDeleteSubtaskId(subtask.id); }}>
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
                          const raw = (subtask as any)[col.id]
                            ?? (subtask as any).custom_fields?.[col.id];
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
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={sortedSubtasks.map((t: any) => t.id)} strategy={rectSortingStrategy}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px', paddingBottom: '20px' }}>
                {sortedSubtasks.map((subtask: Action, index: number) => (
                  <SortableSubtaskTile
                    key={subtask.id}
                    subtask={subtask}
                    index={index}
                    openDropdownId={openDropdownId}
                    setOpenDropdownId={setOpenDropdownId}
                    setEditSubtask={(st: any) => navigate(`/subtasks/view/${st.id}`)}
                    setDeleteSubtaskId={setDeleteSubtaskId}
                    setArchiveSubtask={setArchiveSubtask}
                    setProgressSubtask={setProgressSubtask}
                    setViewSubtask={(st: any) => navigate(`/subtasks/view/${st.id}`)}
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

      <SubtaskModal 
        isOpen={isModalOpen} 
        onClose={() => { 
          setIsModalOpen(false); 
          if (searchParams.has('subtaskId')) {
            const newParams = new URLSearchParams(searchParams);
            newParams.delete('subtaskId');
            setSearchParams(newParams, { replace: true });
          }
        }} 
        onSuccess={() => { setPage(1); refetch(); }}
      />

      <SubtaskProgressModal
        isOpen={!!progressSubtask}
        onClose={() => setProgressSubtask(null)}
        onSuccess={() => refetch()}
        subtask={progressSubtask}
      />

      <ConfirmDialog
        isOpen={!!deleteSubtaskId}
        title="Delete Action"
        message="Are you sure you want to delete this action? This action cannot be undone."
        confirmText="Delete"
        isDestructive={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteSubtaskId(null)}
      />

      <ConfirmDialog
        isOpen={!!archiveSubtask}
        title={archiveSubtask?.isArchived ? 'Reactivate Action' : 'Archive Action'}
        message={
          archiveSubtask?.isArchived
            ? `Are you sure you want to reactivate "${archiveSubtask?.title}"? It will be moved back to the active list.`
            : `Are you sure you want to archive "${archiveSubtask?.title}"? You can view it later by selecting the Archived status.`
        }
        confirmText={archiveSubtask?.isArchived ? 'Reactivate' : 'Archive'}
        isDestructive={!archiveSubtask?.isArchived}
        onConfirm={async () => {
          if (!archiveSubtask) return;
          try {
            const endpoint = archiveSubtask.isArchived ? 'reactivate' : 'archive';
            await api.post(`/tasks/v1/subtask-${endpoint}/${archiveSubtask.id}/`);
            toast.success(`Action ${archiveSubtask.isArchived ? 'reactivated' : 'archived'} successfully`);
            refetch();
          } catch (err: any) {
            toast.error(err.response?.data?.detail || `Failed to ${archiveSubtask.isArchived ? 'reactivate' : 'archive'} action`);
          } finally {
            setArchiveSubtask(null);
          }
        }}
        onCancel={() => setArchiveSubtask(null)}
      />

      <SubtaskFilterPanel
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
    </div>
  );
};

export default SubtasksPage;
