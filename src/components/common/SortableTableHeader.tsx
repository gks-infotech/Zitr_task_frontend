import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ResizableColumnHandle } from '../../hooks/useResizableTableColumns';

type SortableTableHeaderProps = {
  id: string;
  children: React.ReactNode;
  enabled?: boolean;
  width?: number;
  onResizeStart?: (key: string, e: React.MouseEvent) => void;
  style?: React.CSSProperties;
  className?: string;
};

/**
 * Column header that supports optional dnd-kit reorder + Excel-like edge resize.
 * Resize handle lives on the outer `<th>` so nested ExcelFilterHeader can stay `as="div"`.
 */
export const SortableTableHeader: React.FC<SortableTableHeaderProps> = ({
  id,
  children,
  enabled = true,
  width,
  onResizeStart,
  style,
  className,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !enabled,
  });

  const enableResize = typeof width === 'number' && !!onResizeStart;

  return (
    <th
      ref={setNodeRef}
      className={className}
      style={{
        position: 'relative',
        boxSizing: 'border-box',
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.75 : 1,
        cursor: enabled ? 'grab' : undefined,
        ...(enableResize
          ? { width, minWidth: width, maxWidth: width, overflow: 'hidden' }
          : {}),
        ...style,
      }}
      {...attributes}
      {...(enabled ? listeners : {})}
    >
      {children}
      {enableResize && (
        <ResizableColumnHandle colKey={id} onResizeStart={onResizeStart!} />
      )}
    </th>
  );
};
