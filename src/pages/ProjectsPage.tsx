import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useViewMode } from '../hooks/useViewMode';
import { usePersistentState, useUpdateEffect } from '../hooks/usePersistentState';
import { useTenant } from '../contexts/TenantContext';
import { useAuth } from '../contexts/AuthContext';
import { ProjectModal } from '../components/ProjectModal';
import { Search, Filter, Plus, RotateCcw, Edit, Trash2, MoreHorizontal, Eye, LayoutGrid, List, FileText, Laptop, User, UserCircle, GripHorizontal, CheckCircle, Upload, UploadCloud, Hash, FolderKanban, Building2, Flag, CircleDot, Activity } from 'lucide-react';
import { Pagination } from '../components/ui/Pagination';
import BulkImportModal from '../components/BulkImportModal';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TruncatedText } from '../components/common/TruncatedText';
import { useExcelFilters } from '../hooks/useExcelFilters';
import { ExcelFilterHeader } from '../components/common/ExcelFilterHeader';
import { SortableTableHeader } from '../components/common/SortableTableHeader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import PermissionGate from '../lib/permissions/PermissionGate';
import toast from 'react-hot-toast';
import { ArchiveIcon } from '../components/icons/ArchiveIcon';
import { ProjectFilterPanel } from '../components/ProjectFilterPanel';
import { ActiveFiltersBar, FilterCountBadge, countActiveFilters } from '../components/filters/filterHelpers';
import { useUserTableColumns } from '../hooks/useUserTableColumns';
import { useResizableTableColumns } from '../hooks/useResizableTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../lib/tableColumns';

interface Project {
  id: string;
  name: string;
  code: string;
  client_name: string;
  priority: string;
  status: string;
  completion_percentage: string | number;
  owner_name: string;
  product_type_name: string;
  planned_start_date: string;
  planned_end_date: string;
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  draft:       { label: 'Draft',       bg: 'rgba(148,163,184,0.15)', color: '#64748b' },
  planning:    { label: 'Planning',    bg: 'rgba(245,158,11,0.12)',  color: '#f59e0b' },
  active:      { label: 'Active',      bg: 'rgba(59,130,246,0.12)',  color: '#3b82f6' },
  in_progress: { label: 'In Progress', bg: 'rgba(139,92,246,0.12)',  color: '#8b5cf6' },
  on_hold:     { label: 'On Hold',     bg: 'rgba(107,114,128,0.12)', color: '#6b7280' },
  completed:   { label: 'Completed',   bg: 'rgba(16,185,129,0.12)',  color: '#10b981' },
  archived:    { label: 'Archived',    bg: 'rgba(107,114,128,0.12)', color: '#6b7280' },
  cancelled:   { label: 'Cancelled',   bg: 'rgba(239,68,68,0.12)',   color: '#ef4444' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  low:      { label: 'Low',      color: '#10b981' },
  medium:   { label: 'Medium',   color: '#3b82f6' },
  high:     { label: 'High',     color: '#f97316' },
  critical: { label: 'Critical', color: '#ef4444' },
};


const ICON_COLORS = ['#10b981', '#f97316', '#8b5cf6', '#3b82f6', '#ef4444'];

/** Column header icons — same dark-green capsule header pattern as Execution Board */
const PROJECT_HEADER_ICONS: Record<string, React.ReactNode> = {
  code: <Hash size={14} strokeWidth={2.25} />,
  name: <FolderKanban size={14} strokeWidth={2.25} />,
  product_type_name: <Laptop size={14} strokeWidth={2.25} />,
  owner_name: <User size={14} strokeWidth={2.25} />,
  client_name: <Building2 size={14} strokeWidth={2.25} />,
  priority: <Flag size={14} strokeWidth={2.25} />,
  status: <CircleDot size={14} strokeWidth={2.25} />,
  progress: <Activity size={14} strokeWidth={2.25} />,
};

function projectHeaderLabel(col: { id: string; label: string }) {
  const icon = PROJECT_HEADER_ICONS[col.id];
  return (
    <span className="tile-th-label">
      {icon}
      {col.label}
    </span>
  );
}

function SortableProjectTile({ project, index, openDropdownId, setOpenDropdownId, navigate, setEditProjectId, handleArchiveClick, setDeleteProjectId }: any) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: project.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.8 : 1,
  };

  const sc = STATUS_CONFIG[project.status] || { label: project.status, bg: 'rgba(148,163,184,0.15)', color: '#64748b' };
  const pc = PRIORITY_CONFIG[project.priority] || { label: project.priority, color: '#64748b' };
  const iconColor = ICON_COLORS[index % ICON_COLORS.length];

  return (
    <div ref={setNodeRef} style={style}>
      <div className="project-tile" onClick={() => navigate(`/projects/${project.id}`)}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
          <div style={{ display: 'flex', gap: '12px', maxWidth: '85%' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: iconColor + '15', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <FileText size={20} style={{ color: iconColor }} />
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontFamily: 'monospace', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>{project.code}</div>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '15px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.name}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div {...attributes} {...listeners} onClick={e => e.stopPropagation()} style={{ color: 'var(--text-secondary)', cursor: 'grab', padding: '4px' }} title="Drag to reorder">
              <GripHorizontal size={16} />
            </div>
            <div style={{ position: 'relative' }}>
              <div onClick={e => { e.stopPropagation(); setOpenDropdownId(openDropdownId === project.id ? null : project.id); }} style={{ color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px', flexShrink: 0 }}>
                <MoreHorizontal size={18} />
              </div>
              {openDropdownId === project.id && (
                <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 10 }} onClick={e => e.stopPropagation()}>
                  {project.status !== 'archived' && (
                    <PermissionGate permission="canEditProject">
                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setEditProjectId(project.id); }}>
                        <Edit size={14} /> Edit
                      </button>
                    </PermissionGate>
                  )}
                  <PermissionGate permission="canEditProject">
                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleArchiveClick(project.id, project.status !== 'archived'); }}>
                      {project.status === 'archived' ? <CheckCircle size={14} /> : <ArchiveIcon size={14} />} {project.status === 'archived' ? 'Reactivate' : 'Archive'}
                    </button>
                  </PermissionGate>
                  <PermissionGate permission="canDeleteProject">
                    <button className="dropdown-item danger" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setDeleteProjectId(project.id); }}>
                      <Trash2 size={14} /> Delete
                    </button>
                  </PermissionGate>
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginBottom: '12px' }}>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '6px' }}>
              <Laptop size={12} /> Type
            </div>
            <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={project.product_type_name}>{project.product_type_name || '—'}</div>
          </div>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '6px' }}>
              <User size={12} /> Owner
            </div>
            <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={project.owner_name}>{project.owner_name || '—'}</div>
          </div>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '6px' }}>
              <UserCircle size={12} /> Client
            </div>
            <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={project.client_name}>{project.client_name || '—'}</div>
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
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>{project.completion_percentage}%</div>
              <div style={{ width: '100%', height: '4px', background: 'var(--border-color)', borderRadius: '2px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${project.completion_percentage}%`, background: 'var(--primary-color)', borderRadius: '2px', transition: 'width 0.3s ease' }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


const ProjectsPage: React.FC = () => {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const { company } = useTenant();
  const { user } = useAuth();
  const projectsLabel = 'Projects';
  const projectLabel = projectsLabel;

  const enableColumnReordering = company?.preferences?.project_defaults?.enable_column_reordering || false;

  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.projects, []);
  const { columns: preferredColumns, visibleColumns, saveColumns } = useUserTableColumns('projects', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'projects',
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

  

  const [search, setSearch] = usePersistentState('projects:search', '');
  const [statusFilter, setStatusFilter] = usePersistentState('projects:status', '');
  const [showArchived, setShowArchived] = usePersistentState('projects:archived', false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [editProjectId, setEditProjectId] = useState<string | null>(null);
  const [archiveProject, setArchiveProject] = useState<{ id: string; isActive: boolean } | null>(null);
  const [deleteProjectId, setDeleteProjectId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useViewMode('projectsPage', 'tile');
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const filterParam = new URLSearchParams(location.search).get('filter');
  const [isAdvancedFilterOpen, setIsAdvancedFilterOpen] = useState(false);
  const defaultAdvancedFilters = {
    projectCode: '',
    projectCodes: [] as string[],
    projectName: '',
    projectNames: [] as string[],
    productType: '',
    productTypes: [] as string[],
    owner: '',
    owners: [] as string[],
    clientName: '',
    clientNames: [] as string[],
    priorities: [] as string[],
    statuses: [] as string[],
    progressRanges: [] as string[],
    sortBy: { field: 'created_at', order: 'desc' }
  };
  const [advancedFilters, setAdvancedFilters] = usePersistentState('projects:advanced', defaultAdvancedFilters);

  const activeFilterCount = countActiveFilters(advancedFilters, defaultAdvancedFilters);
  const hasActiveAdvancedFilters =
    activeFilterCount > 0 ||
    advancedFilters.sortBy.field !== 'created_at' ||
    advancedFilters.sortBy.order !== 'desc';

  const [page, setPage] = usePersistentState('projects:page', 1);

  useUpdateEffect(() => setPage(1), [search, statusFilter, showArchived, filterParam, advancedFilters]);

  const [customOrder, setCustomOrder] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('project_custom_order');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  

  useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const handleArchiveClick = (id: string, isActive: boolean) => {
    setArchiveProject({ id, isActive });
  };

  const handleArchive = async () => {
    if (archiveProject) {
      try {
        if (archiveProject.isActive) {
          await api.post(`/projects/v1/project-archive/${archiveProject.id}/`);
          toast.success(`${projectLabel} archived successfully`);
        } else {
          await api.post(`/projects/v1/project-reopen/${archiveProject.id}/`);
          toast.success(`${projectLabel} reactivated successfully`);
        }
        queryClient.invalidateQueries({ queryKey: ['projects'] });
      } catch (err: any) {
        toast.error(err.response?.data?.detail || `Failed to ${archiveProject.isActive ? 'archive' : 'reactivate'} project`);
      } finally {
        setArchiveProject(null);
      }
    }
  };

  const handleDelete = async () => {
    if (deleteProjectId) {
      try {
        await api.delete(`/projects/v1/projects-retrieve-update-destroy/${deleteProjectId}/`);
        toast.success(`${projectLabel} deleted successfully`);
        queryClient.invalidateQueries({ queryKey: ['projects'] });
      } catch (err: any) {
        toast.error(err.response?.data?.detail || 'Failed to delete project');
      } finally {
        setDeleteProjectId(null);
      }
    }
  };

  const buildQuery = () => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
    if (showArchived || statusFilter === 'all') params.set('include_archived', 'true');
    if (!statusFilter && !showArchived && advancedFilters.statuses.length === 0) params.set('active_only', 'true');
    if (filterParam === 'at_risk') params.set('is_at_risk', 'true');
    params.set('page', page.toString());
    params.set('page_size', '15');
    
    // Apply advanced filters (arrays preferred; legacy single strings still work)
    const codes = Array.isArray(advancedFilters.projectCodes) && advancedFilters.projectCodes.length
      ? advancedFilters.projectCodes
      : (advancedFilters.projectCode ? [advancedFilters.projectCode] : []);
    if (codes.length) params.set('code', codes.join(','));

    const names = Array.isArray(advancedFilters.projectNames) && advancedFilters.projectNames.length
      ? advancedFilters.projectNames
      : (advancedFilters.projectName ? [advancedFilters.projectName] : []);
    if (names.length) params.set('name', names.join(','));

    const productTypes = Array.isArray(advancedFilters.productTypes) && advancedFilters.productTypes.length
      ? advancedFilters.productTypes
      : (advancedFilters.productType ? [advancedFilters.productType] : []);
    if (productTypes.length) params.set('product_type', productTypes.join(','));

    const owners = Array.isArray(advancedFilters.owners) && advancedFilters.owners.length
      ? advancedFilters.owners
      : (advancedFilters.owner ? [advancedFilters.owner] : []);
    if (owners.length) params.set('owner', owners.join(','));

    const clients = Array.isArray(advancedFilters.clientNames) && advancedFilters.clientNames.length
      ? advancedFilters.clientNames
      : (advancedFilters.clientName ? [advancedFilters.clientName] : []);
    if (clients.length) params.set('client_name', clients.join(','));
    if (advancedFilters.priorities.length > 0) params.set('priority', advancedFilters.priorities.join(','));
    if (advancedFilters.statuses.length > 0) params.set('status', advancedFilters.statuses.join(','));
    if (advancedFilters.progressRanges.length > 0) params.set('progress_range', advancedFilters.progressRanges.join(','));
    
    const prefix = advancedFilters.sortBy.order === 'desc' ? '-' : '';
    params.set('ordering', `${prefix}${advancedFilters.sortBy.field}`);

    return params.toString();
  };

  const { data: projectsData, isLoading } = useQuery<any>({
    queryKey: ['projects', search, statusFilter, showArchived, filterParam, page, advancedFilters],
    queryFn: async () => {
      const res = await api.get(`/projects/v1/projects-list/?${buildQuery()}`);
      return res.data;
    },
    keepPreviousData: true,
  } as any);

  const rawProjects: Project[] = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const totalItems = projectsData?.count || 0;
  
  const sortedProjects = React.useMemo(() => {
    return [...rawProjects].sort((a, b) => {
      const indexA = customOrder.indexOf(a.id);
      const indexB = customOrder.indexOf(b.id);
      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return -1;
      if (indexB === -1) return 1;
      return indexA - indexB;
    });
  }, [rawProjects, customOrder]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const currentIds = sortedProjects.map(p => p.id);
      const oldIndex = currentIds.indexOf(active.id as string);
      const newIndex = currentIds.indexOf(over.id as string);
      const newOrder = arrayMove(currentIds, oldIndex, newIndex);
      setCustomOrder(newOrder);
      localStorage.setItem('project_custom_order', JSON.stringify(newOrder));
    }
  };

  const {
    filteredData: projects,
    filters,
    clearFilters: clearColumnFilters,
    updateFilter,
    handleSort,
    getUniqueValues,
    isFilterModeActive,
    toggleFilterMode
  } = useExcelFilters(sortedProjects);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{projectsLabel}</h1>
          <p className="page-subtitle">Manage and track all your projects.</p>
        </div>
        <PermissionGate permission="canCreateProject">
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn btn-secondary" onClick={() => setIsImportModalOpen(true)} id="btn-import-project">
              <UploadCloud size={16} /> Bulk Upload
            </button>
            <button className="btn btn-primary" onClick={() => setIsModalOpen(true)} id="btn-new-project">
              <Plus size={16} /> New {projectLabel}
            </button>
          </div>
        </PermissionGate>
      </div>

      {/* Search & Filter Bar */}
      <div className="list-toolbar" style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 200, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={16} style={{ position: 'absolute', left: 10, color: 'var(--text-secondary)' }} />
          <input
            id="input-project-search"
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
            onClick={() => setIsAdvancedFilterOpen(true)}
            className="icon-btn" 
            style={{ 
              background: hasActiveAdvancedFilters ? 'var(--primary-color-light)' : 'transparent', 
              color: hasActiveAdvancedFilters ? 'var(--primary-color)' : 'var(--text-tertiary)', 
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
            <option value="">Active {projectsLabel}</option>
            <option value="all">All {projectsLabel}</option>
            <option value="active">Active (Status)</option>
            <option value="in_progress">In Progress</option>
            <option value="on_hold">On Hold</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>
      <ActiveFiltersBar
        active={!!search || !!statusFilter || showArchived || !!filterParam || activeFilterCount > 0 || Object.keys(filters).length > 0}
        resultCount={isLoading ? null : totalItems}
        onClear={() => {
          setSearch('');
          setStatusFilter('');
          setShowArchived(false);
          setAdvancedFilters(defaultAdvancedFilters);
          clearColumnFilters();
          setPage(1);
          if (filterParam) {
            const params = new URLSearchParams(location.search);
            params.delete('filter');
            navigate({ search: params.toString() }, { replace: true });
          }
        }}
      />

      {/* Projects Table */}
      <div>
        {isLoading ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading projects…</div>
        ) : projects.length === 0 ? (
          <div className="empty-state" style={{ padding: 60 }}>
            <h3 className="empty-state-title">No {projectsLabel} Found</h3>
            <p className="empty-state-desc">
              {search || statusFilter
                ? `No ${projectsLabel.toLowerCase()} match the current filters.`
                : `There are no ${projectsLabel.toLowerCase()} yet.`}
            </p>

          </div>
        ) : viewMode === 'table' ? (
          <div
            className="table-scroll-x"
            style={{
              width: '100%',
              maxWidth: '100%',
              minWidth: 0,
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
                          if (col.id === 'progress' || col.id === 'actions') {
                            return (
                              <SortableTableHeader
                                key={col.id}
                                id={col.id}
                                enabled={enableColumnReordering}
                                width={(colStyle(col.id).width as number)}
                                onResizeStart={startResize}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: col.id === 'actions' ? 'center' : 'flex-start' }}>
                                  <span style={{ textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.05em' }}>
                                    {projectHeaderLabel(col)}
                                  </span>
                                </div>
                              </SortableTableHeader>
                            );
                          }
                          return (
                            <SortableTableHeader key={col.id} id={col.id} enabled={enableColumnReordering} width={(colStyle(col.id).width as number)} onResizeStart={startResize}>
                              <ExcelFilterHeader 
                                label={projectHeaderLabel(col)} columnKey={col.id} 
                                uniqueValues={getUniqueValues(col.id)} filters={filters} 
                                showFilterIcon={isFilterModeActive}
                                onFilterChange={updateFilter} onSort={handleSort}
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
                  {projects.map((project) => {
                    const sc = STATUS_CONFIG[project.status] || { label: project.status, bg: 'rgba(148,163,184,0.15)', color: '#64748b' };
                    const pc = PRIORITY_CONFIG[project.priority] || { label: project.priority, color: '#64748b' };
                    return (
                      <tr
                        key={project.id}
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/projects/${project.id}`)}
                        className="hover-row"
                      >
                        {columns.map((col: any) => {
                          switch(col.id) {
                            case 'code':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), fontFamily: 'monospace', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {project.code}
                                </td>
                              );
                            case 'name':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'normal', wordBreak: 'break-word', overflow: 'hidden' }}>
                                  {project.name}
                                </td>
                              );
                            case 'product_type_name':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.product_type_name || '-'}</td>
                              );
                            case 'owner_name':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.owner_name || '-'}</td>
                              );
                            case 'client_name':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', whiteSpace: 'normal', wordBreak: 'break-word', overflow: 'hidden' }}>
                                  {project.client_name}
                                </td>
                              );
                            case 'priority':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                                  <span style={{ fontSize: 12, fontWeight: 600, color: pc.color }}>{pc.label}</span>
                                </td>
                              );
                            case 'status':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                                  <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600, background: sc.bg, color: sc.color, whiteSpace: 'nowrap' }}>
                                    {sc.label}
                                  </span>
                                </td>
                              );
                            case 'progress':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: 60 }}>
                                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{project.completion_percentage}%</span>
                                    </div>
                                    <div style={{ width: 60, height: 4, background: 'var(--border-color)', borderRadius: 2, overflow: 'hidden' }}>
                                      <div style={{ height: '100%', width: `${project.completion_percentage}%`, background: 'var(--primary-color)', borderRadius: 2, transition: 'width 0.3s ease' }} />
                                    </div>
                                  </div>
                                </td>
                              );
                            case 'actions':
                              return (
                                <td
                                  key={col.id}
                                  onClick={e => e.stopPropagation()}
                                  style={{ ...colStyle(col.id), textAlign: 'center', position: 'relative', overflow: 'visible' }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                                    <PermissionGate permission="canEditProject">
                                      <button
                                        className="icon-btn"
                                        onClick={() => setOpenDropdownId(openDropdownId === project.id ? null : project.id)}
                                        title="Actions"
                                      >
                                        <MoreHorizontal size={16} />
                                      </button>
                                    </PermissionGate>
                                    {openDropdownId === project.id && (
                                      <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 101, minWidth: 160, textAlign: 'left' }} onClick={e => e.stopPropagation()}>
                                        <PermissionGate permission="canEditProject">
                                          {project.status !== 'archived' && (
                                            <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); setEditProjectId(project.id); }}>
                                              <Edit size={14} /> Edit
                                            </button>
                                          )}
                                          <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); handleArchiveClick(project.id, project.status !== 'archived'); }}>
                                            {project.status === 'archived' ? <CheckCircle size={14} /> : <ArchiveIcon size={14} />} {project.status === 'archived' ? 'Reactivate' : 'Archive'}
                                          </button>
                                        </PermissionGate>
                                        <PermissionGate permission="canDeleteProject">
                                          <button className="dropdown-item danger" onClick={() => { setOpenDropdownId(null); setDeleteProjectId(project.id); }}>
                                            <Trash2 size={14} /> Delete
                                          </button>
                                        </PermissionGate>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              );
                            default: {
                              const raw = (project as any)[col.id]
                                ?? (project as any).custom_fields?.[col.id];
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
                    );
                  })}
                </tbody>
              </table>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={projects.map(p => p.id)} strategy={rectSortingStrategy}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px', paddingBottom: '20px' }}>
                {projects.map((project, index) => (
                  <SortableProjectTile
                    key={project.id}
                    project={project}
                    index={index}
                    openDropdownId={openDropdownId}
                    setOpenDropdownId={setOpenDropdownId}
                    navigate={navigate}
                    setEditProjectId={setEditProjectId}
                    handleArchiveClick={handleArchiveClick}
                    setDeleteProjectId={setDeleteProjectId}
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

      <ProjectModal
        isOpen={isModalOpen || !!editProjectId}
        onClose={() => {
          setIsModalOpen(false);
          setEditProjectId(null);
        }}
        onSuccess={(id) => {
          queryClient.invalidateQueries({ queryKey: ['projects'] });
          if (id && !editProjectId) navigate(`/projects/${id}`);
        }}
        projectId={editProjectId || undefined}
      />

      <ConfirmDialog
        isOpen={!!archiveProject}
        title={archiveProject?.isActive ? `Archive ${projectLabel}` : `Reactivate ${projectLabel}`}
        message={archiveProject?.isActive
          ? 'Are you sure you want to archive this project? It will be hidden from the active list.'
          : 'Are you sure you want to reactivate this project? It will become active again.'
        }
        confirmText={archiveProject?.isActive ? 'Archive' : 'Reactivate'}
        isDestructive={archiveProject?.isActive}
        onConfirm={handleArchive}
        onCancel={() => setArchiveProject(null)}
      />

      <ConfirmDialog
        isOpen={!!deleteProjectId}
        title={`Delete ${projectLabel}`}
        message="Are you sure you want to delete this project? This action cannot be undone and will permanently remove all associated tasks, files, and history."
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteProjectId(null)}
      />

      <BulkImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        importType="projects"
        onSuccess={(count) => {
          setIsImportModalOpen(false);
          toast.success(`Successfully imported ${count} projects.`);
          queryClient.invalidateQueries({ queryKey: ['projects'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard_projects'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard_summary'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard_active_projects'] });
          queryClient.invalidateQueries({ queryKey: ['employee_perf_summary'] });
        }}
      />

      <ProjectFilterPanel 
        isOpen={isAdvancedFilterOpen}
        onClose={() => setIsAdvancedFilterOpen(false)}
        filters={advancedFilters}
        onApply={(newFilters) => {
          setAdvancedFilters(newFilters);
        }}
        onReset={() => {
          setAdvancedFilters(defaultAdvancedFilters);
        }}
      />
    </div>
  );
};

export default ProjectsPage;
