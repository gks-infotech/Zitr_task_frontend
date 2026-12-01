import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { ProgressRangeSelector, useLiveFilters } from './filters/filterHelpers';
import { SearchableMultiSelect, asStringArray } from './filters/SearchableMultiSelect';

interface TaskFilterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  filters: any;
  onApply: (filters: any) => void;
  onReset: () => void;
}

export const TaskFilterPanel: React.FC<TaskFilterPanelProps> = ({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset
}) => {
  const [localFilters, setLocalFilters] = useLiveFilters(filters, isOpen, onApply);
  const { users: assignees } = useUsersQuery({ enabled: isOpen });
  const { data: projectsData } = useQuery({
    queryKey: ['projects-filter-options'],
    queryFn: async () => (await api.get('/projects/v1/projects-options/')).data,
    enabled: isOpen,
    staleTime: 5 * 60_000,
  });
  const { data: tasksListData } = useQuery({
    queryKey: ['tasks-filter-options'],
    queryFn: async () => (await api.get('/tasks/v1/tasks-options/')).data,
    enabled: isOpen,
    staleTime: 5 * 60_000,
  });
  const projects: any[] = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const tasksData: any[] = tasksListData?.results || (Array.isArray(tasksListData) ? tasksListData : []);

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

  const projectOptions = projects.map(p => ({ value: String(p.id), label: p.name }));
  const assigneeOptions = assignees.map(a => ({ value: String(a.id), label: a.full_name || (a.first_name ? `${a.first_name} ${a.last_name}` : a.email) }));

  const selectedProjects = asStringArray(localFilters.projects ?? localFilters.project);
  const selectedAssignees = asStringArray(localFilters.assignees ?? localFilters.assignee);
  const selectedTaskNames = asStringArray(localFilters.taskNames ?? localFilters.taskName);

  const availableTasks = selectedProjects.length
    ? tasksData.filter((t: any) => selectedProjects.includes(String(t.project)))
    : tasksData;
  // Task titles only (subtask titles belong on the Subtasks filter panel)
  const taskNameOptions = Array.from(
    new Set(availableTasks.map((t: any) => t.title).filter(Boolean)),
  ).map((name) => ({ value: name as string, label: name as string }));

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
          
          {/* Task Name Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Task Name</label>
            <SearchableMultiSelect
              values={selectedTaskNames}
              onChange={(vals) => setLocalFilters({ ...localFilters, taskNames: vals, taskName: '' })}
              options={taskNameOptions}
              placeholder="Select task name(s)"
            />
          </div>

          {/* Project Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Project</label>
            <SearchableMultiSelect
              values={selectedProjects}
              onChange={(vals) => setLocalFilters({ ...localFilters, projects: vals, project: '' })}
              options={projectOptions}
              placeholder="Select project(s)"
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
                { val: 'created', label: 'Created', color: '#64748b' },
                { val: 'in_progress', label: 'In Progress', color: '#3b82f6' },
                { val: 'pending', label: 'Pending', color: '#f59e0b' },
                { val: 'completed', label: 'Completed', color: '#10b981' },
                { val: 'on_hold', label: 'On Hold', color: '#8b5cf6' },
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

          {/* Due Date */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Due Date</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input 
                type="date" 
                className="form-control" 
                style={{ flex: 1, fontSize: '13px' }}
                value={localFilters.dateRange.start}
                onChange={e => setLocalFilters({ ...localFilters, dateRange: { ...localFilters.dateRange, start: e.target.value }})}
              />
              <span style={{ color: '#94a3b8' }}>→</span>
              <input 
                type="date" 
                className="form-control" 
                style={{ flex: 1, fontSize: '13px' }}
                value={localFilters.dateRange.end}
                onChange={e => setLocalFilters({ ...localFilters, dateRange: { ...localFilters.dateRange, end: e.target.value }})}
              />
            </div>
          </div>

          {/* Assignee */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: '#334155' }}>Assignee</label>
            <SearchableMultiSelect
              values={selectedAssignees}
              onChange={(vals) => setLocalFilters({ ...localFilters, assignees: vals, assignee: '' })}
              options={assigneeOptions}
              placeholder="Select assignee(s)"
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
                <option value="due_date">Due Date</option>
                <option value="created_at">Created Date</option>
                <option value="priority">Priority</option>
              </select>
              <select 
                className="form-control" 
                style={{ flex: 1 }}
                value={localFilters.sortBy.order}
                onChange={e => setLocalFilters({ ...localFilters, sortBy: { ...localFilters.sortBy, order: e.target.value }})}
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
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
