import React from 'react';

/**
 * Activity Log table wrapper — horizontal scroll for the whole table only.
 * Do not constrain max-height here; vertical scroll belongs to the page so
 * pagination sits after the rows and is reached by scrolling down.
 */
interface ActivityLogScrollProps {
  children: React.ReactNode;
  /** @deprecated Ignored — height is not locked so pagination can flow naturally. */
  maxHeight?: string | number;
  className?: string;
  style?: React.CSSProperties;
}

export const ActivityLogScroll: React.FC<ActivityLogScrollProps> = ({
  children,
  className = '',
  style,
}) => (
  <div
    className={`activity-log-scroll ${className}`.trim()}
    style={{
      overflowX: 'auto',
      overflowY: 'visible',
      width: '100%',
      minWidth: 0,
      ...style,
    }}
  >
    {children}
  </div>
);

/** Single-line cell text — width grows with content; parent scrolls horizontally */
export const activityLogTextStyle: React.CSSProperties = {
  whiteSpace: 'nowrap',
  wordBreak: 'normal',
  overflowWrap: 'normal',
};
