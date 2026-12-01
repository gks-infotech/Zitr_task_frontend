import React from 'react';

interface CocoSpeechBubbleProps {
  message?: string;
  onClick?: () => void;
}

export const CocoSpeechBubble: React.FC<CocoSpeechBubbleProps> = ({
  message = "👋 Hi, I'm Coco! How can I help you?",
  onClick,
}) => {
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onClick?.();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label="Open Coco chat"
      style={{
        position: 'absolute',
        bottom: '100%',
        right: '10px',
        marginBottom: '12px',
        width: 'max-content',
        maxWidth: '220px',
        background: '#FFFFFF',
        color: '#1e293b',
        padding: '12px 16px',
        borderRadius: '14px',
        boxShadow: '0 12px 28px -6px rgba(0, 0, 0, 0.12), 0 4px 12px -3px rgba(0, 0, 0, 0.08)',
        border: '1px solid #f1f5f9',
        fontSize: '13.5px', // increased text size
        fontWeight: 600,
        lineHeight: '1.4',
        cursor: 'pointer',
        zIndex: 100,
        pointerEvents: 'auto',
        animation: 'cocoBubblePop 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards',
      }}
    >
      {message}
      <div
        style={{
          position: 'absolute',
          top: '100%',
          right: '30px',
          width: 0,
          height: 0,
          borderLeft: '8px solid transparent',
          borderRight: '8px solid transparent',
          borderTop: '9px solid #f1f5f9',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: '98%',
          right: '30px',
          width: 0,
          height: 0,
          borderLeft: '8px solid transparent',
          borderRight: '8px solid transparent',
          borderTop: '9px solid #FFFFFF',
        }}
      />
    </div>
  );
};
