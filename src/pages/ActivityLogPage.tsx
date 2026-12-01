import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Search, Filter, ChevronDown, ChevronRight, X, Calendar, RefreshCw } from 'lucide-react';
import { Pagination } from '../components/ui/Pagination';
import { ActiveFiltersBar } from '../components/filters/filterHelpers';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { ActivityLogScroll, activityLogTextStyle } from '../components/activity/ActivityLogScroll';
import { useAuth } from '../contexts/AuthContext';
import { useUserTableColumns } from '../hooks/useUserTableColumns';
import { useResizableTableColumns, ResizableTh } from '../hooks/useResizableTableColumns';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import { DEFAULT_TABLE_COLUMNS, type TableColumnDef } from '../lib/tableColumns';

// ── Types ──────────────────────────────────────────────────────────────────────

interface AuditEntry {
  id:                  string;
  created_at:          string;
  actor_name:          string;
  actor_email:         string;
  action:              string;
  object_type:         string;
  object_id:           string;
  object_repr:         string;
  parent_project_id:   string | null;
  parent_project_name: string | null;
  field_changed:       string | null;
  previous_value:      any;
  new_value:           any;
  before_value:        any;
  after_value:         any;
  change_reason:       string | null;
  reschedule_count:    number | null;
  revision_count:      number | null;
  ip_address:          string | null;
  visibility:          string;
  visibility_display:  string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const ACTION_STYLES: Record<string, { bg: string; color: string }> = {
  created:        { bg: '#dcfce7', color: '#15803d' },
  updated:        { bg: '#dbeafe', color: '#1d4ed8' },
  deleted:        { bg: '#fee2e2', color: '#b91c1c' },
  archived:       { bg: '#ffedd5', color: '#c2410c' },
  reactivated:    { bg: '#d1fae5', color: '#065f46' },
  status_changed: { bg: '#ede9fe', color: '#6d28d9' },
  assigned:       { bg: '#fef9c3', color: '#854d0e' },
  commented:      { bg: '#f0f9ff', color: '#0369a1' },
  rescheduled:    { bg: '#fce7f3', color: '#9d174d' },
  cancelled:      { bg: '#fef2f2', color: '#991b1b' },
  reviewed:       { bg: '#f0fdf4', color: '#166534' },
};

function actionStyle(action: string | null | undefined) {
  if (!action) return { bg: '#f1f5f9', color: '#64748b' };
  return ACTION_STYLES[String(action).toLowerCase()] ?? { bg: '#f1f5f9', color: '#64748b' };
}

function quoteLabel(v: unknown): string {
  const s = String(v ?? '').trim();
  return s ? `'${s}'` : '—';
}

function humanizeFieldKey(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Turn a create/delete snapshot object into a readable sentence — never raw JSON.
 */
function formatSnapshotSentence(log: AuditEntry, snap: any, mode: 'created' | 'deleted'): string {
  const rawEntity = log.object_type || 'Record';
  const entity = rawEntity === 'Subtask' ? 'Action' : rawEntity;
  const project = log.parent_project_name;

  if (!snap || typeof snap !== 'object') {
    const name = log.object_repr || (snap != null ? String(snap) : '');
    if (mode === 'created') {
      return project
        ? `${entity} ${quoteLabel(name || 'record')} was created in project ${quoteLabel(project)}.`
        : `${entity} ${quoteLabel(name || 'record')} was created.`;
    }
    return `${entity} ${quoteLabel(name || 'record')} was deleted.`;
  }

  const title =
    snap.title ?? snap.name ?? snap.task_name ?? snap.subtask_name ??
    snap.project_name ?? snap.code ?? log.object_repr;
  const status = snap.status;
  const assignee = snap.assignee ?? snap.assignee_name ?? snap.owner ?? snap.owner_name;
  const projectName = snap.project_name ?? snap.project ?? project;
  const parentTask = snap.task_title ?? snap.parent_task ?? snap.task;

  const verb = mode === 'created' ? 'was created' : 'was deleted';
  const parts: string[] = [];

  if (entity.toLowerCase() === 'task') {
    parts.push(`Task ${quoteLabel(title)} ${verb}`);
    if (projectName) parts.push(`in project ${quoteLabel(projectName)}`);
    if (assignee) parts.push(`assigned to ${quoteLabel(assignee)}`);
    if (status) parts.push(`with status ${quoteLabel(status)}`);
  } else if (entity.toLowerCase() === 'subtask') {
    parts.push(`Action ${quoteLabel(title)} ${verb}`);
    if (parentTask) parts.push(`under task ${quoteLabel(parentTask)}`);
    if (projectName) parts.push(`in project ${quoteLabel(projectName)}`);
    if (assignee) parts.push(`assigned to ${quoteLabel(assignee)}`);
  } else if (entity.toLowerCase() === 'project') {
    parts.push(`Project ${quoteLabel(title)} ${verb}`);
    if (assignee) parts.push(`owned by ${quoteLabel(assignee)}`);
    if (status) parts.push(`with status ${quoteLabel(status)}`);
  } else {
    parts.push(`${entity} ${quoteLabel(title)} ${verb}`);
    if (projectName) parts.push(`in project ${quoteLabel(projectName)}`);
    if (assignee) parts.push(`assigned to ${quoteLabel(assignee)}`);
    if (status) parts.push(`with status ${quoteLabel(status)}`);
  }

  // Append a few extra useful scalar fields not already covered
  const used = new Set([
    'title', 'name', 'task_name', 'subtask_name', 'project_name', 'project',
    'code', 'status', 'assignee', 'assignee_name', 'owner', 'owner_name',
    'task_title', 'parent_task', 'task', 'id',
  ]);
  const extras: string[] = [];
  for (const [k, v] of Object.entries(snap)) {
    if (used.has(k) || v == null || v === '') continue;
    if (typeof v === 'object') continue;
    extras.push(`${humanizeFieldKey(k)} ${quoteLabel(v)}`);
    if (extras.length >= 3) break;
  }
  if (extras.length) parts.push(`(${extras.join(', ')})`);

  const sentence = parts.join(' ').replace(/\s+/g, ' ').trim();
  return sentence.endsWith('.') ? sentence : `${sentence}.`;
}

/** Concise inline label — never returns "[object]" */
function previewValue(val: any, maxLen = 60): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'object') {
    const pick = val.name ?? val.title ?? val.label ?? val.status ?? val.email ?? val.code;
    if (pick !== undefined && pick !== null) return String(pick);
    const s = JSON.stringify(val);
    return s.length > maxLen ? s.substring(0, maxLen - 3) + '…' : s;
  }
  const s = String(val);
  return s.length > maxLen ? s.substring(0, maxLen - 3) + '…' : s;
}

/**
 * Given a log entry, resolve the best inline display values for the four columns:
 *   fieldLabel  — what changed
 *   prevDisplay — previous value string (or null for CREATED)
 *   nextDisplay — new value string (or null for DELETED)
 *   firstDiffField — for blob-diff rows, the name of the first changed key
 */
function resolveInlineDisplay(log: AuditEntry): {
  fieldLabel: string | null;
  prevDisplay: string | null;
  nextDisplay: string | null;
  blobDiffRows: { field: string; prev: string; next: string }[];
} {
  const action = (log.action || '').toLowerCase();

  // ── Case 1: Field-level entry (new-style from our backend) ────────────────
  if (log.field_changed) {
    const prev = log.previous_value !== undefined ? log.previous_value : null;
    const next = log.new_value     !== undefined ? log.new_value     : null;
    return {
      fieldLabel:    log.field_changed,
      prevDisplay:   prev !== null ? previewValue(prev) : null,
      nextDisplay:   next !== null ? previewValue(next) : null,
      blobDiffRows:  [],
    };
  }

  // ── Case 2: CREATED — show what was created ───────────────────────────────
  if (action === 'created') {
    const snap = log.after_value || log.new_value;
    return {
      fieldLabel:    null,
      prevDisplay:   null,
      nextDisplay:   snap ? previewValue(snap) : log.object_repr || null,
      blobDiffRows:  [],
    };
  }

  // ── Case 3: DELETED — show what was deleted ───────────────────────────────
  if (action === 'deleted') {
    const snap = log.before_value || log.previous_value;
    return {
      fieldLabel:    null,
      prevDisplay:   snap ? previewValue(snap) : log.object_repr || null,
      nextDisplay:   null,
      blobDiffRows:  [],
    };
  }

  // ── Case 4: UPDATED / other with blob diff ────────────────────────────────
  const prevSnap = log.previous_value ?? log.before_value;
  const nextSnap = log.new_value      ?? log.after_value;
  const diffRows: { field: string; prev: string; next: string }[] = [];

  if (typeof prevSnap === 'object' && prevSnap && typeof nextSnap === 'object' && nextSnap) {
    const keys = Array.from(new Set([...Object.keys(prevSnap), ...Object.keys(nextSnap)]));
    for (const k of keys) {
      const p = String(prevSnap[k] ?? '—');
      const n = String(nextSnap[k] ?? '—');
      if (p !== n) diffRows.push({ field: k, prev: p, next: n });
    }
  }

  // For blob-diff rows, expose the first changed field inline
  const first = diffRows[0] ?? null;
  return {
    fieldLabel:   first ? first.field : null,
    prevDisplay:  first ? first.prev : (prevSnap !== null && prevSnap !== undefined ? previewValue(prevSnap) : null),
    nextDisplay:  first ? first.next : (nextSnap !== null && nextSnap !== undefined ? previewValue(nextSnap) : null),
    blobDiffRows: diffRows,
  };
}

/** Human-readable summary sentence */
function buildSummary(log: AuditEntry): string {
  const actor  = log.actor_name || log.actor_email || 'Someone';
  const action = (log.action || 'acted on').replace(/_/g, ' ');
  const rawEntity = log.object_type || 'record';
  const entity = rawEntity === 'Subtask' ? 'Action' : rawEntity;
  const name   = log.object_repr ? `"${log.object_repr}"` : '';

  const { fieldLabel, prevDisplay, nextDisplay } = resolveInlineDisplay(log);
  if (fieldLabel && prevDisplay !== null && nextDisplay !== null) {
    return `${actor} changed ${fieldLabel} on ${entity} ${name} from "${prevDisplay}" → "${nextDisplay}"`;
  }
  if ((log.action || '').toLowerCase() === 'created') return `${actor} created ${entity} ${name}`;
  if ((log.action || '').toLowerCase() === 'deleted') return `${actor} deleted ${entity} ${name}`;
  return `${actor} ${action} ${entity} ${name}${fieldLabel ? ` · Field: ${fieldLabel}` : ''}`;
}

const OBJECT_TYPES: { value: string; label: string }[] = [
  { value: 'ProductType', label: 'ProductType' },
  { value: 'WorkflowTemplate', label: 'WorkflowTemplate' },
  { value: 'StageDefinition', label: 'StageDefinition' },
  { value: 'Task', label: 'Task' },
  { value: 'Subtask', label: 'Action' },
  { value: 'Project', label: 'Project' },
  { value: 'ChecklistRepository', label: 'ChecklistRepository' },
  { value: 'PredefinedTask', label: 'PredefinedTask' },
];

const ACTIONS = [
  'created', 'updated', 'deleted', 'archived', 'reactivated',
  'status_changed', 'assigned', 'commented', 'rescheduled', 'cancelled', 'reviewed',
];

// ── Expandable Row ─────────────────────────────────────────────────────────────

const ExpandableRow: React.FC<{
  log: AuditEntry;
  columns: TableColumnDef[];
  colStyle: (key: string, extra?: React.CSSProperties) => React.CSSProperties;
}> = ({ log, columns, colStyle }) => {
  const [expanded, setExpanded] = useState(false);
  const { formatDateTime } = useOrgFormatters();
  const { bg, color } = actionStyle(log.action);
  const { fieldLabel, prevDisplay, nextDisplay, blobDiffRows } = resolveInlineDisplay(log);

  const action = (log.action || '').toLowerCase();
  const isCreated = action === 'created';
  const isDeleted = action === 'deleted';
  const colSpan = columns.length + 1;

  return (
    <>
      <tr
        className={`activity-row ${expanded ? 'activity-row-expanded' : ''}`}
        onClick={() => setExpanded(e => !e)}
        style={{ cursor: 'pointer' }}
      >
        {/* Expand toggle — always shown */}
        <td style={{ padding: '12px 8px 12px 16px', color: '#94a3b8', width: 40, minWidth: 40, maxWidth: 40 }}>
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </td>

        {columns.map((col) => {
          switch (col.id) {
            case 'created_at':
              return (
                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', color: '#64748b', fontSize: '13px', overflow: 'hidden' }}>
                  <span style={activityLogTextStyle}>{formatDateTime(log.created_at)}</span>
                </td>
              );
            case 'actor':
              return (
                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#1e293b', ...activityLogTextStyle }}>{log.actor_name}</div>
                  {log.actor_email && (
                    <div style={{ fontSize: '11px', color: '#94a3b8', ...activityLogTextStyle }}>{log.actor_email}</div>
                  )}
                </td>
              );
            case 'action':
              return (
                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                  <span style={{
                    padding: '3px 10px', borderRadius: 20, fontSize: '11px', fontWeight: 700,
                    letterSpacing: '0.05em', background: bg, color, display: 'inline-block',
                    ...activityLogTextStyle,
                  }}>
                    {String(log.action || 'Unknown').replace(/_/g, ' ').toUpperCase()}
                  </span>
                </td>
              );
            case 'object_type':
              return (
                <td key={col.id} className="activity-entity-cell" style={{ ...colStyle(col.id), padding: '12px 16px', whiteSpace: 'normal', overflow: 'hidden' }}>
                  <div
                    className="break-words whitespace-normal"
                    style={{
                      fontSize: '13px', fontWeight: 600, color: '#1e293b',
                      whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'break-word',
                    }}
                    title={log.object_repr || undefined}
                  >
                    {log.object_repr}
                  </div>
                  <div
                    className="break-words whitespace-normal"
                    style={{
                      fontSize: '11px', color: '#94a3b8',
                      whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'break-word',
                    }}
                  >
                    {log.object_type === 'Subtask' ? 'Action' : log.object_type}
                  </div>
                </td>
              );
            case 'field_changed':
              return (
                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                  {fieldLabel ? (
                    <div style={{
                      background: '#f1f5f9', padding: '2px 10px', borderRadius: 4,
                      fontSize: '12px', fontFamily: 'monospace', color: '#334155',
                      fontWeight: 600, display: 'inline-block', ...activityLogTextStyle,
                    }}>
                      {fieldLabel}
                      {blobDiffRows.length > 1 && (
                        <span style={{ marginLeft: 6, color: '#94a3b8', fontFamily: 'sans-serif', fontWeight: 400 }}>
                          +{blobDiffRows.length - 1} more
                        </span>
                      )}
                    </div>
                  ) : (
                    <span style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic' }}>
                      {isCreated ? 'New record' : isDeleted ? 'Record removed' : '—'}
                    </span>
                  )}
                </td>
              );
            case 'previous_new':
              return (
                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', fontSize: '12px', overflow: 'hidden' }}>
                  {(prevDisplay !== null || nextDisplay !== null) ? (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...activityLogTextStyle }}>
                      {prevDisplay !== null ? (
                        <span title={prevDisplay} style={{
                          background: '#fee2e2', color: '#991b1b', padding: '2px 9px',
                          borderRadius: 4, fontSize: '12px', fontWeight: 500, ...activityLogTextStyle,
                        }}>
                          {prevDisplay}
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '12px', fontStyle: 'italic' }}>—</span>
                      )}

                      <span style={{ color: '#94a3b8', fontWeight: 700, flexShrink: 0 }}>→</span>

                      {nextDisplay !== null ? (
                        <span title={nextDisplay} style={{
                          background: '#dcfce7', color: '#166534', padding: '2px 9px',
                          borderRadius: 4, fontSize: '12px', fontWeight: 500, ...activityLogTextStyle,
                        }}>
                          {nextDisplay}
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '12px', fontStyle: 'italic' }}>—</span>
                      )}
                    </div>
                  ) : (
                    <span style={{ color: '#cbd5e1' }}>—</span>
                  )}
                </td>
              );
            case 'change_reason':
              return (
                <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', fontSize: '12px', color: '#64748b', overflow: 'hidden' }}>
                  {log.change_reason ? (
                    <span style={{ display: 'inline-block', lineHeight: 1.45, ...activityLogTextStyle }}>
                      {log.change_reason}
                    </span>
                  ) : (
                    <span style={{ color: '#cbd5e1' }}>—</span>
                  )}
                </td>
              );
            default: {
              const raw = (log as any)[col.id];
              const display = raw == null || raw === '' ? '—' : String(raw);
              return <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>{display}</td>;
            }
          }
        })}
      </tr>

      {/* ── Expanded detail panel ─────────────────────────────────────────── */}
      {expanded && (
        <tr className="activity-details">
          <td colSpan={colSpan} style={{ padding: '0 16px 16px 56px' }}>

            {/* Summary sentence — may wrap in expanded panel */}
            <div style={{ marginBottom: 12, marginTop: 10 }}>
              <div style={{
                fontSize: '13px', color: '#475569', fontStyle: 'italic', lineHeight: 1.6,
              }}>
                {buildSummary(log)}
              </div>
            </div>

            {log.change_reason && (
              <div style={{
                marginBottom: 12, padding: '10px 12px', borderRadius: 8,
                background: '#fff', border: '1px solid #e2e8f0',
              }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  Change Reason
                </div>
                <div style={{ fontSize: 13, color: '#334155' }}>{log.change_reason}</div>
              </div>
            )}

            {/* Full changed-fields table for blob-diff entries */}
            {blobDiffRows.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8',
                  marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  All Changed Fields
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9' }}>
                      <th style={{ padding: '6px 12px', textAlign: 'left', color: '#64748b', fontWeight: 600, width: '25%' }}>Field</th>
                      <th style={{ padding: '6px 12px', textAlign: 'left', color: '#991b1b', fontWeight: 600, width: '37.5%' }}>Previous Value</th>
                      <th style={{ padding: '6px 12px', textAlign: 'left', color: '#166534', fontWeight: 600, width: '37.5%' }}>New Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blobDiffRows.map(row => (
                      <tr key={row.field} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px 12px', fontFamily: 'monospace', fontSize: '12px', color: '#475569', fontWeight: 600 }}>{row.field}</td>
                        <td style={{ padding: '6px 12px', color: '#991b1b', background: '#fff5f5' }}>{row.prev}</td>
                        <td style={{ padding: '6px 12px', color: '#166534', background: '#f0fdf4' }}>{row.next}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Human-readable snapshot for CREATED / DELETED — never raw JSON */}
            {(isCreated || isDeleted) && (log.after_value || log.before_value || log.object_repr) && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', marginBottom: 6,
                  textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  {isCreated ? 'Record Snapshot' : 'Deleted Record Snapshot'}
                </div>
                <div style={{
                  background: isCreated ? '#f0fdf4' : '#fff5f5',
                  color: isCreated ? '#166534' : '#991b1b',
                  borderRadius: 8, padding: '10px 14px', fontSize: '13px',
                  lineHeight: 1.55, fontWeight: 500,
                }}>
                  {formatSnapshotSentence(
                    log,
                    isCreated ? (log.after_value || log.new_value) : (log.before_value || log.previous_value),
                    isCreated ? 'created' : 'deleted',
                  )}
                </div>
              </div>
            )}

            {/* Metadata footer */}
            <div style={{ display: 'flex', gap: 20, marginTop: 8, flexWrap: 'wrap', fontSize: '12px', color: '#64748b' }}>
              {log.parent_project_name && (
                <span><strong>Project:</strong> {log.parent_project_name}</span>
              )}
              {log.reschedule_count != null && (
                <span><strong>Reschedule #:</strong> {log.reschedule_count}</span>
              )}
              {log.revision_count != null && (
                <span><strong>Revision #:</strong> {log.revision_count}</span>
              )}
              {log.ip_address && (
                <span><strong>IP:</strong> {log.ip_address}</span>
              )}
              <span><strong>Visibility:</strong> {log.visibility_display}</span>
              <span style={{ fontFamily: 'monospace' }}><strong>ID:</strong> {log.id}</span>
            </div>
          </td>
        </tr>
      )}
    </>
  );
};

// ── Main Page ──────────────────────────────────────────────────────────────────

const ActivityLogPage: React.FC = () => {
  const { user } = useAuth();
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.activity_log, []);
  const { visibleColumns } = useUserTableColumns('activity_log', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'activity_log',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;
  const [search,     setSearch]     = useState('');
  const [objectType, setObjectType] = useState('');
  const [action,     setAction]     = useState('');
  const [dateFrom,   setDateFrom]   = useState('');
  const [dateTo,     setDateTo]     = useState('');
  const [actor,      setActor]      = useState('');
  const [showFilters, setShowFilters] = useState(false);
  
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [appliedFilters, setAppliedFilters] = useState({ search: '', objectType: '', action: '', dateFrom: '', dateTo: '', actor: '' });

  const buildUrl = () => {
    const p = new URLSearchParams();
    if (appliedFilters.search)     p.set('search', appliedFilters.search);
    if (appliedFilters.objectType) p.set('object_type', appliedFilters.objectType);
    if (appliedFilters.action)     p.set('action', appliedFilters.action);
    if (appliedFilters.dateFrom)   p.set('date_from', appliedFilters.dateFrom);
    if (appliedFilters.dateTo)     p.set('date_to', appliedFilters.dateTo);
    if (appliedFilters.actor)      p.set('actor', appliedFilters.actor);
    p.set('ordering', '-created_at');
    p.set('page', String(page));
    p.set('page_size', String(pageSize));
    return `/activity-log/v1/activity-logs-list/?${p.toString()}`;
  };

  const { data: logsData, isLoading } = useQuery<{ results: AuditEntry[], count: number }>({
    queryKey: ['activity-log', appliedFilters, page, pageSize],
    queryFn: async () => (await api.get(buildUrl())).data,
    staleTime: 5000,
  });

  const { users: usersList } = useUsersQuery();

  const logs = logsData?.results || (Array.isArray(logsData) ? logsData as AuditEntry[] : []);
  const totalCount = logsData?.count || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const hasFilters = objectType || action || dateFrom || dateTo || search || actor;

  const handleSearch = () => {
    setAppliedFilters({ search, objectType, action, dateFrom, dateTo, actor });
    setPage(1);
  };

  const clearFilters = () => {
    setSearch('');
    setObjectType('');
    setAction('');
    setDateFrom('');
    setDateTo('');
    setActor('');
    setAppliedFilters({ search: '', objectType: '', action: '', dateFrom: '', dateTo: '', actor: '' });
    setPage(1);
  };

  return (
    <div style={{ minWidth: 0, width: '100%', maxWidth: '100%' }}>
      <style>{`
        .activity-table {
          border-collapse: separate;
          border-spacing: 0 10px;
          table-layout: auto;
          width: max-content;
          min-width: 100%;
        }
        .activity-table th,
        .activity-table td {
          word-break: normal;
          overflow-wrap: normal;
          white-space: nowrap;
          vertical-align: middle;
          overflow: visible;
        }
        .activity-table td.activity-entity-cell {
          white-space: normal;
          max-width: 20ch;
        }
        .activity-table thead tr {
          background-color: #059669;
        }
        .activity-table th {
          color: #ffffff !important;
          border: none;
        }
        .activity-table th:first-child {
          border-top-left-radius: 8px;
          border-bottom-left-radius: 8px;
        }
        .activity-table th:last-child {
          border-top-right-radius: 8px;
          border-bottom-right-radius: 8px;
        }
        .activity-row td {
          background-color: #ffffff;
          border-top: 1px solid #e2e8f0;
          border-bottom: 1px solid #e2e8f0;
          transition: background-color 0.2s, box-shadow 0.2s;
        }
        .activity-row:hover td {
          background-color: #f8fafc;
          box-shadow: 0 2px 4px rgba(0,0,0,0.02);
        }
        .activity-row td:first-child {
          border-left: 1px solid #e2e8f0;
          border-top-left-radius: 8px;
          border-bottom-left-radius: 8px;
        }
        .activity-row td:last-child {
          border-right: 1px solid #e2e8f0;
          border-top-right-radius: 8px;
          border-bottom-right-radius: 8px;
        }
        .activity-row-expanded td {
          background-color: #f8fafc;
          border-bottom: none !important;
        }
        .activity-row-expanded td:first-child {
          border-bottom-left-radius: 0;
        }
        .activity-row-expanded td:last-child {
          border-bottom-right-radius: 0;
        }
        .activity-details td {
          background-color: #f8fafc;
          border-bottom: 1px solid #e2e8f0;
          border-top: none;
          white-space: normal;
          overflow: visible;
        }
        .activity-details td:first-child {
          border-left: 1px solid #e2e8f0;
          border-bottom-left-radius: 8px;
        }
        .activity-details td:last-child {
          border-right: 1px solid #e2e8f0;
          border-bottom-right-radius: 8px;
        }
      `}</style>
      {/* Header */}
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title">Activity Log</h1>
          <p className="page-subtitle">Immutable audit trail of all actions across the system.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            onClick={() => setShowFilters(f => !f)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 8, border: '1px solid #cbd5e1', background: showFilters ? '#f1f5f9' : '#fff', color: '#475569', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}
          >
            <Filter size={14} /> Filters {showFilters ? '▲' : '▼'}
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      {showFilters && (
        <div className="card" style={{ marginBottom: 20, padding: '20px 24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 16 }}>
            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 8 }}>Object Type</label>
              <select value={objectType} onChange={e => { setObjectType(e.target.value); setAppliedFilters(p => ({ ...p, objectType: e.target.value })); setPage(1); }}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '14px', color: '#1e293b', outline: 'none' }}>
                <option value="">All Types</option>
                {OBJECT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 8 }}>Action</label>
              <select value={action} onChange={e => { setAction(e.target.value); setAppliedFilters(p => ({ ...p, action: e.target.value })); setPage(1); }}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '14px', color: '#1e293b', outline: 'none' }}>
                <option value="">All Actions</option>
                {ACTIONS.map(a => <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 8 }}>User</label>
              <select value={actor} onChange={e => { setActor(e.target.value); setAppliedFilters(p => ({ ...p, actor: e.target.value })); setPage(1); }}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '14px', color: '#1e293b', outline: 'none' }}>
                <option value="">All Users</option>
                {usersList.map((u: any) => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 8 }}>From Date</label>
              <input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setAppliedFilters(p => ({ ...p, dateFrom: e.target.value })); setPage(1); }}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '14px', color: '#1e293b', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 8 }}>To Date</label>
              <input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setAppliedFilters(p => ({ ...p, dateTo: e.target.value })); setPage(1); }}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '14px', color: '#1e293b', outline: 'none', boxSizing: 'border-box' }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 200px', minWidth: 200 }}>
              <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', pointerEvents: 'none' }}>
                <Search size={18} color="#94a3b8" />
              </div>
              <input
                type="text"
                placeholder="Search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                style={{ width: '100%', padding: '10px 16px 10px 42px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
            <button onClick={handleSearch} style={{ padding: '0 32px', height: 40, borderRadius: 8, background: '#059669', color: '#fff', border: 'none', fontSize: 14, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <Search size={16} /> Search
            </button>
          </div>
        </div>
      )}

      <ActiveFiltersBar active={!!hasFilters} onClear={clearFilters} resultCount={isLoading ? null : totalCount} />

      {/* Table */}
      <div style={{ padding: 0, minWidth: 0, width: '100%' }}>
        {isLoading ? (
          <div style={{ padding: 60, textAlign: 'center', color: '#94a3b8' }}>Loading activity log…</div>
        ) : logs.length === 0 ? (
          <div className="empty-state" style={{ padding: 60 }}>
            <h3 className="empty-state-title">No activity records</h3>
            <p className="empty-state-desc">
              {hasFilters || search ? 'No records match your current filters.' : 'No actions have been logged yet.'}
            </p>
          </div>
        ) : (
          <>
            <ActivityLogScroll style={{ paddingBottom: 8, marginBottom: 8 }}>
              <table
                className="activity-table"
                style={{
                  textAlign: 'left',
                  tableLayout: 'fixed',
                  width: 'max-content',
                  minWidth: `max(100%, ${totalMinWidth + 40}px)`,
                }}
              >
                <thead>
                  <tr>
                    <th style={{ padding: '12px 8px 12px 16px', width: 40, minWidth: 40, maxWidth: 40 }} />
                    {columns.map((col) => (
                      <ResizableTh
                        key={col.id}
                        colKey={col.id}
                        width={colStyle(col.id).width as number}
                        onResizeStart={startResize}
                        style={{
                          padding: '12px 20px',
                          fontSize: '12px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                        }}
                      >
                        {col.label}
                      </ResizableTh>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log: AuditEntry) => (
                    <ExpandableRow key={log.id} log={log} columns={columns} colStyle={colStyle} />
                  ))}
                </tbody>
              </table>
            </ActivityLogScroll>

            {/* Flows after the list — not locked/fixed in the viewport */}
            {totalCount > 0 && (
              <Pagination
                currentPage={page}
                totalItems={totalCount}
                pageSize={pageSize}
                onPageChange={setPage}
                itemName="entries"
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ActivityLogPage;
