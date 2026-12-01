import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import {
  X, Edit2, UserCheck, CheckCircle2, Clock,
  Calendar, Flag, User, FileText, Link2, History, AlertCircle, MessageSquare, Tag
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePermission } from '../hooks/usePermission';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { CommentThread } from './CommentThread';

interface FollowUp {
  id: string;
  follow_up_code: string;
  title: string;
  description?: string;
  follow_up_type_id?: string | null;
  follow_up_type_name?: string | null;
  follow_up_type_icon_url?: string | null;
  linked_object_type: string;
  linked_object_repr?: string | null;
  linked_to_label?: string | null;
  latest_remark?: string | null;
  priority: string;
  status: string;
  due_date: string;
  due_time?: string;
  reminder: string;
  assignee_name: string;
  assignee_initials: string;
  created_by_name?: string;
  is_overdue: boolean;
  is_auto_triggered: boolean;
  reschedule_count: number;
  rescheduled_date?: string;
  reschedule_comment?: string;
  completion_percentage?: number | string;
  total_actual_hours?: number | string;
  completion_notes?: string;
  completed_by_name?: string;
  completed_date?: string;
  cancellation_reason?: string;
  created_at: string;
  updated_at?: string;
}

function formatDetailDateTime(value?: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString();
}

interface ActivityEntry {
  id: number;
  action: string;
  actor_name: string;
  actor_initials: string;
  timestamp: string;
  before_value?: Record<string, any>;
  after_value?: Record<string, any>;
}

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

const PRIORITY_COLORS: Record<string, string> = {
  critical: '#dc2626', high: '#ea580c', medium: '#ca8a04', low: '#16a34a',
};
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  pending:     { label: 'Pending',     color: '#04A983', bg: 'rgba(4,169,131,0.1)' },
  in_progress: { label: 'In Progress', color: '#0ea5e9', bg: 'rgba(14,165,233,0.1)' },
  rescheduled: { label: 'Rescheduled', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
  completed:   { label: 'Completed',   color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
  cancelled:   { label: 'Cancelled',   color: '#6b7280', bg: 'rgba(107,114,128,0.1)' },
};

function FieldRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  if (!value) return null;
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 0', borderBottom: '1px solid var(--border-color)' }}>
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
    created:        { color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
    updated:        { color: '#6366f1', bg: 'rgba(99,102,241,0.1)' },
    assigned:       { color: '#0ea5e9', bg: 'rgba(14,165,233,0.1)' },
    reassigned:     { color: '#0ea5e9', bg: 'rgba(14,165,233,0.1)' },
    status_updated:   { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
    progress_updated: { color: '#04A983', bg: 'rgba(4,169,131,0.1)' },
    completed:        { color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
    cancelled:        { color: '#6b7280', bg: 'rgba(107,114,128,0.1)' },
    rescheduled:      { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
    deleted:          { color: '#dc2626', bg: 'rgba(220,38,38,0.1)' },
  };
  const cfg = colors[action] || { color: '#6366f1', bg: 'rgba(99,102,241,0.1)' };
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
      color: cfg.color, background: cfg.bg, letterSpacing: 0.3,
      textTransform: 'uppercase',
    }}>
      {action.replace(/_/g, ' ')}
    </span>
  );
}

interface Props {
  followUp: FollowUp;
  onClose: () => void;
  onEdit: () => void;
  onReassign: () => void;
  onUpdateStatus: () => void;
  onRefresh: () => void;
}

export const FollowUpDetailDrawer: React.FC<Props> = ({
  followUp, onClose, onEdit, onReassign, onUpdateStatus, onRefresh,
}) => {
  const { user } = useAuth();
  const { canEditFollowUp } = usePermission();
  const [tab, setTab] = useState<'details' | 'comments' | 'history'>('details');
  const statusCfg = STATUS_CONFIG[followUp.status] || STATUS_CONFIG.pending;
  const completionPct = Number(followUp.completion_percentage || 0);

  const { users: teamMembers } = useUsersQuery({ enabled: tab === 'comments' });

  const { data: history = [], isLoading: historyLoading } = useQuery<ActivityEntry[]>({
    queryKey: ['follow-up-history', followUp.id],
    queryFn: async () => {
      const res = await api.get(`/follow-ups/v1/follow-up-activity-history/${followUp.id}/`);
      return res.data;
    },
    enabled: tab === 'history',
  });

  return (
    <>
      {/* Backdrop */}
      <div
        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 990, backdropFilter: 'blur(1px)' }}
        onClick={onClose}
      />

      {/* Drawer */}
      <div style={{
        position: 'fixed', right: 0, top: 0, bottom: 0, zIndex: 991,
        width: 480, background: 'var(--card-bg)',
        boxShadow: '-4px 0 32px rgba(0,0,0,0.15)',
        display: 'flex', flexDirection: 'column',
        animation: 'slideInRight 0.22s ease',
      }}>
        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div style={{
          padding: '18px 20px', borderBottom: '1px solid var(--border-color)',
          display: 'flex', flexDirection: 'column', gap: 10,
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
                <span style={{
                  fontSize: 11, fontFamily: 'monospace', color: 'var(--text-secondary)',
                  background: 'var(--sidebar-bg, rgba(0,0,0,0.05))', padding: '2px 7px', borderRadius: 5,
                }}>
                  {followUp.follow_up_code}
                </span>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20,
                  color: statusCfg.color, background: statusCfg.bg,
                }}>
                  {statusCfg.label.toUpperCase()}
                </span>
                <span style={{
                  fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20,
                  color: '#475569', background: 'rgba(148,163,184,0.15)',
                }}>
                  {Math.round(completionPct)}%
                </span>
                {followUp.is_overdue && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, fontWeight: 600, color: '#dc2626' }}>
                    <AlertCircle size={12} /> OVERDUE
                  </span>
                )}
                {followUp.is_auto_triggered && (
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 10, background: 'rgba(139,92,246,0.12)', color: '#7c3aed' }}>
                    AUTO
                  </span>
                )}
              </div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>{followUp.title}</h3>
            </div>
            <button onClick={onClose} className="icon-btn" style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>
              <X size={18} />
            </button>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {canEditFollowUp && (
            <button onClick={onEdit} className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 12px', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Edit2 size={13} /> Edit
            </button>
            )}
            <button onClick={onReassign} className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 12px', display: 'flex', alignItems: 'center', gap: 5 }}>
              <UserCheck size={13} /> Reassign
            </button>
            {followUp.status !== 'completed' && followUp.status !== 'cancelled' && (
              <button
                onClick={onUpdateStatus}
                className="btn btn-primary"
                style={{ fontSize: 12, padding: '5px 12px', display: 'flex', alignItems: 'center', gap: 5 }}
              >
                <CheckCircle2 size={13} /> Update Progress
              </button>
            )}
          </div>
        </div>

        {/* ── Tabs ────────────────────────────────────────────────────────── */}
        <div style={{
          display: 'flex', borderBottom: '1px solid var(--border-color)', padding: '0 20px',
        }}>
          {(['details', 'comments', 'history'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: '10px 16px', border: 'none', background: 'transparent', cursor: 'pointer',
                fontSize: 13, fontWeight: tab === t ? 700 : 400,
                color: tab === t ? '#6366f1' : 'var(--text-secondary)',
                borderBottom: tab === t ? '2px solid #6366f1' : '2px solid transparent',
                textTransform: 'capitalize', display: 'flex', alignItems: 'center', gap: 5,
              }}
            >
              {t === 'history' && <><History size={13} />Activity</>}
              {t === 'details' && <><FileText size={13} />Details</>}
              {t === 'comments' && <><MessageSquare size={13} />Comments</>}
            </button>
          ))}
        </div>

        {/* ── Body ────────────────────────────────────────────────────────── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '4px 20px 24px' }}>
          {tab === 'details' && (
            <>
              {followUp.description && (
                <FieldRow icon={<FileText size={14} />} label="Description" value={
                  <div style={{ whiteSpace: 'pre-wrap', background: 'var(--sidebar-bg, rgba(0,0,0,0.03))', padding: 12, borderRadius: 8, border: '1px dashed var(--border-color)', minHeight: '60px', maxHeight: '100px', overflowY: 'auto', resize: 'vertical' }}>{followUp.description}</div>
                } />
              )}
              <FieldRow icon={<User size={14} />} label="Assigned To" value={followUp.assignee_name} />
              <FieldRow icon={<CheckCircle2 size={14} />} label="Progress" value={
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ flex: 1, height: 6, background: '#e2e8f0', borderRadius: 4, maxWidth: 160 }}>
                    <div style={{ width: `${Math.min(100, completionPct)}%`, height: '100%', background: '#04A983', borderRadius: 4 }} />
                  </div>
                  <span style={{ fontWeight: 600 }}>{Math.round(completionPct)}%</span>
                </div>
              } />
              <FieldRow icon={<Flag size={14} />} label="Priority" value={
                <span style={{ color: PRIORITY_COLORS[followUp.priority], fontWeight: 600, textTransform: 'capitalize' }}>
                  {followUp.priority}
                </span>
              } />
              {followUp.follow_up_type_name && (
                <FieldRow
                  icon={<Tag size={14} />}
                  label="Follow Up Type"
                  value={
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      {mediaSrc(followUp.follow_up_type_icon_url) ? (
                        <img
                          src={mediaSrc(followUp.follow_up_type_icon_url)!}
                          alt=""
                          style={{ width: 18, height: 18, objectFit: 'contain' }}
                        />
                      ) : null}
                      {followUp.follow_up_type_name}
                    </span>
                  }
                />
              )}
              <FieldRow icon={<Calendar size={14} />} label="Due Date" value={
                <span style={{ color: followUp.is_overdue ? '#dc2626' : undefined, fontWeight: followUp.is_overdue ? 600 : 400 }}>
                  {followUp.due_date}{followUp.due_time ? ` at ${followUp.due_time}` : ''}
                </span>
              } />
              <FieldRow icon={<Clock size={14} />} label="Reminder" value={
                { none: 'No Reminder', at_due_time: 'At Due Time', '2h_before': '2 Hours Before', '1d_before': '1 Day Before' }[followUp.reminder] || followUp.reminder
              } />
              {(followUp.linked_to_label || followUp.linked_object_type !== 'none') && (
                <FieldRow icon={<Link2 size={14} />} label="Linked To" value={
                  followUp.linked_to_label || (
                    <span>
                      <span style={{ textTransform: 'capitalize', marginRight: 6, color: 'var(--text-secondary)' }}>{followUp.linked_object_type}:</span>
                      {followUp.linked_object_repr || 'N/A'}
                    </span>
                  )
                } />
              )}
              {followUp.latest_remark && (
                <FieldRow
                  icon={<MessageSquare size={14} />}
                  label="Latest Remarks"
                  value={
                    <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.45 }}>
                      {/* Full untruncated comment text in detail overview */}
                      {followUp.latest_remark}
                    </div>
                  }
                />
              )}
              {followUp.reschedule_count > 0 && (
                <FieldRow icon={<Calendar size={14} />} label="Rescheduled" value={
                  <span>{followUp.reschedule_count}x — New date: {followUp.rescheduled_date}</span>
                } />
              )}
              {followUp.completion_notes && (
                <FieldRow icon={<CheckCircle2 size={14} />} label="Completion Notes" value={followUp.completion_notes} />
              )}
              {followUp.completed_by_name && (
                <FieldRow icon={<User size={14} />} label="Completed By" value={`${followUp.completed_by_name} on ${followUp.completed_date?.split('T')[0]}`} />
              )}
              {followUp.cancellation_reason && (
                <FieldRow icon={<X size={14} />} label="Cancellation Reason" value={followUp.cancellation_reason} />
              )}
              <FieldRow icon={<User size={14} />} label="Created By" value={followUp.created_by_name} />
              <FieldRow icon={<Clock size={14} />} label="Created" value={new Date(followUp.created_at).toLocaleString()} />
              <FieldRow icon={<Clock size={14} />} label="Last Updated" value={formatDetailDateTime(followUp.updated_at)} />
            </>
          )}

          {tab === 'comments' && (
            <div style={{ paddingTop: 16 }}>
              <CommentThread 
                contentType="followup"
                objectId={followUp.id}
                currentUserId={user?.id}
                projectTeamMembers={teamMembers}
                onChanged={onRefresh}
              />
            </div>
          )}

          {tab === 'history' && (
            <div style={{ paddingTop: 8 }}>
              {historyLoading ? (
                <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>Loading history…</div>
              ) : history.length === 0 ? (
                <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>No activity recorded yet.</div>
              ) : (
                <div className="activity-log-scroll" style={{
                  display: 'flex', flexDirection: 'column', gap: 0, position: 'relative',
                  maxHeight: 'min(60vh, 480px)', overflowY: 'auto', overflowX: 'hidden', minWidth: 0,
                }}>
                  {/* Timeline line */}
                  <div style={{
                    position: 'absolute', left: 16, top: 24, bottom: 0,
                    width: 2, background: 'var(--border-color)',
                  }} />

                  {history.map((entry, i) => (
                    <div key={entry.id} style={{
                      display: 'flex', gap: 16, paddingBottom: 20, paddingLeft: 2, minWidth: 0,
                    }}>
                      {/* Dot */}
                      <div style={{
                        width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
                        background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                        color: '#fff', fontSize: 10, fontWeight: 700,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        position: 'relative', zIndex: 1,
                        border: '2px solid var(--card-bg)',
                      }}>
                        {entry.actor_initials}
                      </div>

                      {/* Content */}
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
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
    </>
  );
};

