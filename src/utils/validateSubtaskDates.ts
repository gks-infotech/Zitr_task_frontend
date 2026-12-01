/** Normalize API / form date values to YYYY-MM-DD for string compare. */
export function toDateOnly(value?: string | null): string {
  if (!value) return '';
  return String(value).substring(0, 10);
}

export type SubtaskDateErrors = {
  planned_start_date?: string;
  due_date?: string;
  reschedule_date?: string;
};

export type ParentTaskDateBounds = {
  start_date?: string | null;
  end_date?: string | null;
};

const MSG_START_BEFORE_PARENT =
  "Action start date cannot be before the parent task's start date.";
const MSG_END_AFTER_PARENT =
  "Action end date cannot be after the parent task's end date.";
const MSG_END_BEFORE_START = 'End date cannot be earlier than the start date.';

/**
 * Strict parent-boundary validation for action start/end dates.
 * Parent start = planned_start_date; parent end = due_date.
 * Action start = planned_start_date; action end = due_date (or reschedule_date when set).
 *
 * Conditions:
 * 1. start >= parent.start
 * 2. end <= parent.end
 * 3. start <= parent.end
 * 4. end >= parent.start
 * 5. end >= start
 */
export function validateSubtaskDates(
  data: {
    planned_start_date?: string;
    due_date?: string;
    reschedule_date?: string;
  },
  parent?: ParentTaskDateBounds | null,
): SubtaskDateErrors {
  const errors: SubtaskDateErrors = {};

  const start = toDateOnly(data.planned_start_date);
  const end = toDateOnly(data.due_date);
  const reschedule = toDateOnly(data.reschedule_date);

  const parentStart = toDateOnly(parent?.start_date);
  const parentEnd = toDateOnly(parent?.end_date);

  // Condition 1
  if (start && parentStart && start < parentStart) {
    errors.planned_start_date = MSG_START_BEFORE_PARENT;
  }

  // Condition 3
  if (start && parentEnd && start > parentEnd) {
    errors.planned_start_date = MSG_START_BEFORE_PARENT;
  }

  // Condition 2
  if (end && parentEnd && end > parentEnd) {
    errors.due_date = MSG_END_AFTER_PARENT;
  }

  // Condition 4
  if (end && parentStart && end < parentStart) {
    errors.due_date = MSG_END_AFTER_PARENT;
  }

  // Condition 5 (takes precedence on the end field when both apply)
  if (start && end && end < start) {
    errors.due_date = MSG_END_BEFORE_START;
  }

  // Reschedule acts as an alternate end date
  if (reschedule) {
    if (parentEnd && reschedule > parentEnd) {
      errors.reschedule_date = MSG_END_AFTER_PARENT;
    } else if (parentStart && reschedule < parentStart) {
      errors.reschedule_date = MSG_END_AFTER_PARENT;
    }
    if (start && reschedule < start) {
      errors.reschedule_date = MSG_END_BEFORE_START;
    }
  }

  return errors;
}

export function hasSubtaskDateErrors(errors: SubtaskDateErrors): boolean {
  return Object.values(errors).some((msg) => !!msg);
}

export function parentBoundsFromTask(task?: {
  planned_start_date?: string | null;
  due_date?: string | null;
} | null): ParentTaskDateBounds | null {
  if (!task) return null;
  return {
    start_date: toDateOnly(task.planned_start_date) || null,
    end_date: toDateOnly(task.due_date) || null,
  };
}
