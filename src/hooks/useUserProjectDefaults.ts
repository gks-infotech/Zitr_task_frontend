import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

export type UserProjectDefaults = {
  priority: string;
  risk_delay_percentage: number;
  risk_overdue_days: number;
  [key: string]: any;
};

const FALLBACK_DEFAULTS: UserProjectDefaults = {
  priority: 'medium',
  risk_delay_percentage: 50,
  risk_overdue_days: 2,
};

function normalizeDefaults(data: any): UserProjectDefaults {
  const raw = data?.project_defaults && typeof data.project_defaults === 'object'
    ? data.project_defaults
    : (data && typeof data === 'object' ? data : {});
  const priority = String(
    data?.default_project_priority
    || raw?.priority
    || FALLBACK_DEFAULTS.priority,
  ).toLowerCase();
  return {
    ...FALLBACK_DEFAULTS,
    ...raw,
    priority: ['low', 'medium', 'high', 'critical'].includes(priority)
      ? priority
      : FALLBACK_DEFAULTS.priority,
  };
}

/**
 * Per-user Project Defaults (Create Project priority, etc.).
 * Cached by userId so values never leak across accounts.
 */
export function useUserProjectDefaults() {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ['user_project_defaults', userId] as const, [userId]);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get('/users/v1/preferences/project-defaults/');
      return res.data;
    },
    enabled: Boolean(userId),
    staleTime: 60_000,
  });

  const projectDefaults = useMemo(
    () => normalizeDefaults(query.data),
    [query.data],
  );

  const defaultProjectPriority = projectDefaults.priority || 'medium';

  const saveMutation = useMutation({
    mutationFn: async (payload: Partial<UserProjectDefaults> | { project_defaults: Partial<UserProjectDefaults> }) => {
      const body = 'project_defaults' in (payload as any) && (payload as any).project_defaults
        ? payload
        : { project_defaults: payload };
      const res = await api.patch('/users/v1/preferences/project-defaults/', body);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
      queryClient.invalidateQueries({ queryKey: ['user_project_defaults', userId] });
    },
  });

  const saveProjectDefaults = useCallback(
    async (payload: Partial<UserProjectDefaults>) => saveMutation.mutateAsync(payload),
    [saveMutation],
  );

  return {
    projectDefaults,
    defaultProjectPriority,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    refetch: query.refetch,
    saveProjectDefaults,
    isSaving: saveMutation.isPending,
  };
}
