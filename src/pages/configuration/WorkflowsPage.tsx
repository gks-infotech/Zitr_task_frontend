import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { WorkflowModal } from '../../components/configuration/WorkflowModal';
import { WorkflowDetailsModal } from '../../components/configuration/WorkflowDetailsModal';
import { Search, Filter, CheckCircle, Edit, Eye, Plus, Trash2, LayoutGrid, List, MoreHorizontal, Layers, GripHorizontal, UploadCloud } from 'lucide-react';
import { useTenant } from '../../contexts/TenantContext';
import { useViewMode } from '../../hooks/useViewMode';
import { usePersistentState, useUpdateEffect } from '../../hooks/usePersistentState';
import { useAuth } from '../../contexts/AuthContext';
import { useUserTableColumns } from '../../hooks/useUserTableColumns';
import { useResizableTableColumns, ResizableTh } from '../../hooks/useResizableTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../../lib/tableColumns';
import { Pagination } from '../../components/ui/Pagination';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TruncatedText } from '../../components/common/TruncatedText';
import toast from 'react-hot-toast';
import { useExcelFilters } from '../../hooks/useExcelFilters';
import { ExcelFilterHeader } from '../../components/common/ExcelFilterHeader';
import { WorkflowFilterPanel } from '../../components/configuration/WorkflowFilterPanel';
import { ActiveFiltersBar, FilterCountBadge, countActiveFilters } from '../../components/filters/filterHelpers';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import PermissionGate from '../../lib/permissions/PermissionGate';
import { ArchiveIcon } from '../../components/icons/ArchiveIcon';
import BulkImportModal from '../../components/BulkImportModal';

function SortableWorkflowTile({ wf, index, openDropdownId, setOpenDropdownId, handleEdit, handleArchiveClick, setDeleteId, setViewData }: any) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: wf.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.8 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <div className="project-tile" onClick={() => setViewData(wf)} style={{ cursor: 'pointer', opacity: wf.is_active ? 1 : 0.7, minHeight: '196px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
          <div style={{ display: 'flex', gap: '12px', maxWidth: '85%' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Layers size={20} style={{ color: '#3B82F6' }} />
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '15px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{wf.name}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div {...attributes} {...listeners} onClick={e => e.stopPropagation()} style={{ color: 'var(--text-secondary)', cursor: 'grab', padding: '4px' }} title="Drag to reorder">
              <GripHorizontal size={16} />
            </div>
            <div style={{ position: 'relative' }}>
              <div onClick={e => { e.stopPropagation(); setOpenDropdownId(openDropdownId === wf.id ? null : wf.id); }} style={{ color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px', flexShrink: 0 }}>
                <MoreHorizontal size={18} />
              </div>
              {openDropdownId === wf.id && (
                <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 10, textAlign: 'left', minWidth: '120px' }} onClick={e => e.stopPropagation()}>
                  <PermissionGate permission="canEditWorkflows">
                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleEdit(wf); }}>
                      <Edit size={14} /> Edit
                    </button>
                  </PermissionGate>
                  <PermissionGate permission="canEditWorkflows">
                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleArchiveClick(wf.id, wf.is_active); }}>
                      {wf.is_active ? <ArchiveIcon size={14} /> : <CheckCircle size={14} />} {wf.is_active ? 'Archive' : 'Reactivate'}
                    </button>
                  </PermissionGate>
                  <PermissionGate permission="canDeleteWorkflows">
                    <button className="dropdown-item danger" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setDeleteId(wf.id); }}>
                      <Trash2 size={14} /> Delete
                    </button>
                  </PermissionGate>
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px', fontSize: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Workflow Code</div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{wf.code || '-'}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Stages</div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{wf.total_stages ?? (wf.stages?.length || 0)}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Version / Industry</div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>v{wf.version || 1} {wf.industry_tag ? `• ${wf.industry_tag}` : ''}</div>
          </div>
        </div>

        <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'flex-start' }}>
          <span className={`status-badge status-${wf.is_active ? 'active' : 'inactive'}`}>
            {wf.is_active ? 'ACTIVE' : 'ARCHIVED'}
          </span>
        </div>
      </div>
    </div>
  );
}

export const WorkflowsPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = usePersistentState('workflows:search', '');
  const [statusFilter, setStatusFilter] = usePersistentState('workflows:status', 'active');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState<any>(null);
  const [viewData, setViewData] = useState<any>(null);
  const [confirmArchive, setConfirmArchive] = useState<{ id: string, currentStatus: boolean } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useViewMode('workflowsPage', 'tile');
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const defaultFilters = {
    name: '',
    code: '',
    industry: '',
    version: '',
    statuses: [] as string[],
    sortBy: { field: 'created_at', order: 'desc' }
  };
  const [advancedFilters, setAdvancedFilters] = usePersistentState('workflows:advanced:v2', defaultFilters);
  const activeFilterCount = countActiveFilters(advancedFilters, defaultFilters);
  
  const [page, setPage] = usePersistentState('workflows:page', 1);
  
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.workflows, []);
  const { visibleColumns } = useUserTableColumns('workflows', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'workflows',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;

  useUpdateEffect(() => setPage(1), [searchTerm, statusFilter]);

  const [customOrder, setCustomOrder] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('workflows_custom_order');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const { data: workflowsData, isLoading } = useQuery<{ results: any[], count: number }>({
    queryKey: ['workflows', searchTerm, statusFilter, page, advancedFilters],
    queryFn: async () => {
      let url = '/product-types/v1/workflow-templates-list/';
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm);
      
      if (statusFilter !== 'all') {
        params.append('is_active', statusFilter === 'active' ? 'true' : 'false');
      } else if (advancedFilters.statuses.length > 0) {
        if (advancedFilters.statuses.length === 1) {
          params.append('is_active', advancedFilters.statuses[0]);
        }
      }

      if (advancedFilters.name) params.append('name', advancedFilters.name);
      if (advancedFilters.code) params.append('code', advancedFilters.code);
      if (advancedFilters.industry) params.append('industry_tag', advancedFilters.industry);
      if (advancedFilters.version) params.append('version', advancedFilters.version);

      if (advancedFilters.sortBy.field) {
        const orderPrefix = advancedFilters.sortBy.order === 'desc' ? '-' : '';
        params.append('ordering', `${orderPrefix}${advancedFilters.sortBy.field}`);
      }

      params.append('page', page.toString());
      params.append('page_size', '15');
      if (params.toString()) url += `?${params.toString()}`;
      const res = await api.get(url);
      return res.data;
    }
  });

  const rawWorkflows = workflowsData?.results || (Array.isArray(workflowsData) ? workflowsData : []);
  const totalItems = workflowsData?.count || 0;
  
  const sortedWorkflows = React.useMemo(() => {
    return [...rawWorkflows].sort((a, b) => {
      const indexA = customOrder.indexOf(a.id);
      const indexB = customOrder.indexOf(b.id);
      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return -1;
      if (indexB === -1) return 1;
      return indexA - indexB;
    });
  }, [rawWorkflows, customOrder]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const currentIds = sortedWorkflows.map((w: any) => w.id);
      const oldIndex = currentIds.indexOf(active.id as string);
      const newIndex = currentIds.indexOf(over.id as string);
      const newOrder = arrayMove(currentIds, oldIndex, newIndex);
      setCustomOrder(newOrder);
      localStorage.setItem('workflows_custom_order', JSON.stringify(newOrder));
    }
  };

  const {
    filteredData: workflows,
    filters,
    clearFilters: clearColumnFilters,
    updateFilter,
    handleSort,
    getUniqueValues,
    isFilterModeActive,
    toggleFilterMode
  } = useExcelFilters(sortedWorkflows);

  const handleEdit = (wf: any) => {
    setEditData(wf);
    setIsModalOpen(true);
  };

  const handleArchiveClick = (id: string, currentStatus: boolean) => {
    setConfirmArchive({ id, currentStatus });
  };

  const confirmArchiveAction = async () => {
    if (!confirmArchive) return;
    const { id, currentStatus } = confirmArchive;
    
    try {
      const action = currentStatus ? 'archive' : 'reactivate';
      await api.post(`/product-types/v1/workflow-template-${action}/${id}/`);
      toast.success(`Workflow ${currentStatus ? 'archived' : 'reactivated'} successfully`);
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      setConfirmArchive(null);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update status');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/product-types/v1/workflow-templates-retrieve-update-destroy/${deleteId}/`);
      toast.success('Workflow deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      setDeleteId(null);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to delete workflow');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Workflows</h1>
          <p className="page-subtitle">Configure structured workflows and their stages.</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <PermissionGate permission="canCreateWorkflows">
            <button className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => setIsImportModalOpen(true)}>
              <UploadCloud size={16} /> Bulk Upload
            </button>
            <button className="btn btn-primary" onClick={() => { setEditData(null); setIsModalOpen(true); }}>
              <Plus size={16} /> Create Workflow
            </button>
          </PermissionGate>
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <div className="list-toolbar" style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: 12, top: 10, color: 'var(--text-tertiary)' }} />
            <input 
              type="text" 
              placeholder="Search" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-control"
              style={{ paddingLeft: 36 }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button 
              onClick={() => setIsFilterPanelOpen(true)}
              className="icon-btn" 
              style={{ 
                background: isFilterPanelOpen || activeFilterCount > 0 ? 'var(--primary-color-light)' : 'transparent', 
                color: isFilterPanelOpen || activeFilterCount > 0 ? 'var(--primary-color)' : 'var(--text-tertiary)',
                position: 'relative'
              }}
              title={activeFilterCount > 0 ? `Advanced Filters (${activeFilterCount} applied)` : 'Advanced Filters'}
            >
              <Filter size={18} />
              <FilterCountBadge count={activeFilterCount} />
            </button>
            <div style={{ display: 'flex', background: 'var(--surface-color)', border: '1px solid var(--border-color)', borderRadius: '6px', overflow: 'hidden' }}>
              <button
                onClick={() => setViewMode('tile')}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32,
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
                  display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32,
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
              value={statusFilter} 
              onChange={(e) => setStatusFilter(e.target.value)}
              className="form-control"
              style={{ width: 'auto' }}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Archived</option>
            </select>
          </div>
        </div>
      </div>
      <ActiveFiltersBar
        active={!!searchTerm || statusFilter !== 'active' || activeFilterCount > 0 || Object.keys(filters).length > 0}
        resultCount={isLoading ? null : totalItems}
        onClear={() => {
          setSearchTerm('');
          setStatusFilter('active');
          setAdvancedFilters(defaultFilters);
          clearColumnFilters();
          setPage(1);
        }}
      />

      <div>
        {isLoading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading workflows...</div>
        ) : workflows.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <ArchiveIcon size={32} />
            </div>
            <h3>No workflows found</h3>
            <p>Try adjusting your search or filters to find what you're looking for.</p>
          </div>
        ) : viewMode === 'tile' ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={workflows.map((w: any) => w.id)} strategy={rectSortingStrategy}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px', paddingBottom: '16px' }}>
                {workflows.map((wf: any, index: number) => (
                  <SortableWorkflowTile 
                    key={wf.id} 
                    wf={wf} 
                    index={index}
                    openDropdownId={openDropdownId}
                    setOpenDropdownId={setOpenDropdownId}
                    handleEdit={handleEdit}
                    handleArchiveClick={handleArchiveClick}
                    setDeleteId={setDeleteId}
                    setViewData={setViewData}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        ) : (
          <div style={{ overflowX: 'auto', paddingBottom: '16px' }}>
            <table
              className="tile-table"
              style={{
                tableLayout: 'fixed',
                width: 'max-content',
                minWidth: `max(100%, ${totalMinWidth}px)`,
              }}
            >
              <thead>
                <tr>
                  {columns.map((col) => {
                    if (['name', 'code', 'industry_tag', 'version'].includes(col.id)) {
                      return (
                        <ExcelFilterHeader
                          key={col.id}
                          label={col.label}
                          columnKey={col.id}
                          uniqueValues={getUniqueValues(col.id)}
                          filters={filters}
                          showFilterIcon={isFilterModeActive}
                          onFilterChange={updateFilter}
                          onSort={handleSort}
                          width={colStyle(col.id).width as number}
                          onResizeStart={startResize}
                          style={colStyle(col.id)}
                        />
                      );
                    }
                    if (col.id === 'actions') {
                      return (
                        <ResizableTh
                          key={col.id}
                          colKey={col.id}
                          width={colStyle(col.id).width as number}
                          onResizeStart={startResize}
                          style={{ padding: '12px 16px', fontWeight: 600, verticalAlign: 'middle', textAlign: 'center' }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span style={{ textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.05em' }}>{col.label}</span>
                          </div>
                        </ResizableTh>
                      );
                    }
                    return (
                      <ResizableTh
                        key={col.id}
                        colKey={col.id}
                        width={colStyle(col.id).width as number}
                        onResizeStart={startResize}
                        style={{ padding: '12px 16px', fontWeight: 600, verticalAlign: 'middle' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                          <span style={{ textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.05em' }}>{col.label}</span>
                        </div>
                      </ResizableTh>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {workflows.map((wf: any) => (
                  <tr key={wf.id} onClick={() => setViewData(wf)} style={{ cursor: 'pointer' }} className={`hover-row ${!wf.is_active ? 'archived-row' : ''}`}>
                    {columns.map((col) => {
                      switch (col.id) {
                        case 'name':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                              <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                                <TruncatedText text={wf.name} maxLength={25} />
                              </div>
                              {wf.description && (
                                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                                  <TruncatedText text={wf.description} maxLength={35} />
                                </div>
                              )}
                            </td>
                          );
                        case 'code':
                          return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>{wf.code || '-'}</td>;
                        case 'stages':
                          return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>{wf.total_stages ?? (wf.stages?.length || 0)} stages</td>;
                        case 'industry_tag':
                          return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>{wf.industry_tag || '-'}</td>;
                        case 'version':
                          return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>v{wf.version || 1}</td>;
                        case 'status':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                              <span className={`status-badge status-${wf.is_active ? 'active' : 'inactive'}`}>
                                {wf.is_active ? 'Active' : 'Archived'}
                              </span>
                            </td>
                          );
                        case 'actions':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), textAlign: 'center', overflow: 'visible' }}>
                              <div style={{ position: 'relative', display: 'inline-block' }}>
                                <div onClick={e => { e.stopPropagation(); setOpenDropdownId(openDropdownId === wf.id ? null : wf.id); }} style={{ color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <MoreHorizontal size={18} />
                                </div>
                                {openDropdownId === wf.id && (
                                  <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 10, textAlign: 'left', minWidth: '120px' }} onClick={e => e.stopPropagation()}>
                                    <PermissionGate permission="canEditWorkflows">
                                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setEditData(wf); setIsModalOpen(true); }}>
                                        <Edit size={14} /> Edit
                                      </button>
                                    </PermissionGate>
                                    <PermissionGate permission="canEditWorkflows">
                                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleArchiveClick(wf.id, wf.is_active); }}>
                                        {wf.is_active ? <ArchiveIcon size={14} /> : <CheckCircle size={14} />} {wf.is_active ? 'Archive' : 'Reactivate'}
                                      </button>
                                    </PermissionGate>
                                    <PermissionGate permission="canDeleteWorkflows">
                                      <button className="dropdown-item danger" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setDeleteId(wf.id); }}>
                                        <Trash2 size={14} /> Delete
                                      </button>
                                    </PermissionGate>
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        default: {
                          const raw = wf[col.id] ?? wf.custom_fields?.[col.id];
                          const display = raw == null || raw === ''
                            ? '—'
                            : (typeof raw === 'object'
                              ? (raw.full_name || raw.name || raw.title || JSON.stringify(raw))
                              : String(raw));
                          return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>{display}</td>;
                        }
                      }
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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

      <WorkflowModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['workflows'] });
        }} 
        editData={editData}
      />
      <WorkflowDetailsModal
        isOpen={!!viewData}
        onClose={() => setViewData(null)}
        workflow={viewData}
      />

      <ConfirmDialog
        isOpen={!!confirmArchive}
        title="Confirm Action"
        message={`Are you sure you want to ${confirmArchive?.currentStatus ? 'archive' : 'reactivate'} this workflow?`}
        confirmText="Confirm"
        onConfirm={confirmArchiveAction}
        onCancel={() => setConfirmArchive(null)}
      />

      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Workflow"
        message="Are you sure you want to delete this workflow? This action cannot be undone."
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />

      <WorkflowFilterPanel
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

      <BulkImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        importType="workflows"
        onSuccess={(count) => {
          queryClient.invalidateQueries({ queryKey: ['workflows'] });
          setIsImportModalOpen(false);
        }}
      />
    </div>
  );
};

export default WorkflowsPage;
