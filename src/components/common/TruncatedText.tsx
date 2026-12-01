import React, { useState } from 'react';

interface TruncatedTextProps {
  text: string;
  maxLength: number;
}

export const TruncatedText: React.FC<TruncatedTextProps> = ({ text, maxLength }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!text || text.length <= maxLength) {
    return (
      <span style={{ 
        display: 'inline-block',
        maxWidth: '100%',
        whiteSpace: 'nowrap'
      }}>
        {text}
      </span>
    );
  }

  return (
    <span 
      onClick={(e) => {
        e.stopPropagation();
        setIsExpanded(!isExpanded);
      }}
      style={{ 
        cursor: 'pointer',
        display: 'inline-block',
        maxWidth: '100%',
        whiteSpace: isExpanded ? 'normal' : 'nowrap',
        wordBreak: isExpanded ? 'break-word' : 'normal',
        overflowWrap: isExpanded ? 'anywhere' : 'normal'
      }}
      title={isExpanded ? 'Click to collapse' : 'Click to expand'}
    >
      {isExpanded ? text : `${text.substring(0, maxLength)}...`}
    </span>
  );
};
