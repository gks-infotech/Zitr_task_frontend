import {
  DEFAULT_TABLE_COLUMNS,
  mergeTableColumns,
  visibleTableColumns,
  type TableColumnDef,
} from '../lib/tableColumns';

// ─── Helpers ───────────────────────────────────────────────────────────────

const fmt = (v: any): string => {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  return '';
};

const fmtDate = (v: any): string => {
  if (!v) return '';
  try {
    return new Date(v).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return String(v);
  }
};

const fmtStatus = (s: string): string => {
  if (!s) return '';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const fmtPriority = (s: string): string => {
  const map: Record<string, string> = {
    critical: 'Critical',
    high: 'High',
    medium: 'Medium',
    low: 'Low',
  };
  return map[s] || fmtStatus(s);
};

const fmtArray = (arr: any[], nameFn: (item: any) => string): string => {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  return arr.map(nameFn).filter(Boolean).join(', ');
};

const nameOf = (obj: any): string => {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return obj.full_name || obj.name || obj.title || obj.username || '';
};

const fmtPct = (v: any): string => {
  if (v === null || v === undefined || v === '') return '';
  const n = parseFloat(String(v));
  return Number.isFinite(n) ? `${n.toFixed(0)}%` : '';
};

/** Columns that are UI-only and must never appear in exports */
const EXPORT_SKIP_IDS = new Set(['actions']);

export type ExportOptions = {
  /** Visible + ordered columns from user table preferences (including custom fields). */
  columns?: TableColumnDef[] | null;
  /** Table module key used to fall back to DEFAULT_TABLE_COLUMNS when prefs missing. */
  tableKey?: string;
};

/**
 * Resolve a cell value for a column id from a row, matching list-table semantics
 * and supporting custom field keys (row[id] or row.custom_fields[id]).
 */
export function getExportCellValue(row: any, columnId: string, tableKey?: string): string {
  if (!row || !columnId) return '';

  // Prefer nested custom_fields bag when present
  const customBag =
    row.custom_fields && typeof row.custom_fields === 'object'
      ? row.custom_fields
      : null;
  if (customBag && Object.prototype.hasOwnProperty.call(customBag, columnId)) {
    return stringifyCell(customBag[columnId]);
  }

  switch (columnId) {
    // ── Shared / projects ──────────────────────────────────────────────────
    case 'code':
      return fmt(row.code || row.task_code || row.subtask_code);
    case 'name':
      return fmt(row.name || row.title);
    case 'title':
      return fmt(row.title || row.name);
    case 'task':
      return fmt(row.task || row.title || row.name);
    case 'responsible':
      return nameOf(row.responsible || row.assignee_name || row.assignee);
    case 'action':
      return fmt(row.action || row.description);
    case 'timeline':
      return fmt(
        row.timeline
        || [row.planned_start_date, row.due_date].filter(Boolean).map((d) => fmtDate(d)).join(' → ')
        || fmtDate(row.due_date),
      );
    case 'reporting_to':
      return nameOf(row.reporting_to || row.reviewer_name || row.reviewer);
    case 'supported_by':
      return nameOf(row.supported_by || row.secondary_assignee_name || row.secondary_assignee);
    case 'product_type_name':
      return nameOf(row.product_type_name || row.product_type);
    case 'owner_name':
      return nameOf(row.owner_name || row.owner);
    case 'client_name':
      return fmt(row.client_name);
    case 'priority':
      return fmtPriority(row.priority || row.task_priority || '');
    case 'status':
      return fmtStatus(row.status || '');
    case 'progress':
      return fmtPct(row.completion_percentage);
    case 'project_name':
    case 'project':
      return nameOf(row.project_name || row.project);
    case 'assignee_name':
    case 'assignee':
    case 'employee':
      return nameOf(row.assignee_name || row.assignee || row.employee_name || row.user_name || row.user);
    case 'due_date':
    case 'task_due_date':
      return fmtDate(row.due_date || row.task_due_date);
    case 'planned_start_date':
    case 'start_date':
      return fmtDate(row.planned_start_date || row.start_date);
    case 'planned_end_date':
      return fmtDate(row.planned_end_date);
    case 'current_stage_name':
      return fmt(row.current_stage_name);
    case 'workflow_name':
    case 'workflow':
      return nameOf(row.workflow_name || row.workflow);
    case 'team_members':
      return fmtArray(row.team_members_details || row.team_members || [], (m) => nameOf(m));
    case 'total_tasks':
      return fmt(row.total_tasks);
    case 'completed_tasks':
      return fmt(row.completed_tasks);
    case 'created_by_name':
      return nameOf(row.created_by_name || row.created_by);
    case 'created_at':
    case 'date':
      return fmtDate(row.created_at || row.date_of_work || row.date);
    case 'is_archived':
      return fmt(!!row.is_archived || row.status === 'archived');

    // ── Tasks / subtasks ───────────────────────────────────────────────────
    case 'task_code':
      return fmt(row.task_code || row.code);
    case 'subtask_code':
      return fmt(row.subtask_code || row.code);
    case 'stage_name':
    case 'stage':
      return nameOf(row.stage_name || row.stage || row.stage_instance_name);
    case 'estimated_hours':
    case 'hours':
      return fmt(row.estimated_hours ?? row.hours_spent ?? row.hours);
    case 'actual_hours':
    case 'logged_hours':
      return fmt(row.actual_hours || row.logged_hours || row.total_actual_hours);
    case 'rework_hours':
      return fmt(row.rework_hours || row.revision_time_hours);
    case 'task':
    case 'task_title':
      return nameOf(row.task_title || row.task || row.title);
    case 'task_type':
      return fmtStatus(row.task_type || '');
    case 'notes':
      return fmt(row.notes || row.completion_notes);
    case 'completion_notes':
      return fmt(row.completion_notes);
    case 'follow_up':
      return fmt(row.title || row.follow_up);
    case 'follow_up_type':
      return fmt(row.follow_up_type_name || row.follow_up_type);
    case 'linked_to':
      return fmt(row.linked_to_label || row.linked_object_repr || row.linked_to);
    case 'last_updated':
      return fmt(row.updated_at || row.last_updated);
    case 'latest_remarks':
      return fmt(row.latest_remark || row.latest_remarks);
    case 'round_number':
      return fmt(row.round_number);
    case 'reviewer_name':
      return nameOf(row.reviewer_name || row.reviewer);
    case 'full_name':
      return nameOf(row.full_name || row);
    case 'email':
      return fmt(row.email);
    case 'role':
      return fmt(row.role);
    case 'uploaded_by':
      return nameOf(row.uploaded_by_name || row.uploaded_by);
    case 'type':
      return fmt(row.document_type || row.type || row.file_type);
    case 'display_alias':
      return fmt(row.display_alias);
    case 'work_model_display':
      return fmt(row.work_model_display || row.work_model);
    case 'industry_tag':
      return fmt(row.industry_tag);
    case 'version':
      return fmt(row.version);
    case 'order':
      return fmt(row.order);
    case 'estimated_duration':
      return fmt(row.expected_duration_days ?? row.estimated_duration);
    case 'category':
      return fmt(row.category);
    case 'items':
      return fmt(row.items_count ?? row.items?.length);
    case 'label':
      return fmt(row.label || row.name);
    case 'reason_type':
      return fmtStatus(row.reason_type || '');
    case 'is_active':
      return fmt(row.is_active !== false);
    case 'actor':
      return nameOf(row.actor_name || row.actor);
    case 'action':
      return fmtStatus(row.action || '');
    case 'object_type':
      return fmt(row.object_type);
    case 'details':
      return fmt(row.object_repr || row.details || row.change_reason);
    default:
      break;
  }

  // Custom / unknown field — pull directly from the row when present
  if (Object.prototype.hasOwnProperty.call(row, columnId)) {
    return stringifyCell(row[columnId]);
  }

  // Soft alias: progress ↔ completion_percentage already handled; try snake variants
  if (tableKey && columnId.endsWith('_name') && row[columnId.replace(/_name$/, '')]) {
    return nameOf(row[columnId.replace(/_name$/, '')]);
  }

  return '';
}

function stringifyCell(val: any): string {
  if (val === null || val === undefined) return '';
  if (Array.isArray(val)) return fmtArray(val, (item) => nameOf(item) || stringifyCell(item));
  if (typeof val === 'object') return nameOf(val) || JSON.stringify(val);
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  // Heuristic: ISO-ish dates
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) return fmtDate(val);
  return String(val);
}

function resolveExportColumns(
  options?: ExportOptions,
): TableColumnDef[] {
  const tableKey = options?.tableKey;
  const defaults = (tableKey && DEFAULT_TABLE_COLUMNS[tableKey]) || [];
  const merged = mergeTableColumns(defaults, options?.columns || null);
  return visibleTableColumns(merged).filter((c) => !EXPORT_SKIP_IDS.has(c.id));
}

/** Build one export row using the given column definitions (order + labels). */
export function flattenRowByColumns(
  row: any,
  columns: TableColumnDef[],
  tableKey?: string,
): Record<string, string> {
  const out: Record<string, string> = {};
  // Ensure unique headers if two columns somehow share a label
  const used = new Map<string, number>();
  for (const col of columns) {
    let header = col.label || col.id;
    const n = (used.get(header) || 0) + 1;
    used.set(header, n);
    if (n > 1) header = `${header} (${n})`;
    out[header] = getExportCellValue(row, col.id, tableKey);
  }
  return out;
}

// ─── Legacy flatteners (fallback when no column prefs) ─────────────────────

const flattenProject = (p: any): Record<string, string> => ({
  'Project Code': fmt(p.code),
  'Project Name': fmt(p.name || p.title),
  Status: fmtStatus(p.status),
  Priority: fmtPriority(p.priority),
  'Completion %': fmtPct(p.completion_percentage),
  Owner: nameOf(p.owner_name || p.owner),
  'Team Members': fmtArray(p.team_members_details || [], (m) => nameOf(m)),
  'Product Type': nameOf(p.product_type_name || p.product_type),
  Workflow: nameOf(p.workflow_name || p.workflow),
  'Current Stage': fmt(p.current_stage_name),
  'Total Tasks': fmt(p.total_tasks),
  'Completed Tasks': fmt(p.completed_tasks),
  'Planned Start Date': fmtDate(p.planned_start_date),
  'Planned End Date': fmtDate(p.planned_end_date),
  'Actual Start Date': fmtDate(p.actual_start_date),
  'Actual End Date': fmtDate(p.actual_end_date),
  'Is Archived': fmt(p.is_archived ? 'Yes' : 'No'),
  'Created By': nameOf(p.created_by_name || p.created_by),
  'Created At': fmtDate(p.created_at),
});

const flattenTask = (t: any): Record<string, string> => ({
  'Task Code': fmt(t.task_code || t.code),
  'Task Title': fmt(t.title),
  Status: fmtStatus(t.status),
  Priority: fmtPriority(t.priority),
  'Completion %': fmtPct(t.completion_percentage),
  Project: nameOf(t.project_name || t.project),
  Assignee: nameOf(t.assignee_name || t.assignee),
  'Due Date': fmtDate(t.due_date),
  'Start Date': fmtDate(t.planned_start_date || t.start_date),
  Stage: nameOf(t.stage_name || t.stage),
  'Hours Estimated': fmt(t.estimated_hours),
  'Hours Logged': fmt(t.actual_hours || t.logged_hours || t.total_actual_hours),
  'Is Overdue': t.is_overdue ? 'Yes' : 'No',
  'Created At': fmtDate(t.created_at),
  'Completion Notes': fmt(t.completion_notes),
});

const flattenSubtask = (s: any): Record<string, string> => ({
  'Action Code': fmt(s.subtask_code || s.code),
  'Action Title': fmt(s.title),
  Status: fmtStatus(s.status),
  Priority: fmtPriority(s.priority),
  'Completion %': fmtPct(s.completion_percentage),
  'Parent Task': nameOf(s.task_title || s.task),
  Project: nameOf(s.project_name || s.project),
  Assignee: nameOf(s.assignee_name || s.assignee),
  'Due Date': fmtDate(s.due_date),
  'Hours Estimated': fmt(s.estimated_hours),
  'Hours Logged': fmt(s.actual_hours || s.logged_hours),
  'Created At': fmtDate(s.created_at),
});

const flattenGeneric = (row: any): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const key of Object.keys(row)) {
    const val = row[key];
    if (
      [
        'task_summary',
        'stage_instances',
        'checklists',
        'recurrence',
        'reviewed_by',
        'cancelled_by',
      ].includes(key)
    ) {
      continue;
    }
    if (key === 'custom_fields' && val && typeof val === 'object') {
      for (const [ck, cv] of Object.entries(val)) {
        out[ck.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())] = stringifyCell(cv);
      }
      continue;
    }
    const header = key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    out[header] = stringifyCell(val);
  }
  return out;
};

// ─── CSV Writer ────────────────────────────────────────────────────────────

const writeCSV = (rows: Record<string, string>[], filename: string, headerOrder?: string[]) => {
  if (!rows.length) {
    console.warn('No data to export');
    return;
  }
  const headers = headerOrder?.length ? headerOrder : Object.keys(rows[0]);
  const escape = (v: string) => {
    if (v.includes(',') || v.includes('"') || v.includes('\n')) return `"${v.replace(/"/g, '""')}"`;
    return v;
  };
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h] ?? '')).join(',')),
  ].join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}.csv`;
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// ─── Public API ────────────────────────────────────────────────────────────

/**
 * Export rows to CSV (Excel-friendly).
 * When `options.columns` / `options.tableKey` are provided, the export mirrors the
 * user's customized table: visible columns only, in their saved order, with custom fields.
 */
export const exportToCSV = (data: any[], filename: string, options?: ExportOptions) => {
  if (!data || !data.length) {
    console.warn('No data to export');
    return;
  }

  const columns = resolveExportColumns(options);

  if (columns.length > 0) {
    const rows = data.map((row) => flattenRowByColumns(row, columns, options?.tableKey));
    const headers = Object.keys(rows[0]);
    writeCSV(rows, filename, headers);
    return;
  }

  // Legacy filename-based fallback
  let rows: Record<string, string>[];
  if (filename.includes('project')) {
    rows = data.map(flattenProject);
  } else if (filename.includes('task') && !filename.includes('subtask')) {
    rows = data.map(flattenTask);
  } else if (filename.includes('subtask')) {
    rows = data.map(flattenSubtask);
  } else {
    rows = data.map(flattenGeneric);
  }
  writeCSV(rows, filename);
};
