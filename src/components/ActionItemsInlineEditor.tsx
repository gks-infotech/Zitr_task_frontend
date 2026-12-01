import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toApiDate } from '../utils/localDate';

export type ActionItemDraft = {
  id: string;
  title: string;
  owner: string;
  due_date: string;
  status: string;
};

export const ACTION_ITEM_STATUSES = [
  { value: 'created', label: 'Created' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

export const ACTION_ITEM_DUE_PAST_PARENT_MSG =
  "The task's due date is earlier, so the additional action item's due date cannot go past it.";

const inputBase: React.CSSProperties = {
  width: '100%',
  border: '1px solid #E2E8F0',
  borderRadius: 8,
  background: '#fff',
  color: '#0F172A',
  fontSize: 13,
  outline: 'none',
  boxSizing: 'border-box',
};

type UserOption = { id: string; label: string };

type Props = {
  items: ActionItemDraft[];
  userOptions: UserOption[];
  parentDueDate?: string | null;
  defaultOwnerId?: string;
  disabled?: boolean;
  showHeaderAdd?: boolean;
  /** Compact inline rows without the bordered white table wrapper (task detail / expand add flow). */
  compact?: boolean;
  emptyHint?: string;
  onChange: (items: ActionItemDraft[]) => void;
};

export function createEmptyActionItemDraft(
  defaults?: { owner?: string; due_date?: string },
  index = 0,
): ActionItemDraft {
  return {
    id: `ai-${Date.now()}-${index}`,
    title: '',
    owner: defaults?.owner || '',
    due_date: defaults?.due_date || '',
    status: 'created',
  };
}

export function getActionItemDueError(dueDate: string, parentDueDate?: string | null): string {
  const parent = toApiDate(parentDueDate || '') || String(parentDueDate || '').substring(0, 10);
  if (!dueDate || !parent) return '';
  const itemDue = toApiDate(dueDate) || String(dueDate).substring(0, 10);
  return itemDue > parent ? ACTION_ITEM_DUE_PAST_PARENT_MSG : '';
}

/** Same line-by-line Action Item editor used in Create Task. */
export const ActionItemsInlineEditor: React.FC<Props> = ({
  items,
  userOptions,
  parentDueDate,
  defaultOwnerId = '',
  disabled = false,
  showHeaderAdd = true,
  compact = false,
  emptyHint = 'No action items yet. Click "Add Action Item" to begin.',
  onChange,
}) => {
  const parentDue = toApiDate(parentDueDate || '') || String(parentDueDate || '').substring(0, 10);

  const addRow = () => {
    if (disabled) return;
    onChange([
      ...items,
      createEmptyActionItemDraft(
        { owner: defaultOwnerId, due_date: parentDue || '' },
        items.length,
      ),
    ]);
  };

  const updateRow = (id: string, patch: Partial<ActionItemDraft>) => {
    onChange(items.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeRow = (id: string) => {
    onChange(items.filter((row) => row.id !== id));
  };

  if (compact) {
    return (
      <div>
        {showHeaderAdd && !disabled && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
            <button
              type="button"
              onClick={addRow}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: '#04A983', color: '#fff', border: 'none', borderRadius: 10,
                padding: '8px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
              }}
            >
              <Plus size={14} /> Add Action Item
            </button>
          </div>
        )}

        {items.length === 0 ? (
          <div style={{ fontSize: 13, color: '#94A3B8', padding: '4px 0' }}>{emptyHint}</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {items.map((row) => {
              const dueError = getActionItemDueError(row.due_date, parentDueDate);
              return (
                <div
                  key={row.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(140px, 1.4fr) minmax(120px, 0.9fr) minmax(120px, 0.7fr) minmax(110px, 0.7fr) 36px',
                    gap: 8,
                    alignItems: 'start',
                  }}
                >
                  <input
                    value={row.title}
                    disabled={disabled}
                    onChange={(e) => updateRow(row.id, { title: e.target.value })}
                    placeholder="Action item"
                    style={{ ...inputBase, padding: '8px 10px' }}
                  />
                  <select
                    value={row.owner}
                    disabled={disabled}
                    onChange={(e) => updateRow(row.id, { owner: e.target.value })}
                    style={{ ...inputBase, padding: '8px 10px' }}
                  >
                    <option value="">Owner</option>
                    {userOptions.map((u) => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </select>
                  <div>
                    <input
                      type="date"
                      value={row.due_date}
                      disabled={disabled}
                      onChange={(e) => updateRow(row.id, { due_date: e.target.value })}
                      style={{
                        ...inputBase,
                        padding: '8px 10px',
                        borderColor: dueError ? '#EF4444' : undefined,
                      }}
                      aria-invalid={!!dueError}
                    />
                    {dueError ? (
                      <div style={{ color: '#EF4444', fontSize: 11, marginTop: 4, lineHeight: 1.35 }}>
                        {dueError}
                      </div>
                    ) : null}
                  </div>
                  <select
                    value={row.status}
                    disabled={disabled}
                    onChange={(e) => updateRow(row.id, { status: e.target.value })}
                    style={{ ...inputBase, padding: '8px 10px' }}
                  >
                    {ACTION_ITEM_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                  {!disabled ? (
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', padding: 4, marginTop: 6 }}
                      title="Remove"
                    >
                      <Trash2 size={15} />
                    </button>
                  ) : <span />}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {showHeaderAdd && !disabled && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
          <button
            type="button"
            onClick={addRow}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: '#04A983', color: '#fff', border: 'none', borderRadius: 10,
              padding: '8px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}
          >
            <Plus size={14} /> Add Action Item
          </button>
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 640 }}>
          <thead>
            <tr style={{ background: '#F8FAFC', color: '#64748B', textAlign: 'left' }}>
              <th style={{ padding: '10px 8px', fontWeight: 600, width: 36 }}>#</th>
              <th style={{ padding: '10px 8px', fontWeight: 600 }}>Action Item</th>
              <th style={{ padding: '10px 8px', fontWeight: 600, width: 160 }}>Owner</th>
              <th style={{ padding: '10px 8px', fontWeight: 600, width: 140 }}>Due Date</th>
              <th style={{ padding: '10px 8px', fontWeight: 600, width: 140 }}>Status</th>
              <th style={{ padding: '10px 8px', fontWeight: 600, width: 40 }} />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={6} style={{ padding: 16, color: '#94A3B8', textAlign: 'center' }}>
                  {emptyHint}
                </td>
              </tr>
            )}
            {items.map((row, idx) => {
              const dueError = getActionItemDueError(row.due_date, parentDueDate);
              return (
                <tr key={row.id} style={{ borderTop: '1px solid #F1F5F9' }}>
                  <td style={{ padding: 8, color: '#94A3B8', verticalAlign: 'top' }}>{idx + 1}</td>
                  <td style={{ padding: 8, verticalAlign: 'top' }}>
                    <input
                      value={row.title}
                      disabled={disabled}
                      onChange={(e) => updateRow(row.id, { title: e.target.value })}
                      placeholder="Action item"
                      style={{ ...inputBase, padding: '8px 10px' }}
                    />
                  </td>
                  <td style={{ padding: 8, verticalAlign: 'top' }}>
                    <select
                      value={row.owner}
                      disabled={disabled}
                      onChange={(e) => updateRow(row.id, { owner: e.target.value })}
                      style={{ ...inputBase, padding: '8px 10px' }}
                    >
                      <option value="">Owner</option>
                      {userOptions.map((u) => (
                        <option key={u.id} value={u.id}>{u.label}</option>
                      ))}
                    </select>
                  </td>
                  <td style={{ padding: 8, verticalAlign: 'top' }}>
                    <input
                      type="date"
                      value={row.due_date}
                      disabled={disabled}
                      onChange={(e) => updateRow(row.id, { due_date: e.target.value })}
                      style={{
                        ...inputBase,
                        padding: '8px 10px',
                        borderColor: dueError ? '#EF4444' : undefined,
                      }}
                      aria-invalid={!!dueError}
                    />
                    {dueError ? (
                      <div style={{ color: '#EF4444', fontSize: 11, marginTop: 4, lineHeight: 1.35 }}>
                        {dueError}
                      </div>
                    ) : null}
                  </td>
                  <td style={{ padding: 8, verticalAlign: 'top' }}>
                    <select
                      value={row.status}
                      disabled={disabled}
                      onChange={(e) => updateRow(row.id, { status: e.target.value })}
                      style={{ ...inputBase, padding: '8px 10px' }}
                    >
                      {ACTION_ITEM_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </td>
                  <td style={{ padding: 8, verticalAlign: 'top' }}>
                    {!disabled && (
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', padding: 4 }}
                        title="Remove"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ActionItemsInlineEditor;
