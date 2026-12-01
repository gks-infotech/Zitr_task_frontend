/** Shared task status helpers — keep dashboard KPIs and Tasks list filters aligned. */

/** Work that has actually started (excludes Created status). */
export const TASK_IN_PROGRESS_STATUSES = [
  'in_progress',
  'under_review',
  'revision_needed',
  'waiting_for_client',
] as const;

export type TaskInProgressStatus = (typeof TASK_IN_PROGRESS_STATUSES)[number];

/** Comma param for tasks-list `status=` (backend accepts CSV). */
export const TASK_IN_PROGRESS_STATUS_PARAM = TASK_IN_PROGRESS_STATUSES.join(',');

export const TASK_NOT_STARTED_STATUSES = ['created', 'draft', 'pending'] as const;

export function isTaskInProgressStatus(status: unknown): boolean {
  const key = String(status || '').toLowerCase();
  return (TASK_IN_PROGRESS_STATUSES as readonly string[]).includes(key);
}

export function isTaskNotStartedStatus(status: unknown): boolean {
  const key = String(status || '').toLowerCase();
  return (TASK_NOT_STARTED_STATUSES as readonly string[]).includes(key);
}
