import React, { useCallback, useEffect, useMemo, useState } from 'react';

export const DEFAULT_COL_WIDTH = 140;
export const DEFAULT_COL_MIN_WIDTH = 64;

export function tableWidthsStorageKey(tableId: string, userId?: string | null): string {
  return `ziter_table_widths_${tableId}_${userId || 'anon'}`;
}

function buildDefaults(
  columnIds: string[],
  defaultWidth: number,
  defaults?: Record<string, number>,
): Record<string, number> {
  const next: Record<string, number> = {};
  for (const id of columnIds) {
    next[id] = defaults?.[id] ?? defaultWidth;
  }
  return next;
}

function readStoredWidths(
  storageKey: string,
  defaults: Record<string, number>,
): Record<string, number> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { ...defaults };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...defaults };
    return { ...defaults, ...parsed };
  } catch {
    return { ...defaults };
  }
}

type UseResizableTableColumnsArgs = {
  tableId: string;
  userId?: string | null;
  columnIds: string[];
  defaultWidth?: number;
  minWidth?: number;
  defaults?: Record<string, number>;
  mins?: Record<string, number>;
};

export function useResizableTableColumns({
  tableId,
  userId,
  columnIds,
  defaultWidth = DEFAULT_COL_WIDTH,
  minWidth = DEFAULT_COL_MIN_WIDTH,
  defaults: defaultsOverride,
  mins: minsOverride,
}: UseResizableTableColumnsArgs) {
  const storageKey = tableWidthsStorageKey(tableId, userId);
  const columnIdsKey = columnIds.join('|');
  // Serialize overrides so inline `{ a: 1 }` props don't churn useMemo/effect every render.
  const defaultsOverrideKey = defaultsOverride ? JSON.stringify(defaultsOverride) : '';

  const defaults = useMemo(
    () => buildDefaults(columnIds, defaultWidth, defaultsOverride),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keys track membership + override values
    [columnIdsKey, defaultWidth, defaultsOverrideKey],
  );

  const [widths, setWidths] = useState<Record<string, number>>(() =>
    readStoredWidths(storageKey, defaults),
  );

  // Reload when user/table key changes; merge defaults for newly visible columns.
  useEffect(() => {
    setWidths((prev) => {
      const next = readStoredWidths(storageKey, defaults);
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (
        prevKeys.length === nextKeys.length
        && nextKeys.every((k) => prev[k] === next[k])
      ) {
        return prev;
      }
      return next;
    });
  }, [storageKey, defaults]);

  const resetWidths = useCallback(() => {
    const next = { ...defaults };
    setWidths(next);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
  }, [defaults, storageKey]);

  const startResize = useCallback(
    (key: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startW = widths[key] ?? defaults[key] ?? defaultWidth;
      const minW = minsOverride?.[key] ?? minWidth;

      const onMove = (ev: MouseEvent) => {
        const nextW = Math.max(minW, Math.round(startW + (ev.clientX - startX)));
        setWidths((prev) => {
          const next = { ...prev, [key]: nextW };
          try {
            localStorage.setItem(storageKey, JSON.stringify(next));
          } catch {
            /* ignore */
          }
          return next;
        });
      };

      const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };

      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    },
    [widths, defaults, defaultWidth, minWidth, minsOverride, storageKey],
  );

  const totalMinWidth = useMemo(
    () =>
      columnIds.reduce(
        (sum, id) => sum + (Number(widths[id] ?? defaults[id] ?? defaultWidth) || 0),
        0,
      ),
    [columnIds, widths, defaults, defaultWidth],
  );

  const colStyle = useCallback(
    (key: string, extra?: React.CSSProperties): React.CSSProperties => {
      const w = widths[key] ?? defaults[key] ?? defaultWidth;
      return {
        width: w,
        minWidth: w,
        maxWidth: w,
        boxSizing: 'border-box',
        ...extra,
      };
    },
    [widths, defaults, defaultWidth],
  );

  return { widths, startResize, resetWidths, totalMinWidth, colStyle, storageKey };
}

type ResizableColumnHandleProps = {
  colKey: string;
  onResizeStart: (key: string, e: React.MouseEvent) => void;
};

export function ResizableColumnHandle({ colKey, onResizeStart }: ResizableColumnHandleProps) {
  return (
    <span
      className="col-resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${colKey} column`}
      onPointerDown={(e) => {
        // Keep dnd-kit / header click handlers from stealing the resize gesture.
        e.stopPropagation();
      }}
      onMouseDown={(e) => onResizeStart(colKey, e)}
    />
  );
}

type ResizableThProps = {
  colKey: string;
  width: number;
  onResizeStart: (key: string, e: React.MouseEvent) => void;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
};

export function ResizableTh({
  colKey,
  width,
  onResizeStart,
  children,
  style,
  className,
}: ResizableThProps) {
  return (
    <th
      className={className}
      style={{
        width,
        minWidth: width,
        maxWidth: width,
        position: 'relative',
        boxSizing: 'border-box',
        ...style,
      }}
    >
      {children}
      <ResizableColumnHandle colKey={colKey} onResizeStart={onResizeStart} />
    </th>
  );
}
