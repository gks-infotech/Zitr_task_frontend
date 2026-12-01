import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

export type UserTaskDefaults = {
  priority: string;
  [key: string]: any;
};

const FALLBACK_DEFAULTS: UserTaskDefaults = {
  priority: 'medium',
};

function normalizeDefaults(data: any): UserTaskDefaults {
  const raw = data?.task_defaults && typeof data.task_defaults === 'object'
    ? data.task_defaults
    : (data && typeof data === 'object' ? data : {});
  const priority = String(
    data?.default_task_priority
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
 * Per-user Task Defaults (Create Task priority, etc.).
 * Cached by userId so values never leak across accounts.
 */
export function useUserTaskDefaults() {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ['user_task_defaults', userId] as const, [userId]);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get('/users/v1/preferences/task-defaults/');
      return res.data;
    },
    enabled: Boolean(userId),
    staleTime: 60_000,
  });

  const taskDefaults = useMemo(
    () => normalizeDefaults(query.data),
    [query.data],
  );

  const defaultTaskPriority = taskDefaults.priority || 'medium';

  const saveMutation = useMutation({
    mutationFn: async (payload: Partial<UserTaskDefaults> | { task_defaults: Partial<UserTaskDefaults> }) => {
      const body = 'task_defaults' in (payload as any) && (payload as any).task_defaults
        ? payload
        : { task_defaults: payload };
      const res = await api.patch('/users/v1/preferences/task-defaults/', body);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
      queryClient.invalidateQueries({ queryKey: ['user_task_defaults', userId] });
    },
  });

  const saveTaskDefaults = useCallback(
    async (payload: Partial<UserTaskDefaults>) => saveMutation.mutateAsync(payload),
    [saveMutation],
  );

  return {
    taskDefaults,
    defaultTaskPriority,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    refetch: query.refetch,
    saveTaskDefaults,
    isSaving: saveMutation.isPending,
  };
}
