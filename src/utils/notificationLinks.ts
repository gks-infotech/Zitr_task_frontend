/**
 * Build deep-link paths for in-app notifications.
 * Prefer backend `link_path` when present; this helper is the FE fallback.
 */

const TASK_NOTIF_PREFIXES = [
  'task_',
  'adhoc_task_',
  'new_comment',
  'comment_mention',
  'review_pending',
  'on_hold_',
  'blocked_',
  'status_changed',
];

const SUBTASK_NOTIF_PREFIXES = ['subtask_'];
const PROJECT_NOTIF_PREFIXES = ['project_'];
const FOLLOWUP_NOTIF_PREFIXES = ['follow_up_', 'followup_'];
const STAGE_NOTIF_PREFIXES = ['stage_', 'invoice_trigger'];
const REVIEW_NOTIF_PREFIXES = ['review_approved', 'review_revision'];

function normalizeObjectType(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/__/g, '_');
}

function inferTypeFromNotif(notifType?: string | null): string {
  const t = normalizeObjectType(notifType);
  if (!t) return '';
  if (SUBTASK_NOTIF_PREFIXES.some((p) => t.startsWith(p) || t === p.replace(/_$/, ''))) return 'subtask';
  if (FOLLOWUP_NOTIF_PREFIXES.some((p) => t.startsWith(p))) return 'followup';
  if (PROJECT_NOTIF_PREFIXES.some((p) => t.startsWith(p))) return 'project';
  if (STAGE_NOTIF_PREFIXES.some((p) => t.startsWith(p) || t === p)) return 'stage';
  if (REVIEW_NOTIF_PREFIXES.some((p) => t.startsWith(p) || t === p)) return 'review';
  if (TASK_NOTIF_PREFIXES.some((p) => t.startsWith(p) || t === p.replace(/_$/, ''))) return 'task';
  return '';
}

function canonicalType(objectType?: string | null, notifType?: string | null): string {
  const ot = normalizeObjectType(objectType);
  if (ot === 'task' || ot === 'tasks') return 'task';
  if (ot === 'subtask' || ot === 'subtasks') return 'subtask';
  if (ot === 'project' || ot === 'projects') return 'project';
  if (ot === 'followup' || ot === 'follow_up' || ot === 'followups' || ot === 'follow_ups') return 'followup';
  if (ot === 'review' || ot === 'reviews') return 'review';
  if (ot === 'stage' || ot === 'stageinstance' || ot === 'stage_instance' || ot === 'stages') return 'stage';
  return inferTypeFromNotif(notifType);
}

export function getNotificationLinkPath(notif: {
  link_path?: string | null;
  object_type?: string | null;
  object_id?: string | null;
  notif_type?: string | null;
  parent_project_id?: string | null;
}): string | null {
  if (notif?.link_path) return notif.link_path;

  const id = notif?.object_id ? String(notif.object_id) : '';
  if (!id) return null;

  const type = canonicalType(notif.object_type, notif.notif_type);
  switch (type) {
    case 'task':
      return `/tasks/view/${id}`;
    case 'subtask':
      return `/subtasks/view/${id}`;
    case 'project':
      return `/projects/${id}`;
    case 'followup':
      return `/follow-ups?followUpId=${encodeURIComponent(id)}`;
    case 'review':
      return `/reviews?reviewId=${encodeURIComponent(id)}`;
    case 'stage': {
      const projectId = notif.parent_project_id ? String(notif.parent_project_id) : '';
      return projectId ? `/projects/${projectId}` : null;
    }
    default:
      return null;
  }
}
