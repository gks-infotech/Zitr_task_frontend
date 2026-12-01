export type TableColumnDef = {
  id: string;
  label: string;
  visible?: boolean;
  /** Locked columns stay visible and cannot be hidden (e.g. Actions). */
  locked?: boolean;
};

export type TableModuleDef = {
  table_key: string;
  label: string;
  description?: string;
  columns: TableColumnDef[];
  is_system?: boolean;
  is_custom?: boolean;
  can_delete_module?: boolean;
};

/** @deprecated Prefer dynamic registry from API. Kept as offline fallback. */
export type TableModuleKey = string;

export const TABLE_MODULES: {
  key: string;
  label: string;
  description: string;
}[] = [
  { key: 'projects', label: 'Projects', description: 'Projects list table columns' },
  { key: 'tasks', label: 'Tasks', description: 'Tasks list table columns' },
  { key: 'subtasks', label: 'Actions', description: 'Actions list table columns' },
  { key: 'time_logs', label: 'Time Logs', description: 'Time logs table columns' },
  { key: 'follow_ups', label: 'Follow-ups', description: 'Follow-ups list table columns' },
  { key: 'product_types', label: 'Product Types', description: 'Product Types configuration table' },
  { key: 'workflows', label: 'Workflows', description: 'Workflows configuration table' },
  { key: 'stages', label: 'Stages', description: 'Stages configuration table' },
  { key: 'checklists', label: 'Checklists', description: 'Checklists configuration table' },
  { key: 'status_reasons', label: 'Status Reasons', description: 'Status reasons configuration table' },
  { key: 'reviews', label: 'Reviews', description: 'Reviews list table columns' },
  { key: 'documents', label: 'Documents', description: 'Documents list table columns' },
  { key: 'users', label: 'Users', description: 'Users list table columns' },
  { key: 'activity_log', label: 'Activity Log', description: 'Activity log table columns' },
  { key: 'comments', label: 'Comments', description: 'Comments list / project comment columns' },
  { key: 'team_workload', label: 'Team Workload', description: 'Team workload capacity table columns' },
];

export const DEFAULT_TABLE_COLUMNS: Record<string, TableColumnDef[]> = {
  projects: [
    { id: 'code', label: 'Project Code', visible: true },
    { id: 'name', label: 'Project Name', visible: true },
    { id: 'product_type_name', label: 'Product Type', visible: true },
    { id: 'owner_name', label: 'Owner', visible: true },
    { id: 'client_name', label: 'Client Name', visible: true },
    { id: 'priority', label: 'Priority', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'progress', label: 'Progress', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  tasks: [
    { id: 'task', label: 'Task', visible: true },
    { id: 'responsible', label: 'Responsible', visible: true },
    { id: 'action', label: 'Action', visible: true },
    { id: 'timeline', label: 'Timeline', visible: true },
    { id: 'reporting_to', label: 'Reporting To', visible: true },
    { id: 'supported_by', label: 'Supported By', visible: true },
    { id: 'priority', label: 'Priority', visible: true },
    { id: 'progress', label: 'Progress', visible: true },
  ],
  subtasks: [
    { id: 'subtask_code', label: 'Action Code', visible: true },
    { id: 'title', label: 'Action Name', visible: true },
    { id: 'project_name', label: 'Project', visible: true },
    { id: 'task_title', label: 'Parent Task', visible: true },
    { id: 'assignee_name', label: 'Assignee', visible: true },
    { id: 'priority', label: 'Priority', visible: true },
    { id: 'due_date', label: 'Due Date', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'progress', label: 'Progress', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  time_logs: [
    { id: 'date', label: 'Date', visible: true },
    { id: 'employee', label: 'Employee', visible: true },
    { id: 'project', label: 'Project', visible: true },
    { id: 'task', label: 'Task / Action', visible: true },
    { id: 'task_type', label: 'Task Type', visible: true },
    { id: 'hours', label: 'Hours Logged', visible: true },
    { id: 'rework_hours', label: 'Rework Hours', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'notes', label: 'Notes', visible: true },
  ],
  follow_ups: [
    { id: 'follow_up', label: 'Follow-up', visible: true },
    { id: 'linked_to', label: 'Linked To', visible: true },
    { id: 'follow_up_type', label: 'Follow Up Type', visible: true },
    { id: 'priority', label: 'Priority', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'due_date', label: 'Due Date', visible: true },
    { id: 'assignee', label: 'Assignee', visible: true },
    { id: 'last_updated', label: 'Last Updated', visible: true },
    { id: 'latest_remarks', label: 'Latest Remarks', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  product_types: [
    { id: 'name', label: 'Name', visible: true },
    { id: 'display_alias', label: 'Display Alias', visible: true },
    { id: 'work_model_display', label: 'Work Model', visible: true },
    { id: 'workflow', label: 'Workflow', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  workflows: [
    { id: 'name', label: 'Workflow Name', visible: true },
    { id: 'code', label: 'Code', visible: true },
    { id: 'stages', label: 'Stages', visible: true },
    { id: 'industry_tag', label: 'Industry', visible: true },
    { id: 'version', label: 'Version', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  stages: [
    { id: 'name', label: 'Stage Name', visible: true },
    { id: 'code', label: 'Code', visible: true },
    { id: 'order', label: 'Order', visible: true },
    { id: 'estimated_duration', label: 'Estimated Duration', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  checklists: [
    { id: 'name', label: 'Checklist Name', visible: true },
    { id: 'category', label: 'Category', visible: true },
    { id: 'items', label: 'Items', visible: true },
    { id: 'attachment', label: 'Attachment', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'last_modified', label: 'Last Modified', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  status_reasons: [
    { id: 'label', label: 'Label', visible: true },
    { id: 'requires_free_text', label: 'Requires Free Text', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  reviews: [
    { id: 'task_title', label: 'Work Item', visible: true },
    { id: 'round_number', label: 'Round', visible: true },
    { id: 'task_priority', label: 'Priority', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'reviewer_name', label: 'Reviewer', visible: true },
    { id: 'task_due_date', label: 'Due Date', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  documents: [
    { id: 'name', label: 'File Name', visible: true },
    { id: 'project', label: 'Project', visible: true },
    { id: 'version', label: 'Version', visible: true },
    { id: 'attached_to', label: 'Attached To', visible: true },
    { id: 'latest_note', label: 'Latest Note', visible: true },
    { id: 'uploaded_by', label: 'Uploaded By', visible: true },
    { id: 'created_at', label: 'Date', visible: true },
    { id: 'downloads', label: 'Downloads', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  users: [
    { id: 'full_name', label: 'User Name', visible: true },
    { id: 'email', label: 'Email', visible: true },
    { id: 'role', label: 'Role', visible: true },
    { id: 'status', label: 'Status', visible: true },
    { id: 'permissions', label: 'Permissions', visible: true },
  ],
  activity_log: [
    { id: 'created_at', label: 'Time', visible: true },
    { id: 'actor', label: 'Performed By', visible: true },
    { id: 'action', label: 'Action Type', visible: true },
    { id: 'object_type', label: 'Object / Entity', visible: true },
    { id: 'field_changed', label: 'Field Changed', visible: true },
    { id: 'previous_new', label: 'Previous → New', visible: true },
    { id: 'change_reason', label: 'Change Reason', visible: true },
  ],
  comments: [
    { id: 'author', label: 'Author', visible: true },
    { id: 'content', label: 'Comment', visible: true },
    { id: 'comment_type', label: 'Type', visible: true },
    { id: 'linked_object', label: 'Linked To', visible: true },
    { id: 'project', label: 'Project', visible: true },
    { id: 'created_at', label: 'When', visible: true },
    { id: 'actions', label: 'Actions', visible: true, locked: true },
  ],
  team_workload: [
    { id: 'employee_name', label: 'Employee Name', visible: true },
    { id: 'role', label: 'Role', visible: true },
    { id: 'tasks', label: 'Tasks (Act/Cmp/Ovd)', visible: true },
    { id: 'capacity', label: 'Capacity %', visible: true },
    { id: 'hours', label: 'Hours', visible: true },
    { id: 'this_week', label: 'This Week', visible: true },
    { id: 'this_month', label: 'This Month', visible: true },
    { id: 'prev_month', label: 'Prev Month', visible: true },
    { id: 'actions', label: 'Action', visible: true, locked: true },
  ],
};

/** Former Tasks list columns — dropped on merge so prefs reset cleanly to the 8-column layout. */
export const OBSOLETE_TASK_COLUMN_IDS = [
  'title',
  'project_name',
  'assignee_name',
  'due_date',
  'status',
  'actions',
] as const;

/**
 * Merge saved prefs with defaults.
 * Keeps custom fields present in saved (or defaults) that are not in the other side.
 */
export function mergeTableColumns(
  defaults: TableColumnDef[],
  saved?: TableColumnDef[] | null,
  obsoleteIds?: Iterable<string>,
): TableColumnDef[] {
  if (!saved || !Array.isArray(saved) || saved.length === 0) {
    return defaults.map((d) => ({ ...d, visible: d.visible !== false }));
  }

  const defaultMap = new Map(defaults.map((d) => [d.id, d]));
  const obsolete = obsoleteIds ? new Set(obsoleteIds) : null;
  const hadObsolete = !!(obsolete && saved.some((c) => c?.id && obsolete.has(c.id)));

  // Migration: drop obsolete system cols and keep default order (visibility from saved).
  if (hadObsolete) {
    const savedMap = new Map(saved.filter((c) => c?.id).map((c) => [c.id, c]));
    const result: TableColumnDef[] = defaults.map((d) => {
      const s = savedMap.get(d.id);
      const locked = !!(d.locked || s?.locked);
      return {
        id: d.id,
        label: s?.label || d.label,
        visible: locked ? true : s ? s.visible !== false : d.visible !== false,
        locked,
      };
    });
    for (const col of saved) {
      if (!col?.id || defaultMap.has(col.id) || obsolete!.has(col.id)) continue;
      result.push({
        id: col.id,
        label: col.label || col.id,
        visible: col.visible !== false,
        locked: !!col.locked,
      });
    }
    return result;
  }

  const result: TableColumnDef[] = [];
  const seen = new Set<string>();

  for (const col of saved) {
    if (!col?.id) continue;
    if (obsolete?.has(col.id) && !defaultMap.has(col.id)) continue;
    const base = defaultMap.get(col.id);
    if (base) {
      const locked = !!(base.locked || col.locked);
      result.push({
        id: base.id,
        label: col.label || base.label,
        visible: locked ? true : col.visible !== false,
        locked,
      });
    } else {
      // Custom field registered dynamically — keep it.
      result.push({
        id: col.id,
        label: col.label || col.id,
        visible: col.visible !== false,
        locked: !!col.locked,
      });
    }
    seen.add(col.id);
  }

  for (const d of defaults) {
    if (seen.has(d.id)) continue;
    result.push({ ...d, visible: d.visible !== false });
  }

  return result;
}

export function visibleTableColumns(columns: TableColumnDef[]): TableColumnDef[] {
  return columns.filter((c) => c.visible !== false);
}

export function slugifyKey(value: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 64);
}
