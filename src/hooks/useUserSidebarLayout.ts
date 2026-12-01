import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import {
  defaultSidebarLayout,
  normalizeSidebarLayout,
  type SidebarLayout,
} from '../lib/sidebarNavCatalog';

/**
 * Per-user sidebar layout (order + visibility).
 * Cached by userId so values never leak across accounts.
 */
export function useUserSidebarLayout() {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ['user_sidebar_layout', userId] as const, [userId]);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get('/users/v1/preferences/sidebar-layout/');
      return res.data;
    },
    enabled: Boolean(userId),
    staleTime: 60_000,
  });

  const sidebarLayout = useMemo(
    () => normalizeSidebarLayout(query.data?.sidebar_layout ?? query.data),
    [query.data],
  );

  const saveMutation = useMutation({
    mutationFn: async (payload: SidebarLayout | { sidebar_layout: SidebarLayout }) => {
      const body = 'sidebar_layout' in (payload as any) && (payload as any).sidebar_layout
        ? payload
        : { sidebar_layout: payload };
      const res = await api.patch('/users/v1/preferences/sidebar-layout/', body);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
      queryClient.invalidateQueries({ queryKey: ['user_sidebar_layout', userId] });
    },
  });

  const saveSidebarLayout = useCallback(
    async (payload: SidebarLayout) => saveMutation.mutateAsync(payload),
    [saveMutation],
  );

  const resetSidebarLayout = useCallback(
    async () => saveMutation.mutateAsync(defaultSidebarLayout()),
    [saveMutation],
  );

  return {
    sidebarLayout,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    refetch: query.refetch,
    saveSidebarLayout,
    resetSidebarLayout,
    isSaving: saveMutation.isPending,
  };
}
