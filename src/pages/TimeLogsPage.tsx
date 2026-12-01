import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useViewMode } from '../hooks/useViewMode';
import { useUserTableColumns } from '../hooks/useUserTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../lib/tableColumns';
import { useResizableTableColumns, ResizableTh } from '../hooks/useResizableTableColumns';
import { toast } from 'react-hot-toast';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Pagination } from '../components/ui/Pagination';
import { ActiveFiltersBar } from '../components/filters/filterHelpers';
import { api } from '../lib/api';
import {
  Search, ChevronDown, Calendar, Filter, MoreVertical, LayoutGrid, List, Plus,
  Clock, Briefcase, RefreshCw, MessageSquare, Tag, Users,
  BarChart2, XCircle, TrendingUp, FileText,
  CheckCircle, Edit3, ChevronLeft, ChevronRight, X
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { useOrgFormatters } from '../hooks/useOrgFormatters';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PROJECT_COLORS = [
  { color: '#3B82F6', bg: '#EFF6FF' },
  { color: '#10B981', bg: '#ECFDF5' },
  { color: '#A855F7', bg: '#FAF5FF' },
  { color: '#F97316', bg: '#FFF7ED' },
  { color: '#EAB308', bg: '#FEFCE8' },
  { color: '#06B6D4', bg: '#ECFEFF' },
  { color: '#EC4899', bg: '#FDF2F8' },
  { color: '#8B5CF6', bg: '#F5F3FF' },
];

const formatHours = (hours: number): string => {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
};

const formatHoursFromDecimal = (val: string | number | null | undefined): string => {
  if (val === null || val === undefined) return '0h';
  const num = parseFloat(String(val));
  if (isNaN(num)) return '0h';
  return formatHours(num);
};

const getProjectColor = (index: number) => PROJECT_COLORS[index % PROJECT_COLORS.length];

const getInitials = (name: string): string => {
  if (!name) return '??';
  return String(name).split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');
};

const colorFromString = (str: string) => PROJECT_COLORS[(str?.charCodeAt(0) || 0) % PROJECT_COLORS.length];

const CATEGORY_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  task_time:     { label: 'Task',       color: '#3B82F6', bg: '#EFF6FF' },
  revision_time: { label: 'Rework',     color: '#EF4444', bg: '#FEF2F2' },
  subtask_time:  { label: 'Action',    color: '#8B5CF6', bg: '#F5F3FF' },
  followup_time: { label: 'Follow-up',  color: '#F59E0B', bg: '#FEF3C7' },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  in_progress:        { label: 'In Progress',  color: '#2563EB', bg: '#EFF6FF' },
  completed:          { label: 'Completed',     color: '#059669', bg: '#ECFDF5' },
  created:            { label: 'Created',       color: '#64748B', bg: '#F1F5F9' },
  on_hold:            { label: 'On Hold',       color: '#D97706', bg: '#FFFBEB' },
  blocked:            { label: 'Blocked',       color: '#DC2626', bg: '#FEF2F2' },
  under_review:       { label: 'Under Review',  color: '#0891B2', bg: '#ECFEFF' },
  revision_needed:    { label: 'Rework',        color: '#EA580C', bg: '#FFF7ED' },
  waiting_for_client: { label: 'Client Wait',   color: '#7C3AED', bg: '#F5F3FF' },
};

const DATE_RANGE_OPTIONS = [
  { label: 'All Time',     value: '' },
  { label: 'Today',        value: 'today' },
  { label: 'This Week',    value: 'this_week' },
  { label: 'This Month',   value: 'this_month' },
  { label: 'Last 7 Days',  value: 'last_7_days' },
  { label: 'Last 30 Days', value: 'last_30_days' },
];

const CATEGORY_OPTIONS = [
  { label: 'All Categories', value: '' },
  { label: 'Task',           value: 'task_time' },
  { label: 'Rework',         value: 'revision_time' },
  { label: 'Action',        value: 'subtask_time' },
  { label: 'Follow-up',      value: 'followup_time' },
];

// ─── FilterDropdown Component (Portal-based to escape CSS stacking contexts) ──

interface DropdownOption { label: string; value: string; }

interface FilterDropdownProps {
  label: string;
  selectedLabel: string;
  options: DropdownOption[];
  value: string | string[];
  onChange: (val: any) => void;
  icon?: React.ReactNode;
  isFirst?: boolean;
  isMultiSelect?: boolean;
}

const FilterDropdown: React.FC<FilterDropdownProps> = ({
  label, selectedLabel, options, value, onChange, icon, isFirst = false, isMultiSelect = false
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [dropPos, setDropPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef   = useRef<HTMLDivElement>(null);

  const updatePos = useCallback(() => {
    if (triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      setDropPos({ top: r.bottom + window.scrollY + 6, left: r.left + window.scrollX });
    }
  }, []);

  const handleTriggerClick = () => {
    if (!open) { updatePos(); }
    setOpen(o => !o);
    setSearch('');
  };

  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      const t = triggerRef.current;
      const p = panelRef.current;
      if (t && !t.contains(e.target as Node) && p && !p.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener('scroll', updatePos, true);
    window.addEventListener('resize', updatePos);
    return () => {
      window.removeEventListener('scroll', updatePos, true);
      window.removeEventListener('resize', updatePos);
    };
  }, [open, updatePos]);

  const filtered = options.filter(o => String(o.label || '').toLowerCase().includes(search.toLowerCase()));

  const isSelected = (optVal: string) => {
    if (isMultiSelect) return Array.isArray(value) && value.includes(optVal);
    return value === optVal;
  };

  const hasValue = isMultiSelect ? (Array.isArray(value) && value.length > 0) : !!value;

  const handleSelect = (optVal: string) => {
    if (isMultiSelect) {
      if (optVal === '') {
        onChange([]);
        setOpen(false);
        setSearch('');
      } else {
        const current = Array.isArray(value) ? value : [];
        if (current.includes(optVal)) {
          onChange(current.filter(v => v !== optVal));
        } else {
          onChange([...current, optVal]);
        }
      }
    } else {
      onChange(optVal);
      setOpen(false);
      setSearch('');
    }
  };

  const clearSelection = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(isMultiSelect ? [] : '');
    setOpen(false);
  };

  return (
    <div
      ref={triggerRef}
      style={{
        display: 'flex', flexDirection: 'column',
        padding: '0 14px',
        borderLeft: isFirst ? 'none' : '1px solid #E2E8F0',
        flexShrink: 0, cursor: 'pointer',
      }}
    >
      <span style={{ fontSize: 11, color: '#94A3B8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 3 }}>
        {label}
      </span>
      <div
        onClick={handleTriggerClick}
        style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 600, color: hasValue ? '#059669' : '#0F172A', userSelect: 'none' }}
      >
        {icon && <span style={{ color: hasValue ? '#059669' : '#64748B', display: 'flex' }}>{icon}</span>}
        <span style={{ whiteSpace: 'nowrap', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {selectedLabel}
        </span>
        {hasValue && (
          <span
            onClick={clearSelection}
            style={{ color: '#94A3B8', display: 'flex', alignItems: 'center', lineHeight: 1 }}
            title="Clear"
          >
            <X size={12} />
          </span>
        )}
        <ChevronDown size={13} style={{ flexShrink: 0, transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }} />
      </div>

      {open && ReactDOM.createPortal(
        <div
          ref={panelRef}
          style={{
            position: 'absolute',
            top: dropPos.top,
            left: dropPos.left,
            zIndex: 99999,
            background: 'var(--color-surface)',
            border: '1px solid #E2E8F0',
            borderRadius: 10,
            boxShadow: '0 16px 40px rgba(0,0,0,0.16)',
            minWidth: 210,
            maxWidth: 300,
            overflow: 'hidden',
          }}
        >
          {options.length > 5 && (
            <div style={{ padding: '10px 12px', borderBottom: '1px solid #F1F5F9' }}>
              <div style={{ display: 'flex', alignItems: 'center', background: '#F8FAFC', borderRadius: 6, padding: '6px 10px', gap: 6 }}>
                <Search size={13} color="#94A3B8" />
                <input
                  autoFocus
                  type="text"
                  placeholder="Search"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 13, width: '100%', color: '#0F172A' }}
                />
              </div>
            </div>
          )}
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>No results</div>
            ) : filtered.map(opt => {
              const selected = isSelected(opt.value);
              return (
                <div
                  key={opt.value}
                  onClick={() => handleSelect(opt.value)}
                  style={{
                    padding: '9px 14px', cursor: 'pointer', fontSize: 13,
                    fontWeight: selected ? 700 : 400,
                    color: selected ? '#059669' : '#334155',
                    background: selected ? '#ECFDF5' : 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    transition: 'background 0.1s',
                  }}
                  onMouseEnter={e => { if (!selected) (e.currentTarget as HTMLDivElement).style.background = '#F8FAFC'; }}
                  onMouseLeave={e => { if (!selected) (e.currentTarget as HTMLDivElement).style.background = selected ? '#ECFDF5' : 'transparent'; }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {isMultiSelect && opt.value !== '' && (
                      <div style={{ width: 14, height: 14, borderRadius: 3, border: `1px solid ${selected ? '#059669' : '#CBD5E1'}`, background: selected ? '#059669' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {selected && <CheckCircle size={10} color="#fff" />}
                      </div>
                    )}
                    {opt.label}
                  </div>
                  {!isMultiSelect && selected && <CheckCircle size={14} color="#059669" />}
                </div>
              );
            })}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

// ─── Sub-components ───────────────────────────────────────────────────────────

const DonutChart = ({ stages = [] }: { stages: any[] }) => {
  let acc = 0;
  const gradientStops = stages.map(s => {
    const start = acc;
    acc += s.pct;
    return `${s.color} ${start}% ${acc}%`;
  }).join(', ');
  
  const background = stages.length === 0 
    ? '#F1F5F9' 
    : `conic-gradient(${gradientStops})`;

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', width: 140, height: 140 }}>
      <div style={{
        width: 140, height: 140, borderRadius: '50%',
        background,
        position: 'absolute'
      }} />
      <div style={{ width: 90, height: 90, borderRadius: '50%', background: 'var(--color-surface)', position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>By Stage</div>
        <div style={{ fontSize: 10, color: '#64748B' }}>Breakdown</div>
      </div>
    </div>
  );
};


const ToggleSwitch = ({ checked }: { checked: boolean }) => (
  <div style={{ width: 36, height: 20, borderRadius: 10, background: checked ? '#10B981' : '#CBD5E1', position: 'relative', flexShrink: 0 }}>
    <div style={{ position: 'absolute', top: 2, left: checked ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: 'var(--color-surface)', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
  </div>
);

// ─── Main Page ────────────────────────────────────────────────────────────────

const TimeLogsPage: React.FC = () => {
  const { formatDate } = useOrgFormatters();
  const { user } = useAuth();
  const location = useLocation();
  
  const userRole = String(user?.role || '').toLowerCase();
  const showEmployeeFilter = userRole === 'admin' || userRole === 'manager' || userRole === 'coordinator';

  // Read initial user from query params
  const searchParams = new URLSearchParams(location.search);
  const initialUserId = searchParams.get('user');
  const isFromTeamWorkload = searchParams.get('from') === 'team-workload';
  const navigate = useNavigate();

  const initialProjectId = searchParams.get('project');

  const [viewMode, setViewMode] = useViewMode('timeLogsPage', initialUserId ? 'tile' : 'table');
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.time_logs, []);
  const { visibleColumns } = useUserTableColumns('time_logs', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'time_logs',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [showAllRework, setShowAllRework] = useState(false);
  const [showAllStages, setShowAllStages] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  // Shared filter state (used by both tile overview filters and table filters)
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState<string[]>(initialProjectId ? [initialProjectId] : []);
  const [employeeFilter, setEmployeeFilter] = useState<string[]>(initialUserId ? [initialUserId] : []);
  const [stageFilter, setStageFilter] = useState<string[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string[]>([]);
  const [dateRangeFilter, setDateRangeFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // ── Fetch lookup data for dropdowns ─────────────────────────────────────────
  const { data: projectsData } = useQuery<any>({
    queryKey: ['projects_list'],
    queryFn: async () => { const r = await api.get('/projects/v1/projects-options/'); return r.data; },
    staleTime: 60_000,
  });

  const { users: usersList } = useUsersQuery();
  const usersData = { results: usersList };

  const { data: stagesData } = useQuery<any>({
    queryKey: ['stages_list'],
    queryFn: async () => { const r = await api.get('/projects/v1/stage-instances-options/'); return r.data; },
    staleTime: 60_000,
  });

  // Build dropdown options from fetched data
  const projectOptions = useMemo(() => {
    const list: any[] = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
    return [
      { label: 'All Projects', value: '' },
      ...list.map(p => ({ label: p.name || 'Unknown', value: String(p.id) }))
    ];
  }, [projectsData]);

  const employeeOptions = useMemo(() => {
    const list: any[] = usersData?.results || (Array.isArray(usersData) ? usersData : []);
    return [
      { label: 'All Employees', value: '' },
      ...list.map(u => ({ label: u.full_name || u.email || 'Unknown', value: String(u.id) }))
    ];
  }, [usersData]);

  const stageOptions = useMemo(() => {
    const list: any[] = stagesData?.results || (Array.isArray(stagesData) ? stagesData : []);
    const unique = Array.from(new Set(list.map(s => s.name || s.stage_name || '')))
      .filter(Boolean)
      .sort();
    return [
      { label: 'All Stages', value: '' },
      ...unique.map(s => ({ label: s, value: s }))
    ];
  }, [stagesData]);

  // Determine display labels
  const projectLabel = projectFilter.length === 0 ? 'All Projects' : projectFilter.length === 1 ? projectOptions.find(o => o.value === projectFilter[0])?.label || 'Project' : `${projectFilter.length} Projects`;
  const employeeLabel = employeeFilter.length === 0 ? 'All Employees' : employeeFilter.length === 1 ? employeeOptions.find(o => o.value === employeeFilter[0])?.label || 'Employee' : `${employeeFilter.length} Employees`;
  const stageLabel = stageFilter.length === 0 ? 'All Stages' : stageFilter.length === 1 ? stageOptions.find(o => o.value === stageFilter[0])?.label || 'Stage' : `${stageFilter.length} Stages`;
  const categoryLabel = categoryFilter.length === 0 ? 'All Categories' : categoryFilter.length === 1 ? CATEGORY_OPTIONS.find(o => o.value === categoryFilter[0])?.label || 'Category' : `${categoryFilter.length} Categories`;
  const dateRangeLabel = DATE_RANGE_OPTIONS.find(o => o.value === dateRangeFilter)?.label || 'All Time';

  // ── Tile view overview (KPI + project tiles) ─────────────────────────────
  const { data: overviewData, isLoading } = useQuery<any>({
    queryKey: ['project_time_overview', search, projectFilter.join(','), employeeFilter.join(','), stageFilter.join(','), categoryFilter.join(','), dateRangeFilter],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (search)                     params['search']       = search;
      if (projectFilter.length > 0)   params['project']      = projectFilter.join(',');
      if (employeeFilter.length > 0)  params['user']         = employeeFilter.join(',');
      if (stageFilter.length > 0)     params['stage']        = stageFilter.join(',');
      if (categoryFilter.length > 0)  params['category']     = categoryFilter.join(',');
      if (dateRangeFilter)            params['date_range']   = dateRangeFilter;
      const r = await api.get(`/time-logs/v1/time-log-project-time-overview/?${new URLSearchParams(params)}`);
      return r.data;
    },
    staleTime: 60_000,
  });

  // ── Table view: live time log rows ───────────────────────────────────────
  const { data: timeLogsData, isLoading: tableLoading } = useQuery<any>({
    queryKey: ['time_logs_table', page, search, projectFilter.join(','), employeeFilter.join(','), stageFilter.join(','), categoryFilter.join(','), dateRangeFilter],
    queryFn: async () => {
      const params: Record<string, string> = { page: String(page), page_size: String(pageSize) };
      if (search)                     params['search']       = search;
      if (projectFilter.length > 0)   params['project']      = projectFilter.join(',');
      if (employeeFilter.length > 0)  params['user']         = employeeFilter.join(',');
      if (stageFilter.length > 0)     params['stage']        = stageFilter.join(',');
      if (categoryFilter.length > 0)  params['category']     = categoryFilter.join(',');
      if (dateRangeFilter)            params['date_range']   = dateRangeFilter;
      const r = await api.get(`/time-logs/v1/time-logs-list/?${new URLSearchParams(params)}`);
      return r.data;
    },
    enabled: viewMode === 'table',
    staleTime: 30_000,
  });

  const kpis = overviewData?.kpis;
  const projects: any[] = overviewData?.projects || [];

  const kpiCards = useMemo(() => {
    if (!kpis) return null;
    const total      = kpis.total || 0;
    const thisWeek   = kpis.this_week || 0;
    const thisMonth  = kpis.this_month || 0;
    const revPct     = total > 0 ? Math.round((kpis.revision_time / total) * 100 * 10) / 10 : 0;
    return [
      { id: 'total',    title: 'Total Logged',  value: formatHours(total),                  sub: 'All Time',              icon: Clock,     color: '#059669', bg: '#D1FAE5' },
      { id: 'week',     title: 'This Week',      value: formatHours(thisWeek),               sub: 'Current Week',          icon: Calendar,  color: '#3B82F6', bg: '#DBEAFE' },
      { id: 'month',    title: 'This Month',     value: formatHours(thisMonth),              sub: 'Current Month',         icon: BarChart2, color: '#8B5CF6', bg: '#EDE9FE' },
      { id: 'today',    title: 'Today',          value: formatHours(kpis.today||0),          sub: 'Goal: 8h 00m',          icon: Clock,     color: '#06B6D4', bg: '#ECFEFF' },
      { id: 'rework',   title: 'Rework Hours',   value: formatHours(kpis.revision_time||0), sub: `Rework ${revPct}%`,     icon: RefreshCw, color: '#EF4444', bg: '#FEE2E2' },
    ];
  }, [kpis]);

  const topProjects   = projects.slice(0, 5);
  const allReworkProjects = useMemo(() => {
    const list = projects.filter(p => p.revision_time > 0).sort((a,b) => b.revision_time - a.revision_time);
    const max  = list[0]?.revision_time || 1;
    return list.map(p => ({ id: p.id, name: p.name, time: formatHours(p.revision_time), pct: Math.round((p.revision_time/max)*100) }));
  }, [projects]);
  const reworkProjects = allReworkProjects.slice(0, 5);
  const totalReworkHours = useMemo(() => projects.reduce((s,p) => s + p.revision_time, 0), [projects]);

  const STAGE_COLORS = ['#38BDF8', '#34D399', '#FBBF24', '#C084FC', '#F472B6', '#A78BFA', '#FCA5A5', '#818CF8'];
  const stageBreakdown = useMemo(() => {
    const raw = overviewData?.stage_breakdown || [];
    return raw.map((s: any, i: number) => ({
      ...s,
      color: STAGE_COLORS[i % STAGE_COLORS.length]
    }));
  }, [overviewData?.stage_breakdown]);

  const timeLogs: any[]   = timeLogsData?.results || (Array.isArray(timeLogsData) ? timeLogsData : []);
  const totalCount: number = timeLogsData?.count || 0;
  const totalPages         = Math.max(1, Math.ceil(totalCount / pageSize));

  const resetPage = () => setPage(1);

  // Active filter count badge
  const activeFilters = [
    ...(projectFilter), ...(employeeFilter), ...(stageFilter), ...(categoryFilter), dateRangeFilter
  ].filter(Boolean).length;

  // ─── Shared filter bar ────────────────────────────────────────────────────
  // NOTE: Defined as a useMemo JSX block (NOT an inline component) so React
  // can reconcile DOM nodes directly across renders. If defined as a component
  // inside the parent, React treats it as a new type on every render and
  // unmounts/remounts it — which causes the search input to lose focus after
  // each keystroke.
  const filterBar = useMemo(() => (
    <div className="card" style={{ padding: '10px 16px', marginBottom: 20, display: 'flex', gap: 0, alignItems: 'center', flexWrap: 'nowrap', overflowX: 'auto' }}>
      {/* Search */}
      <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: 6, padding: '6px 12px', width: 300, flexShrink: 0, marginRight: 12, background: '#F8FAFC' }}>
        <Search size={15} color="#94A3B8" style={{ marginRight: 8, flexShrink: 0 }} />
        <input
          type="text"
          placeholder="Search tasks, employees, projects..."
          value={search}
          onChange={e => { setSearch(e.target.value); resetPage(); }}
          style={{ border: 'none', outline: 'none', width: '100%', fontSize: 13, color: '#0F172A', background: 'transparent' }}
        />
        {search && <X size={13} color="#94A3B8" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={() => { setSearch(''); resetPage(); }} />}
      </div>

      <FilterDropdown
        label="Project" selectedLabel={projectLabel} options={projectOptions}
        value={projectFilter} onChange={v => { setProjectFilter(v); resetPage(); }}
        isFirst={true} isMultiSelect={true}
      />
      {showEmployeeFilter && (
        <FilterDropdown
          label="Employee" selectedLabel={employeeLabel} options={employeeOptions}
          value={employeeFilter} onChange={v => { setEmployeeFilter(v); resetPage(); }}
          isMultiSelect={true}
        />
      )}
      <FilterDropdown
        label="Stage" selectedLabel={stageLabel} options={stageOptions}
        value={stageFilter} onChange={v => { setStageFilter(v); resetPage(); }}
        isMultiSelect={true}
      />
      <FilterDropdown
        label="Category" selectedLabel={categoryLabel} options={CATEGORY_OPTIONS}
        value={categoryFilter} onChange={v => { setCategoryFilter(v); resetPage(); }}
        isMultiSelect={true}
      />
      <FilterDropdown
        label="Date Range" selectedLabel={dateRangeLabel} options={DATE_RANGE_OPTIONS}
        value={dateRangeFilter} onChange={v => { setDateRangeFilter(v); resetPage(); }}
        icon={<Calendar size={13} />}
      />

    </div>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [search, projectLabel, projectOptions, projectFilter, showEmployeeFilter, employeeLabel, employeeOptions, employeeFilter, stageLabel, stageOptions, stageFilter, categoryLabel, categoryFilter, dateRangeLabel, dateRangeFilter, activeFilters, resetPage]);

  // ── Derived: filtered + sorted full projects list for modal ─────────────────
  const allProjectsSorted = useMemo(() => {
    return [...projects].sort((a, b) => b.total_hours - a.total_hours);
  }, [projects]);

  const filteredModalProjects = useMemo(() => {
    if (!projectSearch.trim()) return allProjectsSorted;
    const q = projectSearch.toLowerCase();
    return allProjectsSorted.filter(p => String(p.name || '').toLowerCase().includes(q));
  }, [allProjectsSorted, projectSearch]);

  if (isLoading && viewMode === 'tile') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300, color: '#64748B', flexDirection: 'column', gap: 12 }}>
        <RefreshCw size={24} />
        <span>Loading time log data...</span>
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: 60 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {isFromTeamWorkload && (
            <button 
              onClick={() => navigate('/team-workload')} 
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px',
                background: '#F1F5F9', color: '#475569', border: 'none', borderRadius: 8,
                fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.background = '#E2E8F0'}
              onMouseLeave={e => e.currentTarget.style.background = '#F1F5F9'}
            >
              <ChevronLeft size={16} /> Back
            </button>
          )}
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: '#0F172A' }}>Time Logs</h1>
            <p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 13 }}>Track and analyze time spent across projects, tasks and rework.</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ display: 'flex', border: '1px solid #E2E8F0', borderRadius: 6, overflow: 'hidden' }}>
            <button onClick={() => { setViewMode('table'); setPage(1); }} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: viewMode === 'table' ? '#059669' : '#fff', color: viewMode === 'table' ? '#fff' : '#64748B', border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}>
              <List size={16} /> Table View
            </button>
            <button onClick={() => setViewMode('tile')} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: viewMode === 'tile' ? '#059669' : '#fff', color: viewMode === 'tile' ? '#fff' : '#64748B', border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}>
              <LayoutGrid size={16} /> Tile View
            </button>
          </div>

        </div>
      </div>

      {/* KPI Cards — same for both views */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 16, marginBottom: 24 }}>
        {(kpiCards || []).map((kpi: any) => (
          <div key={kpi.id} className="card" style={{ padding: '16px', overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{ width: 40, height: 40, borderRadius: '50%', background: kpi.bg, color: kpi.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <kpi.icon size={20} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#64748B', fontWeight: 500, marginBottom: 4 }}>{kpi.title}</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>{kpi.value}</div>
                <div style={{ fontSize: 11, color: '#94A3B8' }}>{kpi.sub}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Shared filter bar */}
      {filterBar}
      <ActiveFiltersBar
        active={activeFilters > 0 || !!search}
        resultCount={viewMode === 'table' && !tableLoading ? totalCount : null}
        onClear={() => { setProjectFilter([]); setEmployeeFilter([]); setStageFilter([]); setCategoryFilter([]); setDateRangeFilter(''); setSearch(''); resetPage(); }}
      />

      {/* ─── TABLE VIEW ─── */}
      {viewMode === 'table' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {tableLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 220, color: '#64748B', flexDirection: 'column', gap: 12 }}>
              <RefreshCw size={20} />
              <span style={{ fontSize: 13 }}>Loading time logs...</span>
            </div>
          ) : (
            <div style={{ overflowX: 'auto', width: '100%' }}>
              <table
                style={{
                  tableLayout: 'fixed',
                  width: 'max-content',
                  minWidth: `max(100%, ${totalMinWidth}px)`,
                  borderCollapse: 'collapse',
                  fontSize: 13,
                }}
              >
                <thead>
                  <tr style={{ borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                    {columns.map(col => (
                      <ResizableTh
                        key={col.id}
                        colKey={col.id}
                        width={colStyle(col.id).width as number}
                        onResizeStart={startResize}
                        style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#0C8D71', whiteSpace: 'nowrap' }}
                      >
                        {col.label}
                      </ResizableTh>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {timeLogs.length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(columns.length, 1)} style={{ padding: '48px', textAlign: 'center', color: '#94A3B8', fontSize: 14 }}>
                        <Clock size={32} style={{ marginBottom: 12, opacity: 0.4, display: 'block', margin: '0 auto 12px' }} />
                        No time log entries found.
                      </td>
                    </tr>
                  ) : timeLogs.map((log: any, idx: number) => {
                    const cat        = CATEGORY_CONFIG[log.category] || { label: log.category, color: '#64748B', bg: '#F1F5F9' };
                    const statusCfg  = STATUS_CONFIG[log.task_status_at_log || ''] || { label: (log.task_status_at_log || '').replace(/_/g, ' '), color: '#64748B', bg: '#F1F5F9' };
                    const { color: uC, bg: uBg } = colorFromString(log.user_name || '');
                    const { color: pC, bg: pBg } = colorFromString(log.project_name || '');
                    const isRework   = log.category === 'revision_time' || log.task_status_at_log === 'revision_needed';

                    return (
                      <tr key={log.id}
                        style={{ borderBottom: '1px solid #F1F5F9', background: idx % 2 === 0 ? '#fff' : '#FAFAFA', transition: 'background 0.1s' }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#F0FDF4')}
                        onMouseLeave={e => (e.currentTarget.style.background = idx % 2 === 0 ? '#fff' : '#FAFAFA')}
                      >
                        {columns.map((col) => {
                          switch (col.id) {
                            case 'date':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', whiteSpace: 'nowrap', color: '#475569', fontWeight: 500, overflow: 'hidden' }}>
                                  {log.date_of_work ? formatDate(log.date_of_work) : '—'}
                                </td>
                              );
                            case 'employee':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
                                    <div style={{ width: 28, height: 28, borderRadius: '50%', background: uBg, color: uC, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                                      {getInitials(log.user_name || '?')}
                                    </div>
                                    <span style={{ fontWeight: 600, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis' }}>{log.user_name || '—'}</span>
                                  </div>
                                </td>
                              );
                            case 'project':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
                                    <div style={{ width: 26, height: 26, borderRadius: 5, background: pBg, color: pC, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>
                                      {(log.project_code || log.project_name || '??').substring(0, 2).toUpperCase()}
                                    </div>
                                    <span style={{ fontWeight: 600, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis' }}>{log.project_name || '—'}</span>
                                  </div>
                                </td>
                              );
                            case 'task':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                                  <div style={{ fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{log.linked_object_name || '—'}</div>
                                  <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{log.linked_object_type || ''}{log.stage ? ` · ${log.stage}` : ''}</div>
                                </td>
                              );
                            case 'task_type':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                                  <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: cat.bg, color: cat.color, whiteSpace: 'nowrap' }}>{cat.label}</span>
                                </td>
                              );
                            case 'hours':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                                  {formatHoursFromDecimal(log.hours_spent)}
                                </td>
                              );
                            case 'rework_hours':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                                  {isRework
                                    ? <span style={{ fontWeight: 700, color: '#EF4444' }}>{formatHoursFromDecimal(log.hours_spent)}</span>
                                    : <span style={{ color: '#94A3B8' }}>0h 00m</span>
                                  }
                                </td>
                              );
                            case 'status':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                                  <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: statusCfg.bg, color: statusCfg.color, whiteSpace: 'nowrap' }}>{statusCfg.label}</span>
                                </td>
                              );
                            case 'notes':
                              return (
                                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                                  <span style={{ color: '#475569', fontSize: 12, display: 'block', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                                    {log.notes || <span style={{ color: '#CBD5E1' }}>—</span>}
                                  </span>
                                </td>
                              );
                            default: {
                              const raw = log[col.id] ?? log.custom_fields?.[col.id];
                              const display = raw == null || raw === ''
                                ? '—'
                                : (typeof raw === 'object'
                                  ? (raw.full_name || raw.name || raw.title || JSON.stringify(raw))
                                  : String(raw));
                              return <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{display}</td>;
                            }
                          }
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {!tableLoading && totalCount > 0 && (
            <div style={{ padding: '14px 20px', borderTop: '1px solid #E2E8F0', background: '#F8FAFC' }}>
              <Pagination
                currentPage={page}
                totalItems={totalCount}
                pageSize={pageSize}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      )}

      {/* ─── TILE VIEW ─── */}
      {viewMode === 'tile' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          {/* Time Logged by Project */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: '#0F172A' }}>Time Logged by Project</h3>
              <button onClick={() => setShowAllProjects(true)} style={{ background: 'none', border: 'none', color: '#3B82F6', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>View All</button>
            </div>
            {topProjects.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>No time logged yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {topProjects.map((p: any, i: number) => {
                  const { color, bg } = getProjectColor(i);
                  return (
                    <div key={p.id}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 6, background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{getInitials(p.name)}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                          <div style={{ fontSize: 11, color: '#94A3B8' }}>{p.task_count} Tasks &bull; {p.member_count} Members</div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#0F172A' }}>{formatHours(p.total_hours)}</div>
                          <div style={{ fontSize: 11, color: '#94A3B8' }}>{p.percentage}%</div>
                        </div>
                      </div>
                      <div style={{ height: 4, background: '#F1F5F9', borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${p.percentage}%`, background: color, transition: 'width 0.4s ease' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <button onClick={() => setShowAllProjects(true)} style={{ width: '100%', marginTop: 20, padding: '10px', background: 'transparent', border: '1px solid #E2E8F0', borderRadius: 6, fontSize: 13, fontWeight: 600, color: '#64748B', cursor: 'pointer' }}>
              View All Projects &rarr;
            </button>
          </div>

          {/* Rework Summary */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: '#0F172A' }}>Rework (Revision) Summary</h3>
              <button onClick={() => setShowAllRework(true)} style={{ background: 'none', border: 'none', color: '#3B82F6', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>View All</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 24 }}>
              {[
                { icon: <RefreshCw size={16} color="#EF4444" />, label: 'Total Rework Hours', value: formatHours(totalReworkHours) },
                { icon: <Edit3 size={16} color="#F59E0B" />, label: 'Projects with Rework', value: reworkProjects.length },
                { icon: <CheckCircle size={16} color="#10B981" />, label: 'Total Projects', value: projects.length },
              ].map(card => (
                <div key={card.label} style={{ padding: 12, background: '#F8FAFC', borderRadius: 8, textAlign: 'center' }}>
                  <div style={{ marginBottom: 4 }}>{card.icon}</div>
                  <div style={{ fontSize: 10, color: '#64748B' }}>{card.label}</div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{card.value}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#64748B', marginBottom: 12 }}>Top Rework Projects</div>
            {reworkProjects.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#94A3B8', fontSize: 13, padding: '16px 0' }}>No rework hours logged yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {reworkProjects.map(rp => (
                  <div key={rp.name} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ flex: 1, fontSize: 12, color: '#0F172A', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={rp.name}>{rp.name?.length > 10 ? rp.name.substring(0, 10) + '...' : rp.name}</div>
                    <div style={{ width: 80, height: 6, background: '#F1F5F9', borderRadius: 3, overflow: 'hidden', flexShrink: 0 }}>
                      <div style={{ height: '100%', width: `${rp.pct}%`, background: '#EF4444' }} />
                    </div>
                    <div style={{ width: 56, fontSize: 12, fontWeight: 600, textAlign: 'right', flexShrink: 0 }}>{rp.time}</div>
                    <div style={{ width: 38, fontSize: 11, color: '#94A3B8', textAlign: 'right', flexShrink: 0 }}>({rp.pct}%)</div>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => setShowAllRework(true)} style={{ width: '100%', marginTop: 20, background: 'transparent', border: 'none', fontSize: 13, fontWeight: 600, color: '#64748B', cursor: 'pointer', paddingTop: 8 }}>
              View Rework Details &rarr;
            </button>
          </div>

          {/* Time by Stage */}
          <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: '#0F172A' }}>Time by Stage</h3>
              <button onClick={() => setShowAllStages(true)} style={{ background: 'none', border: 'none', color: '#3B82F6', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>View All</button>
            </div>
            {/* Donut centered */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
              <DonutChart stages={stageBreakdown} />
            </div>
            {/* Legend below */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              {stageBreakdown.length === 0 ? (
                <div style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center' }}>No stage data available.</div>
              ) : stageBreakdown.slice(0, 6).map((s: any) => (
                <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                  <div style={{ flex: 1, fontSize: 12, color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }} title={s.name}>{s.name}</div>
                  <div style={{ fontSize: 12, color: '#94A3B8', fontWeight: 600, flexShrink: 0 }}>{s.pct}%</div>
                </div>
              ))}
              {stageBreakdown.length > 6 && (
                <div style={{ fontSize: 11, color: '#94A3B8', textAlign: 'center', marginTop: 2 }}>+{stageBreakdown.length - 6} more — <span style={{ color: '#3B82F6', cursor: 'pointer' }} onClick={() => setShowAllStages(true)}>View All</span></div>
              )}
            </div>
            <button onClick={() => setShowAllStages(true)} style={{ width: '100%', marginTop: 16, padding: '10px', background: 'transparent', border: '1px solid #E2E8F0', borderRadius: 6, fontSize: 13, fontWeight: 600, color: '#64748B', cursor: 'pointer' }}>
              View Stage Details &rarr;
            </button>
          </div>
        </div>
      )}

      {/* ─── ALL PROJECTS MODAL (Portal) ─── */}
      {showAllProjects && ReactDOM.createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 24,
        }}>
          <div className="card" style={{
            width: '100%', maxWidth: 640, maxHeight: '90vh', background: 'var(--color-surface)',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid #E2E8F0' }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#0F172A' }}>All Projects Overview</h2>
                <div style={{ fontSize: 13, color: '#64748B', marginTop: 4 }}>Time logged across all active projects</div>
              </div>
              <button onClick={() => setShowAllProjects(false)} style={{ background: '#F1F5F9', border: 'none', width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748B' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '16px 24px', borderBottom: '1px solid #F1F5F9' }}>
              <div style={{ display: 'flex', alignItems: 'center', background: '#F8FAFC', borderRadius: 8, padding: '8px 12px', border: '1px solid #E2E8F0' }}>
                <Search size={16} color="#94A3B8" />
                <input
                  autoFocus
                  type="text"
                  placeholder="Search"
                  value={projectSearch}
                  onChange={e => setProjectSearch(e.target.value)}
                  style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 14, width: '100%', marginLeft: 8, color: '#0F172A' }}
                />
              </div>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, padding: '0 24px' }}>
              {filteredModalProjects.length === 0 ? (
                <div style={{ padding: '40px 20px', textAlign: 'center', color: '#94A3B8', fontSize: 14 }}>
                  No projects match your search.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', padding: '16px 0' }}>
                  {filteredModalProjects.map((p: any, i: number) => {
                    const { color, bg } = getProjectColor(i);
                    return (
                      <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 0', borderBottom: i < filteredModalProjects.length - 1 ? '1px solid #F1F5F9' : 'none' }}>
                        <div style={{ width: 44, height: 44, borderRadius: 10, background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700, flexShrink: 0 }}>
                          {getInitials(p.name)}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 15, fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                          <div style={{ fontSize: 13, color: '#64748B', marginTop: 2 }}>{p.task_count} Tasks &bull; {p.member_count} Members</div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontSize: 16, fontWeight: 700, color: '#0F172A' }}>{formatHours(p.total_hours)}</div>
                          <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                            {p.percentage > 0 ? `${p.percentage}% of total` : '0%'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ─── ALL REWORK MODAL (Portal) ─── */}
      {showAllRework && ReactDOM.createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        }}>
          <div className="card" style={{ width: '100%', maxWidth: 540, maxHeight: '90vh', background: 'var(--color-surface)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid #E2E8F0' }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#0F172A' }}>Rework Overview</h2>
                <div style={{ fontSize: 13, color: '#64748B', marginTop: 4 }}>Projects with revision time</div>
              </div>
              <button onClick={() => setShowAllRework(false)} style={{ background: '#F1F5F9', border: 'none', width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748B' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ overflowY: 'auto', flex: 1, padding: '0 24px' }}>
              {allReworkProjects.length === 0 ? (
                <div style={{ padding: '40px 20px', textAlign: 'center', color: '#94A3B8', fontSize: 14 }}>No rework hours logged yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', padding: '16px 0' }}>
                  {allReworkProjects.map(rp => (
                    <div key={rp.id || rp.name} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 0', borderBottom: '1px solid #F1F5F9' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rp.name}</div>
                      </div>
                      <div style={{ width: 120, height: 8, background: '#F1F5F9', borderRadius: 4, overflow: 'hidden', flexShrink: 0 }}>
                        <div style={{ height: '100%', width: `${rp.pct}%`, background: '#EF4444' }} />
                      </div>
                      <div style={{ width: 64, fontSize: 14, fontWeight: 700, textAlign: 'right', flexShrink: 0 }}>{rp.time}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ─── ALL STAGES MODAL (Portal) ─── */}
      {showAllStages && ReactDOM.createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        }}>
          <div className="card" style={{ width: '100%', maxWidth: 440, maxHeight: '90vh', background: 'var(--color-surface)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid #E2E8F0' }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#0F172A' }}>Time by Stage</h2>
                <div style={{ fontSize: 13, color: '#64748B', marginTop: 4 }}>Breakdown of logged hours</div>
              </div>
              <button onClick={() => setShowAllStages(false)} style={{ background: '#F1F5F9', border: 'none', width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748B' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ overflowY: 'auto', flex: 1, padding: '0 24px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', padding: '16px 0' }}>
                {stageBreakdown.length === 0 ? (
                  <div style={{ padding: '24px 0', textAlign: 'center', color: '#94A3B8', fontSize: 14 }}>No stage data available.</div>
                ) : stageBreakdown.map((s: any) => (
                  <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 0', borderBottom: '1px solid #F1F5F9' }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                    <div style={{ flex: 1, fontSize: 15, fontWeight: 500, color: '#0F172A' }}>{s.name}</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: '#475569' }}>{s.pct}%</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
};

export default TimeLogsPage;
