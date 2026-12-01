import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useViewMode } from '../../hooks/useViewMode';
import { usePersistentState, useUpdateEffect } from '../../hooks/usePersistentState';
import { useAuth } from '../../contexts/AuthContext';
import { useUserTableColumns } from '../../hooks/useUserTableColumns';
import { useResizableTableColumns, ResizableTh } from '../../hooks/useResizableTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../../lib/tableColumns';
import { ProductTypeModal } from '../../components/configuration/ProductTypeModal';
import { ProductTypeDetailsModal } from '../../components/configuration/ProductTypeDetailsModal';
import { Box, Search, Filter, CheckCircle, Edit, Eye, Trash2, LayoutGrid, List, MoreHorizontal, Layers, GripHorizontal, Activity, Package, Building, Users, FileText, Briefcase, Monitor, Settings } from 'lucide-react';
import { Pagination } from '../../components/ui/Pagination';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TruncatedText } from '../../components/common/TruncatedText';
import toast from 'react-hot-toast';
import { useExcelFilters } from '../../hooks/useExcelFilters';
import { ExcelFilterHeader } from '../../components/common/ExcelFilterHeader';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import PermissionGate from '../../lib/permissions/PermissionGate';
import { ArchiveIcon } from '../../components/icons/ArchiveIcon';
import { ProductTypeFilterPanel } from '../../components/configuration/ProductTypeFilterPanel';
import { ActiveFiltersBar, FilterCountBadge, countActiveFilters } from '../../components/filters/filterHelpers';

const ICONS = [Box, Layers, FileText, Activity, Package, Building, Users];
const COLORS = [
  { color: '#10B981', bg: 'rgba(16, 185, 129, 0.1)' },
  { color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.1)' },
  { color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.1)' },
  { color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.1)' },
  { color: '#EF4444', bg: 'rgba(239, 68, 68, 0.1)' },
  { color: '#6366F1', bg: 'rgba(99, 102, 241, 0.1)' },
];

const ICON_MAP: Record<string, any> = {
  box: Box,
  layers: Layers,
  filetext: FileText,
  activity: Activity,
  package: Package,
  building: Building,
  users: Users,
};

const getIconConfig = (name: string, id: string, ptIcon?: string, ptColor?: string) => {
  if (ptIcon && ICON_MAP[ptIcon] && ptColor) {
    return { Icon: ICON_MAP[ptIcon], color: ptColor, bg: `${ptColor}26` }; // 15% opacity
  }

  const n = (name || '').toLowerCase();
  
  let hash = 0;
  for (let i = 0; i < (id || n).length; i++) {
    hash = (id || n).charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash);
  
  let Icon = ICONS[index % ICONS.length];
  let colorObj = COLORS[index % COLORS.length];

  if (n.includes('hospital') || n.includes('health') || n.includes('clinic')) { Icon = Activity; colorObj = COLORS[0]; }
  else if (n.includes('interior') || n.includes('design')) { Icon = FileText; colorObj = COLORS[1]; }
  else if (n.includes('facility') || n.includes('maintenance')) { Icon = Layers; colorObj = COLORS[2]; }
  else if (n.includes('payroll') || n.includes('finance')) { Icon = FileText; colorObj = COLORS[0]; }
  else if (n.includes('construction') || n.includes('real estate')) { Icon = Building; colorObj = COLORS[3]; }
  else if (n.includes('procurement') || n.includes('inventory')) { Icon = Package; colorObj = COLORS[3]; }
  else if (n.includes('hr') || n.includes('human') || n.includes('customer') || n.includes('crm')) { Icon = Users; colorObj = COLORS[4]; }
  else if (n.includes('it ') || n.includes('software') || n.includes('tech')) { Icon = Box; colorObj = COLORS[0]; }
  else if (n.includes('quality') || n.includes('qms')) { Icon = CheckCircle; colorObj = COLORS[2]; }

  return { Icon, ...colorObj };
};

function SortableProductTypeTile({ pt, index, openDropdownId, setOpenDropdownId, handleView, handleEdit, handleArchiveClick, setDeleteId }: any) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: pt.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.8 : 1,
  };

  const { Icon, color, bg } = getIconConfig(pt.name, pt.id, pt.icon, pt.color);

  return (
    <div ref={setNodeRef} style={style}>
      <div className="project-tile" onClick={() => handleView(pt)} style={{ cursor: 'pointer', opacity: pt.is_active ? 1 : 0.7, minHeight: '196px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
          <div style={{ display: 'flex', gap: '12px', maxWidth: '85%' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Icon size={20} style={{ color: color }} />
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '15px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pt.name}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div {...attributes} {...listeners} onClick={e => e.stopPropagation()} style={{ color: 'var(--text-secondary)', cursor: 'grab', padding: '4px' }} title="Drag to reorder">
              <GripHorizontal size={16} />
            </div>
            <div style={{ position: 'relative' }}>
              <div onClick={e => { e.stopPropagation(); setOpenDropdownId(openDropdownId === pt.id ? null : pt.id); }} style={{ color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px', flexShrink: 0 }}>
                <MoreHorizontal size={18} />
              </div>
              {openDropdownId === pt.id && (
                <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 10, textAlign: 'left', minWidth: '120px' }} onClick={e => e.stopPropagation()}>
                  <PermissionGate permission="canEditProductTypes">
                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleEdit(pt); }}>
                      <Edit size={14} /> Edit
                    </button>
                  </PermissionGate>
                  <PermissionGate permission="canEditProductTypes">
                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleArchiveClick(pt.id, pt.is_active); }}>
                      {pt.is_active ? <ArchiveIcon size={14} /> : <CheckCircle size={14} />} {pt.is_active ? 'Archive' : 'Reactivate'}
                    </button>
                  </PermissionGate>
                  <PermissionGate permission="canDeleteProductTypes">
                    <button className="dropdown-item danger" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setDeleteId(pt.id); }}>
                      <Trash2 size={14} /> Delete
                    </button>
                  </PermissionGate>
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px', fontSize: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Display Alias</div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pt.display_alias || '-'}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Work Model</div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={pt.work_model_display}>{pt.work_model_display}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Workflow</div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
              {pt.work_model === 'workflow_based' ? (pt.workflows && pt.workflows.length > 0 ? pt.workflows.length : '-') : '-'}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <span className={`status-badge status-${pt.is_active ? 'active' : 'inactive'}`}>
            {pt.is_active ? 'ACTIVE' : 'ARCHIVED'}
          </span>
        </div>
      </div>
    </div>
  );
}

export const ProductTypesPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = usePersistentState('productTypes:search', '');
  const [statusFilter, setStatusFilter] = usePersistentState('productTypes:status', 'active');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [editData, setEditData] = useState<any>(null);
  const [viewData, setViewData] = useState<any>(null);
  const [confirmArchive, setConfirmArchive] = useState<{ id: string, currentStatus: boolean } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useViewMode('productTypesPage', 'tile');
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  
  const defaultFilters = {
    name: '',
    displayAlias: '',
    workModels: [] as string[],
    statuses: [] as string[],
    // Newest first (LIFO) — matches backend default ORDER BY created_at DESC
    sortBy: { field: 'created_at', order: 'desc' }
  };
  // v2 key resets persisted name/asc sort that previously pushed new items to the bottom
  const [advancedFilters, setAdvancedFilters] = usePersistentState('productTypes:advanced:v2', defaultFilters);
  const activeFilterCount = countActiveFilters(advancedFilters, defaultFilters);
  
  const [page, setPage] = usePersistentState('productTypes:page', 1);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.product_types, []);
  const { visibleColumns } = useUserTableColumns('product_types', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'product_types',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;

  useUpdateEffect(() => setPage(1), [searchTerm, statusFilter]);

  const [customOrder, setCustomOrder] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('product_type_custom_order');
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

  const { data: productTypesData, isLoading } = useQuery<{ results: any[], count: number }>({
    queryKey: ['product-types', searchTerm, statusFilter, page, advancedFilters],
    queryFn: async () => {
      let url = '/product-types/v1/product-types-list/';
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm);
      
      if (statusFilter !== 'all') {
        params.append('is_active', statusFilter === 'active' ? 'true' : 'false');
      } else if (advancedFilters.statuses.length > 0) {
        // Assume API accepts true/false strings in a comma list, or we apply multiple params?
        // Let's pass comma-separated if supported, or just the first one if only one.
        // Easiest is to send `is_active` for each, or `is_active__in`.
        // Let's just use the first for now or comma-separated.
        if (advancedFilters.statuses.length === 1) {
          params.append('is_active', advancedFilters.statuses[0]);
        }
      }

      if (advancedFilters.name) params.append('name', advancedFilters.name);
      if (advancedFilters.displayAlias) params.append('display_alias', advancedFilters.displayAlias);
      if (advancedFilters.workModels.length > 0) params.append('work_model__in', advancedFilters.workModels.join(','));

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

  const rawProductTypes = productTypesData?.results || (Array.isArray(productTypesData) ? productTypesData : []);
  const totalItems = productTypesData?.count || 0;
  
  const sortedProductTypes = React.useMemo(() => {
    return [...rawProductTypes].sort((a, b) => {
      const indexA = customOrder.indexOf(a.id);
      const indexB = customOrder.indexOf(b.id);
      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return -1;
      if (indexB === -1) return 1;
      return indexA - indexB;
    });
  }, [rawProductTypes, customOrder]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const currentIds = sortedProductTypes.map(p => p.id);
      const oldIndex = currentIds.indexOf(active.id as string);
      const newIndex = currentIds.indexOf(over.id as string);
      const newOrder = arrayMove(currentIds, oldIndex, newIndex);
      setCustomOrder(newOrder);
      localStorage.setItem('product_type_custom_order', JSON.stringify(newOrder));
    }
  };

  const {
    filteredData: productTypes,
    filters,
    clearFilters: clearColumnFilters,
    updateFilter,
    handleSort,
    getUniqueValues,
    isFilterModeActive,
    toggleFilterMode
  } = useExcelFilters(sortedProductTypes);

  const handleEdit = (pt: any) => {
    setEditData(pt);
    setIsModalOpen(true);
  };

  const handleView = (pt: any) => {
    setViewData(pt);
    setIsDetailsOpen(true);
  };

  const handleArchiveClick = (id: string, currentStatus: boolean) => {
    setConfirmArchive({ id, currentStatus });
  };

  const confirmArchiveAction = async () => {
    if (!confirmArchive) return;
    const { id, currentStatus } = confirmArchive;
    
    try {
      const action = currentStatus ? 'archive' : 'reactivate';
      await api.post(`/product-types/v1/product-type-${action}/${id}/`);
      toast.success(`Product type ${currentStatus ? 'archived' : 'reactivated'} successfully`);
      queryClient.invalidateQueries({ queryKey: ['product-types'] });
      setConfirmArchive(null);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update status');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/product-types/v1/product-types-retrieve-update-destroy/${deleteId}/`);
      toast.success('Product type deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['product-types'] });
      setDeleteId(null);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to delete product type');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Product Types</h1>
          <p className="page-subtitle">Configure the types of products or services your company delivers.</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <PermissionGate permission="canCreateProductTypes">
            <button className="btn btn-primary" onClick={() => { setEditData(null); setIsModalOpen(true); }}>
              + New Product Type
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
              className="form-control" 
              placeholder="Search" 
              style={{ paddingLeft: 36 }}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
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
              className="form-control" 
              style={{ width: 160, height: '36px', padding: '4px 12px', fontSize: '13px', flexShrink: 0 }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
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
          <div style={{ padding: 40, textAlign: 'center' }}>Loading product types...</div>
        ) : productTypes.length === 0 ? (
          <div className="empty-state">
            <h3 className="empty-state-title">No Product Types found</h3>
            <p className="empty-state-desc">Try adjusting your filters or create a new product type.</p>
          </div>
        ) : viewMode === 'tile' ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={productTypes.map((pt: any) => pt.id)} strategy={rectSortingStrategy}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px', paddingBottom: '16px' }}>
                {productTypes.map((pt: any, index: number) => (
                  <SortableProductTypeTile
                    key={pt.id}
                    pt={pt}
                    index={index}
                    openDropdownId={openDropdownId}
                    setOpenDropdownId={setOpenDropdownId}
                    handleView={handleView}
                    handleEdit={handleEdit}
                    handleArchiveClick={handleArchiveClick}
                    setDeleteId={setDeleteId}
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
                    if (col.id === 'name' || col.id === 'display_alias' || col.id === 'work_model_display') {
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
              {productTypes.map((pt: any) => {
                const { Icon, color, bg } = getIconConfig(pt.name, pt.id, pt.icon, pt.color);
                return (
                <tr 
                  key={pt.id} 
                  className={`hover-row ${!pt.is_active ? 'archived-row' : ''}`}
                  onClick={() => handleView(pt)}
                  style={{ cursor: 'pointer' }}
                >
                  {columns.map((col) => {
                    switch (col.id) {
                      case 'name':
                        return (
                          <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, color: 'var(--text-primary)' }}>
                              <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Icon size={14} style={{ color: color }} />
                              </div>
                              <TruncatedText text={pt.name} maxLength={25} />
                            </div>
                          </td>
                        );
                      case 'display_alias':
                        return (
                          <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                            {pt.display_alias ? <TruncatedText text={pt.display_alias} maxLength={25} /> : '-'}
                          </td>
                        );
                      case 'work_model_display':
                        return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>{pt.work_model_display}</td>;
                      case 'workflow':
                        return (
                          <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                            {pt.work_model === 'workflow_based'
                              ? (pt.workflows && pt.workflows.length > 0 ? pt.workflows.length : '-')
                              : '-'}
                          </td>
                        );
                      case 'status':
                        return (
                          <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                            <span style={{
                              padding: '4px 8px',
                              borderRadius: 12,
                              fontSize: '12px',
                              background: pt.is_active ? 'rgba(16, 185, 129, 0.1)' : 'rgba(100, 116, 139, 0.1)',
                              color: pt.is_active ? '#10B981' : '#64748B',
                              fontWeight: 600
                            }}>
                              {pt.is_active ? 'ACTIVE' : 'ARCHIVED'}
                            </span>
                          </td>
                        );
                      case 'actions':
                        return (
                          <td key={col.id} onClick={(e) => e.stopPropagation()} style={{ ...colStyle(col.id), textAlign: 'center', overflow: 'visible' }}>
                            <div style={{ position: 'relative', display: 'inline-block' }}>
                              <div onClick={e => { e.stopPropagation(); setOpenDropdownId(openDropdownId === pt.id ? null : pt.id); }} style={{ color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                <MoreHorizontal size={18} />
                              </div>
                              {openDropdownId === pt.id && (
                                <div className="dropdown-menu" style={{ position: 'absolute', right: 0, top: '100%', marginTop: '4px', zIndex: 10, textAlign: 'left', minWidth: '120px' }} onClick={e => e.stopPropagation()}>
                                  <PermissionGate permission="canEditProductTypes">
                                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleEdit(pt); }}>
                                      <Edit size={14} /> Edit
                                    </button>
                                  </PermissionGate>
                                  <PermissionGate permission="canEditProductTypes">
                                    <button className="dropdown-item" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); handleArchiveClick(pt.id, pt.is_active); }}>
                                      {pt.is_active ? <ArchiveIcon size={14} /> : <CheckCircle size={14} />} {pt.is_active ? 'Archive' : 'Reactivate'}
                                    </button>
                                  </PermissionGate>
                                  <PermissionGate permission="canDeleteProductTypes">
                                    <button className="dropdown-item danger" onClick={(e: any) => { e.stopPropagation(); setOpenDropdownId(null); setDeleteId(pt.id); }}>
                                      <Trash2 size={14} /> Delete
                                    </button>
                                  </PermissionGate>
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      default: {
                        const raw = pt[col.id] ?? pt.custom_fields?.[col.id];
                        const display = raw == null || raw === ''
                          ? '—'
                          : (typeof raw === 'object'
                            ? (raw.full_name || raw.name || raw.title || JSON.stringify(raw))
                            : String(raw));
                        return (
                          <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--text-secondary)', overflow: 'hidden' }}>{display}</td>
                        );
                      }
                    }
                  })}
                </tr>
              )})}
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

      <ProductTypeModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['product-types'] });
        }} 
        editData={editData}
      />

      <ProductTypeDetailsModal
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        productType={viewData}
      />

      <ConfirmDialog
        isOpen={!!confirmArchive}
        title="Confirm Action"
        message={`Are you sure you want to ${confirmArchive?.currentStatus ? 'archive' : 'reactivate'} this product type?`}
        confirmText="Confirm"
        onConfirm={confirmArchiveAction}
        onCancel={() => setConfirmArchive(null)}
      />

      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Product Type"
        message="Are you sure you want to delete this product type? This action cannot be undone."
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />

      <ProductTypeFilterPanel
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

export default ProductTypesPage;
