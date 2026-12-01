import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import {
  FolderKanban, AlertTriangle, CheckSquare, ClipboardCheck, Users, Clock, TrendingUp, TrendingDown, Activity, ArrowRight, Bell, Calendar, Plus, FileText, MessageSquare, Download, CheckCircle2, ThumbsUp, CalendarDays, CheckCircle, MoreHorizontal, AlertCircle, Search, ChevronRight
} from 'lucide-react';
import { TaskExpandedRow } from '../components/TaskExpandedRow';
import { TaskProgressModal } from '../components/TaskProgressModal';
import { AIAssistantCard } from '../components/coco/AIAssistantCard';
import { Pagination } from '../components/ui/Pagination';
import { useAuth } from '../contexts/AuthContext';
import { useTenant } from '../contexts/TenantContext';
import { Role } from '../lib/permissions';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import {
  formatLocalDate,
  formatLocalDateRangeLabel,
  inLocalDateRange,
  parseLocalDate,
  toLocalYmd,
  todayLocalStr,
} from '../utils/localDate';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import PermissionGate from '../lib/permissions/PermissionGate';
import { usePermission } from '../hooks/usePermission';
import { isTaskInProgressStatus, isTaskNotStartedStatus } from '../lib/taskStatus';

const MY_TASKS_PAGE_SIZE = 15;

// â”€â”€ Demo Data â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const taskTrendData = [
  { day: 'Mon', completed: 12, created: 18, overdue: 4 },
  { day: 'Tue', completed: 19, created: 15, overdue: 3 },
  { day: 'Wed', completed: 8, created: 22, overdue: 6 },
  { day: 'Thu', completed: 25, created: 20, overdue: 2 },
  { day: 'Fri', completed: 17, created: 12, overdue: 5 },
  { day: 'Sat', completed: 6, created: 4, overdue: 1 },
  { day: 'Sun', completed: 3, created: 2, overdue: 0 },
];

// projectStatusData is now dynamically generated below

const stageData = [
  { name: 'Concept', tasks: 12 },
  { name: 'Schematic', tasks: 8 },
  { name: 'Design', tasks: 15 },
  { name: 'Working', tasks: 10 },
  { name: 'Drawing', tasks: 6 },
  { name: 'Close', tasks: 3 },
];

const teamWorkload = [
  { name: 'Jane Smith', tasks: 12, completion: 78, avatar: 'JS' },
  { name: 'Priya Sharma', tasks: 9, completion: 82, avatar: 'PS' },
  { name: 'Rahul Patel', tasks: 15, completion: 56, avatar: 'RP' },
  { name: 'Neha Verma', tasks: 7, completion: 90, avatar: 'NV' },
  { name: 'Amit Kumar', tasks: 11, completion: 72, avatar: 'AK' },
];

const reviewQueue = [
  { title: 'Working Drawing — Rev 2', project: 'Villa 18', priority: 'high', due: '09:00 AM' },
  { title: '3D Views — Client Version', project: 'Commercial Complex', priority: 'medium', due: '02:00 PM' },
  { title: 'Material Sample Approval', project: 'Office Interior', priority: 'medium', due: '05:30 PM' },
];

const nearDeadline = [
  { name: 'Villa 18 — Working Drawings', days: 17, status: 'at-risk' },
  { name: 'Commercial Complex', days: 17, status: 'on-track' },
  { name: 'School Building — CD Phase', days: 20, status: 'on-track' },
  { name: 'Interior Project — Presentation', days: 22, status: 'on-track' },
];

const dummyOverdueByDept = [
  { dept: 'Structure', count: 34 },
  { dept: 'MEP', count: 28 },
  { dept: 'Interior', count: 18 },
  { dept: 'Site', count: 14 },
];

// â”€â”€ KPI Card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const KpiCard: React.FC<{
  label: string; value: number | string; icon: React.ReactNode;
  color: string; bgColor: string; trend?: string; trendUp?: boolean;
  onClick?: () => void;
}> = ({ label, value, icon, color, bgColor, trend, trendUp, onClick }) => (
  <div className="kpi-card" onClick={onClick} style={{ cursor: onClick ? 'pointer' : 'default' }}>
    <div className="kpi-icon" style={{ background: bgColor, color }}>
      {icon}
    </div>
    <div className="kpi-content">
      <div className="kpi-value">{value}</div>
      <div className="kpi-label">{label}</div>
      {trend && (
        <div className={`kpi-trend ${trendUp ? 'up' : 'down'}`}>
          <TrendingUp size={11} />
          {trend}
        </div>
      )}
    </div>
  </div>
);

/** Semi-circle progress gauge used on the management dashboard overview. */
const SemiProgressGauge: React.FC<{
  percent: number;
  label: string;
  color?: string;
  size?: number;
}> = ({ percent, label, color = '#10B981', size = 160 }) => {
  const clamped = Math.min(100, Math.max(0, percent));
  // Slim continuous stroke arc (no Pie cornerRadius — that caused the oval gap/split look)
  const stroke = Math.max(8, Math.round(size * 0.1));
  const radius = size * 0.41;
  const cx = size / 2;
  const cy = size * 0.5;
  const chartH = size * 0.52;
  const semiCircumference = Math.PI * radius;
  const progressLength = (clamped / 100) * semiCircumference;
  // Left → right semicircle (180° → 0°)
  const arcPath = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`;

  return (
    <div
      style={{
        width: size,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
      }}
    >
      <div style={{ position: 'relative', width: size, height: chartH }}>
        <svg
          width={size}
          height={chartH}
          viewBox={`0 0 ${size} ${chartH}`}
          aria-hidden
          style={{ display: 'block', overflow: 'visible' }}
        >
          {/* Track */}
          <path
            d={arcPath}
            fill="none"
            stroke="#E5E7EB"
            strokeWidth={stroke}
            strokeLinecap="butt"
          />
          {/* Single continuous progress fill */}
          {clamped > 0 && (
            <path
              d={arcPath}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap="butt"
              strokeDasharray={`${progressLength} ${semiCircumference}`}
            />
          )}
        </svg>
        {/* Percent sits in the open hollow of the arc — not on the stroke */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 6,
            transform: 'translateX(-50%)',
            textAlign: 'center',
            pointerEvents: 'none',
            width: '70%',
          }}
        >
          <div
            style={{
              fontSize: size >= 140 ? 22 : 18,
              fontWeight: 800,
              color: '#0F172A',
              lineHeight: 1,
            }}
          >
            {clamped}%
          </div>
        </div>
      </div>
      {/* Label below the arc — never overlaps the ring */}
      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          color: '#64748B',
          textAlign: 'center',
          lineHeight: 1.2,
          paddingTop: 2,
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </div>
    </div>
  );
};

// â”€â”€ Management Dashboard â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const ManagementDashboard: React.FC = () => {
  const { projectLabel } = useTenant();
  const { activeBranchId, user } = useAuth();
  const { formatDate } = useOrgFormatters();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Topbar owns reload cleanup of range params; URL is the source of truth.
  const dateFrom = searchParams.get('date_from') || '';
  const dateTo = searchParams.get('date_to') || '';
  const hasDateRange = Boolean(dateFrom && dateTo);
  const rangeKey = hasDateRange ? `${dateFrom}:${dateTo}` : 'live';
  const liveTodayStr = todayLocalStr();
  const referenceDate = hasDateRange ? parseLocalDate(dateTo) : new Date();
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Good Morning' : currentHour < 17 ? 'Good Afternoon' : 'Good Evening';
  const todayStr = liveTodayStr;
  const todayDisplay = hasDateRange
    ? formatLocalDateRangeLabel(dateFrom, dateTo)
    : referenceDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const rangeQuery = hasDateRange
    ? `?date_from=${encodeURIComponent(dateFrom)}&date_to=${encodeURIComponent(dateTo)}`
    : '';

  // Heavy list fetches are date-agnostic at the API — keep them out of the date query key
  // so switching the calendar does not refetch / re-render the full project+task pages.
  const { data: projectsData, isLoading: isProjectsLoading } = useQuery<any>({
    queryKey: ['dashboard_projects', activeBranchId],
    queryFn: async () => { const res = await api.get('/projects/v1/projects-list/?page_size=200'); return res.data; },
    staleTime: 180000,
    gcTime: 15 * 60_000,
    placeholderData: (prev: any) => prev,
  });

  const { data: allTasksData, isLoading: isTasksLoading } = useQuery<any>({
    queryKey: ['dashboard_all_tasks', activeBranchId],
    queryFn: async () => { const res = await api.get('/tasks/v1/tasks-list/?page_size=200'); return res.data; },
    staleTime: 180000,
    gcTime: 15 * 60_000,
    placeholderData: (prev: any) => prev,
  });

  const { data: allSubtasksData } = useQuery<any>({
    queryKey: ['dashboard_all_subtasks', activeBranchId],
    queryFn: async () => { const res = await api.get('/tasks/v1/subtasks-list/?page_size=500'); return res.data; },
    staleTime: 180000,
    gcTime: 15 * 60_000,
    placeholderData: (prev: any) => prev,
  });

  const { data: summaryData, isLoading: isSummaryLoading, isFetching: isSummaryFetching } = useQuery<any>({
    queryKey: ['dashboard_summary', activeBranchId, rangeKey],
    queryFn: async () => { const res = await api.get(`/reports/v1/dashboard-summary/${rangeQuery}`); return res.data; },
    staleTime: 60000,
    gcTime: 10 * 60_000,
    placeholderData: (prev: any) => prev,
  });

  // Team-wide hours — same scope as Time Logs page KPI for managers
  const { data: teamTimeOverview } = useQuery<any>({
    queryKey: ['mgr_time_today', activeBranchId, rangeKey],
    queryFn: async () => {
      const res = await api.get(`/time-logs/v1/time-log-project-time-overview/${rangeQuery}`);
      return res.data;
    },
    staleTime: 30000,
  });

  const { data: activityLogsRaw } = useQuery<any>({
    queryKey: ['dashboard_recent_activity_mgr', activeBranchId, rangeKey],
    queryFn: async () => {
      const dateFilter = hasDateRange
        ? `&date_from=${encodeURIComponent(dateFrom)}&date_to=${encodeURIComponent(dateTo)}`
        : '';
      const res = await api.get(`/activity-log/v1/activity-logs-list/?limit=5${dateFilter}`);
      return res.data;
    },
    staleTime: 30000,
  });

  const { data: pendingReviewsRaw } = useQuery<any>({
    queryKey: ['mgr_pending_reviews', activeBranchId],
    queryFn: async () => { const res = await api.get('/reviews/v1/review-pending-reviews/'); return res.data; },
    staleTime: 120000,
  });

  // Stage chart is derived from project stage_instances — no separate stage-definitions fetch.
  const rawProjects: any[] = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const activeProjectsCount = summaryData?.active_projects ?? 0;
  const activeTasksCount = summaryData?.active_tasks ?? summaryData?.pending_tasks ?? 0;

  const rawTasks: any[] = allTasksData?.results || (Array.isArray(allTasksData) ? allTasksData : []);
  const rawSubtasks: any[] = allSubtasksData?.results || (Array.isArray(allSubtasksData) ? allSubtasksData : []);

  // Use summaryData for overdue tasks instead of local paginated array
  const overdueTasksCount = summaryData?.overdue_tasks_count || 0;

  // Use summaryData for tasks due today instead of local paginated array
  const tasksDueTodayCount = summaryData?.tasks_due_today_count || 0;

  // ── New dashboard overview metrics ──
  const progressOf = (item: any) => {
    const status = String(item?.status || '').toLowerCase();
    if (status === 'completed') return 100;
    if (status === 'cancelled' || status === 'archived') return null;
    const raw = Number(item?.completion_percentage ?? item?.progress_percentage ?? 0);
    if (!Number.isFinite(raw)) return 0;
    return Math.min(100, Math.max(0, raw));
  };
  const avgProgress = (items: any[]) => {
    const values = items.map(progressOf).filter((v): v is number => v != null);
    if (!values.length) return 0;
    return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
  };

  const totalTasksCount = summaryData?.total_tasks ?? rawTasks.length;
  const completedTasksCount = summaryData?.tasks_completed_count
    ?? rawTasks.filter((t: any) => t.status === 'completed').length;
  const inProgressTasksCount = rawTasks.filter((t: any) => isTaskInProgressStatus(t.status)).length;
  const notStartedTasksCount = rawTasks.filter((t: any) => isTaskNotStartedStatus(t.status)).length;
  const actionItemsTotal = rawSubtasks.filter((s: any) => {
    const status = String(s.status || '').toLowerCase();
    return status !== 'cancelled' && status !== 'archived';
  }).length;
  const actionItemsCompleted = rawSubtasks.filter((s: any) => s.status === 'completed').length;
  const actionItemsInProgress = rawSubtasks.filter((s: any) => isTaskInProgressStatus(s.status)).length;
  const actionItemsNotStarted = rawSubtasks.filter((s: any) =>
    isTaskNotStartedStatus(s.status) || String(s.status || '').toLowerCase() === 'not_started'
  ).length;
  const actionItemsDueToday = rawSubtasks.filter((s: any) =>
    s.due_date === liveTodayStr && s.status !== 'completed' && s.status !== 'cancelled'
  ).length;
  const actionItemsOverdue = rawSubtasks.filter((s: any) =>
    s.due_date && s.due_date < liveTodayStr && s.status !== 'completed' && s.status !== 'cancelled'
  ).length;
  // Gauge % = average completion_percentage (matches Recent Tasks / workload bars),
  // not "count of completed / total" which stayed at 0% while work was already in progress.
  const taskCompletionPct = avgProgress(rawTasks);
  const actionCompletionPct = avgProgress(rawSubtasks);
  const recentTasks = [...rawTasks]
    .sort((a: any, b: any) => String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || '')))
    .slice(0, 5)
    .map((t: any) => {
      const nested = Array.isArray(t.subtasks) ? t.subtasks.length : null;
      const fromList = rawSubtasks.filter((s: any) => String(s.task) === String(t.id) || String(s.task_id) === String(t.id)).length;
      return {
        ...t,
        action_items_count: nested != null ? nested : fromList,
      };
    });

  // Tasks due list: live = calendar week of today; ranged = due dates inside From–To
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - weekStart.getDay() + (weekStart.getDay() === 0 ? -6 : 1));
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const weekStartStr = formatLocalDate(weekStart);
  const weekEndStr = formatLocalDate(weekEnd);
  const dueListFrom = hasDateRange ? dateFrom : weekStartStr;
  const dueListTo = hasDateRange ? dateTo : weekEndStr;

  const tasksDueThisWeek = rawTasks
    .filter((t: any) => {
      if (!t.due_date || t.status === 'completed' || t.status === 'cancelled') return false;
      if (t.due_date < dueListFrom || t.due_date > dueListTo) return false;
      if (hasDateRange && !inLocalDateRange(t.created_at, dateFrom, dateTo)) return false;
      return true;
    })
    .sort((a: any, b: any) => (a.due_date > b.due_date ? 1 : -1))
    .slice(0, 5);

  // Team workload — strict range uses created_at in From–To
  const workloadTasks = hasDateRange
    ? rawTasks.filter((t: any) => inLocalDateRange(t.created_at, dateFrom, dateTo))
    : rawTasks;

  // Team workload from tasks
  const workloadMap: Record<string, { name: string; avatar: string; totalTasks: number; totalCompletion: number }> = {};
  workloadTasks.forEach((t: any) => {
    let assigneeName = t.assignee_name;
    if (!assigneeName && t.assignee && typeof t.assignee === 'object') {
      assigneeName = t.assignee.full_name || t.assignee.name;
    }
    if (!assigneeName) return;
    let avatar = t.assignee_initials || assigneeName.split(' ').map((n: string) => n[0]).join('').toUpperCase().substring(0, 2);
    if (!workloadMap[assigneeName]) workloadMap[assigneeName] = { name: assigneeName, avatar, totalTasks: 0, totalCompletion: 0 };
    workloadMap[assigneeName].totalTasks += 1;
    workloadMap[assigneeName].totalCompletion += (Number(t.completion_percentage) || 0);
  });

  const displayTeamWorkload = Object.values(workloadMap)
    .map(w => ({ name: w.name, tasks: w.totalTasks, completion: w.totalTasks > 0 ? Math.round(w.totalCompletion / w.totalTasks) : 0, avatar: w.avatar }))
    .sort((a, b) => b.completion - a.completion)
    .slice(0, 5);

  const avgTeamCompletion = displayTeamWorkload.length > 0
    ? Math.round(displayTeamWorkload.reduce((s, m) => s + m.completion, 0) / displayTeamWorkload.length)
    : 0;

  // Time logged (all categories, team scope for managers)
  const hoursToday = Number(
    hasDateRange
      ? (teamTimeOverview?.kpis?.total ?? 0)
      : (teamTimeOverview?.kpis?.today ?? 0)
  );

  // Projects at a Glance — strict range uses created_at in From–To
  const glanceProjects = rawProjects
    .filter((p: any) => {
      if (p.status !== 'active' && p.status !== 'in_progress') return false;
      if (hasDateRange) return inLocalDateRange(p.created_at, dateFrom, dateTo);
      return true;
    })
    .slice(0, 5);

  // Upcoming Deadlines — live: upcoming from today; ranged: planned_end inside From–To
  const upcomingDeadlines = rawProjects
    .filter((p: any) => {
      if (!p.planned_end_date) return false;
      if (p.status === 'archived' || p.status === 'cancelled') return false;
      if (hasDateRange) {
        if (!inLocalDateRange(p.planned_end_date, dateFrom, dateTo)) return false;
        return inLocalDateRange(p.created_at, dateFrom, dateTo);
      }
      return p.planned_end_date >= todayStr;
    })
    .sort((a: any, b: any) => a.planned_end_date > b.planned_end_date ? 1 : -1)
    .slice(0, 4)
    .map((p: any) => {
      const end = parseLocalDate(p.planned_end_date);
      const diffTime = end.getTime() - referenceDate.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return { ...p, daysLeft: diffDays };
    });

  // Stage distribution from summary API (full as-of dataset — not page-1 of projects-list)
  const displayStageData = (summaryData?.stage_distribution || [])
    .slice(0, 5)
    .map((row: { name: string; count: number }) => ({
      id: row.name,
      name: row.name.length > 10 ? `${row.name.substring(0, 10)}...` : row.name,
      count: row.count,
    }));
  const isStagesLoading = isSummaryLoading || (isSummaryFetching && !summaryData?.stage_distribution);

  // Pie chart data — center total matches displayed health segments (excludes planning/draft)
  const dynamicProjectStatusData = [
    { name: 'On Track', value: summaryData?.projects_on_track || 0, color: '#059669' },
    { name: 'At Risk', value: summaryData?.projects_at_risk || 0, color: '#f59e0b' },
    { name: 'Delayed', value: summaryData?.projects_delayed || 0, color: '#dc2626' },
  ];
  const projectStatusTotal =
    summaryData?.health_total
    ?? ((summaryData?.projects_on_track || 0) + (summaryData?.projects_at_risk || 0) + (summaryData?.projects_delayed || 0));

  const recentActivity: any[] = activityLogsRaw?.results || (Array.isArray(activityLogsRaw) ? activityLogsRaw : []);
  const pendingReviews: any[] = pendingReviewsRaw?.results || (Array.isArray(pendingReviewsRaw) ? pendingReviewsRaw : []);

  const PRIORITY_COLORS: Record<string, string> = {
    high: '#ef4444', critical: '#7f1d1d', medium: '#f97316', low: '#10b981',
  };
  const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
    draft:         { label: 'Draft',         bg: 'rgba(148,163,184,0.15)', color: '#64748b' },
    planning:      { label: 'Planning',      bg: 'rgba(245,158,11,0.12)',  color: '#f59e0b' },
    created:       { label: 'Created',       bg: 'rgba(148,163,184,0.15)', color: '#64748b' },
    active:        { label: 'Active',        bg: 'rgba(59,130,246,0.12)',  color: '#3b82f6' },
    in_progress:   { label: 'In Progress',   bg: 'rgba(139,92,246,0.12)',  color: '#8b5cf6' },
    pending:       { label: 'Pending',       bg: 'rgba(245,158,11,0.12)',  color: '#f59e0b' },
    under_review:  { label: 'Under Review',  bg: 'rgba(59,130,246,0.12)',  color: '#3b82f6' },
    on_hold:       { label: 'On Hold',       bg: 'rgba(107,114,128,0.12)', color: '#6b7280' },
    completed:     { label: 'Completed',     bg: 'rgba(16,185,129,0.12)',  color: '#10b981' },
    archived:      { label: 'Archived',      bg: 'rgba(107,114,128,0.12)', color: '#6b7280' },
    cancelled:     { label: 'Cancelled',     bg: 'rgba(239,68,68,0.12)',   color: '#ef4444' },
  };

  const getHealthBadge = (p: any) => {
    const status =
      p.health_status
      || (
        (Number(p.overdue_tasks) || 0) > 0
          ? 'at_risk'
          : (p.planned_end_date && p.planned_end_date < todayStr && p.status !== 'completed'
            ? 'delayed'
            : 'on_track')
      );
    if (status === 'at_risk') return { label: 'At Risk', bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' };
    if (status === 'delayed') return { label: 'Delayed', bg: 'rgba(239,68,68,0.12)', color: '#ef4444' };
    return { label: 'On Track', bg: 'rgba(16,185,129,0.12)', color: '#10b981' };
  };

  const formatDeadlineDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return { day: d.getDate(), month: d.toLocaleDateString('en-US', { month: 'short' }), isToday: dateStr === todayStr };
  };

  const timeAgo = (dateStr: string) => {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hr ago`;
    return `${Math.floor(hrs / 24)} days ago`;
  };

  return (
    <>
    <div className="animate-fade-in" style={{ width: '100%', minWidth: 0, maxWidth: '100%', overflowX: 'hidden', boxSizing: 'border-box' }}>
      {/* ── KPI Strip — compact horizontal cards (same size ratio as prior dashboard) ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 16, marginBottom: 20, width: '100%', minWidth: 0 }}>
        {[
          {
            label: 'Tasks',
            value: isSummaryLoading ? '...' : totalTasksCount,
            icon: <CheckSquare size={18} />,
            color: '#059669',
            bg: '#ECFDF5',
            onClick: () => navigate('/tasks'),
          },
          {
            label: 'Action Items',
            value: actionItemsTotal,
            icon: <ClipboardCheck size={18} />,
            color: '#2563EB',
            bg: '#DBEAFE',
            onClick: () => navigate('/subtasks'),
          },
          {
            label: 'In Progress',
            value: inProgressTasksCount,
            icon: <Activity size={18} />,
            color: '#EA580C',
            bg: '#FFF7ED',
            onClick: () => navigate('/tasks?filter=in_progress'),
          },
          {
            label: 'Overdue',
            value: isSummaryLoading ? '...' : overdueTasksCount,
            icon: <AlertCircle size={18} />,
            color: '#DC2626',
            bg: '#FEE2E2',
            onClick: () => navigate('/tasks?filter=overdue'),
          },
          {
            label: 'Completed',
            value: isSummaryLoading ? '...' : completedTasksCount,
            icon: <CheckCircle2 size={18} />,
            color: '#059669',
            bg: '#D1FAE5',
            onClick: () => navigate('/tasks?filter=completed'),
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="card hover-elevate"
            onClick={kpi.onClick}
            style={{
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
              borderRadius: 12,
              minWidth: 0,
            }}
          >
            <div
              style={{
                flexShrink: 0,
                width: 40,
                height: 40,
                borderRadius: 10,
                background: kpi.bg,
                color: kpi.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {kpi.icon}
            </div>
            <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <div style={{ fontSize: 11, color: '#64748B', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {kpi.label}
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', lineHeight: 1.15, whiteSpace: 'nowrap' }}>
                {kpi.value}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Row 2: compact Task / Action progress + Due Today / Overdue (no Urgency Alerts label) ── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1.15fr) minmax(0, 0.7fr)',
          gap: 16,
          marginBottom: 20,
          width: '100%',
          minWidth: 0,
          alignItems: 'stretch',
        }}
      >
        {/* Task Progress */}
        <div className="card" style={{ minWidth: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', margin: 0 }}>
          <div className="card-header" style={{ borderBottom: 'none', padding: '12px 16px 0', minHeight: 0 }}>
            <span className="card-title">Task Progress</span>
          </div>
          <div
            className="card-body"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '8px 16px 12px',
              minWidth: 0,
              flex: 1,
            }}
          >
            <div style={{ flexShrink: 0 }}>
              <SemiProgressGauge percent={taskCompletionPct} label="Overall Progress" color="#10B981" size={128} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 0 }}>
              {[
                { label: 'Completed', value: completedTasksCount, color: '#10B981' },
                { label: 'In Progress', value: inProgressTasksCount, color: '#3B82F6' },
                { label: 'Created', value: notStartedTasksCount, color: '#94A3B8' },
              ].map((item) => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: item.color, flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: 12, color: '#64748B', fontWeight: 500 }}>{item.label}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Action Item Progress */}
        <div className="card" style={{ minWidth: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', margin: 0 }}>
          <div className="card-header" style={{ borderBottom: 'none', padding: '12px 16px 0', minHeight: 0 }}>
            <span className="card-title">Action Item Progress</span>
          </div>
          <div
            className="card-body"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '8px 16px 12px',
              minWidth: 0,
              flex: 1,
            }}
          >
            <div style={{ flexShrink: 0 }}>
              <SemiProgressGauge percent={actionCompletionPct} label="Overall Progress" color="#3B82F6" size={128} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 0 }}>
              {[
                { label: 'Completed', value: actionItemsCompleted, color: '#10B981' },
                { label: 'In Progress', value: actionItemsInProgress, color: '#3B82F6' },
                { label: 'Created', value: actionItemsNotStarted, color: '#94A3B8' },
              ].map((item) => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: item.color, flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: 12, color: '#64748B', fontWeight: 500 }}>{item.label}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Due Today + Overdue — standalone boxes (no Urgency Alerts title) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0, height: '100%' }}>
          <div
            onClick={() => navigate('/subtasks?filter=due_today')}
            className="card hover-elevate"
            style={{
              flex: 1,
              background: '#FFFBEB',
              border: '1px solid #FDE68A',
              borderRadius: 12,
              padding: '14px 16px',
              cursor: 'pointer',
              margin: 0,
              boxShadow: 'none',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              minHeight: 0,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, color: '#B45309', marginBottom: 6 }}>Due Today</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#92400E', lineHeight: 1.1 }}>{actionItemsDueToday}</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#A16207', marginTop: 4 }}>Action Items</div>
          </div>
          <div
            onClick={() => navigate('/subtasks?filter=overdue')}
            className="card hover-elevate"
            style={{
              flex: 1,
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: 12,
              padding: '14px 16px',
              cursor: 'pointer',
              margin: 0,
              boxShadow: 'none',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              minHeight: 0,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, color: '#B91C1C', marginBottom: 6 }}>Overdue</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#991B1B', lineHeight: 1.1 }}>{actionItemsOverdue}</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#DC2626', marginTop: 4 }}>Action Items</div>
          </div>
        </div>
      </div>

      {/* ── Row 3: Recent Tasks + Team Workload + AI Assistant (unchanged widgets) ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 0.7fr) minmax(0, 0.7fr)', gap: 16, marginBottom: 20, width: '100%', minWidth: 0 }}>
        {/* Recent Tasks */}
        <div className="card" style={{ minWidth: 0, overflow: 'hidden' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span className="card-title">Recent Tasks</span>
            <button
              onClick={() => navigate('/tasks')}
              style={{ fontSize: 11, color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, flexShrink: 0 }}
            >
              View All
            </button>
          </div>
          <div className="card-body" style={{ padding: 0, overflowX: 'auto', minWidth: 0 }}>
            {isTasksLoading ? (
              <div style={{ padding: 16 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} style={{ height: 36, background: 'var(--color-border)', borderRadius: 4, marginBottom: 8, opacity: 0.4 }} />
                ))}
              </div>
            ) : recentTasks.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: 12, padding: '32px 0' }}>No recent tasks</div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, tableLayout: 'fixed' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border)', background: 'var(--color-bg-subtle)' }}>
                    <th style={{ textAlign: 'left', padding: '10px 12px', fontWeight: 600, color: '#64748B', fontSize: 11, width: 40 }}>#</th>
                    <th style={{ textAlign: 'left', padding: '10px 8px', fontWeight: 600, color: '#64748B', fontSize: 11 }}>Task Name</th>
                    <th style={{ textAlign: 'center', padding: '10px 8px', fontWeight: 600, color: '#64748B', fontSize: 11, width: 88 }}>Action Items</th>
                    <th style={{ textAlign: 'left', padding: '10px 8px', fontWeight: 600, color: '#64748B', fontSize: 11, width: 110 }}>Progress</th>
                    <th style={{ textAlign: 'left', padding: '10px 8px', fontWeight: 600, color: '#64748B', fontSize: 11, width: 110 }}>Status</th>
                    <th style={{ textAlign: 'left', padding: '10px 12px', fontWeight: 600, color: '#64748B', fontSize: 11, width: 100 }}>Due Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTasks.map((t: any, i: number) => {
                    const statusKey = String(t.status || '').toLowerCase();
                    let pill = { label: 'Created', bg: '#F1F5F9', color: '#64748B' };
                    if (statusKey === 'completed') pill = { label: 'Completed', bg: '#DCFCE7', color: '#16A34A' };
                    else if (['in_progress', 'under_review', 'revision_needed', 'waiting_for_client', 'active'].includes(statusKey)) {
                      pill = { label: 'In Progress', bg: '#DBEAFE', color: '#2563EB' };
                    } else if (statusKey === 'created' || statusKey === 'draft' || statusKey === 'pending') {
                      pill = { label: 'Created', bg: '#F1F5F9', color: '#64748B' };
                    }
                    const pct = Math.min(100, Math.max(0, Number(t.completion_percentage ?? t.progress_percentage ?? 0) || 0));
                    return (
                      <tr
                        key={t.id}
                        onClick={() => navigate(`/tasks/view/${t.id}`)}
                        className="hover-row"
                        style={{
                          borderBottom: i < recentTasks.length - 1 ? '1px solid var(--color-border)' : 'none',
                          cursor: 'pointer',
                        }}
                      >
                        <td style={{ padding: '12px 12px', color: '#94A3B8', fontWeight: 700 }}>
                          {String(i + 1).padStart(2, '0')}
                        </td>
                        <td style={{ padding: '12px 8px', fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {t.name || t.title || 'Untitled task'}
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'center', fontWeight: 700, color: '#334155' }}>
                          {t.action_items_count ?? 0}
                        </td>
                        <td style={{ padding: '12px 8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ flex: 1, height: 6, background: '#E2E8F0', borderRadius: 3, overflow: 'hidden' }}>
                              <div
                                style={{
                                  height: '100%',
                                  width: `${pct}%`,
                                  background: pct >= 100 ? '#10B981' : '#34D399',
                                  borderRadius: 3,
                                }}
                              />
                            </div>
                            <span style={{ fontSize: 10, fontWeight: 700, color: '#64748B', minWidth: 28 }}>{Math.round(pct)}%</span>
                          </div>
                        </td>
                        <td style={{ padding: '12px 8px' }}>
                          <span
                            style={{
                              padding: '3px 10px',
                              borderRadius: 999,
                              fontSize: 10,
                              fontWeight: 700,
                              background: pill.bg,
                              color: pill.color,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {pill.label}
                          </span>
                        </td>
                        <td style={{ padding: '12px 12px', color: '#64748B', fontWeight: 500, whiteSpace: 'nowrap' }}>
                          {t.due_date ? formatDate(t.due_date) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Team Workload */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="card-title">Team Workload</span>
            <button onClick={() => navigate('/team-workload')} style={{ fontSize: 11, color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>View all</button>
          </div>
          <div className="card-body" style={{ padding: '8px 16px', overflowY: 'auto', maxHeight: 280 }}>
            {isTasksLoading ? (
              [1,2,3,4,5].map(n => <div key={n} style={{ height: 28, background: 'var(--color-border)', borderRadius: 4, marginBottom: 6, opacity: 0.4 }} />)
            ) : displayTeamWorkload.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: 12, padding: '24px 0' }}>No data</div>
            ) : (
              displayTeamWorkload.map(member => (
                <div key={member.name} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div className="avatar avatar-sm" style={{ flexShrink: 0, width: 24, height: 24, fontSize: 9 }}>{member.avatar}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{member.name}</div>
                    <div style={{ height: 4, background: 'var(--color-border)', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${member.completion}%`, background: member.completion < 60 ? '#ef4444' : member.completion < 80 ? '#f59e0b' : '#059669', borderRadius: 2, transition: 'width 0.4s' }} />
                    </div>
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-text-secondary)', flexShrink: 0, width: 28, textAlign: 'right' }}>{member.completion}%</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* AI Assistant */}
        <AIAssistantCard />
      </div>

      {/* ── Row 4: Team Performance + Upcoming Deadlines + Alerts & Recent Activity ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        
        {/* Row 4.1: Team Performance & Upcoming Deadlines (Equal Height) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16 }}>
          {/* Team Performance */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', margin: 0 }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 'none' }}>
              <span className="card-title">Team Performance</span>
            </div>
            <div className="card-body" style={{ padding: '0px 16px 12px 16px', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0, width: '100%' }}>
                {[
                  { icon: <CheckSquare size={20} color="#059669" />, bg: '#ECFDF5', value: isSummaryLoading ? '...' : (summaryData?.tasks_completed_count ?? 0), label: 'Tasks Completed', onClick: () => navigate('/tasks?filter=completed') },
                  { icon: <CheckCircle2 size={20} color="#059669" />, bg: '#ECFDF5', value: isSummaryLoading ? '...' : `${summaryData?.on_time_pct ?? 0}%`, label: 'On-Time Completion', onClick: () => navigate('/tasks?filter=on_time') },
                  { icon: <Clock size={20} color="#EA580C" />, bg: '#FFF7ED', value: isSummaryLoading ? '...' : `${summaryData?.avg_task_duration ?? 0} days`, label: 'Avg. Task Duration', onClick: () => navigate('/tasks') },
                  { icon: <ClipboardCheck size={20} color="#DC2626" />, bg: '#FEF2F2', value: isSummaryLoading ? '...' : (summaryData?.reviews_completed_count ?? 0), label: 'Reviews Completed', onClick: () => navigate('/reviews?filter=approved') },
                ].map((stat, i) => (
                  <div
                    key={i}
                    onClick={stat.onClick}
                    style={{ borderRight: i < 3 ? '1px solid rgba(148, 163, 184, 0.2)' : 'none', padding: '8px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 6, cursor: 'pointer', transition: 'background 0.2s' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = 'var(--color-bg-subtle)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
                  >
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>{stat.icon}</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)' }}>{stat.label}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-text)', lineHeight: 1 }}>{stat.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Upcoming Deadlines */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', margin: 0 }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 'none' }}>
              <span className="card-title">Upcoming Deadlines</span>
              <button onClick={() => toast('Calendar View coming soon!', { icon: '📅' })} style={{ fontSize: 11, color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>View calendar</button>
            </div>
            <div className="card-body" style={{ padding: '0px 16px 12px 16px', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {upcomingDeadlines.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 109, color: 'var(--color-text-tertiary)', fontSize: 12, width: '100%' }}>No upcoming deadlines</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, width: '100%' }}>
                  {upcomingDeadlines.slice(0, 4).map((p: any, i: number) => {
                    const dl = formatDeadlineDate(p.planned_end_date);
                    const bgColors = ['#FEF2F2', '#ECFDF5', '#ECFDF5', '#F5F3FF'];
                    const titleColors = ['#EF4444', '#059669', '#059669', '#7C3AED'];
                    const colorIndex = i % bgColors.length;
                    
                    const displayName = p.name && p.name.length > 20 ? p.name.substring(0, 20) + '...' : (p.name || '');
                    
                    return (
                      <div
                        key={p.id}
                        onClick={() => navigate(`/projects/${p.id}`)}
                        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', background: bgColors[colorIndex], borderRadius: 12, padding: '12px 4px', cursor: 'pointer', textAlign: 'center', transition: 'filter 0.2s' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.filter = 'brightness(0.95)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.filter = 'brightness(1)'; }}
                      >
                        <div style={{ fontSize: 10, fontWeight: 800, color: titleColors[colorIndex], textTransform: 'uppercase' }}>{dl.month}</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-text)', lineHeight: 1.2, marginTop: 4 }}>{dl.day}</div>
                        
                        <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--color-text-secondary)', marginTop: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%', padding: '0 4px' }}>{displayName}</div>
                        <div style={{ fontSize: 9, color: 'var(--color-text-tertiary)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%', padding: '0 4px' }}>{p.client_name || p.code}</div>
                        
                        <div style={{ fontSize: 10, fontWeight: 700, color: p.daysLeft > 7 ? 'var(--color-text)' : titleColors[colorIndex], marginTop: 10 }}>
                          {dl.isToday ? 'Today' : `${p.daysLeft} days left`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 4.2: Alerts & Attention & Recent Activity (Equal Height) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16 }}>
          {/* Alerts & Attention */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', margin: 0 }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 'none' }}>
              <span className="card-title">Alerts & Attention</span>
            </div>
            <div className="card-body" style={{ padding: '0px 0px 12px 0px', flex: 1 }}>
              {[
                { icon: <AlertCircle size={20} fill="#EF4444" color="white" />, bg: '#FEF2F2', label: `${isSummaryLoading ? '...' : (summaryData?.overdue_tasks_count ?? 0)} Overdue Tasks`, sub: 'Action required', onClick: () => navigate('/tasks?filter=overdue') },
                { icon: <AlertTriangle size={20} fill="#F59E0B" color="white" />, bg: '#FFF7ED', label: `${isSummaryLoading ? '...' : (summaryData?.projects_at_risk ?? 0)} Projects At Risk`, sub: 'Need attention', onClick: () => navigate('/projects?filter=at_risk') },
                { icon: <Users size={20} fill="#8B5CF6" color="white" />, bg: '#F5F3FF', label: `${isSummaryLoading ? '...' : (summaryData?.reviews_pending_count ?? 0)} Under Review`, sub: 'Awaiting your approval', onClick: () => navigate('/reviews?filter=under_review') },
                { icon: <Bell size={20} fill="#EF4444" color="white" />, bg: '#FEF2F2', label: `${isSummaryLoading ? '...' : (summaryData?.follow_ups_overdue_count ?? 0)} Follow Ups Overdue`, sub: 'Need your action', onClick: () => navigate('/follow-ups?filter=overdue') },
              ].map((alert, i) => (
                <div
                  key={i}
                  onClick={alert.onClick}
                  className="hover-list-item"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: i < 3 ? '1px solid var(--color-border)' : 'none', cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 12, background: alert.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {alert.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>{alert.label}</div>
                      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 2 }}>{alert.sub}</div>
                    </div>
                  </div>
                  <ChevronRight size={18} color="var(--color-text-tertiary)" />
                </div>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', margin: 0 }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 'none' }}>
              <span className="card-title">Recent Activity</span>
            </div>
            <div className="card-body" style={{ padding: '0px 0px 12px 0px', flex: 1 }}>
              {recentActivity.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: 12, padding: '16px 0' }}>No recent activity</div>
              ) : (
                recentActivity.slice(0, 5).map((log: any, i: number) => {
                  const name = log.actor_name || 'System';
                  const initials = name.split(' ').map((n: string) => n[0]).join('').toUpperCase().substring(0, 2);
                  return (
                    <div
                      key={i}
                      className="hover-list-item"
                      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '15px 16px', borderBottom: i < 4 ? '1px solid var(--color-border)' : 'none', cursor: 'pointer' }}
                    >
                      <div className="avatar" style={{ width: 34, height: 34, fontSize: 12, flexShrink: 0 }}>{initials}</div>
                      <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: 'var(--color-text)', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <span style={{ fontWeight: 700 }}>{name}</span>{' '}
                          <span style={{ color: 'var(--color-text-secondary)' }}>
                            {log.action?.replace(/_/g, ' ')} {log.object_type === 'Project' ? '' : log.object_type}{' '}
                            {log.object_repr && <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>{log.object_repr}</span>}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', flexShrink: 0, fontWeight: 500 }}>
                          {timeAgo(log.created_at || log.timestamp)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  </>
  );
};
// â”€â”€ Employee Dashboard â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const EmployeeDashboard = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, activeBranchId } = useAuth();
  const { canCreateTask, canCreateFollowUp, canCreateComment } = usePermission();
  const { formatDate } = useOrgFormatters();
  const [expandedTaskId, setExpandedTaskId] = React.useState<number | string | null>(null);
  
  const [taskFilter, setTaskFilter] = React.useState<'all'|'today'|'overdue'>('all');
  const [myTasksPage, setMyTasksPage] = React.useState(1);
  const [followUpFilter, setFollowUpFilter] = React.useState<'all'|'today'>('all');
  const [reviewFilter, setReviewFilter] = React.useState<'all'|'urgent'>('all');
  const [projectFilter, setProjectFilter] = React.useState<'all'|'at_risk'>('all');
  
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Good Morning' : currentHour < 17 ? 'Good Afternoon' : 'Good Evening';
  
  const [searchParams] = useSearchParams();

  const dateFrom = searchParams.get('date_from') || '';
  const dateTo = searchParams.get('date_to') || '';
  const hasDateRange = Boolean(dateFrom && dateTo);
  const rangeKey = hasDateRange ? `${dateFrom}:${dateTo}` : 'live';
  const liveTodayStr = todayLocalStr();
  const referenceDate = hasDateRange ? parseLocalDate(dateTo) : new Date();
  const todayStr = liveTodayStr;
  const rangeQuery = hasDateRange
    ? `?date_from=${encodeURIComponent(dateFrom)}&date_to=${encodeURIComponent(dateTo)}`
    : '';

  React.useEffect(() => {
    setMyTasksPage(1);
  }, [taskFilter, rangeKey]);

  const buildMyWorkParams = (extra: Record<string, string | number | undefined> = {}) => {
    const params = new URLSearchParams();
    if (user?.id) params.set('assignee', String(user.id));
    params.set('as_of', todayStr);
    if (hasDateRange) {
      params.set('date_from', dateFrom);
      params.set('date_to', dateTo);
    }
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
    });
    return params.toString();
  };

  const listDateFilter = taskFilter === 'all' ? undefined : taskFilter;

  const {
    data: myWorkPage,
    isLoading: isMyWorkLoading,
    isFetching: isMyWorkFetching,
    isError: isMyWorkError,
  } = useQuery<any>({
    queryKey: ['dashboard_my_work', activeBranchId, user?.id, myTasksPage, taskFilter, rangeKey],
    queryFn: async () => {
      const qs = buildMyWorkParams({
        page: myTasksPage,
        page_size: MY_TASKS_PAGE_SIZE,
        date_filter: listDateFilter,
      });
      const res = await api.get(`/tasks/v1/my-work-list/?${qs}`);
      // Support both unwrapped list envelope and nested { data: { results } }
      const payload = res.data?.results ? res.data : (res.data?.data || res.data);
      return payload;
    },
    enabled: !!user?.id,
    staleTime: 60_000,
    gcTime: 15 * 60_000,
    placeholderData: (prev: any) => prev,
    retry: 1,
  });

  const myTasks = myWorkPage?.results || [];
  const myTasksCount = myWorkPage?.count ?? 0;

  const { data: dueTodayCountData } = useQuery<any>({
    queryKey: ['dashboard_my_work_due_today', activeBranchId, user?.id, rangeKey],
    queryFn: async () => {
      const qs = buildMyWorkParams({ page: 1, page_size: 1, date_filter: 'today' });
      const res = await api.get(`/tasks/v1/my-work-list/?${qs}`);
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 60_000,
    placeholderData: (prev: any) => prev,
  });

  const { data: overdueCountData } = useQuery<any>({
    queryKey: ['dashboard_my_work_overdue', activeBranchId, user?.id, rangeKey],
    queryFn: async () => {
      const qs = buildMyWorkParams({ page: 1, page_size: 1, date_filter: 'overdue' });
      const res = await api.get(`/tasks/v1/my-work-list/?${qs}`);
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 60_000,
    placeholderData: (prev: any) => prev,
  });

  const { data: highPriorityTodayData } = useQuery<any>({
    queryKey: ['dashboard_my_work_high_today', activeBranchId, user?.id, rangeKey],
    queryFn: async () => {
      const qs = buildMyWorkParams({
        page: 1,
        page_size: 1,
        date_filter: 'today',
        priority: 'high,critical',
      });
      const res = await api.get(`/tasks/v1/my-work-list/?${qs}`);
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 60_000,
    placeholderData: (prev: any) => prev,
  });

  const { data: upcomingRaw } = useQuery<any>({
    queryKey: ['dashboard_my_work_upcoming', activeBranchId, user?.id, rangeKey],
    queryFn: async () => {
      const qs = buildMyWorkParams({ page: 1, page_size: 8, upcoming: 1 });
      const res = await api.get(`/tasks/v1/my-work-list/?${qs}`);
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 60_000,
    placeholderData: (prev: any) => prev,
  });

  const tasksDueTodayCount = dueTodayCountData?.count ?? 0;
  const overdueTasksCount = overdueCountData?.count ?? 0;
  const highPriorityTasksCountFromApi = highPriorityTodayData?.count ?? 0;

  const { data: myFollowUpsRaw } = useQuery<any>({
    queryKey: ['dashboard_my_followups', activeBranchId, user?.id],
    queryFn: async () => {
      const res = await api.get(`/follow-ups/v1/follow-ups-list/?assignee=${user?.id}&status=pending,in_progress&page_size=50`);
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 180000,
    gcTime: 15 * 60_000,
    placeholderData: (prev: any) => prev,
  });
  // When range is active, only follow-ups with due_date inside From–To
  const allFollowUps = (myFollowUpsRaw?.results || []).filter((f: any) => {
    if (hasDateRange) return inLocalDateRange(f.due_date, dateFrom, dateTo);
    return true;
  });
  const followUpsToday = allFollowUps.filter((f: any) => {
    if (hasDateRange) return inLocalDateRange(f.due_date, dateFrom, dateTo);
    return f.due_date && toLocalYmd(f.due_date) === todayStr;
  });
  const myFollowUps = followUpFilter === 'today' ? followUpsToday : allFollowUps;

  const { data: pendingReviewsRaw } = useQuery<any>({
    queryKey: ['dashboard_pending_reviews', activeBranchId],
    queryFn: async () => {
      const res = await api.get('/reviews/v1/review-pending-reviews/');
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 180000,
    gcTime: 15 * 60_000,
    placeholderData: (prev: any) => prev,
  });
  // When range is active, only reviews created inside From–To
  const allPendingReviews = (pendingReviewsRaw?.results || []).filter((r: any) => {
    if (hasDateRange) return inLocalDateRange(r.created_at, dateFrom, dateTo);
    return true;
  });
  const urgentReviews = allPendingReviews.filter((r: any) => r.priority === 'high' || r.priority === 'critical');
  const pendingReviews = reviewFilter === 'urgent' ? urgentReviews : allPendingReviews;

  const { data: projectsData } = useQuery<any>({
    queryKey: ['dashboard_active_projects', activeBranchId],
    queryFn: async () => {
      const res = await api.get('/projects/v1/projects-list/?active_only=true&page_size=200');
      return res.data;
    },
    staleTime: 180000,
    gcTime: 15 * 60_000,
    placeholderData: (prev: any) => prev,
  });
  const rawProjects = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  // Strict range: projects created inside From–To
  const allActiveProjects = rawProjects.filter((p: any) => {
    if (hasDateRange) return inLocalDateRange(p.created_at, dateFrom, dateTo);
    return true;
  }).sort((a: any, b: any) => {
    const dateA = new Date(a.created_at || a.id || 0).getTime();
    const dateB = new Date(b.created_at || b.id || 0).getTime();
    return dateB - dateA;
  });
  const isProjectAtRisk = (p: any) =>
    p.health_status === 'at_risk'
    || p.health_status === 'delayed'
    || (Number(p.overdue_tasks) || 0) > 0
    || (!!p.planned_end_date && p.planned_end_date < todayStr && p.status !== 'completed');
  const atRiskProjects = allActiveProjects.filter(isProjectAtRisk);
  const activeProjects = (projectFilter === 'at_risk' ? atRiskProjects : allActiveProjects).slice(0, 4);

  const { data: timeSummaryData } = useQuery<any>({
    queryKey: ['employee_time_summary', activeBranchId, rangeKey],
    queryFn: async () => {
      const res = await api.get(`/time-logs/v1/time-log-employee-summary/${rangeQuery}`);
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 30000,
  });
  // Prefer API totals (all categories). Fallback: sum daily_breakdown for the day/range.
  const hoursToday = (() => {
    if (hasDateRange && typeof timeSummaryData?.for_range === 'number') {
      return Number(timeSummaryData.for_range);
    }
    if (hasDateRange && typeof timeSummaryData?.for_date === 'number') {
      return Number(timeSummaryData.for_date);
    }
    if (typeof timeSummaryData?.today === 'number') {
      return Number(timeSummaryData.today);
    }
    const rows = timeSummaryData?.daily_breakdown || [];
    return rows
      .filter((d: any) => {
        if (hasDateRange) return inLocalDateRange(d.date_of_work, dateFrom, dateTo);
        return toLocalYmd(d.date_of_work) === todayStr;
      })
      .reduce((sum: number, d: any) => sum + (Number(d.total) || 0), 0);
  })();

  const { data: activityLogsRaw } = useQuery<any>({
    queryKey: ['dashboard_recent_activity_emp', activeBranchId, rangeKey, user?.id],
    queryFn: async () => {
      const dateFilter = hasDateRange
        ? `&date_from=${encodeURIComponent(dateFrom)}&date_to=${encodeURIComponent(dateTo)}`
        : '';
      const res = await api.get(`/time-logs/v1/time-logs-list/?user=${user?.id}&limit=5${dateFilter}`);
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 30000,
  });
  const recentActivity = (activityLogsRaw?.results || (Array.isArray(activityLogsRaw) ? activityLogsRaw : [])).slice(0, 5);

  // Employee performance summary (uses dashboard-summary which auto-scopes to employee role)
  const { data: empSummaryData, isLoading: isEmpSummaryLoading } = useQuery<any>({
    queryKey: ['employee_perf_summary', activeBranchId, rangeKey],
    queryFn: async () => {
      const res = await api.get(`/reports/v1/dashboard-summary/${rangeQuery}`);
      return res.data;
    },
    enabled: !!user?.id,
    staleTime: 60000,
    placeholderData: (prev: any) => prev,
  });

  // Derived metrics
  const highPriorityTasksCount = highPriorityTasksCountFromApi;
  const urgentReviewsCount = allPendingReviews.filter((r: any) => r.priority === 'high' || r.priority === 'critical').length;
  const atRiskProjectsCount = allActiveProjects.filter(isProjectAtRisk).length;

  const upcomingDeadlines = (upcomingRaw?.results || []).map((t: any) => {
    const end = parseLocalDate(t.due_date);
    const diffTime = end.getTime() - referenceDate.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    let tag = '';
    let tagColor = '';
    if (diffDays === 0) { tag = 'Today'; tagColor = '#EF4444'; }
    else if (diffDays === 1) { tag = 'Tomorrow'; tagColor = '#F59E0B'; }
    else if (diffDays <= 3) { tag = `${diffDays} Days Left`; tagColor = '#F59E0B'; }
    else { tag = `${diffDays} Days Left`; tagColor = '#3B82F6'; }

    return {
      id: t.id,
      is_subtask: t.is_subtask,
      day: end.getDate().toString(),
      month: end.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
      title: t.title || t.name || 'Untitled Task',
      project: t.project_name || 'Unknown Project',
      tag,
      tagColor,
      completion_percentage: parseFloat(t.completion_percentage || 0),
    };
  });

  const handleFollowUpClick = (f: any) => {
    navigate(`/follow-ups?followUpId=${f.id}`);
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '32px' }}>
      {/* 1. Top KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '16px' }}>
        
        {/* Tasks Due Today / in range */}
        <div className="card hover-elevate" style={{ padding: '12px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', borderRadius: '12px' }} onClick={() => navigate('/tasks?filter=today')} title={hasDateRange ? 'View Tasks Due in Range' : 'View Tasks Due Today'}>
          <div style={{ width: 44, height: 44, borderRadius: '12px', background: '#ECFDF5', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Main Calendar Body */}
              <path d="M6 11.5C6 9.5 7.5 8 9.5 8H22.5C24.5 8 26 9.5 26 11.5V24.5C26 26.5 24.5 28 22.5 28H9.5C7.5 28 6 26.5 6 24.5V11.5Z" fill="#10B981" />
              
              {/* Horizontal gap line separating the header */}
              <rect x="5.5" y="11.5" width="21" height="1.5" fill="#ECFDF5" />
              
              {/* Left Ring */}
              <rect x="10" y="5" width="3.5" height="5.5" rx="1.5" fill="#10B981" />
              
              {/* Right Ring */}
              <rect x="18.5" y="5" width="3.5" height="5.5" rx="1.5" fill="#10B981" />
              
              {/* Custom White Cutout Shape (Checklist/Abstract) */}
              <path d="M12 17H14" stroke="#ECFDF5" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M18 17H20" stroke="#ECFDF5" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M13 20.5L15.5 23L19.5 19" stroke="#ECFDF5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '11px', color: '#0F172A', fontWeight: 600 }}>{hasDateRange ? 'Tasks Due in Range' : 'Tasks Due Today'}</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', lineHeight: 1.2, marginTop: '2px', marginBottom: '2px' }}>
              {isEmpSummaryLoading ? '...' : (empSummaryData?.tasks_due_today_count ?? tasksDueTodayCount)}
            </div>
            <div style={{ fontSize: '10px' }}>
               <span style={{ color: '#EF4444', fontWeight: 700 }}>{highPriorityTasksCount}</span> 
               <span style={{ color: '#64748B', fontWeight: 500 }}> High Priority</span>
            </div>
          </div>
        </div>

        {/* Overdue Tasks */}
        <div className="card hover-elevate" style={{ padding: '12px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', borderRadius: '12px' }} onClick={() => navigate('/tasks?filter=overdue')} title="View Overdue Tasks">
          <div style={{ width: 44, height: 44, borderRadius: '12px', background: '#FEF2F2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Main Calendar Body */}
              <path d="M6 11.5C6 9.5 7.5 8 9.5 8H22.5C24.5 8 26 9.5 26 11.5V24.5C26 26.5 24.5 28 22.5 28H9.5C7.5 28 6 26.5 6 24.5V11.5Z" fill="#EF4444" />
              
              {/* Horizontal gap line separating the header */}
              <rect x="5.5" y="11.5" width="21" height="1.5" fill="#FEF2F2" />
              
              {/* Left Ring */}
              <rect x="10" y="5" width="3.5" height="5.5" rx="1.5" fill="#EF4444" />
              
              {/* Right Ring */}
              <rect x="18.5" y="5" width="3.5" height="5.5" rx="1.5" fill="#EF4444" />
              
              {/* Custom White Cutout Shape (Alert Mark) */}
              <path d="M16 15V21" stroke="#FEF2F2" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="16" cy="24" r="1.5" fill="#FEF2F2" />
            </svg>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '11px', color: '#0F172A', fontWeight: 600 }}>Overdue Tasks</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', lineHeight: 1.2, marginTop: '2px', marginBottom: '2px' }}>
              {isEmpSummaryLoading ? '...' : (empSummaryData?.overdue_tasks_count ?? overdueTasksCount)}
            </div>
            <div style={{ fontSize: '10px' }}>
               <span style={{ color: '#EF4444', fontWeight: 700 }}>
                 {isEmpSummaryLoading ? '...' : (empSummaryData?.overdue_tasks_count ?? overdueTasksCount)}
               </span> 
               <span style={{ color: '#64748B', fontWeight: 500 }}> Overdue</span>
            </div>
          </div>
        </div>

        {/* Reviews Pending */}
        <div className="card hover-elevate" style={{ padding: '12px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', borderRadius: '12px' }} onClick={() => navigate('/reviews')} title="View Reviews Pending">
          <div style={{ width: 44, height: 44, borderRadius: '12px', background: '#FEF2F2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Briefcase Handle */}
              <path d="M11 9.5V7.5C11 6 12 5 13.5 5H18.5C20 5 21 6 21 7.5V9.5" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" />
              
              {/* Briefcase Body */}
              <rect x="5" y="9.5" width="22" height="17" rx="3.5" fill="#EF4444" />
              
              {/* Custom White Cutout Shape (Arrow/Tree/Stamp) */}
              {/* Triangle Top */}
              <path d="M16 13L13 17.5H19L16 13Z" fill="#FEF2F2" stroke="#FEF2F2" strokeWidth="1" strokeLinejoin="round" />
              {/* Horizontal Bar */}
              <rect x="11.5" y="19" width="9" height="2" rx="1" fill="#FEF2F2" />
              {/* Vertical Stem */}
              <rect x="15" y="21.5" width="2" height="2.5" rx="1" fill="#FEF2F2" />
            </svg>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '11px', color: '#0F172A', fontWeight: 600 }}>Reviews Pending</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', lineHeight: 1.2, marginTop: '2px', marginBottom: '2px' }}>{allPendingReviews.length}</div>
            <div style={{ fontSize: '10px' }}>
               <span style={{ color: '#EF4444', fontWeight: 700 }}>{urgentReviewsCount}</span> 
               <span style={{ color: '#64748B', fontWeight: 500 }}> Urgent</span>
            </div>
          </div>
        </div>

        {/* Active Projects */}
        <div className="card hover-elevate" style={{ padding: '12px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', borderRadius: '12px' }} onClick={() => navigate('/projects')} title="View Active Projects">
          <div style={{ width: 44, height: 44, borderRadius: '12px', background: '#FFF7ED', color: '#F97316', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Folder tab */}
              <path d="M8.5 4.5H13C13.5 4.5 14 5 14 5.5V7H7.5V5.5C7.5 5 8 4.5 8.5 4.5Z" fill="#F97316" />
              {/* Folder back cover (top bar) */}
              <path d="M9 7H25C26 7 27 7.7 27 8.5V10H7V8.5C7 7.7 8 7 9 7Z" fill="#F97316" />
              {/* Folder front cover (main body) */}
              <path d="M5.5 12.5C5.5 11.5 6.5 11 7.5 11H26.5C27.5 11 28.5 11.5 28.5 12.5V25C28.5 27 27 28.5 25 28.5H9C7 28.5 5.5 27 5.5 25V12.5Z" fill="#F97316" />
              
              {/* Custom White Cutout Shape (Network/Branch) */}
              <path d="M17 19.5V22.5M17 19.5L14 16.5M17 19.5L20 16.5" stroke="#FFF7ED" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '11px', color: '#0F172A', fontWeight: 600 }}>Active Projects</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', lineHeight: 1.2, marginTop: '2px', marginBottom: '2px' }}>{allActiveProjects.length}</div>
            <div style={{ fontSize: '10px' }}>
               <span style={{ color: '#EF4444', fontWeight: 700 }}>{atRiskProjectsCount}</span> 
               <span style={{ color: '#64748B', fontWeight: 500 }}> At Risk</span>
            </div>
          </div>
        </div>

        {/* Hours Logged */}
        <div className="card hover-elevate" style={{ padding: '12px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', borderRadius: '12px' }} onClick={() => navigate('/time-logs')} title="View Time Logs">
          <div style={{ width: 44, height: 44, borderRadius: '12px', background: '#FAF5FF', color: '#8B5CF6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Solid Purple Circle */}
              <circle cx="16" cy="16" r="12" fill="#8B5CF6" />
              
              {/* White Clock Hands */}
              <path d="M16 10.5V16L19 19" stroke="#FAF5FF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '11px', color: '#0F172A', fontWeight: 600 }}>{hasDateRange ? 'Hours Logged in Range' : 'Hours Logged'}</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', lineHeight: 1.2, marginTop: '2px', marginBottom: '2px' }}>{hoursToday} <span style={{fontSize: '11px', fontWeight: 600}}>hrs</span></div>
            <div style={{ fontSize: '10px' }}>
               <span style={{ color: '#10B981', fontWeight: 700 }}>{hoursToday}</span> 
               <span style={{ color: '#10B981', fontWeight: 500 }}> of 8 hrs today</span>
            </div>
          </div>
        </div>


      </div>

      {/* 2. Main Middle Section */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px' }}>
        
        {/* My Tasks */}
        <div className="card" style={{ gridColumn: 'span 7', display: 'flex', flexDirection: 'column' }}>
          <div className="card-header" style={{ padding: '16px 20px', borderBottom: '1px solid #F1F5F9' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>My Tasks ({myTasksCount})</span>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#3B82F6', fontWeight: 600, padding: 0 }} onClick={() => navigate('/tasks')}>
              View all tasks
            </button>
          </div>
          <div className="card-body" style={{ padding: '0', overflowY: 'auto', maxHeight: '240px', position: 'relative' }}>
            {isMyWorkFetching && !isMyWorkLoading && (
              <div style={{
                position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.55)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                zIndex: 2, fontSize: 12, color: '#64748B', fontWeight: 600,
              }}>
                Loading…
              </div>
            )}
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #F1F5F9', color: '#94A3B8', fontWeight: 500, textAlign: 'left', whiteSpace: 'nowrap' }}>
                  <th style={{ padding: '8px 16px', fontWeight: 500, width: '100%' }}>Task</th>
                  <th style={{ padding: '8px 8px', fontWeight: 500 }}>Project</th>
                  <th style={{ padding: '8px 8px', fontWeight: 500 }}>Due Date</th>
                  <th style={{ padding: '8px 8px', fontWeight: 500 }}>Priority</th>
                  <th style={{ padding: '8px 8px', fontWeight: 500 }}>Progress</th>
                  <th style={{ padding: '8px 16px', fontWeight: 500 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {isMyWorkLoading && myTasks.length === 0 ? (
                  <tr><td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#94A3B8' }}>Loading tasks…</td></tr>
                ) : isMyWorkError ? (
                  <tr><td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#EF4444' }}>Couldn’t load your tasks. Refresh to try again.</td></tr>
                ) : myTasks.length === 0 ? (
                  <tr><td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#94A3B8' }}>No tasks to show.</td></tr>
                ) : myTasks.map((t: any, i: number) => (
                  <React.Fragment key={`${t.is_subtask ? 's' : 't'}-${t.id || i}`}>
                    <tr className="hover-row" onClick={() => setExpandedTaskId(expandedTaskId === t.id ? null : t.id)} style={{ cursor: 'pointer', borderBottom: expandedTaskId === t.id ? 'none' : (i < myTasks.length - 1 ? '1px solid #F8FAFC' : 'none'), whiteSpace: 'nowrap', background: expandedTaskId === t.id ? '#F8FAFC' : 'transparent' }}>
                      <td style={{ padding: '8px 16px', whiteSpace: 'normal', maxWidth: '120px', wordWrap: 'break-word' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <div>
                          <div style={{ fontWeight: 600, color: '#0F172A', marginBottom: '2px', lineHeight: 1.3 }}>
                            {t.title}
                            {t.is_subtask && <span style={{ color: '#64748B', fontSize: '10px', marginLeft: '6px', padding: '2px 4px', border: '1px solid #E2E8F0', borderRadius: '4px' }}>(Action)</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '8px 8px', color: '#64748B', maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.project_name || '—'}</td>
                    <td style={{ padding: '8px 8px', color: '#64748B', fontSize: '10px' }}>{t.due_date ? formatDate(t.due_date) : 'N/A'}</td>
                    <td style={{ padding: '8px 8px' }}>
                      <span style={{ 
                        fontSize: '10px', fontWeight: 600, padding: '2px 8px', borderRadius: '12px',
                        background: t.priority === 'high' || t.priority === 'critical' ? '#FEE2E2' : t.priority === 'medium' ? '#FEF3C7' : '#F1F5F9',
                        color: t.priority === 'high' || t.priority === 'critical' ? '#EF4444' : t.priority === 'medium' ? '#F59E0B' : '#64748B'
                      }}>
                        {t.priority ? t.priority.charAt(0).toUpperCase() + t.priority.slice(1) : 'Medium'}
                      </span>
                    </td>
                    <td style={{ padding: '8px 8px' }}>
                      <div style={{ position: 'relative', width: '100%', minWidth: '50px', height: '14px', background: '#E2E8F0', borderRadius: '7px', overflow: 'hidden' }}>
                        <div style={{ width: `${t.completion_percentage || 0}%`, height: '100%', background: '#10B981', borderRadius: '7px' }} />
                        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', fontWeight: 700, color: (t.completion_percentage || 0) > 50 ? '#ffffff' : '#475569' }}>
                           {t.completion_percentage || 0}%
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '8px 16px' }}>
                       <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: t.status === 'in_progress' ? '#10B981' : '#64748B' }}>
                         <CheckCircle2 size={12} />
                         <span style={{ fontSize: '10px', fontWeight: 600 }}>{(t.status || '').replace(/_/g, ' ')}</span>
                       </div>
                    </td>
                  </tr>
                  {expandedTaskId === t.id && (
                    <tr style={{ borderBottom: i < myTasks.length - 1 ? '1px solid #F8FAFC' : 'none', background: '#F8FAFC' }}>
                      <td colSpan={6} style={{ padding: 0 }}>
                        <TaskExpandedRow 
                          task={t} 
                          onClose={() => setExpandedTaskId(null)} 
                          onSuccess={() => { 
                            setExpandedTaskId(null); 
                            queryClient.invalidateQueries({ queryKey: ['dashboard_my_work'] });
                            queryClient.invalidateQueries({ queryKey: ['dashboard_my_work_due_today'] });
                            queryClient.invalidateQueries({ queryKey: ['dashboard_my_work_overdue'] });
                            queryClient.invalidateQueries({ queryKey: ['dashboard_my_work_high_today'] });
                            queryClient.invalidateQueries({ queryKey: ['dashboard_my_work_upcoming'] });
                          }} 
                        />
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 8, paddingBottom: 12 }}>
              <Pagination
                currentPage={myTasksPage}
                totalItems={myTasksCount}
                pageSize={MY_TASKS_PAGE_SIZE}
                onPageChange={setMyTasksPage}
                itemName="tasks"
              />
            </div>
          </div>
          <div style={{ padding: '12px 16px', borderTop: '1px solid #F1F5F9', display: 'flex', justifyContent: 'center' }}>
            <PermissionGate permission="canCreateTask">
              <button className="btn btn-ghost" style={{ color: '#10B981', fontWeight: 600, fontSize: '13px' }} onClick={() => navigate('/tasks')}><Plus size={16} style={{ marginRight: '6px' }} /> Add New Task</button>
            </PermissionGate>
          </div>
        </div>

        {/* AI Assistant (beside My Tasks) — employee: inline Coco, no fly-in */}
        <AIAssistantCard variant="employee" style={{ gridColumn: 'span 5' }} />

        {/* My Follow Ups */}
        <div className="card" style={{ gridColumn: 'span 6', display: 'flex', flexDirection: 'column', height: '240px' }}>
            <div className="card-header" style={{ padding: '16px 20px', borderBottom: '1px solid #F1F5F9' }}>
              <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>My Follow Ups</span>
              <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#3B82F6', fontWeight: 600, padding: 0 }} onClick={() => navigate('/follow-ups')}>
                View all
              </button>
            </div>
            <div className="card-body" style={{ padding: '16px 20px', overflowY: 'auto', flex: 1 }}>
              {myFollowUps.length === 0 ? (
                <div style={{ color: '#94A3B8', fontSize: '13px', textAlign: 'center', padding: '16px 0' }}>No follow ups due today.</div>
              ) : myFollowUps.map((f: any, i: number) => (
                <div key={f.id || i} className="hover-row" style={{ display: 'flex', gap: '16px', position: 'relative', marginBottom: i === myFollowUps.length - 1 ? 0 : 20, cursor: 'pointer' }} onClick={() => handleFollowUpClick(f)}>
                  {i < myFollowUps.length - 1 && <div style={{ position: 'absolute', left: 4, top: 14, bottom: -16, width: '2px', background: '#E2E8F0' }} />}
                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: i % 2 === 0 ? '#EF4444' : '#3B82F6', position: 'relative', zIndex: 2, marginTop: 4, flexShrink: 0 }} />
                  <div style={{ flex: 1, paddingBottom: 4 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A', marginBottom: 2 }}>{f.title}</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>{f.linked_object_repr || 'General'}</div>
                  </div>
                  <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                    <span style={{
                        fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '12px',
                        background: f.status === 'in_progress' ? 'rgba(14,165,233,0.12)'
                          : f.status === 'completed' ? 'rgba(16,185,129,0.12)'
                          : f.status === 'cancelled' ? 'rgba(107,114,128,0.12)'
                          : 'rgba(4,169,131,0.12)',
                        color: f.status === 'in_progress' ? '#0ea5e9'
                          : f.status === 'completed' ? '#10b981'
                          : f.status === 'cancelled' ? '#6b7280'
                          : '#04A983',
                        textTransform: 'capitalize',
                      }}>
                        {(f.status || 'pending').replace(/_/g, ' ')}
                      </span>
                    {f.priority && (
                      <span style={{ fontSize: 10, color: '#94A3B8', textTransform: 'capitalize' }}>{f.priority}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

        {/* Pending Reviews */}
        <div className="card" style={{ gridColumn: 'span 6', display: 'flex', flexDirection: 'column', height: '240px' }}>
             <div className="card-header" style={{ padding: '16px 20px', borderBottom: '1px solid #F1F5F9' }}>
              <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Pending Reviews</span>
              <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#3B82F6', fontWeight: 600, padding: 0 }} onClick={() => navigate('/reviews')}>
                View all
              </button>
            </div>
            <div className="card-body" style={{ padding: '16px 20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {pendingReviews.length === 0 ? (
                <div style={{ color: '#94A3B8', fontSize: '13px', textAlign: 'center', padding: '16px 0' }}>No pending reviews.</div>
              ) : pendingReviews.map((r: any, i: number) => (
                <div key={r.id || i} className="hover-row" style={{ display: 'flex', gap: '12px', cursor: 'pointer' }} onClick={() => navigate('/reviews')}>
                   <div style={{ marginTop: '2px', color: '#64748B' }}><FileText size={16} /></div>
                   <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A', marginBottom: 2 }}>{r.title}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{r.project_name || 'Project'}</div>
                   </div>
                    <div style={{ flexShrink: 0 }}>
                      <span style={{ 
                         fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '12px',
                         background: r.priority === 'high' || r.priority === 'critical' ? '#FEE2E2' : '#FEF3C7',
                         color: r.priority === 'high' || r.priority === 'critical' ? '#EF4444' : '#F59E0B'
                       }}>
                         {r.priority ? r.priority.charAt(0).toUpperCase() + r.priority.slice(1) : 'High'}
                       </span>
                    </div>
                 </div>
               ))}
             </div>
          </div>
        </div>

      {/* 3. Bottom Section (Activity, Performance, My Active Projects) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '16px' }}>
        
        {/* Recent Activity */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="card-header" style={{ padding: '12px 16px', borderBottom: '1px solid #F1F5F9' }}>
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>Recent Activity</span>
            </div>
            <div className="card-body" style={{ padding: '12px 16px', overflowY: 'auto', flex: 1, minHeight: 0 }}>
              {recentActivity.length === 0 ? (
                <div style={{ padding: '16px 0', color: '#94A3B8', fontSize: '13px', width: '100%', textAlign: 'center' }}>No recent activity found.</div>
              ) : recentActivity.map((log: any, i: number) => {
                const colors = ['#10B981', '#3B82F6', '#8B5CF6', '#F59E0B'];
                const color = colors[i % colors.length];
                const pct = log.completion_percentage_at_log ? `${parseFloat(log.completion_percentage_at_log)}%` : 'N/A';
                const hrs = log.hours_spent ? `${parseFloat(log.hours_spent)} hrs` : '';
                return (
                  <div key={i} className="hover-row" style={{ display: 'flex', gap: '12px', marginBottom: i === recentActivity.length - 1 ? 0 : 12 }}>
                    <div style={{ width: 22, height: 22, borderRadius: '50%', background: `${color}15`, color: color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <CheckCircle2 size={12} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '12px', color: '#0F172A', fontWeight: 600, lineHeight: 1.3, marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {log.linked_object_name || 'Task progress logged'}
                      </div>
                      <div style={{ fontSize: '10px', color: '#64748B', display: 'flex', gap: '8px' }}>
                        <span>Completed: <strong style={{ color: '#0F172A' }}>{pct}</strong></span>
                        <span>&bull;</span>
                        <span>Time: <strong style={{ color: '#0F172A' }}>{hrs}</strong></span>
                      </div>
                    </div>
                    <div style={{ fontSize: '10px', color: '#94A3B8', flexShrink: 0, whiteSpace: 'nowrap' }}>
                      {log.date_of_work ? formatDate(log.date_of_work) : ''}
                    </div>
                  </div>
                );
              })}
            </div>
        </div>

        {/* My Performance */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
           <div className="card-header" style={{ padding: '12px 16px', borderBottom: '1px solid #F1F5F9' }}>
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>My Performance <span style={{color: '#64748B', fontWeight: 500, fontSize: '12px'}}>{hasDateRange ? `(${formatLocalDateRangeLabel(dateFrom, dateTo)})` : '(This Month)'}</span></span>
              <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#10B981', fontWeight: 600, padding: 0 }}>
                View report
              </button>
            </div>
            <div className="card-body" style={{ padding: '12px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', flex: 1 }}>
               {/* Tasks Completed */}
               <div
                 className="hover-elevate"
                 onClick={() => navigate('/tasks?filter=my_completed')}
                 title="View completed tasks"
                 style={{ border: '1px solid #E2E8F0', borderRadius: '8px', padding: '4px 4px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--color-surface)', cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}
               >
                 <div style={{ width: 24, height: 24, borderRadius: '50%', border: '2px solid #10B981', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '2px' }}><CheckCircle2 size={12} strokeWidth={2.5} /></div>
                 <div style={{ fontSize: '10px', color: '#334155', fontWeight: 600, marginBottom: '2px', textAlign: 'center', whiteSpace: 'nowrap' }}>Tasks Completed</div>
                 <div style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', marginBottom: '2px', lineHeight: 1 }}>
                   {isEmpSummaryLoading ? '...' : (empSummaryData?.tasks_completed_count ?? 0)}
                 </div>
               </div>

               {/* On-Time Completion */}
               <div
                 className="hover-elevate"
                 onClick={() => navigate('/tasks?filter=my_completed')}
                 title="View on-time completed tasks"
                 style={{ border: '1px solid #E2E8F0', borderRadius: '8px', padding: '4px 4px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--color-surface)', cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}
               >
                 <div style={{ width: 24, height: 24, borderRadius: '50%', border: '2px solid #10B981', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '2px' }}><Clock size={12} strokeWidth={2.5} /></div>
                 <div style={{ fontSize: '10px', color: '#334155', fontWeight: 600, marginBottom: '2px', textAlign: 'center', whiteSpace: 'nowrap' }}>On-Time Completion</div>
                 <div style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', marginBottom: '2px', lineHeight: 1 }}>
                   {isEmpSummaryLoading ? '...' : `${empSummaryData?.on_time_pct ?? 0}%`}
                 </div>
               </div>

               {/* Avg Task Duration */}
               <div
                 className="hover-elevate"
                 onClick={() => navigate('/tasks?filter=my_completed')}
                 title="View completed tasks"
                 style={{ border: '1px solid #E2E8F0', borderRadius: '8px', padding: '4px 4px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--color-surface)', cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}
               >
                 <div style={{ width: 24, height: 24, borderRadius: '50%', border: '2px solid #F59E0B', color: '#F59E0B', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '2px' }}><Activity size={12} strokeWidth={2.5} /></div>
                 <div style={{ fontSize: '10px', color: '#334155', fontWeight: 600, marginBottom: '2px', textAlign: 'center', whiteSpace: 'nowrap' }}>Avg. Task Duration</div>
                 <div style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', marginBottom: '2px', lineHeight: 1 }}>
                   {isEmpSummaryLoading ? '...' : (empSummaryData?.avg_task_duration ?? 0)} <span style={{fontSize: '10px', fontWeight: 600}}>days</span>
                 </div>
               </div>

               {/* Reviews Approved */}
               <div
                 className="hover-elevate"
                 onClick={() => navigate('/reviews?filter=approved')}
                 title="View approved reviews"
                 style={{ border: '1px solid #E2E8F0', borderRadius: '8px', padding: '4px 4px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--color-surface)', cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}
               >
                 <div style={{ width: 24, height: 24, borderRadius: '50%', border: '2px solid #EF4444', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '2px' }}><ClipboardCheck size={12} strokeWidth={2.5} /></div>
                 <div style={{ fontSize: '10px', color: '#334155', fontWeight: 600, marginBottom: '2px', textAlign: 'center', whiteSpace: 'nowrap' }}>Reviews Approved</div>
                 <div style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', marginBottom: '2px', lineHeight: 1 }}>
                   {isEmpSummaryLoading ? '...' : (empSummaryData?.reviews_approved_count ?? 0)}
                 </div>
               </div>
            </div>
        </div>

        {/* My Active Projects (Compact 2x2 Grid) */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
           <div className="card-header" style={{ padding: '12px 16px', borderBottom: '1px solid #F1F5F9' }}>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>My Active Projects</span>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#3B82F6', fontWeight: 600, padding: 0 }} onClick={() => navigate('/projects')}>
              View all projects
            </button>
          </div>
          <div className="card-body" style={{ padding: '10px', flex: 1, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridTemplateRows: 'repeat(2, minmax(0, 1fr))', gap: '8px', overflow: 'hidden' }}>
             {activeProjects.length === 0 ? (
               <div style={{ color: '#94A3B8', fontSize: '13px', textAlign: 'center', gridColumn: '1 / -1', padding: '24px' }}>No active projects.</div>
             ) : activeProjects.slice(0, 4).map((p: any, i: number) => {
               const completion = Math.round(Number(p.completion_percentage) || 0);
               const health = p.health_status
                 || ((Number(p.overdue_tasks) || 0) > 0
                   ? 'at_risk'
                   : (p.planned_end_date && p.planned_end_date < todayStr ? 'delayed' : 'on_track'));
               const isAtRisk = health === 'at_risk' || health === 'delayed';
               const nextLabel = p.next_stage_name || p.current_stage_name || '—';
               
               const initials = (() => {
                 if (!p.name) return 'PR';
                 const parts = p.name.trim().split(/\s+/);
                 if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
                 return p.name.slice(0, 2).toUpperCase();
               })();

               const bgColors = ['#FEF9C3', '#EEF2FF', '#ECFDF5', '#F0FDF4', '#FAF5FF', '#FFF7ED'];
               const textColors = ['#854D0E', '#4338CA', '#047857', '#15803D', '#6B21A8', '#C2410C'];
               const bgColor = bgColors[i % bgColors.length];
               const textColor = textColors[i % textColors.length];

               return (
               <div 
                 key={p.id || i} 
                 className="hover-elevate" 
                 style={{ 
                   border: '1px solid #E2E8F0', 
                   borderRadius: '8px', 
                   padding: '8px 10px', 
                   display: 'flex', 
                   flexDirection: 'column', 
                   justifyContent: 'space-between', 
                   cursor: 'pointer', 
                   background: 'var(--color-surface)',
                   minWidth: 0,
                   height: '100%',
                   boxShadow: '0 1px 3px rgba(0,0,0,0.02)' 
                 }} 
                 onClick={() => navigate(`/projects/${p.id}`)}
               >
                  {/* Top: Avatar Initials + Name & Current Stage */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', minWidth: 0, marginBottom: '6px' }}>
                     <div style={{ 
                       width: 36, 
                       height: 36, 
                       borderRadius: '6px', 
                       background: bgColor, 
                       color: textColor, 
                       fontWeight: 800, 
                       fontSize: '13px', 
                       display: 'flex', 
                       alignItems: 'center', 
                       justifyContent: 'center', 
                       flexShrink: 0 
                     }}>
                       {initials}
                     </div>
                     <div style={{ minWidth: 0, flex: 1 }}>
                       <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={p.name}>
                         {p.name}
                       </div>
                       <div style={{ fontSize: '11px', color: '#64748B', marginTop: '1px' }}>
                         Current Stage: <span style={{ fontWeight: 600, color: '#334155' }}>{p.current_stage_name || '—'}</span>
                       </div>
                     </div>
                  </div>
                  
                  {/* Bottom: Progress Ring + Next Milestone & Status */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '5px', borderTop: '1px dashed #F1F5F9', minWidth: 0 }}>
                     <div style={{ position: 'relative', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <svg viewBox="0 0 38 38" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                          <circle cx="19" cy="19" r="15.9155" fill="none" stroke="#F1F5F9" strokeWidth="3.5" />
                          <circle cx="19" cy="19" r="15.9155" fill="none" stroke={isAtRisk ? '#F97316' : '#10B981'} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${completion}, 100`} />
                        </svg>
                        <span style={{ fontSize: completion === 100 ? '9px' : '10px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.2px' }}>{completion}%</span>
                     </div>
                     <div style={{ minWidth: 0, flex: 1 }}>
                       <div style={{ fontSize: '11px', color: '#64748B', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={nextLabel}>
                         Next: <span style={{ fontWeight: 600, color: '#334155' }}>{nextLabel}</span>
                       </div>
                       <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px' }}>
                         <span style={{ fontSize: '10px', color: '#64748B' }}>
                           {p.planned_end_date ? formatDate(p.planned_end_date) : '—'}
                         </span>
                         <span style={{
                           fontSize: '10px',
                           fontWeight: 700,
                           color: health === 'delayed' ? '#EF4444' : health === 'at_risk' ? '#F59E0B' : '#10B981',
                           display: 'flex',
                           alignItems: 'center',
                           gap: '2px',
                         }}>
                           {isAtRisk ? <AlertTriangle size={10} /> : <CheckCircle size={10} />}
                           {health === 'delayed' ? 'Delayed' : health === 'at_risk' ? 'At Risk' : 'On Track'}
                         </span>
                       </div>
                     </div>
                  </div>
               </div>
             );
           })}
          </div>
        </div>

      </div>

      {/* 4. Footer Section (Deadlines & Quick Actions) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '16px' }}>
        
        {/* Upcoming Deadlines */}
        <div className="card" style={{ gridColumn: 'span 4', display: 'flex', flexDirection: 'column' }}>
           <div className="card-header" style={{ padding: '16px 20px', borderBottom: '1px solid #F1F5F9' }}>
              <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Upcoming Deadlines</span>
            </div>
            <div className="card-body" style={{ padding: '12px 20px', display: 'flex', gap: '12px', overflowX: 'auto', flex: 1 }}>
               {upcomingDeadlines.length === 0 ? (
                 <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '90px', color: '#94A3B8', fontSize: '12px', width: '100%', border: '1px dashed #E2E8F0', borderRadius: '10px' }}>
                   No upcoming deadlines
                 </div>
               ) : (
                 upcomingDeadlines.map((d: any, i: number) => (
                   <div key={i} className="hover-elevate" onClick={() => navigate(d.is_subtask ? `/subtasks?subtaskId=${d.id}` : `/tasks?taskId=${d.id}`)} style={{ flex: '1', minWidth: '160px', minHeight: '90px', height: '100%', display: 'flex', gap: '12px', border: '1px solid #F1F5F9', borderRadius: '10px', padding: '12px', cursor: 'pointer' }}>
                     <div style={{ textAlign: 'center', minWidth: '36px' }}>
                       <div style={{ fontSize: '10px', fontWeight: 700, color: d.tagColor, marginBottom: '2px' }}>{d.month}</div>
                       <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A' }}>{d.day}</div>
                     </div>
                     <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                       <div>
                         <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A', marginBottom: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={d.title}>{d.title}</div>
                         <div style={{ fontSize: '10px', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={d.project}>{d.project}</div>
                       </div>

                       <div style={{ margin: 'auto 0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                         <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px' }}>
                           <span style={{ color: '#64748B' }}>Progress</span>
                           <span style={{ fontWeight: 700, color: '#0F172A' }}>{d.completion_percentage}%</span>
                         </div>
                         <div style={{ height: '4px', background: '#F1F5F9', borderRadius: '2px', width: '100%', overflow: 'hidden' }}>
                           <div style={{ height: '100%', background: d.completion_percentage === 100 ? '#10B981' : '#3B82F6', width: `${d.completion_percentage}%`, transition: 'width 0.3s' }}></div>
                         </div>
                       </div>

                       <div style={{ fontSize: '10px', fontWeight: 600, color: d.tagColor, marginTop: '8px' }}>
                         {d.tag}
                       </div>
                     </div>
                   </div>
                 ))
               )}
            </div>
        </div>

        {/* Quick Actions */}
        <div className="card" style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column' }}>
           <div className="card-header" style={{ padding: '12px 16px', borderBottom: '1px solid #F1F5F9' }}>
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A' }}>Quick Actions</span>
            </div>
            <div className="card-body" style={{ padding: '12px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', flex: 1 }}>
              {[
                ...(canCreateTask ? [{ label: 'New Task', icon: <Plus size={14} />, color: '#10B981', onClick: () => navigate('/tasks/new') }] : []),
                { label: 'Time Log', icon: <Clock size={14} />, color: '#10B981', onClick: () => navigate('/time-logs') },
                { label: 'Upload Document', icon: <Download size={14} />, color: '#10B981', onClick: () => navigate('/documents') },
                ...(canCreateFollowUp ? [{ label: 'Add Follow Up', icon: <Calendar size={14} />, color: '#10B981', onClick: () => navigate('/follow-ups') }] : []),
                { label: 'Review', icon: <Users size={14} />, color: '#8B5CF6', onClick: () => navigate('/reviews') },
                ...(canCreateComment ? [{ label: 'Add Comment', icon: <MessageSquare size={14} />, color: '#10B981', onClick: () => navigate('/comments') }] : []),
              ].map(a => (
                <button key={a.label} className="btn hover-elevate" style={{ 
                  justifyContent: 'flex-start', height: '36px', gap: '6px', 
                  color: '#0F172A', fontSize: '11px', fontWeight: 600,
                  padding: '0 10px', borderRadius: '8px', border: '1px solid #F1F5F9', background: 'var(--color-surface)',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                }} onClick={a.onClick}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: a.color, flexShrink: 0 }}>
                    {a.icon}
                  </div>
                  {a.label}
                </button>
              ))}
            </div>
        </div>

      </div>



    </div>
  );
};

// â”€â”€ Main Dashboard Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { projectLabel } = useTenant();
  const role = user?.role as Role;
  const isManager = role === Role.ADMIN || role === Role.CEO || role === Role.MANAGER;

  return (
    <div>
      {isManager ? <ManagementDashboard /> : <EmployeeDashboard />}
    </div>
  );
};
export default DashboardPage;

