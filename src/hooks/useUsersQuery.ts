import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

/** Canonical cache key for GET /users/ (branch-scoped). */
export function usersQueryKey(activeBranchId: string | null | undefined) {
  return ['users', activeBranchId ?? 'all'] as const;
}

export function normalizeUsersResponse(data: unknown): any[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && Array.isArray((data as any).results)) {
    return (data as any).results;
  }
  return [];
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
      const results: unknown[] = [];
      let page = 1;
      let next: string | null = 'start';
      while (next && page <= 20) {
        const res = await api.get('/users/', { params: { page: String(page), page_size: '200' } });
        if (Array.isArray(res.data)) return res.data;
        const body = res.data as { results?: unknown[]; next?: string | null };
        results.push(...(body.results || []));
        next = body.next || null;
        page += 1;
      }
      return { results, count: results.length, next: null };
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
