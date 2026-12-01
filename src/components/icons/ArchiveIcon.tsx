import React from 'react';

interface IconProps {
  size?: number | string;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const ArchiveIcon: React.FC<IconProps> = ({ size = 24, color = 'currentColor', className = '', style }) => {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill={color}
      className={className}
      style={style}
    >
      {/* Box lid */}
      <path d="M4 3C3.44772 3 3 3.44772 3 4V5C3 5.55228 3.44772 6 4 6H20C20.5523 6 21 5.55228 21 5V4C21 3.44772 20.5523 3 20 3H4Z" />
      {/* Box body with arrow cutout (negative space) */}
      <path 
        fillRule="evenodd" 
        clipRule="evenodd" 
        d="M3.5 8C3.5 7.44772 3.94772 7 4.5 7H19.5C20.0523 7 20.5 7.44772 20.5 8V18C20.5 19.6569 19.1569 21 17.5 21H6.5C4.84315 21 3.5 19.6569 3.5 18V8ZM13 11H15.5L12 16L8.5 11H11V8.5H13V11Z" 
      />
    </svg>
  );
};
