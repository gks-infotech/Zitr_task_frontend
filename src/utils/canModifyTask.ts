/**
 * Granular task write access (progress / edit / add subtask).
 *
 * True only when the current user is:
 *  - admin
 *  - project owner
 *  - stage owner for the task's stage
 *  - primary assignee, secondary assignee, or member of task.assignees
 */

export type CanModifyUser = {
  id?: string | number | null;
  role?: string | null;
  is_admin?: boolean;
} | null | undefined;

export type CanModifyProject = {
  owner?: string | number | null;
  ownerId?: string | number | null;
  owner_id?: string | number | null;
} | null | undefined;

export type CanModifyStage = {
  owner?: string | number | null;
  ownerId?: string | number | null;
  owner_id?: string | number | null;
} | null | undefined;

export type CanModifyTaskEntity = {
  assignee?: string | number | null;
  assigneeId?: string | number | null;
  assignee_id?: string | number | null;
  secondary_assignee?: string | number | null;
  secondaryAssigneeId?: string | number | null;
  secondary_assignee_id?: string | number | null;
  assignees?: Array<string | number | { id?: string | number | null }> | null;
  /** Prefer server-computed flag when present */
  can_modify_task?: boolean | null;
  can_edit_task?: boolean | null;
  can_edit?: boolean | null;
  is_editable?: boolean | null;
  project_owner_id?: string | number | null;
  stage_owner_id?: string | number | null;
  stage_instance?: string | number | null;
} | null | undefined;

function serverEditFlag(task: CanModifyTaskEntity): boolean | null {
  if (!task) return null;
  for (const key of ['can_edit_task', 'can_edit', 'can_modify_task', 'is_editable'] as const) {
    const val = task[key];
    if (typeof val === 'boolean') return val;
  }
  return null;
}

function idsEqual(a: unknown, b: unknown): boolean {
  if (a == null || b == null) return false;
  return String(a) === String(b);
}

function pickOwnerId(entity: CanModifyProject | CanModifyStage): string | number | null | undefined {
  if (!entity) return null;
  return entity.ownerId ?? entity.owner_id ?? entity.owner ?? null;
}

function isAssignee(userId: unknown, task: CanModifyTaskEntity): boolean {
  if (!task || userId == null) return false;
  if (idsEqual(userId, task.assigneeId ?? task.assignee_id ?? task.assignee)) return true;
  if (idsEqual(userId, task.secondaryAssigneeId ?? task.secondary_assignee_id ?? task.secondary_assignee)) {
    return true;
  }
  const list = task.assignees;
  if (!Array.isArray(list)) return false;
  return list.some((entry) => {
    if (entry == null) return false;
    if (typeof entry === 'object') return idsEqual(userId, entry.id);
    return idsEqual(userId, entry);
  });
}

export function canModifyTask(
  currentUser: CanModifyUser,
  project: CanModifyProject,
  stage: CanModifyStage,
  task: CanModifyTaskEntity,
): boolean {
  // Prefer authoritative backend flag when the API already evaluated it.
  const serverFlag = serverEditFlag(task);
  if (serverFlag !== null) return serverFlag;

  if (!currentUser?.id) return false;

  const role = String(currentUser.role || '').toLowerCase();
  if (currentUser.is_admin || role === 'admin') return true;

  const userId = currentUser.id;
  const projectOwnerId = pickOwnerId(project) ?? task?.project_owner_id;
  if (idsEqual(userId, projectOwnerId)) return true;

  const stageOwnerId = pickOwnerId(stage) ?? task?.stage_owner_id;
  if (idsEqual(userId, stageOwnerId)) return true;

  if (isAssignee(userId, task)) return true;

  return false;
}

/** Alias matching API field naming (`can_edit_task`). */
export const canEditTask = canModifyTask;

export function canModifySubtask(
  currentUser: CanModifyUser,
  project: CanModifyProject,
  stage: CanModifyStage,
  parentTask: CanModifyTaskEntity,
  subtask: {
    assignee?: string | number | null;
    assignee_id?: string | number | null;
    can_modify_subtask?: boolean | null;
  } | null | undefined,
): boolean {
  if (subtask?.can_modify_subtask === true) return true;
  if (currentUser?.id && idsEqual(currentUser.id, subtask?.assignee_id ?? subtask?.assignee)) {
    return true;
  }
  return canModifyTask(currentUser, project, stage, parentTask);
}
