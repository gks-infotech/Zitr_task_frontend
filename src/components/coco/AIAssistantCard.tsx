import React, { CSSProperties } from 'react';
import { Bot, Star } from 'lucide-react';
import { useCoco } from '../../contexts/CocoContext';

const PROMPTS = [
  'Which project is delayed?',
  'Which employee is overloaded?',
  'Which workflow causes delays?',
  'Where should resources be reassigned?',
];

interface AIAssistantCardProps {
  className?: string;
  style?: CSSProperties;
  /**
   * Layout-only hint (e.g. employee grid span). Behavior is identical for all roles:
   * Ask AI → show Coco + greeting only; chat opens only when Coco/bubble is clicked.
   */
  variant?: 'default' | 'employee';
}

/**
 * Shared dashboard AI Assistant widget (summon trigger only).
 * Global CocoAssistant + AIChatPanel own visibility via CocoContext:
 * - Ask AI → summonCoco (mascot + bubble only)
 * - Coco / bubble click → openChat
 * - Chat panel X → closeChat (Coco stays IDLE)
 * - Coco X → dismissCoco (return/hide)
 */
export const AIAssistantCard: React.FC<AIAssistantCardProps> = ({ className, style }) => {
  const { summonCoco } = useCoco();

  const handleAskAi = () => {
    // Only summon Coco — never open the chat panel here.
    summonCoco();
  };

  return (
    <div
      id="ai-assistant-widget"
      className={`card${className ? ` ${className}` : ''}`}
      style={{
        background: '#F0FDF4',
        border: '1px solid #BBF7D0',
        display: 'flex',
        flexDirection: 'column',
        ...style,
      }}
    >
      <div
        className="card-header"
        style={{
          padding: '12px 16px',
          borderBottom: 'none',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span
          style={{
            fontSize: '14px',
            fontWeight: 700,
            color: '#065F46',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          AI Assistant{' '}
          <span
            style={{
              fontSize: '9px',
              background: '#10B981',
              color: '#fff',
              padding: '2px 6px',
              borderRadius: '8px',
            }}
          >
            BETA
          </span>
        </span>
        <Bot size={20} color="#059669" />
      </div>
      <div
        className="card-body"
        style={{
          padding: '0 16px 16px 16px',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', color: '#065F46', marginBottom: '12px', fontWeight: 500 }}>
            Business decisions this dashboard supports
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {PROMPTS.map((prompt) => (
              <div
                key={prompt}
                style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '11px', color: '#064E3B' }}
              >
                <div
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: '50%',
                    background: '#059669',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 9,
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  ?
                </div>
                <span style={{ fontWeight: 600 }}>{prompt}</span>
              </div>
            ))}
          </div>
        </div>
        <button
          id="ask-ai-anything-btn"
          type="button"
          onClick={handleAskAi}
          className="btn btn-sm hover-elevate"
          style={{
            background: '#059669',
            color: '#fff',
            border: 'none',
            marginTop: '12px',
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: 600,
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <Star size={14} /> Ask AI Anything
        </button>
      </div>
    </div>
  );
};

export default AIAssistantCard;
