import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import {
  normalizeListResponse,
  isSoftListFailure,
  emptyListPage,
  clearStaleBranchSelection,
} from '../lib/listQuery';

/** Canonical cache key for GET /users/ (branch-scoped). */
export function usersQueryKey(activeBranchId: string | null | undefined) {
  return ['users', activeBranchId ?? 'all'] as const;
}

export function normalizeUsersResponse(data: unknown): any[] {
  return normalizeListResponse(data).results;
}

/**
 * Shared users list. All assignee/mention dropdowns should use this so the
 * first fetch is reused across pages instead of firing /users/ again.
 */
export function useUsersQuery(options?: { enabled?: boolean; activeOnly?: boolean }) {
  const { activeBranchId } = useAuth();
  const enabled = options?.enabled !== false;

  const query = useQuery({
    queryKey: usersQueryKey(activeBranchId),
    queryFn: async () => {
      try {
        const results: unknown[] = [];
        let page = 1;
        let next: string | null = 'start';
        while (next && page <= 20) {
          const res = await api.get('/users/', { params: { page: String(page), page_size: '200' } });
          const body = normalizeListResponse(res.data);
          results.push(...body.results);
          next = body.next || null;
          page += 1;
        }
        return { results, count: results.length, next: null };
      } catch (err) {
        if (isSoftListFailure(err)) {
          clearStaleBranchSelection(err);
          return emptyListPage();
        }
        throw err;
      }
    },
    enabled,
    staleTime: 5 * 60_000,
  });

  const users = normalizeUsersResponse(query.data);
  const filtered = options?.activeOnly
    ? users.filter((u: any) => u.is_active !== false)
    : users;

  return { ...query, users: filtered, usersRaw: users };
}
