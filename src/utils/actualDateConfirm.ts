/** Shared helpers for Actual vs Planned date confirmation on stage edits. */

export function toYmd(value?: string | null): string {
  return (value || '').toString().trim().slice(0, 10);
}

/** Local calendar today as YYYY-MM-DD. */
export function todayYmd(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** True when the planned calendar day is strictly before today. */
export function isPlannedDatePassed(planned?: string | null, today: string = todayYmd()): boolean {
  const p = toYmd(planned);
  return Boolean(p && p < today);
}

export type ActualDateConfirmInfo = {
  needsConfirm: boolean;
  changedStart: boolean;
  changedEnd: boolean;
  startPlannedPassed: boolean;
  endPlannedPassed: boolean;
  message: string;
};

/**
 * Decide whether updating Actual Start/End requires a confirmation because
 * the matching Planned Start/End has already passed.
 */
export function getActualDateConfirmInfo(opts: {
  plannedStart?: string | null;
  plannedEnd?: string | null;
  originalActualStart?: string | null;
  originalActualEnd?: string | null;
  nextActualStart?: string | null;
  nextActualEnd?: string | null;
}): ActualDateConfirmInfo {
  const nextStart = toYmd(opts.nextActualStart);
  const nextEnd = toYmd(opts.nextActualEnd);
  const origStart = toYmd(opts.originalActualStart);
  const origEnd = toYmd(opts.originalActualEnd);

  const changedStart = nextStart !== origStart;
  const changedEnd = nextEnd !== origEnd;
  const startPlannedPassed = changedStart && isPlannedDatePassed(opts.plannedStart);
  const endPlannedPassed = changedEnd && isPlannedDatePassed(opts.plannedEnd);
  const needsConfirm = startPlannedPassed || endPlannedPassed;

  const parts: string[] = [];
  if (startPlannedPassed) {
    parts.push('Planned Start Date has already passed');
  }
  if (endPlannedPassed) {
    parts.push('Planned End Date has already passed');
  }

  let message = '';
  if (needsConfirm) {
    const which =
      startPlannedPassed && endPlannedPassed
        ? 'Actual Start Date and Actual End Date'
        : startPlannedPassed
          ? 'Actual Start Date'
          : 'Actual End Date';
    message = `${parts.join(' and ')}. Are you sure you want to update the ${which}?`;
  }

  return {
    needsConfirm,
    changedStart,
    changedEnd,
    startPlannedPassed,
    endPlannedPassed,
    message,
  };
}
