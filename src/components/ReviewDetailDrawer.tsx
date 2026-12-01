import React, { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast'
import { MessageSquare, X, Lock, Send, ThumbsUp, ThumbsDown, FileText, UserCheck, CheckCircle, XCircle, User, Flag, Calendar, Clock, Star, History, Files, AlertCircle, ClipboardList, CheckSquare, Square } from 'lucide-react';
import type { Review } from '../pages/ReviewsPage';
import { useAuth } from '../contexts/AuthContext';
import { DocumentList } from './documents/DocumentList';

const cleanString = (str: string | undefined | null) => {
  if (!str) return '';
  const parts = str.split(' - ');
  if (parts.length > 1) {
    return parts.slice(0, -1).join(' - ').trim();
  }
  return str.trim();
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function FieldRow({ icon, label, value }: { icon: React.ReactNode; label: string; value?: React.ReactNode }) {
  if (!value && value !== 0) return null;
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 0', borderBottom: '1px solid var(--border-color)' }}>
      <span style={{ color: 'var(--text-secondary)', flexShrink: 0, marginTop: 1 }}>{icon}</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 2 }}>{label}</div>
        <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>{value}</div>
      </div>
    </div>
  );
}

function ActionBadge({ action }: { action: string }) {
  const colors: Record<string, { color: string; bg: string }> = {
    created:            { color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
    reviewer_assigned:  { color: '#0ea5e9', bg: 'rgba(14,165,233,0.1)' },
    reviewer_reassigned:{ color: '#0ea5e9', bg: 'rgba(14,165,233,0.1)' },
    approved:           { color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
    rejected:           { color: '#ef4444', bg: 'rgba(239,68,68,0.1)' },
    resubmitted:        { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
    closed:             { color: '#6b7280', bg: 'rgba(107,114,128,0.1)' },
    comment_added:      { color: '#6366f1', bg: 'rgba(99,102,241,0.1)' },
    updated:            { color: '#6366f1', bg: 'rgba(99,102,241,0.1)' },
  };
  const cfg = colors[action] || { color: '#6366f1', bg: 'rgba(99,102,241,0.1)' };
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
      color: cfg.color, background: cfg.bg, letterSpacing: 0.3, textTransform: 'uppercase',
    }}>
      {action.replace(/_/g, ' ')}
    </span>
  );
}

// ─── ChecklistTab ─────────────────────────────────────────────────────────────

function ChecklistTab({ review, canEdit }: { review: Review; canEdit: boolean }) {
  const queryClient = useQueryClient();

  const { data: checklistState, isLoading, refetch } = useQuery({
    queryKey: ['review-checklist', review.id],
    queryFn: async () => (await api.get(`/reviews/v1/review-checklist/${review.id}/`)).data,
  });

  const { data: repositoryData, isLoading: repositoryLoading } = useQuery({
    queryKey: ['checklist-repository'],
    queryFn: async () => (await api.get('/product-types/v1/checklist-repositorys-options/')).data,
    enabled: canEdit,
  });
  const allChecklists: any[] = repositoryData?.results || (Array.isArray(repositoryData) ? repositoryData : []);
  const [selecting, setSelecting] = useState(false);

  const selectMutation = useMutation({
    mutationFn: (checklist_id: string) =>
      api.post(`/reviews/v1/review-checklist/${review.id}/`, { checklist_id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['review-checklist', review.id] });
      setSelecting(false);
      toast.success('Checklist selected');
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || 'Failed to select checklist'),
  });

  const tickMutation = useMutation({
    mutationFn: (responses: Record<string, boolean>) =>
      api.patch(`/reviews/v1/review-checklist/${review.id}/`, { responses }),
    onSuccess: (data: any) => {
      queryClient.setQueryData(['review-checklist', review.id], (old: any) => ({
        ...old,
        responses: data?.data?.responses || old?.responses,
      }));
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || 'Failed to save'),
  });

  const handleTick = useCallback((itemContent: string, checked: boolean) => {
    tickMutation.mutate({ [itemContent]: checked });
    // Optimistic update
    queryClient.setQueryData(['review-checklist', review.id], (old: any) => {
      if (!old) return old;
      return {
        ...old,
        responses: { ...(old.responses || {}), [itemContent]: checked },
        items: (old.items || []).map((it: any) =>
          it.content === itemContent ? { ...it, checked } : it
        ),
      };
    });
  }, [tickMutation, queryClient, review.id]);

  if (isLoading) {
    return (
      <div style={{ paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }} aria-busy="true" aria-label="Loading checklist">
        <div className="checklist-skeleton" style={{ width: '40%', height: 14 }} />
        <div className="checklist-skeleton" style={{ width: '100%', height: 6, margin: '10px 0 6px' }} />
        {[0, 1, 2].map(i => (
          <div key={i} className="checklist-skeleton" style={{ width: '100%', height: 40, borderRadius: 8 }} />
        ))}
        <style>{`
          .checklist-skeleton { border-radius: 4px; background: linear-gradient(90deg, var(--border-color) 25%, rgba(0,0,0,0.04) 50%, var(--border-color) 75%); background-size: 200% 100%; animation: checklistShimmer 1.2s ease-in-out infinite; }
          @keyframes checklistShimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        `}</style>
      </div>
    );
  }

  const items: any[] = checklistState?.items || [];
  const checkedCount = items.filter((i: any) => i.checked).length;
  const totalCount = items.length;
  const pct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;
  const hasChecklist = !!checklistState?.checklist_id;

  return (
    <div style={{ paddingTop: 16 }}>
      {/* Header: current checklist + change button */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          {hasChecklist ? (
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              📋 {cleanString(checklistState.checklist_name)}
            </div>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>No checklist selected yet</div>
          )}
        </div>
        {canEdit && (
          <button
            className="btn btn-ghost"
            style={{ fontSize: 12, padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 4 }}
            onClick={() => setSelecting(v => !v)}
          >
            <ClipboardList size={12} /> {hasChecklist ? 'Change' : 'Select Checklist'}
          </button>
        )}
      </div>

      {/* Checklist selector dropdown */}
      {selecting && canEdit && (
        <div style={{ marginBottom: 16, padding: 14, borderRadius: 10, background: 'var(--sidebar-bg, rgba(0,0,0,0.03))', border: '1px solid var(--border-color)' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.4 }}>Select from Repository</div>
          <div style={{ position: 'relative' }}>
            <select
              className="form-control"
              defaultValue=""
              onChange={e => e.target.value && selectMutation.mutate(e.target.value)}
              style={{ paddingRight: 36, WebkitAppearance: 'none', MozAppearance: 'none' }}
              disabled={selectMutation.isPending || repositoryLoading}
            >
              <option value="" disabled>
                {repositoryLoading
                  ? 'Loading checklists…'
                  : selectMutation.isPending
                    ? 'Applying checklist…'
                    : allChecklists.length === 0
                      ? 'No checklists in repository'
                      : 'Choose a checklist…'}
              </option>
              {allChecklists.map((c: any) => (
                <option key={c.id} value={c.id}>{cleanString(c.name)}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Progress bar */}
      {hasChecklist && totalCount > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
            <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Review Progress</span>
            <span style={{ color: pct === 100 ? '#10b981' : '#6366f1', fontWeight: 700 }}>{checkedCount}/{totalCount} ({pct}%)</span>
          </div>
          <div style={{ height: 6, background: 'var(--border-color)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: pct === 100 ? '#10b981' : '#6366f1', borderRadius: 3, transition: 'width 0.3s ease' }} />
          </div>
        </div>
      )}

      {/* Items */}
      {hasChecklist && totalCount === 0 && (
        <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>
          This checklist has no items configured.
        </div>
      )}

      {hasChecklist && totalCount > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {items.map((item: any) => (
            <div
              key={item.id}
              onClick={() => canEdit && handleTick(item.content, !item.checked)}
              style={{
                display: 'flex', alignItems: 'flex-start', gap: 10,
                padding: '10px 12px', borderRadius: 8,
                background: item.checked ? 'rgba(16,185,129,0.06)' : 'var(--sidebar-bg, rgba(0,0,0,0.02))',
                border: `1px solid ${item.checked ? 'rgba(16,185,129,0.25)' : 'var(--border-color)'}`,
                cursor: canEdit ? 'pointer' : 'default',
                transition: 'all 0.15s',
              }}
            >
              <div style={{ flexShrink: 0, marginTop: 1, color: item.checked ? '#10b981' : 'var(--text-secondary)' }}>
                {item.checked ? <CheckSquare size={16} /> : <Square size={16} />}
              </div>
              <div style={{ flex: 1 }}>
                <span style={{
                  fontSize: 13, color: item.checked ? 'var(--text-secondary)' : 'var(--text-primary)',
                  textDecoration: item.checked ? 'line-through' : 'none',
                  transition: 'all 0.15s',
                }}>
                  {cleanString(item.content)}
                </span>
                {item.is_mandatory && (
                  <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, color: '#ef4444', background: 'rgba(239,68,68,0.08)', padding: '1px 5px', borderRadius: 4 }}>
                    Required
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!hasChecklist && !canEdit && (
        <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>
          No checklist was used for this review.
        </div>
      )}
    </div>
  );
}

// ─── Main Drawer ──────────────────────────────────────────────────────────────

interface Props {
  review: Review;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
  onReassign: () => void;
  onClose2: (rev: Review) => void;
  onRefresh: () => void;
}

export const ReviewDetailDrawer: React.FC<Props> = ({
  review, onClose, onApprove, onReject, onReassign, onClose2, onRefresh,
}) => {
  const [tab, setTab] = useState<'details' | 'checklist' | 'documents' | 'comments' | 'history'>('details');
  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const { data: comments = [], refetch: refetchComments } = useQuery({
    queryKey: ['review-comments', review.id],
    queryFn: async () => (await api.get(`/reviews/v1/review-comments/${review.id}/`)).data,
    enabled: tab === 'comments',
  });

  const { data: history = [], isLoading: historyLoading } = useQuery({
    queryKey: ['review-history', review.id],
    queryFn: async () => (await api.get(`/reviews/v1/review-activity-history/${review.id}/`)).data,
    enabled: tab === 'history',
  });

  const { data: revStats } = useQuery({
    queryKey: ['review-revision-stats', review.id],
    queryFn: async () => (await api.get(`/reviews/v1/review-revision-stats/${review.id}/`)).data,
    enabled: tab === 'details',
  });

  const handleAddComment = async () => {
    if (!newComment.trim()) { toast.error('Comment cannot be empty'); return; }
    setSubmittingComment(true);
    try {
      await api.post(`/reviews/v1/review-add-comment/${review.id}/`, { body: newComment.trim() });
      toast.success('Comment added');
      setNewComment('');
      refetchComments();
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to add comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  const STATUS_COLORS: Record<string, string> = {
    pending: '#6366f1', under_review: '#0ea5e9',
    approved: '#10b981', rejected: '#ef4444', closed: '#6b7280',
  };
  const statusColor = STATUS_COLORS[review.status] || '#6366f1';
  const PRIORITY_COLORS: Record<string, string> = { critical: '#dc2626', high: '#ea580c', medium: '#ca8a04', low: '#16a34a' };

  const { user } = useAuth();
  const isReviewer = review.reviewer === user?.id;
  const isAdminOrManager = ['admin', 'manager'].includes(String(user?.role || ''));
  const canAct = isReviewer && ['pending', 'under_review'].includes(review.status);
  const canEditChecklist = (isReviewer || isAdminOrManager) && !['approved', 'closed'].includes(review.status);

  const TABS = [
    { id: 'details',     icon: <FileText size={13} />,      label: 'Details' },
    { id: 'checklist',   icon: <ClipboardList size={13} />, label: 'Checklist' },
    { id: 'documents', icon: <Files size={13} />,     label: 'Documents' },
    { id: 'comments',    icon: <MessageSquare size={13} />, label: `Comments${review.comment_count > 0 ? ` (${review.comment_count})` : ''}` },
    { id: 'history',     icon: <History size={13} />,       label: 'Timeline' },
  ] as const;

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 990, backdropFilter: 'blur(1px)' }} onClick={onClose} />

      <div style={{
        position: 'fixed', right: 0, top: 0, bottom: 0, zIndex: 991,
        width: 520, background: 'var(--card-bg)',
        boxShadow: '-4px 0 32px rgba(0,0,0,0.15)',
        display: 'flex', flexDirection: 'column',
        animation: 'slideInRight 0.22s ease',
      }}>
        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
                <span style={{
                  fontSize: 11, fontFamily: 'monospace', background: 'var(--sidebar-bg, rgba(0,0,0,0.05))',
                  padding: '2px 7px', borderRadius: 5, color: 'var(--text-secondary)',
                }}>{review.review_code}</span>
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
                  color: statusColor, background: `${statusColor}1a`, letterSpacing: 0.3, textTransform: 'uppercase',
                }}>{review.status.replace(/_/g, ' ')}</span>
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
                  background: 'rgba(245,158,11,0.1)', color: '#d97706',
                }}>ROUND {review.round_number}</span>
                {review.is_overdue && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, fontWeight: 600, color: '#dc2626' }}>
                    <AlertCircle size={12} /> OVERDUE
                  </span>
                )}
              </div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>
                {review.task_title || review.subtask_title || 'Review'}
              </h3>
              {review.project_name && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                  {cleanString(review.project_name)}{review.stage_name ? ` › ${cleanString(review.stage_name)}` : ''}
                </div>
              )}
            </div>
            <button onClick={onClose} className="icon-btn" style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>
              <X size={18} />
            </button>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={onReassign} className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 12px', display: 'flex', alignItems: 'center', gap: 5 }}>
              <UserCheck size={13} /> Reassign
            </button>
            {canAct && (
              <>
                <button onClick={onApprove} className="btn btn-primary" style={{ fontSize: 12, padding: '5px 12px', display: 'flex', alignItems: 'center', gap: 5, background: '#10b981', borderColor: '#10b981' }}>
                  <ThumbsUp size={13} /> Approve
                </button>
                <button onClick={onReject} className="btn btn-primary" style={{ fontSize: 12, padding: '5px 12px', display: 'flex', alignItems: 'center', gap: 5, background: '#ef4444', borderColor: '#ef4444' }}>
                  <ThumbsDown size={13} /> Reject
                </button>
              </>
            )}
            {review.status === 'approved' && (
              <button onClick={() => onClose2(review)} className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 12px', display: 'flex', alignItems: 'center', gap: 5 }}>
                <Lock size={13} /> Close Review
              </button>
            )}
          </div>
        </div>

        {/* ── Tabs ────────────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', padding: '0 20px', overflowX: 'auto' }}>
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: '10px 12px', border: 'none', background: 'transparent', cursor: 'pointer',
                fontSize: 12, fontWeight: tab === t.id ? 700 : 400,
                color: tab === t.id ? '#6366f1' : 'var(--text-secondary)',
                borderBottom: tab === t.id ? '2px solid #6366f1' : '2px solid transparent',
                whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 4,
                flexShrink: 0,
              }}
            >
              {t.icon}{t.label}
            </button>
          ))}
        </div>

        {/* ── Body ────────────────────────────────────────────────────────── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '4px 20px 24px' }}>

          {tab === 'details' && (
            <>
              {/* Task Info */}
              <div style={{ padding: '10px 0 4px', marginTop: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Work Item</span>
              </div>
              <FieldRow icon={<User size={14} />} label="Assignee" value={review.task_assignee_name} />
              <FieldRow icon={<Flag size={14} />} label="Priority" value={
                <span style={{ color: PRIORITY_COLORS[review.task_priority], fontWeight: 600, textTransform: 'capitalize' }}>
                  {review.task_priority}
                </span>
              } />
              <FieldRow icon={<Calendar size={14} />} label="Due Date" value={
                <span style={{ color: review.is_overdue ? '#dc2626' : undefined, fontWeight: review.is_overdue ? 600 : 400 }}>
                  {review.task_due_date || '—'}
                </span>
              } />

              {/* Review Info */}
              <div style={{ padding: '14px 0 4px' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Review Details</span>
              </div>
              <FieldRow icon={<User size={14} />} label="Reviewer" value={review.reviewer_name} />
              <FieldRow icon={<User size={14} />} label="Submitted By" value={review.review_requested_by_name} />
              {review.quality_score != null && (
                <FieldRow icon={<Star size={14} />} label="Quality Score" value={
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 16, color: '#f59e0b' }}>{review.quality_score}</span>
                    <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>/10</span>
                    <div style={{ display: 'flex', gap: 2 }}>
                      {Array.from({ length: 10 }, (_, i) => (
                        <div key={i} style={{ width: 12, height: 6, borderRadius: 2, background: i < Math.round(Number(review.quality_score)) ? '#f59e0b' : 'var(--border-color)' }} />
                      ))}
                    </div>
                  </div>
                } />
              )}
              {review.notes && (
                <FieldRow icon={<FileText size={14} />} label="Review Notes" value={
                  <div style={{ whiteSpace: 'pre-wrap', background: 'var(--sidebar-bg, rgba(0,0,0,0.03))', padding: 12, borderRadius: 8, border: '1px dashed var(--border-color)', minHeight: '60px', maxHeight: '100px', overflowY: 'auto', resize: 'vertical' }}>{review.notes}</div>
                } />
              )}
              {review.rejection_reason && (
                <FieldRow icon={<XCircle size={14} />} label="Rejection Reason" value={
                  <div style={{ color: '#ef4444', whiteSpace: 'pre-wrap', background: 'var(--sidebar-bg, rgba(0,0,0,0.03))', padding: 12, borderRadius: 8, border: '1px dashed #fca5a5', minHeight: '60px', maxHeight: '100px', overflowY: 'auto', resize: 'vertical' }}>{review.rejection_reason}</div>
                } />
              )}
              <FieldRow icon={<Clock size={14} />} label="Submitted For Review" value={
                review.review_requested_date ? new Date(review.review_requested_date).toLocaleString() : undefined
              } />
              {review.review_completed_date && (
                <FieldRow icon={<CheckCircle size={14} />} label="Review Completed" value={
                  `${review.review_completed_by_name || '—'} on ${new Date(review.review_completed_date).toLocaleString()}`
                } />
              )}

              {/* Revision Stats */}
              {revStats && (
                <div style={{
                  marginTop: 16, padding: '14px 16px', borderRadius: 10,
                  background: 'var(--sidebar-bg, rgba(0,0,0,0.03))',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 }}>Revision Statistics</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                    {[
                      { label: 'Total Reviews', value: revStats.total_reviews, color: '#6366f1' },
                      { label: 'Rejections', value: revStats.total_rejections, color: '#ef4444' },
                      { label: 'Revisions', value: revStats.total_revisions, color: '#f59e0b' },
                    ].map(s => (
                      <div key={s.label} style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 22, fontWeight: 700, color: s.color }}>{s.value}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{s.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'checklist' && (
            <ChecklistTab review={review} canEdit={canEditChecklist} />
          )}

          {tab === 'documents' && (
            <div style={{ padding: '16px 0' }}>
              <DocumentList 
                projectId={review.project_id} 
                objectType="review" 
                objectId={review.id} 
              />
            </div>
          )}

          {tab === 'comments' && (
            <div style={{ paddingTop: 12 }}>
              {/* Comment list */}
              {(comments as any[]).length === 0 ? (
                <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>
                  No comments yet. Be the first to add one.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                  {(comments as any[]).map((c: any) => (
                    <div key={c.id} style={{
                      padding: '12px 14px', borderRadius: 10,
                      background: 'var(--sidebar-bg, rgba(0,0,0,0.03))',
                      border: '1px solid var(--border-color)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{
                          width: 26, height: 26, borderRadius: '50%',
                          background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                          color: '#fff', fontSize: 10, fontWeight: 700,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                        }}>{c.author_initials}</span>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{c.author_name}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 'auto' }}>
                          {new Date(c.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{c.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Add comment */}
              {review.status !== 'closed' && (
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14 }}>
                  <textarea
                    className="form-control"
                    rows={3}
                    placeholder="Add a review comment…"
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    style={{ marginBottom: 8, resize: 'vertical' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      onClick={handleAddComment}
                      className="btn btn-primary"
                      disabled={submittingComment || !newComment.trim()}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
                    >
                      <Send size={13} />
                      {submittingComment ? 'Posting…' : 'Post Comment'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div style={{ paddingTop: 8 }}>
              {historyLoading ? (
                <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>Loading…</div>
              ) : (history as any[]).length === 0 ? (
                <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>No history yet.</div>
              ) : (
                <div className="activity-log-scroll" style={{
                  display: 'flex', flexDirection: 'column', gap: 0, position: 'relative',
                  maxHeight: 'min(60vh, 480px)', overflowY: 'auto', overflowX: 'hidden', minWidth: 0,
                }}>
                  <div style={{ position: 'absolute', left: 15, top: 24, bottom: 0, width: 2, background: 'var(--border-color)' }} />
                  {(history as any[]).map((entry: any) => (
                    <div key={entry.id} style={{ display: 'flex', gap: 14, paddingBottom: 20, paddingLeft: 2, minWidth: 0 }}>
                      <div style={{
                        width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
                        background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                        color: '#fff', fontSize: 10, fontWeight: 700,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        position: 'relative', zIndex: 1, border: '2px solid var(--card-bg)',
                      }}>{entry.actor_initials}</div>
                      <div style={{ flex: 1, paddingTop: 4, minWidth: 0, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 13, fontWeight: 600 }}>{entry.actor_name}</span>
                          <ActionBadge action={entry.action} />
                          <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 'auto' }}>
                            {new Date(entry.timestamp).toLocaleString()}
                          </span>
                        </div>
                        {entry.before_value && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 2, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                            <span style={{ color: '#dc2626' }}>Before: </span>
                            {Object.entries(entry.before_value).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                          </div>
                        )}
                        {entry.after_value && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                            <span style={{ color: '#10b981' }}>After: </span>
                            {Object.entries(entry.after_value).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes slideInRight { from{transform:translateX(100%);opacity:0} to{transform:translateX(0);opacity:1} }
      `}</style>
    </>
  );
};

