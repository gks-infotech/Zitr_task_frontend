import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { ProgressRangeSelector, useLiveFilters } from './filters/filterHelpers';
import { SearchableMultiSelect, asStringArray } from './filters/SearchableMultiSelect';

interface ProjectFilterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  filters: any;
  onApply: (filters: any) => void;
  onReset: () => void;
}

export const ProjectFilterPanel: React.FC<ProjectFilterPanelProps> = ({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset
}) => {
  const [localFilters, setLocalFilters] = useLiveFilters(filters, isOpen, onApply);
  const { users } = useUsersQuery({ enabled: isOpen });
  const { data: productTypesData } = useQuery({
    queryKey: ['product-types-filter-options'],
    queryFn: async () => (await api.get('/product-types/v1/product-types-options/')).data,
    enabled: isOpen,
    staleTime: 5 * 60_000,
  });
  const { data: projectsListData } = useQuery({
    queryKey: ['projects-filter-options'],
    queryFn: async () => (await api.get('/projects/v1/projects-options/')).data,
    enabled: isOpen,
    staleTime: 5 * 60_000,
  });
  const productTypes: any[] = productTypesData?.results || (Array.isArray(productTypesData) ? productTypesData : []);
  const projectsData: any[] = projectsListData?.results || (Array.isArray(projectsListData) ? projectsListData : []);

  if (!isOpen) return null;

  const handlePriorityToggle = (priority: string) => {
    const newPriorities = localFilters.priorities.includes(priority)
      ? localFilters.priorities.filter((p: string) => p !== priority)
      : [...localFilters.priorities, priority];
    setLocalFilters({ ...localFilters, priorities: newPriorities });
  };

  const handleStatusToggle = (status: string) => {
    const newStatuses = localFilters.statuses.includes(status)
      ? localFilters.statuses.filter((s: string) => s !== status)
      : [...localFilters.statuses, status];
    setLocalFilters({ ...localFilters, statuses: newStatuses });
  };

  const productTypeOptions = productTypes.map(p => ({ value: String(p.id), label: p.name }));
  const userOptions = users.map(u => ({ value: String(u.id), label: u.full_name || (u.first_name ? `${u.first_name} ${u.last_name}` : u.email) }));
  
  const projectCodeOptions = Array.from(new Set(projectsData.filter(p => p.code).map(p => p.code as string))).map(code => ({ value: code, label: code }));
  const projectNameOptions = Array.from(new Set(projectsData.filter(p => p.name).map(p => p.name as string))).map(name => ({ value: name, label: name }));
  const clientNameOptions = Array.from(new Set(projectsData.filter(p => p.client_name).map(p => p.client_name as string))).map(client => ({ value: client, label: client }));

  const selectedCodes = asStringArray(localFilters.projectCodes ?? localFilters.projectCode);
  const selectedNames = asStringArray(localFilters.projectNames ?? localFilters.projectName);
  const selectedProductTypes = asStringArray(localFilters.productTypes ?? localFilters.productType);
  const selectedOwners = asStringArray(localFilters.owners ?? localFilters.owner);
  const selectedClients = asStringArray(localFilters.clientNames ?? localFilters.clientName);

  return (
    <>
      <div 
        style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.3)', zIndex: 9998 }}
        onClick={onClose}
      />
      <div 
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '380px',
          backgroundColor: '#fff',
          boxShadow: '-4px 0 15px rgba(0,0,0,0.1)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          animation: 'slideInRight 0.3s ease-out'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px', borderBottom: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, margin: 0 }}>Filters</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} color="#64748b" />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Project Code Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Project Code</label>
            <SearchableMultiSelect
              values={selectedCodes}
              onChange={(vals) => setLocalFilters({ ...localFilters, projectCodes: vals, projectCode: '' })}
              options={projectCodeOptions}
              placeholder="Select project code(s)"
            />
          </div>

          {/* Project Name Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Project Name</label>
            <SearchableMultiSelect
              values={selectedNames}
              onChange={(vals) => setLocalFilters({ ...localFilters, projectNames: vals, projectName: '' })}
              options={projectNameOptions}
              placeholder="Select project name(s)"
            />
          </div>

          {/* Product Type Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Product Type</label>
            <SearchableMultiSelect
              values={selectedProductTypes}
              onChange={(vals) => setLocalFilters({ ...localFilters, productTypes: vals, productType: '' })}
              options={productTypeOptions}
              placeholder="Select product type(s)"
            />
          </div>

          {/* Owner Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Owner</label>
            <SearchableMultiSelect
              values={selectedOwners}
              onChange={(vals) => setLocalFilters({ ...localFilters, owners: vals, owner: '' })}
              options={userOptions}
              placeholder="Select owner(s)"
            />
          </div>

          {/* Priority Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Priority</label>
            <div style={{ display: 'flex', gap: '16px' }}>
              {['high', 'medium', 'low'].map(p => (
                <label key={p} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox"
                    checked={localFilters.priorities.includes(p)}
                    onChange={() => handlePriorityToggle(p)}
                    style={{ accentColor: p === 'high' ? '#ef4444' : p === 'medium' ? '#f59e0b' : '#10b981' }}
                  />
                  <span style={{ color: p === 'high' ? '#ef4444' : p === 'medium' ? '#f59e0b' : '#10b981', textTransform: 'capitalize' }}>
                    {p}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Status Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Status</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {[
                { val: 'planning', label: 'Planning', color: '#f59e0b' },
                { val: 'active', label: 'Active', color: '#3b82f6' },
                { val: 'in_progress', label: 'In Progress', color: '#8b5cf6' },
                { val: 'on_hold', label: 'On Hold', color: '#6b7280' },
                { val: 'completed', label: 'Completed', color: '#10b981' },
                { val: 'cancelled', label: 'Cancelled', color: '#ef4444' }
              ].map(s => (
                <label key={s.val} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={localFilters.statuses.includes(s.val)}
                    onChange={() => handleStatusToggle(s.val)}
                  />
                  <span style={{ color: s.color }}>{s.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Client Name */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Client Name</label>
            <SearchableMultiSelect
              values={selectedClients}
              onChange={(vals) => setLocalFilters({ ...localFilters, clientNames: vals, clientName: '' })}
              options={clientNameOptions}
              placeholder="Select client(s)"
            />
          </div>

          {/* Progress */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Progress</label>
            </div>
            <ProgressRangeSelector
              value={localFilters.progressRanges}
              onChange={(ranges) => setLocalFilters({ ...localFilters, progressRanges: ranges })}
            />
          </div>

          {/* Sort By */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Sort By</label>
            <div style={{ display: 'flex', gap: '10px' }}>
              <select 
                className="form-control" 
                style={{ flex: 1 }}
                value={localFilters.sortBy.field}
                onChange={e => setLocalFilters({ ...localFilters, sortBy: { ...localFilters.sortBy, field: e.target.value }})}
              >
                <option value="created_at">Created Date</option>
                <option value="name">Project Name</option>
                <option value="priority">Priority</option>
                <option value="status">Status</option>
              </select>
              <select 
                className="form-control" 
                style={{ flex: 1 }}
                value={localFilters.sortBy.order}
                onChange={e => setLocalFilters({ ...localFilters, sortBy: { ...localFilters.sortBy, order: e.target.value }})}
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </select>
            </div>
          </div>

        </div>

        <div style={{ padding: '20px', borderTop: '1px solid #e2e8f0', display: 'flex', gap: '12px' }}>
          <button 
            className="btn btn-secondary" 
            style={{ flex: 1 }}
            onClick={() => {
              onReset();
            }}
          >
            Reset
          </button>
          <button 
            className="btn btn-primary" 
            style={{ flex: 1 }}
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
      
      <style>
        {`
          @keyframes slideInRight {
            from { transform: translateX(100%); }
            to { transform: translateX(0); }
          }
        `}
      </style>
    </>
  );
};
