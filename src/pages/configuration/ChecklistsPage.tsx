import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewMode } from '../../hooks/useViewMode';
import { usePersistentState, useUpdateEffect } from '../../hooks/usePersistentState';
import { useAuth } from '../../contexts/AuthContext';
import { useUserTableColumns } from '../../hooks/useUserTableColumns';
import { useResizableTableColumns, ResizableTh } from '../../hooks/useResizableTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../../lib/tableColumns';
import { Pagination } from '../../components/ui/Pagination';
import { api } from '../../lib/api';
import { ListChecks, Plus, Search, Filter, Edit, Activity, LayoutGrid, List, MoreHorizontal, GripHorizontal, CheckCircle, Trash2, Eye, FileText, Download } from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useNavigate } from 'react-router-dom';
import { ChecklistModal } from '../../components/configuration/ChecklistModal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { TruncatedText } from '../../components/common/TruncatedText';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { useExcelFilters } from '../../hooks/useExcelFilters';
import { ExcelFilterHeader } from '../../components/common/ExcelFilterHeader';
import { ChecklistFilterPanel } from '../../components/configuration/ChecklistFilterPanel';
import { ActiveFiltersBar, FilterCountBadge, countActiveFilters } from '../../components/filters/filterHelpers';
import { ArchiveIcon } from '../../components/icons/ArchiveIcon';
import PermissionGate from '../../lib/permissions/PermissionGate';

function SortableChecklistTile({ cl, index, openDropdownId, setOpenDropdownId, navigate, handleArchive, setEditData }: any) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cl.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.8 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <div className="project-tile" onClick={() => navigate(`/configuration/checklists/${cl.id}`)} style={{ cursor: 'pointer', opacity: cl.is_active ? 1 : 0.7, minHeight: '196px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
          <div style={{ display: 'flex', gap: '12px', maxWidth: '85%' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ListChecks size={20} style={{ color: '#3B82F6' }} />
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '15px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cl.name}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div {...attributes} {...listeners} onClick={e => e.stopPropagation()} style={{ color: 'var(--text-secondary)', cursor: 'grab', padding: '4px' }} title="Drag to reorder">
              <GripHorizontal size={16} />
            </div>
            <div style={{ position: 'relative' }}>
              <div onClick={e => { e.stopPropagation(); setOpenDropdownId(openDropdownId === cl.id ? null : cl.id); }} style={{ color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px', flexShrink: 0 }}>
                <MoreHorizontal size={18} />
              </div>
              {openDropdownId === cl.id && (
                <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 10, textAlign: 'left', minWidth: '150px' }} onClick={e => e.stopPropagation()}>
                  <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); navigate(`/configuration/checklists/${cl.id}`); }}>
                    <Eye size={14} /> View Details
                  </button>
                  <PermissionGate permission="canEditChecklists">
                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setEditData(cl); /* Assuming checklist modal uses setIsModalOpen which isn't explicitly passed here but we can trigger it in parent */ }}>
                      <Edit size={14} /> Edit
                    </button>
                  </PermissionGate>
                  <PermissionGate permission="canEditChecklists">
                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleArchive(cl.id, cl.is_active); }}>
                      {cl.is_active ? <ArchiveIcon size={14} /> : <CheckCircle size={14} />} {cl.is_active ? 'Archive' : 'Reactivate'}
                    </button>
                  </PermissionGate>
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px', fontSize: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Category</div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cl.category || '-'}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Items</div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cl.item_count} items</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Last Modified</div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{format(new Date(cl.updated_at), 'MMM d, yyyy')}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>File</div>
            <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {cl.upload_file ? (
                <a 
                  href={cl.upload_file} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  onClick={e => e.stopPropagation()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#04A983', textDecoration: 'none', fontWeight: 500 }}
                >
                  <FileText size={14} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100px' }}>
                    {cl.upload_file.split('/').pop()}
                  </span>
                </a>
              ) : (
                <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>-</span>
              )}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'flex-start' }}>
          <span className={`status-badge status-${cl.is_active ? 'active' : 'inactive'}`}>
            {cl.is_active ? 'ACTIVE' : 'ARCHIVED'}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function ChecklistsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [search, setSearch] = usePersistentState('checklists:search', '');
  const [statusFilter, setStatusFilter] = usePersistentState('checklists:status', 'active');
  const queryClient = useQueryClient();
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.checklists, []);
  const { visibleColumns } = useUserTableColumns('checklists', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'checklists',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;
  
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const defaultFilters = {
    name: '',
    category: '',
    statuses: [] as string[],
    sortBy: { field: 'updated_at', order: 'desc' }
  };
  const [advancedFilters, setAdvancedFilters] = usePersistentState('checklists:advanced', defaultFilters);
  const hasActiveFilters = advancedFilters.name || advancedFilters.category || advancedFilters.statuses.length > 0 || advancedFilters.sortBy.field !== 'updated_at' || advancedFilters.sortBy.order !== 'desc';
  const [page, setPage] = usePersistentState('checklists:page', 1);

  useUpdateEffect(() => setPage(1), [search, statusFilter]);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState<any>(null);
  
  const [viewMode, setViewMode] = useViewMode('checklistsPage', 'tile');
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const [customOrder, setCustomOrder] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('checklists_custom_order');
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

  const { data: checklistsData, refetch, isLoading } = useQuery<{ results: any[]; count: number }>({
    queryKey: ['checklists', search, statusFilter, page, advancedFilters],
    queryFn: async () => {
      let url = '/product-types/v1/checklist-repositorys-list/';
      const params = new URLSearchParams();
      if (search) params.append('search', search);

      if (statusFilter !== 'all') {
        if (statusFilter === 'active') {
          params.append('is_active', 'true');
        } else if (statusFilter === 'archived') {
          params.append('is_active', 'false');
        }
      } else {
        params.append('include_archived', 'true');
      }

      if (advancedFilters.name) params.append('name', advancedFilters.name);
      if (advancedFilters.category) params.append('category', advancedFilters.category);

      if (statusFilter === 'all' && advancedFilters.statuses.length > 0) {
        params.append('is_active_in', advancedFilters.statuses.join(','));
      }

      if (advancedFilters.sortBy.field) {
        const orderPrefix = advancedFilters.sortBy.order === 'desc' ? '-' : '';
        params.append('ordering', `${orderPrefix}${advancedFilters.sortBy.field}`);
      }

      params.append('page', page.toString());
      params.append('page_size', '15');
      if (params.toString()) url += `?${params.toString()}`;
      return (await api.get(url)).data;
    }
  });

  const totalItems = checklistsData?.count || 0;

  const rawChecklists = Array.isArray(checklistsData) ? checklistsData : (checklistsData?.results || []);
  
  const sortedChecklists = React.useMemo(() => {
    return [...rawChecklists].sort((a, b) => {
      const indexA = customOrder.indexOf(a.id);
      const indexB = customOrder.indexOf(b.id);
      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return -1;
      if (indexB === -1) return 1;
      return indexA - indexB;
    });
  }, [rawChecklists, customOrder]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const currentIds = sortedChecklists.map((c: any) => c.id);
      const oldIndex = currentIds.indexOf(active.id as string);
      const newIndex = currentIds.indexOf(over.id as string);
      const newOrder = arrayMove(currentIds, oldIndex, newIndex);
      setCustomOrder(newOrder);
      localStorage.setItem('checklists_custom_order', JSON.stringify(newOrder));
    }
  };

  const {
    filteredData: checklists,
    filters,
    clearFilters: clearColumnFilters,
    updateFilter,
    handleSort,
    getUniqueValues,
    isFilterModeActive,
    toggleFilterMode
  } = useExcelFilters(sortedChecklists);
  
  // Extract unique categories for filter
  const categories = Array.from(new Set(checklists.map((c: any) => c.category).filter(Boolean)));

  const [confirmState, setConfirmState] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; isDestructive: boolean }>({
    isOpen: false, title: '', message: '', onConfirm: () => {}, isDestructive: false
  });

  const handleArchive = (id: string, currentStatus: boolean) => {
    setConfirmState({
      isOpen: true,
      title: currentStatus ? 'Archive Checklist' : 'Reactivate Checklist',
      message: `Are you sure you want to ${currentStatus ? 'archive' : 'reactivate'} this checklist?`,
      isDestructive: currentStatus,
      onConfirm: async () => {
        setConfirmState(prev => ({ ...prev, isOpen: false }));
        try {
          await api.post(`/product-types/v1/checklist-repository-${currentStatus ? 'archive' : 'reactivate'}/${id}/`);
          toast.success(`Checklist ${currentStatus ? 'archived' : 'reactivated'} successfully`);
          queryClient.invalidateQueries({ queryKey: ['checklists'] });
        } catch (error) {
          toast.error('Operation failed');
        }
      }
    });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Checklist Repository</h1>
          <p className="page-subtitle">Manage reusable checklist templates for tasks and workflows.</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <PermissionGate permission="canCreateChecklists">
            <button className="btn btn-primary" onClick={() => { setEditData(null); setIsModalOpen(true); }}>
              <Plus size={16} /> Add Checklist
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
              className="form-control"
              style={{ paddingLeft: 36 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button 
              onClick={() => setIsFilterPanelOpen(true)}
              className="icon-btn" 
              style={{ background: hasActiveFilters ? 'var(--primary-color-light)' : 'transparent', color: hasActiveFilters ? 'var(--primary-color)' : 'var(--text-tertiary)', position: 'relative' }}
              title="Advanced Filters"
            >
              <Filter size={18} />
              <FilterCountBadge count={countActiveFilters(advancedFilters, defaultFilters)} />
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
              className="form-control" 
              style={{ width: 'auto' }} 
              value={statusFilter} 
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
      </div>
      
      <ChecklistFilterPanel 
        isOpen={isFilterPanelOpen}
        onClose={() => setIsFilterPanelOpen(false)}
        filters={advancedFilters}
        onApply={(f) => { setAdvancedFilters(f); setPage(1); }}
        onReset={() => { setAdvancedFilters(defaultFilters); setIsFilterPanelOpen(false); }}
      />
      <ActiveFiltersBar
        active={!!search || statusFilter !== 'active' || countActiveFilters(advancedFilters, defaultFilters) > 0 || Object.keys(filters).length > 0}
        resultCount={isLoading ? null : totalItems}
        onClear={() => {
          setSearch('');
          setStatusFilter('active');
          setAdvancedFilters(defaultFilters);
          clearColumnFilters();
        }}
      />

      <div>
        {isLoading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading checklists...</div>
        ) : checklists.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <ListChecks size={32} />
            </div>
            <h3>No checklists found</h3>
            <p>Try adjusting your search or filters to find what you're looking for.</p>
          </div>
        ) : viewMode === 'tile' ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={checklists.map((c: any) => c.id)} strategy={rectSortingStrategy}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px', paddingBottom: '16px' }}>
                {checklists.map((cl: any, index: number) => (
                  <SortableChecklistTile 
                    key={cl.id} 
                    cl={cl} 
                    index={index}
                    openDropdownId={openDropdownId}
                    setOpenDropdownId={setOpenDropdownId}
                    navigate={navigate}
                    handleArchive={handleArchive}
                    setEditData={(data: any) => { setEditData(data); setIsModalOpen(true); }}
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
                    if (col.id === 'name' || col.id === 'category') {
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
                          style={{ textAlign: 'center' }}
                        >
                          {col.label}
                        </ResizableTh>
                      );
                    }
                    return (
                      <ResizableTh
                        key={col.id}
                        colKey={col.id}
                        width={colStyle(col.id).width as number}
                        onResizeStart={startResize}
                      >
                        {col.label}
                      </ResizableTh>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {checklists.map((cl: any) => (
                  <tr 
                    key={cl.id} 
                    className={`hover-row ${!cl.is_active ? 'archived-row' : ''}`}
                    onClick={() => navigate(`/configuration/checklists/${cl.id}`)}
                    style={{ cursor: 'pointer' }}
                  >
                    {columns.map((col) => {
                      switch (col.id) {
                        case 'name':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                              <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                                <TruncatedText text={cl.name} maxLength={25} />
                              </div>
                              {cl.description && (
                                <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                                  <TruncatedText text={cl.description} maxLength={35} />
                                </div>
                              )}
                            </td>
                          );
                        case 'category':
                          return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>{cl.category || '-'}</td>;
                        case 'items':
                          return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>{cl.item_count} items</td>;
                        case 'attachment':
                          return (
                            <td key={col.id} onClick={e => e.stopPropagation()} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                              {cl.upload_file ? (
                                <a
                                  href={cl.upload_file}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={e => e.stopPropagation()}
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#04A983', textDecoration: 'none', padding: '4px 8px', background: 'rgba(4, 169, 131, 0.1)', borderRadius: '4px', fontSize: '13px' }}
                                  title={cl.upload_file.split('/').pop()}
                                >
                                  <FileText size={14} />
                                  <span style={{ maxWidth: '80px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {cl.upload_file.split('/').pop()}
                                  </span>
                                </a>
                              ) : '-'}
                            </td>
                          );
                        case 'status':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                              <span className={`status-badge status-${cl.is_active ? 'active' : 'inactive'}`}>
                                {cl.is_active ? 'ACTIVE' : 'ARCHIVED'}
                              </span>
                            </td>
                          );
                        case 'last_modified':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                              <div>{format(new Date(cl.updated_at), 'MMM d, yyyy')}</div>
                              <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>by {cl.last_modified_by_name}</div>
                            </td>
                          );
                        case 'actions':
                          return (
                            <td key={col.id} onClick={e => e.stopPropagation()} style={{ ...colStyle(col.id), overflow: 'visible' }}>
                              <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
                                <div onClick={e => { e.stopPropagation(); setOpenDropdownId(openDropdownId === cl.id ? null : cl.id); }} style={{ color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px', display: 'inline-flex' }}>
                                  <MoreHorizontal size={18} />
                                </div>
                                {openDropdownId === cl.id && (
                                  <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 10, textAlign: 'left', minWidth: '150px' }} onClick={e => e.stopPropagation()}>
                                    <button className="dropdown-item" onClick={() => { setOpenDropdownId(null); navigate(`/configuration/checklists/${cl.id}`); }}>
                                      <Eye size={14} /> View Details
                                    </button>
                                    <PermissionGate permission="canEditChecklists">
                                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setEditData(cl); setIsModalOpen(true); }}>
                                        <Edit size={14} /> Edit
                                      </button>
                                    </PermissionGate>
                                    <PermissionGate permission="canEditChecklists">
                                      <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleArchive(cl.id, cl.is_active); }}>
                                        {cl.is_active ? <ArchiveIcon size={14} /> : <CheckCircle size={14} />} {cl.is_active ? 'Archive' : 'Reactivate'}
                                      </button>
                                    </PermissionGate>
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        default: {
                          const raw = cl[col.id] ?? cl.custom_fields?.[col.id];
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

      <ChecklistModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['checklists'] });
        }}
        editData={editData}
      />
      <ConfirmDialog
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
        isDestructive={confirmState.isDestructive}
      />
    </div>
  );
}
