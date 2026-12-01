import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Calendar, Check, Clock, ListChecks, MoreHorizontal, Plus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { api } from '../lib/api';
import { toApiDate } from '../utils/localDate';
import {
  ActionItemsInlineEditor,
  ActionItemDraft,
  createEmptyActionItemDraft,
  getActionItemDueError,
  ACTION_ITEM_DUE_PAST_PARENT_MSG,
} from './ActionItemsInlineEditor';

export type ActionItemRow = {
  id: string;
  title: string;
  status?: string;
  completion_percentage?: number | string;
  due_date?: string | null;
  assignee_name?: string | null;
  assignee_initials?: string | null;
  updated_at?: string | null;
  depends_on_title?: string | null;
};

type Props = {
  taskId: string;
  task?: any;
  items: ActionItemRow[];
  colSpan: number;
  canAdd?: boolean;
  onChanged?: () => void;
};

function statusBadge(item: ActionItemRow) {
  const pct = Number(item.completion_percentage) || 0;
  const status = (item.status || '').toLowerCase();
  const due = item.due_date ? new Date(String(item.due_date).substring(0, 10)) : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const overdueDays = due && !Number.isNaN(due.getTime())
    ? Math.floor((today.getTime() - new Date(due.toDateString()).getTime()) / 86400000)
    : 0;

  if (status === 'completed' || pct >= 100) {
    return {
      label: 'Completed', bg: '#DCFCE7', color: '#15803D',
      icon: <Check size={12} strokeWidth={3} />,
    };
  }
  if (overdueDays > 0 && status !== 'cancelled' && status !== 'archived') {
    return {
      label: `Overdue (${overdueDays} day${overdueDays === 1 ? '' : 's'})`,
      bg: '#FEE2E2', color: '#DC2626',
      icon: <AlertTriangle size={12} />,
    };
  }
  if (status === 'blocked' || status === 'on_hold' || status === 'revision_needed') {
    return {
      label: 'At Risk', bg: '#FEF3C7', color: '#B45309',
      icon: <AlertTriangle size={12} />,
    };
  }
  return {
    label: 'On Time', bg: '#DBEAFE', color: '#2563EB',
    icon: <Clock size={12} />,
  };
}

const th: React.CSSProperties = {
  padding: '10px 12px',
  fontSize: 11,
  fontWeight: 700,
  color: '#64748B',
  textTransform: 'uppercase',
  letterSpacing: '0.03em',
  borderBottom: '1px solid #E2E8F0',
  whiteSpace: 'nowrap',
  textAlign: 'left',
  background: '#F8FAFC',
};

const td: React.CSSProperties = {
  padding: '12px',
  fontSize: 13,
  color: '#334155',
  borderBottom: '1px solid #F1F5F9',
  verticalAlign: 'middle',
};

export const TaskActionItemsPanel: React.FC<Props> = ({
  taskId,
  task,
  items,
  colSpan,
  canAdd = false,
  onChanged,
}) => {
  const navigate = useNavigate();
  const { formatDate, formatDateTime } = useOrgFormatters();
  const { users } = useUsersQuery();
  const [drafts, setDrafts] = useState<ActionItemDraft[]>([]);
  const [saving, setSaving] = useState(false);

  const userOptions = useMemo(
    () => (users || []).map((u: any) => ({ id: String(u.id), label: u.full_name || u.email })),
    [users],
  );
  const parentDue = String(task?.due_date || '').substring(0, 10);
  const defaultOwner = String(task?.assignee || '');

  const startAdd = () => {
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
    setSaving(true);
    try {
      for (const item of rows) {
        await api.post('/tasks/v1/subtasks-list/', {
          task: taskId,
          title: item.title.trim(),
          assignee: item.owner || task?.assignee || null,
          due_date: toApiDate(item.due_date) || toApiDate(task?.due_date),
          planned_start_date: toApiDate(task?.planned_start_date),
          status: item.status === 'not_started' ? 'created' : (item.status || 'created'),
          priority: task?.priority || 'medium',
        });
      }
      setDrafts([]);
      toast.success(rows.length === 1 ? 'Action item added' : `${rows.length} action items added`);
      onChanged?.();
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === 'string' ? detail : 'Failed to save action items');
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr className="task-action-items-row" onClick={(e) => e.stopPropagation()}>
      <td
        colSpan={colSpan}
        style={{
          padding: '10px 12px 16px',
          background: 'transparent',
          border: 'none',
          verticalAlign: 'top',
        }}
      >
        {/* Separate tile — visually split from the Tasks table above */}
        <div
          className="action-items-tile"
          style={{
            marginLeft: 36,
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: 14,
            boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
            padding: 14,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
              gap: 12,
              paddingBottom: 10,
              borderBottom: '1px solid #F1F5F9',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
              <ListChecks size={16} color="#047857" />
              Action Items ({items.length})
            </div>
            {canAdd && (
              <button
                type="button"
                onClick={startAdd}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: '#04A983',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '7px 12px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Plus size={14} /> Add Action Item
              </button>
            )}
          </div>

          {items.length === 0 && drafts.length === 0 ? (
            <div style={{
              padding: 16, textAlign: 'center', color: '#64748B', fontSize: 13,
              background: '#F8FAFC', borderRadius: 10, border: '1px dashed #CBD5E1',
            }}>
              No action items yet.
            </div>
          ) : items.length > 0 ? (
            <div style={{ overflowX: 'auto', borderRadius: 10, border: '1px solid #E2E8F0' }}>
              <table className="action-items-table" style={{ width: '100%', minWidth: 860 }}>
                <thead>
                  <tr>
                    <th style={{ ...th, width: 44 }}>#</th>
                    <th style={th}>Action Item</th>
                    <th style={th}>Owner</th>
                    <th style={th}>Due Date</th>
                    <th style={th}>Status</th>
                    <th style={th}>Progress</th>
                    <th style={th}>Dependencies</th>
                    <th style={th}>Last Update</th>
                    <th style={{ ...th, width: 48 }} />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => {
                    const pct = Math.min(100, Math.max(0, Number(item.completion_percentage) || 0));
                    const badge = statusBadge(item);
                    return (
                      <tr
                        key={item.id}
                        className="action-item-row"
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/subtasks/view/${item.id}`)}
                      >
                        <td style={{ ...td, color: '#94A3B8', fontWeight: 700 }}>{idx + 1}</td>
                        <td style={{ ...td, fontWeight: 600, color: '#0F172A', maxWidth: 280 }}>
                          {item.title}
                        </td>
                        <td style={td}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{
                              width: 24, height: 24, borderRadius: '50%',
                              background: '#E2E8F0', color: '#475569',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 10, fontWeight: 700, flexShrink: 0,
                            }}>
                              {item.assignee_initials || '—'}
                            </div>
                            <span style={{ whiteSpace: 'nowrap' }}>{item.assignee_name || 'Unassigned'}</span>
                          </div>
                        </td>
                        <td style={td}>
                          {item.due_date ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                              <Calendar size={13} color="#94A3B8" />
                              {formatDate(item.due_date)}
                            </span>
                          ) : '—'}
                        </td>
                        <td style={td}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 5,
                            padding: '3px 10px', borderRadius: 999, fontSize: 11, fontWeight: 700,
                            background: badge.bg, color: badge.color, whiteSpace: 'nowrap',
                          }}>
                            {badge.icon}
                            {badge.label}
                          </span>
                        </td>
                        <td style={td}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 110 }}>
                            <div style={{ flex: 1, height: 6, background: '#E2E8F0', borderRadius: 3, overflow: 'hidden' }}>
                              <div style={{
                                height: '100%', width: `${pct}%`, borderRadius: 3,
                                background: pct >= 100 ? '#16A34A' : '#04A983',
                              }} />
                            </div>
                            <span style={{ fontSize: 12, color: '#64748B', minWidth: 34 }}>{Math.round(pct)}%</span>
                          </div>
                        </td>
                        <td style={{ ...td, color: '#64748B' }}>
                          {item.depends_on_title || '—'}
                        </td>
                        <td style={{ ...td, color: '#64748B', whiteSpace: 'nowrap' }}>
                          {item.updated_at ? formatDateTime(item.updated_at) : '—'}
                        </td>
                        <td style={td}>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Open action item"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/subtasks/view/${item.id}`);
                            }}
                            style={{ color: '#94A3B8' }}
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

          {canAdd && drafts.length > 0 && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #CBD5E1' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', marginBottom: 8 }}>New Action Items</div>
              <ActionItemsInlineEditor
                items={drafts}
                onChange={setDrafts}
                userOptions={userOptions}
                parentDueDate={parentDue}
                defaultOwnerId={defaultOwner}
                showHeaderAdd={false}
                compact
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => setDrafts([])}
                  disabled={saving}
                  style={{
                    border: '1px solid #E2E8F0', background: '#fff', color: '#475569',
                    borderRadius: 8, padding: '7px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={startAdd}
                  disabled={saving}
                  style={{
                    border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#047857',
                    borderRadius: 8, padding: '7px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  Add another
                </button>
                <button
                  type="button"
                  onClick={saveDrafts}
                  disabled={saving}
                  style={{
                    border: 'none', background: '#04A983', color: '#fff',
                    borderRadius: 8, padding: '7px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  {saving ? 'Saving...' : 'Save Action Items'}
                </button>
              </div>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
};

export default TaskActionItemsPanel;
