import React, { useState, useCallback, useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import {
  normalizeListResponse,
  isSoftListFailure,
  emptyListPage,
  clearStaleBranchSelection,
} from '../lib/listQuery';
import toast from 'react-hot-toast';
import {
  Plus, Search, Filter, AlertCircle, Clock, CheckCircle2,
  XCircle, RefreshCw, ChevronRight, MoreHorizontal, Calendar,
  User, Flag, Eye, Edit2, Trash2, UserCheck, Ban
} from 'lucide-react';
import { FollowUpModal } from '../components/FollowUpModal';
import { FollowUpDetailDrawer } from '../components/FollowUpDetailDrawer';
import { ReassignFollowUpModal } from '../components/ReassignFollowUpModal';
import { FollowUpProgressModal } from '../components/FollowUpProgressModal';
import {
  RecurringDeleteDialog,
  isRecurringFollowUp,
  type RecurringDeletePayload,
} from '../components/RecurringDeleteDialog';
import { useExcelFilters } from '../hooks/useExcelFilters';
import { ExcelFilterHeader } from '../components/common/ExcelFilterHeader';
import { Pagination } from '../components/ui/Pagination';
import { FollowUpFilterPanel } from '../components/FollowUpFilterPanel';
import { ActiveFiltersBar, FilterCountBadge, countActiveFilters } from '../components/filters/filterHelpers';
import { usePersistentState } from '../hooks/usePersistentState';
import { DEFAULT_TABLE_COLUMNS } from '../lib/tableColumns';
import { useUserTableColumns } from '../hooks/useUserTableColumns';
import { useResizableTableColumns, ResizableTh } from '../hooks/useResizableTableColumns';
import { useAuth } from '../contexts/AuthContext';
import PermissionGate from '../lib/permissions/PermissionGate';
import { Role, hasPermission } from '../lib/permissions';
import { usePermission } from '../hooks/usePermission';

// ─── Types ────────────────────────────────────────────────────────────────────

interface FollowUp {
  id: string;
  follow_up_code: string;
  title: string;
  description: string;
  follow_up_type_id?: string | null;
  follow_up_type_name?: string | null;
  follow_up_type_icon_url?: string | null;
  linked_object_type: string;
  linked_object_repr?: string | null;
  linked_to_label?: string | null;
  latest_remark?: string | null;
  priority: string;
  due_date: string;
  due_time?: string;
  reminder: string;
  status: string;
  overdue_flag: boolean;
  is_overdue: boolean;
  assignee: string;
  assignee_name: string;
  assignee_initials: string;
  created_by_name?: string;
  completion_percentage?: number | string;
  total_actual_hours?: number | string;
  completion_notes?: string;
  completed_by_name?: string;
  completed_date?: string;
  cancellation_reason?: string;
  reschedule_count: number;
  is_auto_triggered: boolean;
  // Recurrence fields
  is_recurring: boolean;
  parent_series_id?: string;
  occurrence_number?: number;
  occurrence_total?: number;
  recurrence_rule?: {
    repeat_type: string;
    end_type: string;
    end_after_count?: number;
    end_on_date?: string;
    is_paused?: boolean;
    is_ended?: boolean;
  };
  created_at: string;
  updated_at?: string;
}

function formatLastUpdatedParts(value?: string | null): { date: string; time: string } | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return {
    date: `${dd}-${mm}-${yyyy}`,
    time: `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`,
  };
}

function plainRemarkText(value?: string | null): string {
  if (!value) return '';
  return String(value)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Table cell only — newest comment text, max 30 chars + ellipsis. */
function truncateRemark(value?: string | null, max = 30): string {
  const text = plainRemarkText(value);
  if (!text) return '—';
  return text.length > max ? `${text.substring(0, max)}...` : text;
}

function followUpLatestRemark(fu: FollowUp): string {
  return plainRemarkText(fu.latest_remark ?? (fu as { latest_remarks?: string | null }).latest_remarks);
}

function linkedToDisplay(fu: FollowUp): string {
  if (fu.linked_to_label) return fu.linked_to_label;
  const type = (fu.linked_object_type || 'none').toLowerCase();
  if (!type || type === 'none') return '—';
  const typeLabel = type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return fu.linked_object_repr ? `${typeLabel} - ${fu.linked_object_repr}` : typeLabel;
}

interface DashboardStats {
  total: number;
  pending: number;
  in_progress: number;
  rescheduled: number;
  completed: number;
  cancelled: number;
  overdue: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function mediaSrc(url?: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      if (parsed.pathname.startsWith('/media/')) return parsed.pathname + parsed.search;
    } catch {
      /* keep absolute */
    }
    return url;
  }
  return url.startsWith('/') ? url : `/${url}`;
}

const PRIORITY_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  critical: { label: 'Critical', color: '#dc2626', bg: 'rgba(220,38,38,0.1)' },
  high:     { label: 'High',     color: '#ea580c', bg: 'rgba(234,88,12,0.1)' },
  medium:   { label: 'Medium',   color: '#ca8a04', bg: 'rgba(202,138,4,0.1)' },
  low:      { label: 'Low',      color: '#16a34a', bg: 'rgba(22,163,74,0.1)' },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  pending:     { label: 'Pending',     color: '#04A983', bg: 'rgba(4,169,131,0.1)', icon: <Clock size={12} /> },
  in_progress: { label: 'In Progress', color: '#0ea5e9', bg: 'rgba(14,165,233,0.1)', icon: <RefreshCw size={12} /> },
  rescheduled: { label: 'Rescheduled', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', icon: <Calendar size={12} /> },
  completed:   { label: 'Completed',   color: '#10b981', bg: 'rgba(16,185,129,0.1)', icon: <CheckCircle2 size={12} /> },
  cancelled:   { label: 'Cancelled',   color: '#6b7280', bg: 'rgba(107,114,128,0.1)', icon: <XCircle size={12} /> },
};

function PriorityBadge({ priority }: { priority: string }) {
  const cfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.medium;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20,
      color: cfg.color, background: cfg.bg, letterSpacing: 0.3,
    }}>
      <Flag size={10} />
      {cfg.label.toUpperCase()}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20,
      color: cfg.color, background: cfg.bg,
    }}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

function Avatar({ initials, name }: { initials: string; name: string }) {
  return (
    <span title={name} style={{
      width: 28, height: 28, borderRadius: '50%',
      background: 'linear-gradient(135deg, #04A983, #04634D)',
      color: '#fff', fontSize: 11, fontWeight: 700,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0,
    }}>
      {initials}
    </span>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, color, icon, onClick, active }:
  { label: string; value: number; color: string; icon: React.ReactNode; onClick?: () => void; active?: boolean }) {
  const [isHovered, setIsHovered] = React.useState(false);
  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        background: active ? (color === 'var(--primary-color)' ? 'var(--sidebar-item-active-bg)' : color) : 'var(--card-bg)',
        border: `1.5px solid ${active ? color : (isHovered ? color : 'var(--border-color)')}`,
        boxShadow: active && color === 'var(--primary-color)'
          ? '0 2px 8px rgba(13, 158, 126, 0.25)'
          : (isHovered && !active ? '0 8px 18px rgba(16, 185, 129, 0.18)' : '0 1px 2px rgba(0,0,0,0.04)'),
        transform: isHovered && !active && onClick ? 'translateY(-2px)' : 'translateY(0)',
        borderRadius: 12, padding: '16px 20px',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease, background-color 0.2s ease',
        display: 'flex', flexDirection: 'column', gap: 6,
        minWidth: 120,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: active ? '#fff' : color, opacity: active ? 1 : 0.8 }}>{icon}</span>
        <span style={{
          fontSize: 24, fontWeight: 700,
          color: active ? '#fff' : 'var(--text-primary)',
        }}>{value}</span>
      </div>
      <span style={{
        fontSize: 12, fontWeight: 500,
        color: active ? 'rgba(255,255,255,0.85)' : 'var(--text-secondary)',
      }}>{label}</span>
    </div>
  );
}

// ─── Local Components ──────────────────────────────────────────────────────────

const FOLLOWUP_MENU_WIDTH = 190;

function FollowUpActionMenu({
  fu, isOpen, onToggle, onClose, onEdit, onReassign, onUpdateStatus, onDelete,
}: {
  fu: FollowUp;
  isOpen: boolean;
  onToggle: (anchor: HTMLElement) => void;
  onClose: () => void;
  onEdit: (fu: FollowUp) => void;
  onReassign: (fu: FollowUp) => void;
  onUpdateStatus: (fu: FollowUp) => void;
  onDelete: (fu: FollowUp) => void;
}) {
  const { canEditFollowUp, canDeleteFollowUp } = usePermission();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!isOpen || !triggerRef.current) {
      setPos(null);
      return;
    }
    const rect = triggerRef.current.getBoundingClientRect();
    const menuHeight = 180;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight && rect.top > menuHeight;
    const top = openUp ? rect.top - menuHeight - 4 : rect.bottom + 4;
    const left = Math.min(
      Math.max(8, rect.right - FOLLOWUP_MENU_WIDTH),
      window.innerWidth - FOLLOWUP_MENU_WIDTH - 8,
    );
    setPos({ top, left });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const onScroll = () => onClose();
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [isOpen, onClose]);

  const items = [
    ...(canEditFollowUp
      ? [
        { icon: <Edit2 size={14} />, label: 'Edit', onClick: () => { onClose(); onEdit(fu); } },
        { icon: <UserCheck size={14} />, label: 'Reassign', onClick: () => { onClose(); onReassign(fu); } },
        { icon: <CheckCircle2 size={14} />, label: 'Update Progress', onClick: () => { onClose(); onUpdateStatus(fu); } },
      ]
      : []),
    ...(canDeleteFollowUp && fu.status !== 'completed' && fu.status !== 'cancelled'
      ? [{ icon: <Ban size={14} />, label: 'Delete', onClick: () => { onClose(); onDelete(fu); }, danger: true as const }]
      : []),
  ];

  if (items.length === 0) return null;

  return (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <button
        ref={triggerRef}
        type="button"
        className="icon-btn"
        data-followup-actions-trigger
        title="Actions"
        style={{ color: 'var(--text-secondary)' }}
        onClick={(e) => {
          e.stopPropagation();
          onToggle(e.currentTarget);
        }}
      >
        <MoreHorizontal size={16} />
      </button>
      {isOpen && pos && createPortal(
        <div
          ref={menuRef}
          role="menu"
          className="dropdown-menu"
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            zIndex: 100000,
            width: FOLLOWUP_MENU_WIDTH,
            minWidth: FOLLOWUP_MENU_WIDTH,
            margin: 0,
            textAlign: 'left',
            background: 'var(--color-surface, #fff)',
            border: '1px solid var(--color-border, #E2E8F0)',
            borderRadius: 12,
            boxShadow: '0 16px 40px rgba(15, 23, 42, 0.18)',
            overflow: 'hidden',
            display: 'block',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={item.onClick}
              className={`dropdown-item ${('danger' in item && item.danger) ? 'danger' : ''}`}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const FollowUpsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user, permissions } = useAuth();
  const canCreateFollowUps = hasPermission(
    (user?.role as Role) || Role.EMPLOYEE,
    'canCreateFollowUps',
    permissions,
  );
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.follow_ups, []);
  const { visibleColumns } = useUserTableColumns('follow_ups', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'follow_ups',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;

  // Modal / drawer state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editFollowUp, setEditFollowUp] = useState<FollowUp | null>(null);
  const [detailFollowUp, setDetailFollowUp] = useState<FollowUp | null>(null);
  const [reassignFollowUp, setReassignFollowUp] = useState<FollowUp | null>(null);
  const [statusFollowUp, setStatusFollowUp] = useState<FollowUp | null>(null);
  const [deleteFollowUp, setDeleteFollowUp] = useState<FollowUp | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Outside-click / Escape handling lives on FollowUpActionMenu (portal).

  // Filters
  const [search, setSearch] = usePersistentState('followups:search', '');
  const [searchParams, setSearchParams] = useSearchParams();
  const urlFilter = searchParams.get('filter');
  
  const defaultAdvancedFilters = {
    assignee: '',
    assignees: [] as string[],
    statuses: [] as string[],
    priorities: [] as string[],
    dateRange: { start: '', end: '' },
    sortBy: { field: 'created_at', order: 'desc' }
  };
  const [advancedFilters, setAdvancedFilters] = usePersistentState('followups:advanced', defaultAdvancedFilters);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);

  const [activeStatFilter, setActiveStatFilter] = usePersistentState(
    'followups:stat', '', urlFilter === null ? undefined : urlFilter !== 'today' ? urlFilter : '',
  );
  const [page, setPage] = usePersistentState('followups:page', 1);

  const refetchAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['follow-ups'] });
    queryClient.invalidateQueries({ queryKey: ['follow-ups-stats'] });
    queryClient.invalidateQueries({ queryKey: ['follow-up-history'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard_my_followups'] });
  }, [queryClient]);

  // ── Queries ────────────────────────────────────────────────────────────────

  const { data: statsData } = useQuery<DashboardStats>({
    queryKey: ['follow-ups-stats'],
    queryFn: async () => {
      const res = await api.get('/follow-ups/v1/follow-up-dashboard-stats/');
      return res.data;
    },
    refetchInterval: 30000,
  });
  const stats = statsData || { total: 0, pending: 0, in_progress: 0, rescheduled: 0, completed: 0, cancelled: 0, overdue: 0 };

  const { data: followUpsData, isLoading } = useQuery<{ results: FollowUp[], count?: number } | FollowUp[]>({
    queryKey: ['follow-ups', search, advancedFilters, activeStatFilter, page],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (search) params.search = search;
      if (advancedFilters.statuses.length > 0) params.status_in = advancedFilters.statuses.join(',');
      if (advancedFilters.priorities.length > 0) params.priority_in = advancedFilters.priorities.join(',');
      const assigneeNames = Array.isArray(advancedFilters.assignees) && advancedFilters.assignees.length
        ? advancedFilters.assignees
        : (advancedFilters.assignee ? [advancedFilters.assignee] : []);
      if (assigneeNames.length) params.assignee_name = assigneeNames.join(',');
      if (advancedFilters.dateRange.start) params.due_date_after = advancedFilters.dateRange.start;
      if (advancedFilters.dateRange.end) params.due_date_before = advancedFilters.dateRange.end;
      if (advancedFilters.sortBy.field) {
        params.ordering = advancedFilters.sortBy.order === 'desc' 
          ? `-${advancedFilters.sortBy.field}` 
          : advancedFilters.sortBy.field;
      }
      if (activeStatFilter === 'overdue') params.overdue = 'true';
      else if (activeStatFilter) params.status = activeStatFilter;
      params.page = page.toString();
      params.page_size = '15';
      try {
        const res = await api.get('/follow-ups/v1/follow-ups-list/', { params });
        return normalizeListResponse<FollowUp>(res.data);
      } catch (err) {
        if (isSoftListFailure(err)) {
          clearStaleBranchSelection(err);
          return emptyListPage<FollowUp>();
        }
        throw err;
      }
    },
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const totalItems = (followUpsData as any)?.count || 0;
  const followUpsRaw: FollowUp[] = Array.isArray(followUpsData)
    ? followUpsData
    : (followUpsData as any)?.results || [];

  const followUpsFiltered = followUpsRaw.filter(f => {
    if (urlFilter === 'today') {
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      return !!f.due_date && f.due_date.startsWith(todayStr);
    }
    return true;
  });

  // Handle opening follow-up from query parameter
  useEffect(() => {
    const followUpId = searchParams.get('followUpId');
    if (followUpId && !isLoading) {
      const fu = followUpsRaw.find((f: any) => f.id === followUpId);
      if (fu) {
        setDetailFollowUp(fu);
      } else {
        // If not in the current page results, fetch it
        api.get(`/follow-ups/v1/follow-ups-retrieve-update-destroy/${followUpId}/`)
          .then(res => {
            setDetailFollowUp(res.data?.data || res.data);
          })
          .catch(err => console.error("Failed to fetch follow up details", err));
      }
    }
  }, [searchParams, isLoading, followUpsRaw]);

  // Keep open detail row in sync when list refetch brings a newer latest_remark
  useEffect(() => {
    setDetailFollowUp((prev) => {
      if (!prev?.id) return prev;
      const fresh = followUpsRaw.find((f) => f.id === prev.id);
      if (!fresh) return prev;
      const nextRemark = followUpLatestRemark(fresh);
      const prevRemark = followUpLatestRemark(prev);
      if (nextRemark === prevRemark && fresh.updated_at === prev.updated_at) return prev;
      return { ...prev, ...fresh };
    });
  }, [followUpsRaw]);

  const {
    filteredData: followUps,
    filters,
    clearFilters: clearColumnFilters,
    updateFilter,
    handleSort,
    getUniqueValues,
    isFilterModeActive,
    toggleFilterMode
  } = useExcelFilters(followUpsFiltered);

  // ── Delete mutation ────────────────────────────────────────────────────────

  const deleteMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: RecurringDeletePayload }) => {
      const params: Record<string, string> = {
        delete_scope: payload.scope || 'this',
      };
      if (payload.scope === 'custom_date_range') {
        if (payload.startDate) params.start_date = payload.startDate;
        if (payload.endDate) params.end_date = payload.endDate;
      }
      return api.delete(`/follow-ups/v1/follow-ups-retrieve-update-destroy/${id}/`, { params });
    },
    onSuccess: (res) => {
      toast.success(res?.data?.message || 'Follow-up deleted');
      setDeleteFollowUp(null);
      refetchAll();
    },
    onError: (err: any) => {
      const data = err?.response?.data;
      const msg =
        data?.detail ||
        data?.message ||
        (Array.isArray(data?.non_field_errors) ? data.non_field_errors[0] : null) ||
        'Failed to delete';
      toast.error(typeof msg === 'string' ? msg : 'Failed to delete');
    },
  });

  /** Open delete modal; refresh record so recurring flags are never stale. */
  const openDeleteDialog = async (fu: FollowUp) => {
    setDeleteFollowUp(fu);
    try {
      const res = await api.get(`/follow-ups/v1/follow-ups-retrieve-update-destroy/${fu.id}/`);
      const fresh = res.data?.data || res.data;
      if (fresh?.id) {
        setDeleteFollowUp({ ...fu, ...fresh });
      }
    } catch {
      // Keep list row data if refresh fails — modal still opens.
    }
  };

  const isRecurringDeleteTarget = isRecurringFollowUp(deleteFollowUp);

  // ── Stat click handler ─────────────────────────────────────────────────────

  function handleStatClick(key: string) {
    setActiveStatFilter(prev => prev === key ? '' : key);
    setAdvancedFilters({ ...advancedFilters, statuses: [] });
    setPage(1);
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* ── Page Header ───────────────────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Follow-ups</h1>
          <p className="page-subtitle">Track action items, client follow-ups, and external dependencies.</p>
        </div>
        <PermissionGate permission="canCreateFollowUps">
          <button
            id="btn-new-followup"
            className="btn btn-primary"
            onClick={() => setCreateModalOpen(true)}
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <Plus size={16} /> New Follow-up
          </button>
        </PermissionGate>
      </div>

      {/* ── Stats Bar ─────────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24,
      }}>
        <StatCard label="Total" value={stats.total} color="var(--primary-color)"
          icon={<Flag size={18} />}
          onClick={() => handleStatClick('')}
          active={activeStatFilter === ''} />
        <StatCard label="Pending" value={stats.pending} color="var(--primary-color)"
          icon={<Clock size={18} />}
          onClick={() => handleStatClick('pending')}
          active={activeStatFilter === 'pending'} />
        <StatCard label="In Progress" value={stats.in_progress} color="#0ea5e9"
          icon={<RefreshCw size={18} />}
          onClick={() => handleStatClick('in_progress')}
          active={activeStatFilter === 'in_progress'} />
        <StatCard label="Rescheduled" value={stats.rescheduled} color="#f59e0b"
          icon={<Calendar size={18} />}
          onClick={() => handleStatClick('rescheduled')}
          active={activeStatFilter === 'rescheduled'} />
        <StatCard label="Completed" value={stats.completed} color="#10b981"
          icon={<CheckCircle2 size={18} />}
          onClick={() => handleStatClick('completed')}
          active={activeStatFilter === 'completed'} />
        <StatCard label="Overdue" value={stats.overdue} color="#dc2626"
          icon={<AlertCircle size={18} />}
          onClick={() => handleStatClick('overdue')}
          active={activeStatFilter === 'overdue'} />
      </div>

      {/* ── Toolbar ───────────────────────────────────────────────────────── */}
      <div className="list-toolbar" style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center' }}>
        <div style={{
          flex: 1, display: 'flex', alignItems: 'center', gap: 8,
          background: 'var(--card-bg)', border: '1px solid var(--border-color)',
          borderRadius: 8, padding: '0 12px',
        }}>
          <Search size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          <input
            id="followup-search"
            type="text"
            placeholder="Search"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            style={{
              flex: 1, border: 'none', background: 'transparent',
              padding: '9px 0', fontSize: 13, color: 'var(--text-primary)', outline: 'none',
            }}
          />
        </div>
        <button
          className={`btn btn-ghost`}
          onClick={() => setIsFilterPanelOpen(true)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}
        >
          <Filter size={15} />
          Filters
          <FilterCountBadge count={countActiveFilters(advancedFilters, defaultAdvancedFilters)} />
        </button>
      </div>

      <FollowUpFilterPanel
        isOpen={isFilterPanelOpen}
        onClose={() => setIsFilterPanelOpen(false)}
        filters={advancedFilters}
        onApply={(f) => {
          setAdvancedFilters(f);
          setPage(1);
        }}
        onReset={() => {
          setAdvancedFilters(defaultAdvancedFilters);
          setPage(1);
          setIsFilterPanelOpen(false);
        }}
      />

      <ActiveFiltersBar
        active={!!search || !!activeStatFilter || !!urlFilter || countActiveFilters(advancedFilters, defaultAdvancedFilters) > 0 || Object.keys(filters).length > 0}
        resultCount={isLoading ? null : urlFilter === 'today' ? followUpsFiltered.length : totalItems}
        onClear={() => {
          setSearch('');
          setActiveStatFilter('');
          setAdvancedFilters(defaultAdvancedFilters);
          clearColumnFilters();
          setPage(1);
          if (urlFilter) {
            const params = new URLSearchParams(searchParams);
            params.delete('filter');
            setSearchParams(params, { replace: true });
          }
        }}
      />

      {/* ── List ──────────────────────────────────────────────────────────── */}
      <div className="table-scroll-x" style={{ paddingBottom: 16 }}>
        {isLoading ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14 }}>
            Loading follow-ups…
          </div>
        ) : followUps.length === 0 ? (
          <div className="empty-state" style={{ padding: 56 }}>
            <h3 className="empty-state-title">No Follow-up Found</h3>
            <p className="empty-state-desc">
              {search || advancedFilters.statuses.length > 0 || advancedFilters.priorities.length > 0 || activeStatFilter
                ? 'No follow-ups match the current filters.'
                : 'There are no follow-ups yet.'}
            </p>
          </div>
        ) : (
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
                  if (col.id === 'actions') {
                    return (
                      <ResizableTh
                        key={col.id}
                        colKey={col.id}
                        width={colStyle(col.id).width as number}
                        onResizeStart={startResize}
                        style={{ padding: '12px 16px', fontWeight: 600, whiteSpace: 'nowrap', textAlign: 'center' }}
                      >
                        Actions
                      </ResizableTh>
                    );
                  }
                  const filterKey =
                    col.id === 'follow_up' ? 'title'
                    : col.id === 'assignee' ? 'assignee_name'
                    : col.id === 'follow_up_type' ? 'follow_up_type_name'
                    : col.id === 'linked_to' ? 'linked_to_label'
                    : col.id === 'last_updated' ? 'updated_at'
                    : col.id === 'latest_remarks' ? 'latest_remark'
                    : col.id;
                  return (
                    <ExcelFilterHeader
                      key={col.id}
                      as="th"
                      label={col.label}
                      columnKey={filterKey}
                      uniqueValues={getUniqueValues(filterKey)}
                      filters={filters}
                      showFilterIcon={isFilterModeActive}
                      onFilterChange={updateFilter}
                      onSort={handleSort}
                      width={colStyle(col.id).width as number}
                      onResizeStart={(_, e) => startResize(col.id, e)}
                      style={colStyle(col.id)}
                    />
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {followUps.map((fu) => {
                const isOverdue = fu.is_overdue;
                const typeIcon = mediaSrc(fu.follow_up_type_icon_url);
                return (
                  <tr
                    key={fu.id}
                    className="hover-row"
                    onClick={() => setDetailFollowUp(fu)}
                    style={{ cursor: 'pointer', ...(isOverdue ? { backgroundColor: 'rgba(220,38,38,0.03)' } : {}) }}
                  >
                    {columns.map((col) => {
                      switch (col.id) {
                        case 'follow_up':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'nowrap' }}>
                                {isOverdue && (
                                  <span title="Overdue" style={{ color: '#dc2626', flexShrink: 0 }}>
                                    <AlertCircle size={13} />
                                  </span>
                                )}
                                {fu.is_auto_triggered && (
                                  <span style={{
                                    fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 10,
                                    background: 'rgba(139,92,246,0.12)', color: '#7c3aed',
                                  }}>AUTO</span>
                                )}
                                {isRecurringFollowUp(fu) && (
                                  <span
                                    title={`Recurring series — Occurrence #${fu.occurrence_number ?? 1}${
                                      fu.occurrence_total ? ` of ${fu.occurrence_total}` : ''
                                    }`}
                                    style={{
                                      fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 10,
                                      background: 'rgba(16,185,129,0.1)', color: '#059669',
                                      display: 'inline-flex', alignItems: 'center', gap: 3,
                                      flexShrink: 0,
                                    }}
                                  >
                                    🔁 #{fu.occurrence_number ?? 1}{fu.occurrence_total ? `/${fu.occurrence_total}` : ''}
                                  </span>
                                )}
                                <span style={{
                                  fontSize: 11, color: 'var(--text-secondary)',
                                  fontFamily: 'monospace', flexShrink: 0,
                                }}>{fu.follow_up_code}</span>
                              </div>
                              <span style={{
                                fontSize: 14, fontWeight: 500,
                                color: 'var(--text-primary)',
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                display: 'block',
                              }}>{fu.title}</span>
                            </td>
                          );
                        case 'linked_to':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                                {linkedToDisplay(fu)}
                              </span>
                            </td>
                          );
                        case 'follow_up_type':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              {fu.follow_up_type_name ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  {typeIcon ? (
                                    <img
                                      src={typeIcon}
                                      alt=""
                                      style={{ width: 20, height: 20, objectFit: 'contain', flexShrink: 0 }}
                                    />
                                  ) : null}
                                  <span style={{ fontSize: 13, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {fu.follow_up_type_name}
                                  </span>
                                </div>
                              ) : (
                                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>—</span>
                              )}
                            </td>
                          );
                        case 'priority':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              <PriorityBadge priority={fu.priority} />
                            </td>
                          );
                        case 'status':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              <StatusBadge status={fu.status} />
                            </td>
                          );
                        case 'due_date':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              <div style={{
                                fontSize: 13, color: isOverdue ? '#dc2626' : 'var(--text-secondary)',
                                fontWeight: isOverdue ? 600 : 400,
                                display: 'flex', alignItems: 'center', gap: 5,
                              }}>
                                <Calendar size={13} />
                                {fu.due_date}
                              </div>
                            </td>
                          );
                        case 'assignee':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                                <Avatar initials={fu.assignee_initials || '?'} name={fu.assignee_name || ''} />
                                <span style={{ fontSize: 13, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {fu.assignee_name}
                                </span>
                              </div>
                            </td>
                          );
                        case 'last_updated': {
                          const updated = formatLastUpdatedParts(fu.updated_at);
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              {updated ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                  <span style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', lineHeight: 1.25 }}>
                                    {updated.date}
                                  </span>
                                  <span style={{ fontSize: 11, fontWeight: 500, color: '#94a3b8', lineHeight: 1.25 }}>
                                    {updated.time}
                                  </span>
                                </div>
                              ) : (
                                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>—</span>
                              )}
                            </td>
                          );
                        }
                        case 'latest_remarks':
                        case 'latest_remark': {
                          const remark = followUpLatestRemark(fu);
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }} title={remark || undefined}>
                              <span
                                style={{
                                  fontSize: 13,
                                  color: 'var(--text-secondary)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  display: 'block',
                                }}
                              >
                                {truncateRemark(remark, 30)}
                              </span>
                            </td>
                          );
                        }
                        case 'actions':
                          return (
                            <td
                              key={col.id}
                              onClick={e => e.stopPropagation()}
                              style={{ ...colStyle(col.id), textAlign: 'center', whiteSpace: 'nowrap', position: 'relative', overflow: 'visible' }}
                            >
                              <FollowUpActionMenu
                                fu={fu}
                                isOpen={openDropdownId === fu.id}
                                onToggle={() => setOpenDropdownId(openDropdownId === fu.id ? null : fu.id)}
                                onClose={() => setOpenDropdownId(null)}
                                onEdit={setEditFollowUp}
                                onReassign={setReassignFollowUp}
                                onUpdateStatus={setStatusFollowUp}
                                onDelete={openDeleteDialog}
                              />
                            </td>
                          );
                        default:
                          return <td key={col.id} style={{ ...colStyle(col.id), whiteSpace: 'nowrap', overflow: 'hidden' }}>—</td>;
                      }
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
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

      {/* ── Modals / Drawers ───────────────────────────────────────────────── */}

      <FollowUpModal
        isOpen={createModalOpen || !!editFollowUp}
        followUp={editFollowUp}
        onClose={() => { setCreateModalOpen(false); setEditFollowUp(null); }}
        onSuccess={() => { setPage(1); refetchAll(); }}
      />

      {detailFollowUp && (
        <FollowUpDetailDrawer
          followUp={detailFollowUp}
          onClose={() => {
            setDetailFollowUp(null);
            if (searchParams.has('followUpId')) {
              const newParams = new URLSearchParams(searchParams);
              newParams.delete('followUpId');
              setSearchParams(newParams, { replace: true });
            }
          }}
          onEdit={() => { setEditFollowUp(detailFollowUp); setDetailFollowUp(null); }}
          onReassign={() => { setReassignFollowUp(detailFollowUp); setDetailFollowUp(null); }}
          onUpdateStatus={() => { setStatusFollowUp(detailFollowUp); setDetailFollowUp(null); }}
          onRefresh={refetchAll}
        />
      )}

      {reassignFollowUp && (
        <ReassignFollowUpModal
          followUp={reassignFollowUp}
          onClose={() => setReassignFollowUp(null)}
          onSuccess={refetchAll}
        />
      )}

      {statusFollowUp && (
        <FollowUpProgressModal
          isOpen={!!statusFollowUp}
          followUp={statusFollowUp}
          onClose={() => setStatusFollowUp(null)}
          onSuccess={refetchAll}
        />
      )}

      <RecurringDeleteDialog
        isOpen={!!deleteFollowUp}
        isRecurring={isRecurringDeleteTarget}
        title="Delete Follow-up"
        confirmText="Delete"
        onConfirm={async (payload) => {
          if (!deleteFollowUp) return;
          await deleteMutation.mutateAsync({ id: deleteFollowUp.id, payload });
        }}
        onCancel={() => setDeleteFollowUp(null)}
      />

    </div>
  );
};

export default FollowUpsPage;
