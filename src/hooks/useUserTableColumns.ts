import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import {
  mergeTableColumns,
  OBSOLETE_TASK_COLUMN_IDS,
  visibleTableColumns,
  type TableColumnDef,
} from '../lib/tableColumns';

function tasksLayoutNeedsReset(saved: TableColumnDef[] | undefined, defaults: TableColumnDef[]): boolean {
  if (!saved?.length) return false;
  const obsolete = new Set<string>(OBSOLETE_TASK_COLUMN_IDS);
  if (saved.some((c) => c?.id && obsolete.has(c.id))) return true;
  const defaultIds = new Set(defaults.map((d) => d.id));
  const systemOrder = saved.filter((c) => c?.id && defaultIds.has(c.id)).map((c) => c.id);
  if (systemOrder.length === 0) return false;
  // Saved migration left Priority/Progress first — force canonical Task…Progress order.
  return systemOrder[0] !== defaults[0]?.id;
}

function resetTasksColumns(defaults: TableColumnDef[], saved?: TableColumnDef[] | null): TableColumnDef[] {
  const savedMap = new Map((saved || []).filter((c) => c?.id).map((c) => [c.id, c]));
  const obsolete = new Set<string>(OBSOLETE_TASK_COLUMN_IDS);
  const next = defaults.map((d) => {
    const s = savedMap.get(d.id);
    const locked = !!(d.locked || s?.locked);
    return {
      id: d.id,
      label: s?.label || d.label,
      visible: locked ? true : s ? s.visible !== false : d.visible !== false,
      locked,
    };
  });
  for (const col of saved || []) {
    if (!col?.id || obsolete.has(col.id) || defaults.some((d) => d.id === col.id)) continue;
    next.push({
      id: col.id,
      label: col.label || col.id,
      visible: col.visible !== false,
      locked: !!col.locked,
    });
  }
  return next;
}

export function useUserTableColumns(tableKey: string, defaults: TableColumnDef[]) {
  const queryClient = useQueryClient();
  const queryKey = ['user_table_preferences', tableKey];
  const cleanedRef = useRef(false);

  const { data, isLoading, isFetching } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get(`/users/v1/table-preferences/${tableKey}/`);
      return (res.data?.columns || []) as TableColumnDef[];
    },
    staleTime: 30_000,
  });

  const obsoleteIds = tableKey === 'tasks' ? OBSOLETE_TASK_COLUMN_IDS : undefined;

  const columns = useMemo(() => {
    if (tableKey === 'tasks' && tasksLayoutNeedsReset(data, defaults)) {
      return resetTasksColumns(defaults, data);
    }
    return mergeTableColumns(defaults, data, obsoleteIds);
  }, [defaults, data, obsoleteIds, tableKey]);

  const visibleColumns = useMemo(() => visibleTableColumns(columns), [columns]);

  const saveMutation = useMutation({
    mutationFn: async (next: TableColumnDef[]) => {
      const res = await api.put(`/users/v1/table-preferences/${tableKey}/`, {
        columns: next,
      });
      return res.data;
    },
    onSuccess: (res) => {
      if (Array.isArray(res?.columns)) {
        queryClient.setQueryData(queryKey, res.columns as TableColumnDef[]);
      }
    },
  });

  const saveColumns = useCallback(
    async (next: TableColumnDef[]) => {
      await saveMutation.mutateAsync(next);
    },
    // mutateAsync is stable in TanStack Query v5
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [saveMutation.mutateAsync],
  );

  // One-shot persist of the Tasks 8-column layout. Never retry on failure (avoids UI freezes).
  useEffect(() => {
    if (tableKey !== 'tasks' || !data?.length || cleanedRef.current) return;
    if (!tasksLayoutNeedsReset(data, defaults)) return;
    cleanedRef.current = true;
    const next = resetTasksColumns(defaults, data);
    void saveColumns(next).catch(() => {
      /* keep client-side reset; do not retry */
    });
  }, [tableKey, data, defaults, saveColumns]);

  return {
    columns,
    visibleColumns,
    isLoading: isLoading || isFetching,
    isSaving: saveMutation.isPending,
    saveColumns,
  };
}
