import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Flag, Calendar, Check, CheckCircle2, MoreHorizontal, Plus, Paperclip, MessageSquare, Link2, Activity,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import { CommentThread, CommentsHistoryModal } from './CommentThread';
import { DocumentList } from './documents/DocumentList';
import {
  ActionItemsInlineEditor,
  ActionItemDraft,
  createEmptyActionItemDraft,
  getActionItemDueError,
  ACTION_ITEM_DUE_PAST_PARENT_MSG,
} from './ActionItemsInlineEditor';
import { api } from '../lib/api';
import { toApiDate } from '../utils/localDate';

type Person = { id?: string; full_name?: string; email?: string } | null | undefined;

type Props = {
  task: any;
  actionItems: any[];
  users: any[];
  currentUserId?: string;
  canAddActionItem?: boolean;
  onActionItemsChanged?: () => void;
  onRefreshComments?: () => void;
  activityLogs?: any[];
};

function initials(name?: string) {
  return (name || 'U').split(' ').map((w) => w[0]).filter(Boolean).join('').substring(0, 2).toUpperCase();
}

function Avatar({ name, size = 28, color = '#04A983' }: { name?: string; size?: number; color?: string }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', background: color,
      color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.36, fontWeight: 700, flexShrink: 0,
    }}>
      {initials(name)}
    </div>
  );
}

function PersonCell({ label, person, color }: { label: string; person?: Person; color?: string }) {
  const name = person?.full_name || person?.email || '—';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
      <Avatar name={name === '—' ? 'U' : name} color={color || '#04A983'} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 11, color: '#64748B', fontWeight: 500 }}>{label}</div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
      </div>
    </div>
  );
}

function parseSupportedNames(description?: string): string[] {
  if (!description) return [];
  const match = description.match(/Supported By:\s*(.+?)(?:\n|$)/i);
  if (!match) return [];
  return match[1].split(',').map((s) => s.trim()).filter(Boolean);
}

function stripMetaFromDescription(description?: string): string {
  if (!description) return '';
  return description
    .replace(/\n*\s*Supported By:\s*.+$/gim, '')
    .replace(/\n*\s*Tags:\s*.+$/gim, '')
    .trim();
}

function daysLeftLabel(due?: string | null) {
  if (!due) return null;
  const end = new Date(String(due).substring(0, 10));
  if (Number.isNaN(end.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endDay = new Date(end.toDateString());
  const diff = Math.round((endDay.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return { text: `${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'} overdue`, bg: '#FEE2E2', color: '#DC2626' };
  if (diff === 0) return { text: 'Due today', bg: '#FEF3C7', color: '#B45309' };
  return { text: `${diff} day${diff === 1 ? '' : 's'} left`, bg: '#DCFCE7', color: '#15803D' };
}

function actionStatusBadge(item: any) {
  const status = String(item.status || '').toLowerCase();
  const pct = Number(item.completion_percentage) || 0;
  if (status === 'completed' || pct >= 100) return { label: 'Completed', bg: '#DCFCE7', color: '#15803D' };
  if (status === 'blocked' || status === 'on_hold' || status === 'revision_needed') return { label: 'At Risk', bg: '#FFEDD5', color: '#C2410C' };
  if (status === 'in_progress' || pct > 0) return { label: 'In Progress', bg: '#DBEAFE', color: '#2563EB' };
  return { label: 'Created', bg: '#F1F5F9', color: '#64748B' };
}

function delayBadge(item: any) {
  const status = String(item.status || '').toLowerCase();
  const pct = Number(item.completion_percentage) || 0;
  if (status === 'completed' || pct >= 100) return { label: 'On Time', bg: '#DCFCE7', color: '#15803D' };
  if (!item.due_date) return { label: 'On Time', bg: '#DCFCE7', color: '#15803D' };
  const due = new Date(String(item.due_date).substring(0, 10));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDay = new Date(due.toDateString());
  const diff = Math.round((dueDay.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return { label: `Overdue (${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'})`, bg: '#FEE2E2', color: '#DC2626' };
  if (diff <= 2) return { label: 'Due Soon', bg: '#FEF3C7', color: '#B45309' };
  return { label: 'On Time', bg: '#DCFCE7', color: '#15803D' };
}

const TAB_STYLE = (active: boolean): React.CSSProperties => ({
  padding: '12px 4px',
  marginRight: 20,
  border: 'none',
  background: 'none',
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: active ? 700 : 600,
  color: active ? '#047857' : '#64748B',
  borderBottom: active ? '2px solid #04A983' : '2px solid transparent',
  whiteSpace: 'nowrap',
});

/** Referral Action Items table header/cell styles */
const refTh: React.CSSProperties = {
  padding: '12px 14px',
  fontSize: 11,
  fontWeight: 700,
  color: '#047857',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  borderBottom: '1px solid #D1FAE5',
  textAlign: 'left',
  whiteSpace: 'nowrap',
};

const refTd: React.CSSProperties = {
  padding: '14px',
  fontSize: 13,
  color: '#334155',
  borderBottom: '1px solid #E2E8F0',
  verticalAlign: 'middle',
};

export const TaskDetailOverview: React.FC<Props> = ({
  task,
  actionItems,
  users,
  currentUserId,
  canAddActionItem,
  onActionItemsChanged,
  onRefreshComments,
  activityLogs = [],
}) => {
  const navigate = useNavigate();
  const { formatDate, formatDateTime } = useOrgFormatters();
  const [tab, setTab] = useState<'actions' | 'updates' | 'deps' | 'files' | 'activity'>('actions');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [drafts, setDrafts] = useState<ActionItemDraft[]>([]);
  const [savingDrafts, setSavingDrafts] = useState(false);

  const assignee = users.find((u: any) => String(u.id) === String(task.assignee));
  const reviewer = users.find((u: any) => String(u.id) === String(task.reviewer));
  const secondary = users.find((u: any) => String(u.id) === String(task.secondary_assignee));

  const supportedNames = useMemo(() => {
    const fromDesc = parseSupportedNames(task.description);
    const names = [...fromDesc];
    if (secondary?.full_name && !names.some((n) => n.toLowerCase() === secondary.full_name.toLowerCase())) {
      names.unshift(secondary.full_name);
    }
    return names;
  }, [task.description, secondary]);

  const cleanDescription = stripMetaFromDescription(task.description);
  const pct = Math.min(100, Math.max(0, Math.round(Number(task.completion_percentage) || 0)));
  const dueMeta = daysLeftLabel(task.due_date);
  const statusLabel = String(task.status || 'created').replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
  const priorityLabel = String(task.priority || 'medium').replace(/\b\w/g, (c: string) => c.toUpperCase());
  const projectName = task.project_name || '—';

  const checklistItems: any[] = useMemo(() => {
    const lists = Array.isArray(task.checklists) ? task.checklists : [];
    return lists.flatMap((c: any) => Array.isArray(c.items) ? c.items : []);
  }, [task.checklists]);

  const isBlocked = String(task.status || '').toLowerCase() === 'blocked' || !!task.blocked_reason;
  const avatarColors = ['#0EA5E9', '#8B5CF6', '#F59E0B', '#EF4444', '#04A983'];
  const userOptions = users.map((u: any) => ({ id: String(u.id), label: u.full_name || u.email }));
  const parentDue = String(task.due_date || '').substring(0, 10);
  const defaultOwner = String(task.assignee || '');

  const startAddActionItem = () => {
    setTab('actions');
    setDrafts((prev) => [
      ...prev,
      createEmptyActionItemDraft({ owner: defaultOwner, due_date: parentDue }, prev.length),
    ]);
  };

  const saveDrafts = async () => {
    const rows = drafts.filter((d) => d.title.trim());
    if (!rows.length) {
      toast.error('Enter at least one action item title.');
      return;
    }
    const invalid = rows.find((d) => getActionItemDueError(d.due_date, parentDue));
    if (invalid) {
      toast.error(ACTION_ITEM_DUE_PAST_PARENT_MSG);
      return;
    }

    setSavingDrafts(true);
    let created = 0;
    try {
      for (const item of rows) {
        await api.post('/tasks/v1/subtasks-list/', {
          task: task.id,
          title: item.title.trim(),
          assignee: item.owner || task.assignee || null,
          due_date: toApiDate(item.due_date) || toApiDate(task.due_date),
          planned_start_date: toApiDate(task.planned_start_date),
          status: item.status === 'not_started' ? 'created' : (item.status || 'created'),
          priority: task.priority || 'medium',
        });
        created += 1;
      }
      setDrafts([]);
      toast.success(created === 1 ? 'Action item added' : `${created} action items added`);
      onActionItemsChanged?.();
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === 'string' ? detail : 'Failed to save action items');
    } finally {
      setSavingDrafts(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
      {/* Header card */}
      <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 16, padding: '22px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: '#0F172A', lineHeight: 1.25, wordBreak: 'break-word' }}>
              {task.stage_name ? (
                <>
                  <span style={{ color: '#64748B', fontWeight: 700 }}>{task.stage_name}</span>
                  <span style={{ color: '#94A3B8', fontWeight: 600 }}> {'>'} </span>
                  {task.title}
                </>
              ) : task.title}
            </h1>
            {task.project && projectName !== '—' ? (
              <button
                type="button"
                onClick={() => navigate(`/projects/${task.project}`)}
                style={{
                  marginTop: 8,
                  border: 'none',
                  background: '#ECFDF5',
                  color: '#047857',
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: 999,
                  cursor: 'pointer',
                }}
              >
                {projectName}
              </button>
            ) : (
              <span style={{ display: 'inline-block', marginTop: 8, background: '#F1F5F9', color: '#64748B', fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 999 }}>
                {projectName}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
            <span style={{
              background: ({
                created: '#F1F5F9', in_progress: '#DCFCE7', on_hold: '#FFEDD5', blocked: '#FEE2E2',
                waiting_for_client: '#EDE9FE', under_review: '#DCFCE7', revision_needed: '#FFEDD5',
                completed: '#DCFCE7', cancelled: '#F1F5F9',
              } as Record<string, string>)[String(task.status || '').toLowerCase()] || '#DCFCE7',
              color: ({
                created: '#64748B', in_progress: '#15803D', on_hold: '#C2410C', blocked: '#DC2626',
                waiting_for_client: '#6D28D9', under_review: '#15803D', revision_needed: '#C2410C',
                completed: '#15803D', cancelled: '#6B7280',
              } as Record<string, string>)[String(task.status || '').toLowerCase()] || '#15803D',
              fontSize: 12, fontWeight: 700,
              padding: '6px 12px', borderRadius: 999, whiteSpace: 'nowrap',
            }}>
              {statusLabel}
            </span>
            <div style={{ minWidth: 160 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748B', marginBottom: 4, fontWeight: 600 }}>
                <span>{pct}% Overall Progress</span>
              </div>
              <div style={{ height: 8, background: '#E2E8F0', borderRadius: 999, overflow: 'hidden', width: 160 }}>
                <div style={{ height: '100%', width: `${pct}%`, background: 'linear-gradient(90deg, #04A983, #34D399)', borderRadius: 999 }} />
              </div>
            </div>
          </div>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 18,
          marginTop: 22,
          paddingTop: 18,
          borderTop: '1px solid #F1F5F9',
        }}>
          <PersonCell label="Responsible" person={assignee} color="#04A983" />
          <PersonCell label="Reporting To" person={reviewer} color="#6366F1" />
          <div>
            <div style={{ fontSize: 11, color: '#64748B', fontWeight: 500, marginBottom: 6 }}>Supported By</div>
            {supportedNames.length === 0 ? (
              <span style={{ fontSize: 13, color: '#94A3B8' }}>None</span>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center' }}>
                {supportedNames.slice(0, 3).map((name, i) => (
                  <div key={`${name}-${i}`} style={{ marginLeft: i === 0 ? 0 : -8, border: '2px solid #fff', borderRadius: '50%' }}>
                    <Avatar name={name} size={28} color={avatarColors[i % avatarColors.length]} />
                  </div>
                ))}
                {supportedNames.length > 3 && (
                  <span style={{
                    marginLeft: 6, background: '#F1F5F9', color: '#475569',
                    fontSize: 11, fontWeight: 700, padding: '4px 8px', borderRadius: 999,
                  }}>
                    +{supportedNames.length - 3}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center',
          marginTop: 18, paddingTop: 16, borderTop: '1px solid #F1F5F9',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: '#64748B', fontWeight: 600 }}>Priority</span>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              background: ({ low: '#DCFCE7', medium: '#FFEDD5', high: '#FEE2E2', critical: '#FCE7F3' } as Record<string, string>)[String(task.priority || '').toLowerCase()] || '#FEE2E2',
              color: ({ low: '#15803D', medium: '#C2410C', high: '#DC2626', critical: '#BE185D' } as Record<string, string>)[String(task.priority || '').toLowerCase()] || '#DC2626',
              fontSize: 12, fontWeight: 700,
              padding: '4px 10px', borderRadius: 999,
            }}>
              <Flag size={12} /> {priorityLabel}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155' }}>
            <Calendar size={14} color="#64748B" />
            <span style={{ color: '#64748B', fontWeight: 600 }}>Timeline</span>
            <span style={{ fontWeight: 700 }}>{formatDate(task.planned_start_date) || '—'}</span>
            <span style={{ color: '#94A3B8' }}>→</span>
            <span style={{ fontWeight: 700 }}>{formatDate(task.due_date) || '—'}</span>
          </div>
          {dueMeta && (
            <span style={{
              background: dueMeta.bg, color: dueMeta.color, fontSize: 12, fontWeight: 700,
              padding: '4px 10px', borderRadius: 999,
            }}>
              {dueMeta.text}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: '1px solid #E2E8F0', display: 'flex', overflowX: 'auto' }}>
        <button type="button" style={TAB_STYLE(tab === 'actions')} onClick={() => setTab('actions')}>
          Action Items ({actionItems.length})
        </button>
        <button type="button" style={TAB_STYLE(tab === 'updates')} onClick={() => setTab('updates')}>
          Updates &amp; Remarks
        </button>
        <button type="button" style={TAB_STYLE(tab === 'deps')} onClick={() => setTab('deps')}>
          Dependencies
        </button>
        <button type="button" style={TAB_STYLE(tab === 'files')} onClick={() => setTab('files')}>
          Attachments
        </button>
        <button type="button" style={TAB_STYLE(tab === 'activity')} onClick={() => setTab('activity')}>
          Activity Log
        </button>
      </div>

      {/* Tab panels */}
      {tab === 'actions' && (
        <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={18} color="#04A983" />
              <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
                Action Items ({actionItems.length})
              </div>
            </div>
            {canAddActionItem && (
              <button
                type="button"
                onClick={startAddActionItem}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  background: '#04A983', color: '#fff', border: 'none', borderRadius: 8,
                  padding: '8px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                }}
              >
                <Plus size={14} /> Add Action Item
              </button>
            )}
          </div>

          {/* Referral-style action items table: one row per item, clear dividers */}
          {actionItems.length === 0 && drafts.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#94A3B8', fontSize: 13, border: '1px dashed #CBD5E1', borderRadius: 12 }}>
              No action items yet. Click &quot;Add Action Item&quot; to begin.
            </div>
          ) : actionItems.length > 0 ? (
            <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: 12 }}>
              <table className="action-items-table" style={{ width: '100%', minWidth: 980 }}>
                <thead>
                  <tr style={{ background: '#ECFDF5' }}>
                    <th style={{ ...refTh, width: 44 }}>#</th>
                    <th style={refTh}>Action Item</th>
                    <th style={refTh}>Owner</th>
                    <th style={refTh}>Due Date</th>
                    <th style={refTh}>Status</th>
                    <th style={refTh}>Delay Status</th>
                    <th style={refTh}>Progress</th>
                    <th style={refTh}>Dependencies</th>
                    <th style={refTh}>Last Update</th>
                    <th style={{ ...refTh, width: 48 }} />
                  </tr>
                </thead>
                <tbody>
                  {actionItems.map((item, idx) => {
                    const st = actionStatusBadge(item);
                    const delay = delayBadge(item);
                    const itemPct = Math.min(100, Math.max(0, Number(item.completion_percentage) || 0));
                    return (
                      <tr
                        key={item.id}
                        className="action-item-row"
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/subtasks/view/${item.id}`)}
                      >
                        <td style={{ ...refTd, color: '#94A3B8', fontWeight: 700 }}>{idx + 1}</td>
                        <td style={{ ...refTd, fontWeight: 600, color: '#0F172A', maxWidth: 260 }}>
                          {item.title}
                        </td>
                        <td style={refTd}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Avatar name={item.assignee_name || 'U'} size={26} color={avatarColors[idx % avatarColors.length]} />
                            <span style={{ whiteSpace: 'nowrap' }}>{item.assignee_name || 'Unassigned'}</span>
                          </div>
                        </td>
                        <td style={{ ...refTd, whiteSpace: 'nowrap' }}>
                          {item.due_date ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <Calendar size={13} color="#94A3B8" />
                              {formatDate(item.due_date)}
                            </span>
                          ) : '—'}
                        </td>
                        <td style={refTd}>
                          <span style={{
                            background: st.bg, color: st.color, fontSize: 11, fontWeight: 700,
                            padding: '4px 10px', borderRadius: 999, whiteSpace: 'nowrap',
                          }}>
                            {st.label}
                          </span>
                        </td>
                        <td style={refTd}>
                          <span style={{
                            background: delay.bg, color: delay.color, fontSize: 11, fontWeight: 700,
                            padding: '4px 10px', borderRadius: 999, whiteSpace: 'nowrap',
                          }}>
                            {delay.label}
                          </span>
                        </td>
                        <td style={refTd}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 120 }}>
                            <div style={{ flex: 1, height: 6, background: '#E2E8F0', borderRadius: 3, overflow: 'hidden' }}>
                              <div style={{
                                height: '100%', width: `${itemPct}%`, borderRadius: 3,
                                background: itemPct >= 100 ? '#16A34A' : '#04A983',
                              }} />
                            </div>
                            <span style={{ fontSize: 12, color: '#64748B', minWidth: 34 }}>{Math.round(itemPct)}%</span>
                          </div>
                        </td>
                        <td style={{ ...refTd, color: '#64748B' }}>
                          {item.depends_on_title || '—'}
                        </td>
                        <td style={{ ...refTd, color: '#64748B', whiteSpace: 'nowrap' }}>
                          {item.updated_at ? formatDateTime(item.updated_at) : '—'}
                        </td>
                        <td style={refTd}>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={(e) => { e.stopPropagation(); navigate(`/subtasks/view/${item.id}`); }}
                            style={{ color: '#94A3B8' }}
                            title="Open action item"
                          >
                            <MoreHorizontal size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          {/* Inline create flow — same UI as Create Task, rendered below the list */}
          {canAddActionItem && drafts.length > 0 && (
            <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px dashed #CBD5E1' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', marginBottom: 10 }}>
                New Action Items
              </div>
              <ActionItemsInlineEditor
                items={drafts}
                onChange={setDrafts}
                userOptions={userOptions}
                parentDueDate={parentDue}
                defaultOwnerId={defaultOwner}
                showHeaderAdd={false}
                compact
                emptyHint="Add a row with the button above."
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setDrafts([])}
                  disabled={savingDrafts}
                  style={{
                    border: '1px solid #E2E8F0', background: '#fff', color: '#475569',
                    borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrafts((prev) => [
                      ...prev,
                      createEmptyActionItemDraft({ owner: defaultOwner, due_date: parentDue }, prev.length),
                    ]);
                  }}
                  disabled={savingDrafts}
                  style={{
                    border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#047857',
                    borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Plus size={14} /> Add another
                  </span>
                </button>
                <button
                  type="button"
                  onClick={saveDrafts}
                  disabled={savingDrafts}
                  style={{
                    border: 'none', background: '#04A983', color: '#fff',
                    borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  {savingDrafts ? 'Saving...' : 'Save Action Items'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'updates' && (
        <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: '#0F172A' }}>
              <MessageSquare size={16} color="#04A983" /> Updates &amp; Remarks
            </div>
            <button type="button" onClick={() => setCommentsOpen(true)} style={{ border: 'none', background: 'none', color: '#04A983', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>
              View all
            </button>
          </div>
          <CommentThread
            contentType="task"
            objectId={task.id}
            currentUserId={currentUserId}
            previewLimit={5}
            onChanged={onRefreshComments}
          />
          <CommentsHistoryModal
            open={commentsOpen}
            onClose={() => setCommentsOpen(false)}
            contentType="task"
            objectId={task.id}
            currentUserId={currentUserId}
            onChanged={onRefreshComments}
            title="All Comments"
          />
        </div>
      )}

      {tab === 'deps' && (
        <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: 28, textAlign: 'center', color: '#64748B' }}>
          <Link2 size={22} color="#94A3B8" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: 4 }}>Dependencies</div>
          <div style={{ fontSize: 13 }}>No dependencies linked to this task yet.</div>
        </div>
      )}

      {tab === 'files' && (
        <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: '#0F172A', marginBottom: 12 }}>
            <Paperclip size={16} color="#04A983" /> Attachments
          </div>
          {task.project ? (
            <DocumentList objectType="task" objectId={String(task.id)} projectId={String(task.project)} />
          ) : (
            <div style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', padding: 20 }}>
              Attachments require a project on this task.
            </div>
          )}
        </div>
      )}

      {tab === 'activity' && (
        <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: '#0F172A', marginBottom: 12 }}>
            <Activity size={16} color="#04A983" /> Activity Log
          </div>
          {activityLogs.length === 0 ? (
            <div style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', padding: 20 }}>No activity yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
              {activityLogs.map((log: any, i: number) => (
                <div key={log.id || i} style={{ display: 'flex', gap: 10, padding: '10px 12px', border: '1px solid #F1F5F9', borderRadius: 10, background: i % 2 ? '#fff' : '#FAFAFA' }}>
                  <Avatar name={log.actor_name || 'System'} size={28} color={avatarColors[i % avatarColors.length]} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{log.actor_name || 'System'}</span>
                      <span style={{ fontSize: 11, color: '#94A3B8' }}>{formatDateTime(log.timestamp || log.created_at)}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                      {String(log.action || 'updated').replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bottom cards */}
      <div className="task-detail-bottom-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16 }}>
        <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: 16, minHeight: 140 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A', marginBottom: 10 }}>Description</div>
          <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
            {cleanDescription || <span style={{ color: '#94A3B8', fontStyle: 'italic' }}>No description provided.</span>}
          </div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: 16, minHeight: 140 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A', marginBottom: 10 }}>Blockers / Issues</div>
          {isBlocked ? (
            <div style={{ fontSize: 13, color: '#B91C1C', lineHeight: 1.5 }}>
              {task.blocked_reason || 'This task is currently blocked.'}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#15803D', fontSize: 13, fontWeight: 600 }}>
              <CheckCircle2 size={18} /> No blockers reported.
            </div>
          )}
        </div>

        <div style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: 16, minHeight: 140 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A', marginBottom: 10 }}>Outcome / Definition of Done</div>
          {checklistItems.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {checklistItems.slice(0, 6).map((item: any) => (
                <li key={item.id || item.title} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: '#334155' }}>
                  <span style={{
                    width: 16, height: 16, borderRadius: 4, marginTop: 1, flexShrink: 0,
                    background: item.is_completed ? '#04A983' : '#fff',
                    border: item.is_completed ? 'none' : '1.5px solid #CBD5E1',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {item.is_completed ? <Check size={11} color="#fff" strokeWidth={3} /> : null}
                  </span>
                  {item.title || item.name || 'Checklist item'}
                </li>
              ))}
            </ul>
          ) : (
            <div style={{ fontSize: 13, color: '#94A3B8', fontStyle: 'italic' }}>
              {task.completion_notes || 'No definition of done captured yet.'}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 960px) {
          .task-detail-bottom-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
};

export default TaskDetailOverview;
