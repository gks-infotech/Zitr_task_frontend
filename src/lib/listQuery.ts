/**
 * Shared list response helpers for live/local parity:
 * - normalize paginated / array / double-wrapped envelopes
 * - treat soft API failures (403/404) as empty lists instead of scary error UI
 */

export type ListPage<T = unknown> = {
  results: T[];
  count: number;
  next?: string | null;
};

export function normalizeListResponse<T = unknown>(data: unknown): ListPage<T> {
  if (Array.isArray(data)) {
    return { results: data as T[], count: data.length, next: null };
  }
  if (!data || typeof data !== 'object') {
    return { results: [], count: 0, next: null };
  }
  let payload: any = data;
  // Defensive second unwrap if interceptor missed a layer
  if (
    payload
    && typeof payload === 'object'
    && 'status_code' in payload
    && 'data' in payload
  ) {
    payload = payload.data;
  }
  if (Array.isArray(payload)) {
    return { results: payload as T[], count: payload.length, next: null };
  }
  if (payload && typeof payload === 'object') {
    const results = Array.isArray(payload.results) ? (payload.results as T[]) : [];
    const count = typeof payload.count === 'number' ? payload.count : results.length;
    return {
      results,
      count,
      next: payload.next ?? null,
    };
  }
  return { results: [], count: 0, next: null };
}

/** Soft failures that should show empty state, not "Could not load". */
export function isSoftListFailure(err: unknown): boolean {
  const status = (err as any)?.response?.status;
  if (status === 403 || status === 404) return true;
  const detail = String(
    (err as any)?.response?.data?.detail
    || (err as any)?.response?.data?.message
    || '',
  ).toLowerCase();
  if (/unauthorised branch|unauthorized branch|organisation unit|organization unit|tenant not found|schema/i.test(detail)) {
    return true;
  }
  return false;
}

export function emptyListPage<T = unknown>(): ListPage<T> {
  return { results: [], count: 0, next: null };
}

/**
 * Clear a stale X-Branch-Id that the server rejected so the next request succeeds.
 */
export function clearStaleBranchSelection(err: unknown): boolean {
  const status = (err as any)?.response?.status;
  const detail = String((err as any)?.response?.data?.detail || '').toLowerCase();
  if (status === 403 && /branch|organisation unit|organization unit/.test(detail)) {
    try {
      sessionStorage.removeItem('active_branch_id');
    } catch {
      /* ignore */
    }
    return true;
  }
  return false;
}
