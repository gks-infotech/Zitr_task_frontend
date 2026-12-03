import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import {
  normalizeListResponse,
  isSoftListFailure,
  emptyListPage,
  clearStaleBranchSelection,
} from '../lib/listQuery';
import toast from 'react-hot-toast';
import {
  Search, Filter, CheckCircle2, XCircle, Clock,
  RefreshCw, Lock, Flag, Calendar, User,
  MoreHorizontal, Eye, UserCheck, ThumbsUp, ThumbsDown, X
} from 'lucide-react';
import { ReviewDetailDrawer } from '../components/ReviewDetailDrawer';
import { ApproveRejectModal } from '../components/ApproveRejectModal';
import { ReassignReviewerModal } from '../components/ReassignReviewerModal';
import { Pagination } from '../components/ui/Pagination';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useExcelFilters } from '../hooks/useExcelFilters';
import { ExcelFilterHeader } from '../components/common/ExcelFilterHeader';
import { ReviewFilterPanel } from '../components/ReviewFilterPanel';
import { ActiveFiltersBar, FilterCountBadge, countActiveFilters } from '../components/filters/filterHelpers';
import { usePersistentState } from '../hooks/usePersistentState';
import { useUserTableColumns } from '../hooks/useUserTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../lib/tableColumns';
import { useResizableTableColumns, ResizableTh } from '../hooks/useResizableTableColumns';
import { usePermission } from '../hooks/usePermission';
// ─── Types ────────────────────────────────────────────────────────────────────

export interface Review {
  id: string;
  review_code: string;
  task: string;
  task_title: string;
  task_code: string;
  task_priority: string;
  task_due_date: string;
  task_assignee_name: string;
  task_assignee_initials: string;
  task_status: string;
  project_name: string;
  project_id: string;
  stage_name: string;
  subtask_title?: string;
  reviewer: string;
  reviewer_name: string;
  reviewer_initials: string;
  review_requested_by_name: string;
  review_completed_by_name?: string;
  status: string;
  outcome: string;
  notes: string;
  rejection_reason: string;
  quality_score?: number;
  round_number: number;
  review_requested_date?: string;
  review_completed_date?: string;
  is_overdue: boolean;
  comment_count: number;
  checklist_items_completed: number;
  checklist_total_items: number;
  created_at: string;
}

interface Stats {
  total: number;
  pending: number;
  under_review: number;
  approved: number;
  rejected: number;
  closed: number;
}

// ─── Config ───────────────────────────────────────────────────────────────────

const STATUS_CFG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  pending: { label: 'Pending', color: '#6366f1', bg: 'rgba(99,102,241,0.1)', icon: <Clock size={12} /> },
  under_review: { label: 'Under Review', color: '#0ea5e9', bg: 'rgba(14,165,233,0.1)', icon: <RefreshCw size={12} /> },
  approved: { label: 'Approved', color: '#10b981', bg: 'rgba(16,185,129,0.1)', icon: <CheckCircle2 size={12} /> },
  rejected: { label: 'Rejected', color: '#ef4444', bg: 'rgba(239,68,68,0.1)', icon: <XCircle size={12} /> },
  closed: { label: 'Closed', color: '#6b7280', bg: 'rgba(107,114,128,0.1)', icon: <Lock size={12} /> },
};

const PRIORITY_CFG: Record<string, { color: string; bg: string }> = {
  critical: { color: '#dc2626', bg: 'rgba(220,38,38,0.1)' },
  high: { color: '#ea580c', bg: 'rgba(234,88,12,0.1)' },
  medium: { color: '#ca8a04', bg: 'rgba(202,138,4,0.1)' },
  low: { color: '#16a34a', bg: 'rgba(22,163,74,0.1)' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CFG[status] || STATUS_CFG.pending;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20,
      color: cfg.color, background: cfg.bg,
    }}>
      {cfg.icon}{cfg.label}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const cfg = PRIORITY_CFG[priority] || PRIORITY_CFG.medium;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20,
      color: cfg.color, background: cfg.bg,
    }}>
      <Flag size={10} />{(priority || 'medium').toUpperCase()}
    </span>
  );
}

function Avatar({ initials, name }: { initials: string; name: string }) {
  return (
    <span title={name} style={{
      width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
      background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
      color: '#fff', fontSize: 10, fontWeight: 700,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    }}>{initials}</span>
  );
}

function StatCard({ label, value, color, icon, onClick, active }: {
  label: string; value: number; color: string; icon: React.ReactNode;
  onClick?: () => void; active?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={onClick && !active ? 'hover-elevate' : undefined}
      style={{
        background: active ? color : 'var(--card-bg)',
        border: `1.5px solid ${active ? color : 'var(--border-color)'}`,
        borderRadius: 12, padding: '14px 18px',
        cursor: onClick ? 'pointer' : 'default',
        boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease, background-color 0.2s ease',
        display: 'flex', flexDirection: 'column', gap: 6, minWidth: 110,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: active ? '#fff' : color, opacity: active ? 1 : 0.8 }}>{icon}</span>
        <span style={{ fontSize: 22, fontWeight: 700, color: active ? '#fff' : 'var(--text-primary)' }}>{value}</span>
      </div>
      <span style={{ fontSize: 12, fontWeight: 500, color: active ? 'rgba(255,255,255,0.85)' : 'var(--text-secondary)' }}>{label}</span>
    </div>
  );
}

// ─── Local Components ──────────────────────────────────────────────────────────

function ReviewActionMenu({
  rev, isOpen, onToggle, onCloseMenu, onReassign, onApprove, onReject, onClose,
}: {
  rev: Review;
  isOpen: boolean;
  onToggle: () => void;
  onCloseMenu: () => void;
  onReassign: (rev: Review) => void;
  onApprove: (rev: Review) => void;
  onReject: (rev: Review) => void;
  onClose: (rev: Review) => void;
}) {
  const { user } = useAuth();
  const { canEditReview } = usePermission();
  const isReviewer = rev.reviewer === user?.id;
  const canApproveReject =
    canEditReview &&
    isReviewer &&
    rev.status !== 'approved' &&
    rev.status !== 'closed' &&
    rev.status !== 'rejected';
  const menuItems = [
    ...(canEditReview
      ? [{ icon: <UserCheck size={14} />, label: 'Reassign Reviewer', onClick: () => { onCloseMenu(); onReassign(rev); } }]
      : []),
    ...(canApproveReject ? [
      { icon: <ThumbsUp size={14} />, label: 'Approve', onClick: () => { onCloseMenu(); onApprove(rev); } },
      { icon: <ThumbsDown size={14} />, label: 'Reject', onClick: () => { onCloseMenu(); onReject(rev); }, danger: true },
    ] : []),
    ...(canEditReview && rev.status === 'approved' ? [
      { icon: <Lock size={14} />, label: 'Close Review', onClick: () => { onCloseMenu(); onClose(rev); } },
    ] : []),
  ];

  if (menuItems.length === 0) return null;

  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <button
        className="icon-btn"
        onClick={onToggle}
        title="Actions"
        style={{ color: 'var(--text-secondary)' }}
      >
        <MoreHorizontal size={16} />
      </button>
      {isOpen && (
        <div
          className="dropdown-menu"
          style={{ position: 'absolute', right: 0, top: '100%', marginTop: 4, zIndex: 101, minWidth: 180, textAlign: 'left' }}
          onClick={e => e.stopPropagation()}
        >
          {menuItems.map((item: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`dropdown-item ${item.danger ? 'danger' : ''}`}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const ReviewsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'ceo' || user?.role === 'manager' || user?.role === 'coordinator';

  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = usePersistentState('reviews:search', '');
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.reviews, []);
  const { visibleColumns } = useUserTableColumns('reviews', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'reviews',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;
  
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const defaultFilters = {
    reviewer: '',
    reviewers: [] as string[],
    statuses: [] as string[],
    sortBy: { field: 'created_at', order: 'desc' }
  };
  const [advancedFilters, setAdvancedFilters] = usePersistentState('reviews:advanced', defaultFilters);
  const hasActiveFilters =
    !!(advancedFilters.reviewer || (Array.isArray(advancedFilters.reviewers) && advancedFilters.reviewers.length)) ||
    advancedFilters.statuses.length > 0 ||
    advancedFilters.sortBy.field !== 'created_at' ||
    advancedFilters.sortBy.order !== 'desc';
  const [activeStatFilter, setActiveStatFilter] = usePersistentState('reviews:stat', '', searchParams.get('filter') ?? undefined);
  // Managers/admins see ALL reviews by default (so stats and list counts match)
  const [viewMode, setViewMode] = useState<'all' | 'mine'>('all');
  const [page, setPage] = usePersistentState('reviews:page', 1);

  const [detailReview, setDetailReview] = useState<Review | null>(null);
  const [approveReview, setApproveReview] = useState<Review | null>(null);
  const [rejectReview, setRejectReview] = useState<Review | null>(null);
  const [reassignReview, setReassignReview] = useState<Review | null>(null);
  const [closeReview, setCloseReview] = useState<Review | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const handledReviewIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  React.useEffect(() => {
    const role = user?.role || 'employee';
    if (role === 'admin' || role === 'ceo' || role === 'manager' || role === 'coordinator') {
      setViewMode('all');
    } else {
      setViewMode('mine');
    }
  }, [user?.role]);

  const refetchAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['reviews'] });
    queryClient.invalidateQueries({ queryKey: ['reviews-stats'] });
  }, [queryClient]);

  // ── Stats ──────────────────────────────────────────────────────────────────

  const { data: stats = { total: 0, pending: 0, under_review: 0, approved: 0, rejected: 0, closed: 0 } } =
    useQuery<Stats>({
      queryKey: ['reviews-stats', viewMode],
      queryFn: async () => (await api.get('/reviews/v1/review-dashboard-stats/', {
        params: {
          mine: viewMode === 'mine' ? 'true' : 'false',
          view_mode: viewMode,
        }
      })).data,
      refetchInterval: 30000,
    });

  // ── List ───────────────────────────────────────────────────────────────────

  const { data: reviewsData, isLoading } = useQuery({
    queryKey: ['reviews', search, advancedFilters, activeStatFilter, viewMode, page],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (search) params.search = search;
      
      if (activeStatFilter) {
        params.status = activeStatFilter;
        params.review_status = activeStatFilter;
      } else if (advancedFilters.statuses.length > 0) {
        params.status_in = advancedFilters.statuses.join(',');
      }
      
      const reviewerNames = Array.isArray(advancedFilters.reviewers) && advancedFilters.reviewers.length
        ? advancedFilters.reviewers
        : (advancedFilters.reviewer ? [advancedFilters.reviewer] : []);
      if (reviewerNames.length) {
        params.reviewer_name = reviewerNames.join(',');
      }
      
      if (advancedFilters.sortBy.field) {
        const orderPrefix = advancedFilters.sortBy.order === 'desc' ? '-' : '';
        params.ordering = `${orderPrefix}${advancedFilters.sortBy.field}`;
      }
      params.page = page.toString();
      params.page_size = '15';
      const endpoint = viewMode === 'mine'
        ? '/reviews/v1/review-my-reviews/'
        : '/reviews/v1/reviews-list/';
      try {
        const res = await api.get(endpoint, { params });
        return normalizeListResponse<Review>(res.data);
      } catch (err) {
        if (isSoftListFailure(err)) {
          clearStaleBranchSelection(err);
          return emptyListPage<Review>();
        }
        throw err;
      }
    },
    staleTime: 10000,
  });

  const totalItems = reviewsData?.count || 0;
  const reviewsRaw: Review[] = Array.isArray(reviewsData)
    ? reviewsData
    : (reviewsData as any)?.results || [];

  // Deep-link from notifications: /reviews?reviewId=...
  React.useEffect(() => {
    const reviewId = searchParams.get('reviewId');
    if (!reviewId) {
      handledReviewIdRef.current = null;
      return;
    }
    if (handledReviewIdRef.current === reviewId || isLoading) return;

    const fromList = reviewsRaw.find((r) => String(r.id) === String(reviewId));
    if (fromList) {
      setDetailReview(fromList);
      handledReviewIdRef.current = reviewId;
      return;
    }

    api.get(`/reviews/v1/reviews-retrieve-update-destroy/${reviewId}/`)
      .then((res) => {
        const data = res.data?.data || res.data;
        if (data?.id) setDetailReview(data);
        handledReviewIdRef.current = reviewId;
      })
      .catch((err) => {
        console.error('Failed to load review from notification link', err);
        toast.error(err?.response?.data?.detail || 'Unable to open this review');
        handledReviewIdRef.current = reviewId;
      });
  }, [searchParams, reviewsRaw, isLoading]);

  const {
    filteredData: reviews,
    filters,
    clearFilters: clearColumnFilters,
    updateFilter,
    handleSort,
    getUniqueValues,
    isFilterModeActive,
    toggleFilterMode
  } = useExcelFilters(reviewsRaw);

  // ── Close Mutation ─────────────────────────────────────────────────────────

  const closeMutation = useMutation({
    mutationFn: (id: string) => api.post(`/reviews/v1/review-close/${id}/`),
    onSuccess: () => { toast.success('Review closed'); setCloseReview(null); refetchAll(); },
    onError: (err: any) => toast.error(err?.response?.data?.detail || 'Failed to close review'),
  });

  function handleStatClick(key: string) {
    setActiveStatFilter(prev => prev === key ? '' : key);
    setAdvancedFilters(prev => ({ ...prev, statuses: [] })); // Clear panel statuses if stat card clicked
    setPage(1);
  }

  return (
    <div>
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Reviews</h1>
          <p className="page-subtitle">Quality gate — review submitted work before completion.</p>
        </div>
        {/* View mode toggle */}
        <div style={{
          display: 'flex', background: 'var(--card-bg)',
          border: '1px solid var(--border-color)', borderRadius: 8, overflow: 'hidden',
        }}>
          {isAdmin ? (
            /* 'All Reviews' first so it matches the default viewMode='all' for managers */
            (['all', 'mine'] as const).map(m => (
              <button
                key={m}
                onClick={() => { setViewMode(m); setPage(1); }}
                style={{
                  padding: '8px 18px', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
                  background: viewMode === m ? '#6366f1' : 'transparent',
                  color: viewMode === m ? '#fff' : 'var(--text-secondary)',
                  transition: 'all 0.15s',
                }}
              >
                {m === 'mine' ? 'My Reviews' : 'All Reviews'}
              </button>
            ))
          ) : (
            <button
              style={{
                padding: '8px 18px', border: 'none', cursor: 'default', fontSize: 13, fontWeight: 600,
                background: '#6366f1', color: '#fff',
              }}
            >
              My Reviews
            </button>
          )}
        </div>
      </div>

      {/* ── Stats Bar ─────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
        <StatCard label="Total" value={stats.total} color="#6366f1"
          icon={<Flag size={16} />} onClick={() => handleStatClick('')} active={activeStatFilter === ''} />
        <StatCard label="Under Review" value={stats.under_review} color="#0ea5e9"
          icon={<RefreshCw size={16} />} onClick={() => handleStatClick('under_review')} active={activeStatFilter === 'under_review'} />
        <StatCard label="Approved" value={stats.approved} color="#10b981"
          icon={<CheckCircle2 size={16} />} onClick={() => handleStatClick('approved')} active={activeStatFilter === 'approved'} />
        <StatCard label="Rejected" value={stats.rejected} color="#ef4444"
          icon={<XCircle size={16} />} onClick={() => handleStatClick('rejected')} active={activeStatFilter === 'rejected'} />
        <StatCard label="Closed" value={stats.closed} color="#6b7280"
          icon={<Lock size={16} />} onClick={() => handleStatClick('closed')} active={activeStatFilter === 'closed'} />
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
            id="review-search"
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
          className="btn btn-ghost"
          onClick={() => setIsFilterPanelOpen(true)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, position: 'relative',
            ...(hasActiveFilters ? { background: 'rgba(99,102,241,0.1)', color: '#6366f1', borderColor: '#6366f1' } : {}),
          }}
        >
          <Filter size={15} /> Filters
          <FilterCountBadge count={countActiveFilters(advancedFilters, defaultFilters)} />
        </button>
      </div>

      <ReviewFilterPanel 
        isOpen={isFilterPanelOpen}
        onClose={() => setIsFilterPanelOpen(false)}
        filters={advancedFilters}
        onApply={(f) => { setAdvancedFilters(f); setActiveStatFilter(''); setPage(1); }}
        onReset={() => { setAdvancedFilters(defaultFilters); setIsFilterPanelOpen(false); setPage(1); }}
      />

      <ActiveFiltersBar
        active={!!search || !!activeStatFilter || countActiveFilters(advancedFilters, defaultFilters) > 0 || Object.keys(filters).length > 0}
        resultCount={isLoading ? null : totalItems}
        onClear={() => {
          setSearch('');
          setActiveStatFilter('');
          setAdvancedFilters(defaultFilters);
          clearColumnFilters();
          setPage(1);
          if (searchParams.get('filter')) {
            const params = new URLSearchParams(searchParams);
            params.delete('filter');
            setSearchParams(params, { replace: true });
          }
        }}
      />

      {/* ── Reviews Table ─────────────────────────────────────────────────── */}
      <div className="table-scroll-x" style={{ paddingBottom: 16 }}>
        {isLoading ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14 }}>Loading reviews…</div>
        ) : reviews.length === 0 ? (
          <div className="empty-state" style={{ padding: 56 }}>
            <h3 className="empty-state-title">No Review Found</h3>
            <p className="empty-state-desc">
              {viewMode === 'mine'
                ? 'You have no reviews assigned to you.'
                : 'No reviews match the current filters.'}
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
                        style={{ padding: '12px 16px', fontWeight: 600 }}
                      >
                        {null}
                      </ResizableTh>
                    );
                  }
                  return (
                    <ExcelFilterHeader
                      key={col.id}
                      as="th"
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
                })}
              </tr>
            </thead>
            <tbody>
            {reviews.map(rev => (
              <tr
                key={rev.id}
                className="hover-row"
                onClick={() => setDetailReview(rev)}
                style={{ cursor: 'pointer', ...(rev.is_overdue ? { backgroundColor: 'rgba(239,68,68,0.03)' } : {}) }}
              >
                {columns.map((col) => {
                  switch (col.id) {
                    case 'task_title':
                      return (
                        <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 3 }}>
                            <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-secondary)', background: 'var(--sidebar-bg, rgba(0,0,0,0.04))', padding: '1px 6px', borderRadius: 4 }}>
                              {rev.review_code}
                            </span>
                            {rev.is_overdue && (
                              <span style={{ fontSize: 10, fontWeight: 700, color: '#dc2626', background: 'rgba(220,38,38,0.1)', padding: '1px 6px', borderRadius: 10 }}>OVERDUE</span>
                            )}
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-primary)', marginBottom: 2 }}>
                            {rev.task_title || rev.subtask_title || 'Untitled'}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {rev.project_name}{rev.stage_name ? ` › ${rev.stage_name}` : ''}
                          </div>
                        </td>
                      );
                    case 'round_number':
                      return (
                        <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                          <span style={{
                            fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 20,
                            background: 'rgba(245,158,11,0.1)', color: '#d97706',
                            whiteSpace: 'nowrap', display: 'inline-block'
                          }}>
                            ROUND {rev.round_number}
                          </span>
                        </td>
                      );
                    case 'task_priority':
                      return (
                        <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                          <PriorityBadge priority={rev.task_priority} />
                        </td>
                      );
                    case 'status':
                      return (
                        <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                          <StatusBadge status={rev.status} />
                        </td>
                      );
                    case 'reviewer_name':
                      return (
                        <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <Avatar initials={rev.reviewer_initials || '?'} name={rev.reviewer_name} />
                            <span style={{ fontSize: 13, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {rev.reviewer_name || 'Unassigned'}
                            </span>
                          </div>
                        </td>
                      );
                    case 'task_due_date':
                      return (
                        <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                          <div style={{
                            fontSize: 13, display: 'flex', alignItems: 'center', gap: 5,
                            color: rev.is_overdue ? '#dc2626' : 'var(--text-secondary)',
                            fontWeight: rev.is_overdue ? 600 : 400,
                          }}>
                            <Calendar size={13} />
                            {rev.task_due_date || '—'}
                          </div>
                        </td>
                      );
                    case 'actions':
                      return (
                        <td
                          key={col.id}
                          onClick={e => e.stopPropagation()}
                          style={{ ...colStyle(col.id), textAlign: 'right', position: 'relative', whiteSpace: 'nowrap', overflow: 'hidden' }}
                        >
                          <ReviewActionMenu
                            rev={rev}
                            isOpen={openDropdownId === rev.id}
                            onToggle={() => setOpenDropdownId(openDropdownId === rev.id ? null : rev.id)}
                            onCloseMenu={() => setOpenDropdownId(null)}
                            onReassign={setReassignReview}
                            onApprove={setApproveReview}
                            onReject={setRejectReview}
                            onClose={setCloseReview}
                          />
                        </td>
                      );
                    default: {
                      const raw = (rev as any)[col.id] ?? (rev as any).custom_fields?.[col.id];
                      const display = raw == null || raw === ''
                        ? '—'
                        : (typeof raw === 'object'
                          ? (raw.full_name || raw.name || raw.title || JSON.stringify(raw))
                          : String(raw));
                      return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden', textOverflow: 'ellipsis' }}>{display}</td>;
                    }
                  }
                })}
              </tr>
            ))}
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

      {detailReview && (
        <ReviewDetailDrawer
          review={detailReview}
          onClose={() => {
            setDetailReview(null);
            if (searchParams.has('reviewId')) {
              const params = new URLSearchParams(searchParams);
              params.delete('reviewId');
              setSearchParams(params, { replace: true });
            }
          }}
          onApprove={() => { setApproveReview(detailReview); setDetailReview(null); }}
          onReject={() => { setRejectReview(detailReview); setDetailReview(null); }}
          onReassign={() => { setReassignReview(detailReview); setDetailReview(null); }}
          onClose2={rev => { setCloseReview(rev); setDetailReview(null); }}
          onRefresh={refetchAll}
        />
      )}

      {(approveReview || rejectReview) && (
        <ApproveRejectModal
          review={approveReview || rejectReview!}
          mode={approveReview ? 'approve' : 'reject'}
          onClose={() => { setApproveReview(null); setRejectReview(null); }}
          onSuccess={refetchAll}
        />
      )}

      {reassignReview && (
        <ReassignReviewerModal
          review={reassignReview}
          onClose={() => setReassignReview(null)}
          onSuccess={refetchAll}
        />
      )}

      <ConfirmDialog
        isOpen={!!closeReview}
        title="Close Review"
        message={`Close the review for "${closeReview?.task_title}"? This action cannot be undone.`}
        confirmText="Close Review"
        onConfirm={() => { if (closeReview) closeMutation.mutate(closeReview.id); }}
        onCancel={() => setCloseReview(null)}
      />

    </div>
  );
};

export default ReviewsPage;
