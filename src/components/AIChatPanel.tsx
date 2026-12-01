import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Minus, Send, Sparkles, ChevronRight, Loader2, AlertCircle, RefreshCw, ThumbsUp, ThumbsDown, CheckCircle2, Maximize2, Minimize2 } from 'lucide-react';
import { api } from '../lib/api';
import { useCoco } from '../contexts/CocoContext';

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  data?: any;
  suggested_followups?: string[];
  intent?: string;
  error?: boolean;
  loading?: boolean;
  feedbackGiven?: 'up' | 'down';
}

interface AIChatPanelProps {
  initialMessage?: string;
  onClose?: () => void;
}

// â”€â”€â”€ Suggested chips â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const SUGGESTED_QUESTIONS = [
  'Which project is delayed?',
  'Who is overloaded?',
  'Show overdue tasks',
  'Show upcoming follow-ups',
  'Show pending reviews',
  'Show team workload',
];

// â”€â”€â”€ All Coco Keyframe Animations â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const COCO_STYLES = `
  @keyframes coco-float {
    0%, 100% { transform: translateY(0px) rotate(-1.5deg); }
    50%       { transform: translateY(-6px) rotate(1.5deg); }
  }
  @keyframes coco-wiggle {
    0%        { transform: rotate(-4deg) scale(1.06) translateY(-2px); }
    25%        { transform: rotate(4deg) scale(1.09) translateY(-4px); }
    50%        { transform: rotate(-3deg) scale(1.07) translateY(-5px); }
    75%        { transform: rotate(3deg) scale(1.08) translateY(-3px); }
    100%       { transform: rotate(-4deg) scale(1.06) translateY(-2px); }
  }
  @keyframes coco-ring {
    0%   { box-shadow: 0 6px 24px rgba(5,150,105,0.5), 0 0 0 0 rgba(251,191,36,0.6); }
    70%  { box-shadow: 0 6px 24px rgba(5,150,105,0.5), 0 0 0 14px rgba(251,191,36,0); }
    100% { box-shadow: 0 6px 24px rgba(5,150,105,0.5), 0 0 0 0 rgba(251,191,36,0); }
  }
  @keyframes coco-think {
    0%, 100% { opacity: 1; transform: scale(1) rotate(0deg); }
    33%       { opacity: 0.8; transform: scale(0.94) rotate(-3deg); }
    66%       { opacity: 0.9; transform: scale(0.97) rotate(3deg); }
  }
  @keyframes coco-pop-in {
    0%   { opacity: 0; transform: scale(0.4) translateY(20px) rotate(-10deg); }
    60%  { opacity: 1; transform: scale(1.08) translateY(-4px) rotate(3deg); }
    100% { transform: scale(1) translateY(0px) rotate(-1.5deg); }
  }
  @keyframes ai-slide-up {
    from { opacity: 0; transform: translateY(20px) scale(0.96); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes ai-shrink-out {
    from { opacity: 1; transform: translateY(0) scale(1); }
    to   { opacity: 0; transform: translateY(24px) scale(0.5); }
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes coco-badge-pulse {
    0%, 100% { transform: scale(1); }
    50%       { transform: scale(1.15); }
  }
  .coco-hide-scrollbar::-webkit-scrollbar {
    display: none;
  }
  .coco-hide-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
`;

// â”€â”€â”€ Coco Avatar Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function CocoAvatar({
  size = 28,
  animate = false,
  style: extraStyle = {},
}: {
  size?: number;
  animate?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      backgroundColor: '#f8fafc',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden',
      flexShrink: 0,
      border: '1px solid #10b981',
      animation: animate ? 'coco-think 2s ease-in-out infinite' : 'none',
      ...extraStyle,
    }}>
      <img
        src="/assets/coco/frames/frame-017.png"
        alt="Coco avatar"
        style={{
          width: '85%',
          height: '85%',
          objectFit: 'contain',
          objectPosition: 'center',
        }}
      />
    </div>
  );
}

// â”€â”€â”€ Helper: render data rows â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function DataCard({ data, intent }: { data: any; intent?: string }) {
  if (!data || (Array.isArray(data) && data.length === 0)) return null;
  const items = Array.isArray(data) ? data : [data];

  return (
    <div style={{
      marginTop: 10, borderRadius: 12, overflow: 'hidden', width: '100%',
      border: '1px solid var(--border-color, #e2e8f0)',
      background: 'var(--card-bg, #ffffff)',
      boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
    }}>
      {items.slice(0, 10).map((item: any, i: number) => {
        const title = item.name || item.title || item.user || item.follow_up_code || item.task_code || '—';
        const rawStatus = (item.status || '').toLowerCase();
        const isCompleted = rawStatus === 'completed';
        const isOverdue = item.is_overdue || item.overloaded || rawStatus === 'delayed' || rawStatus === 'at_risk';
        const isOnHold = rawStatus === 'on_hold';

        const statusColor = isCompleted ? '#10b981' : isOverdue ? '#ef4444' : isOnHold ? '#f59e0b' : '#059669';
        const statusBg = isCompleted ? 'rgba(16,185,129,0.1)' : isOverdue ? 'rgba(239,68,68,0.1)' : isOnHold ? 'rgba(245,158,11,0.1)' : 'rgba(5,150,105,0.08)';

        return (
          <div key={i} style={{
            padding: '10px 14px',
            borderBottom: i < items.length - 1 ? '1px solid var(--border-color, #f1f5f9)' : 'none',
            borderLeft: `3px solid ${statusColor}`,
            display: 'flex', flexDirection: 'column', gap: 6,
            background: 'var(--card-bg, #ffffff)',
            transition: 'background 0.15s',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = 'var(--hover-bg, #f8fafc)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'var(--card-bg, #ffffff)')}
          >
            {/* Top row: Status dot + Title + Progress badge */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                <span style={{
                  width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                  background: statusColor,
                  boxShadow: `0 0 0 2px ${statusBg}`
                }} />
                <span style={{
                  fontWeight: 600, fontSize: 13, color: 'var(--text-primary)',
                  overflowWrap: 'break-word', wordBreak: 'normal', lineHeight: 1.35
                }}>
                  {title}
                </span>
              </div>
              {item.completion_percentage !== undefined && (
                <span style={{
                  fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 12, flexShrink: 0,
                  background: isCompleted ? '#ecfdf5' : '#f0fdf4',
                  color: isCompleted ? '#059669' : '#047857',
                  border: '1px solid rgba(16,185,129,0.25)',
                  whiteSpace: 'nowrap'
                }}>
                  {Number(item.completion_percentage).toFixed(0)}%
                </span>
              )}
            </div>

            {/* Bottom row: Status tag + Tasks/Dates */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              flexWrap: 'wrap', gap: 6, fontSize: 11, color: 'var(--text-secondary)'
            }}>
              {item.status ? (
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 6, textTransform: 'uppercase',
                  background: statusBg, color: statusColor, letterSpacing: 0.3, whiteSpace: 'nowrap'
                }}>
                  {item.status.replace(/_/g, ' ')}
                </span>
              ) : <div />}

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto', flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
                {item.task_count !== undefined && (
                  <span>{item.task_count} tasks</span>
                )}
                {item.open_tasks !== undefined && (
                  <span>{item.open_tasks} open</span>
                )}
                {item.due_date && (
                  <span>Due: {new Date(item.due_date).toLocaleDateString()}</span>
                )}
                {item.planned_end_date && !item.due_date && (
                  <span>End: {new Date(item.planned_end_date).toLocaleDateString()}</span>
                )}
              </div>
            </div>
          </div>
        );
      })}
      {items.length > 10 && (
        <div style={{ padding: '8px 12px', fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)', textAlign: 'center', background: '#f8fafc' }}>
          + {items.length - 10} more items
        </div>
      )}
    </div>
  );
}

// â”€â”€â”€ Message Bubble â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function MessageBubble({ msg, onFollowup, onFeedback }: { msg: ChatMessage; onFollowup: (q: string) => void; onFeedback?: (id: string, type: 'up'|'down', correction?: string) => void }) {
  const isUser = msg.role === 'user';
  const [feedbackState, setFeedbackState] = useState<'up'|'down'|null>(msg.feedbackGiven || null);
  const [showCorrection, setShowCorrection] = useState(false);
  const [correctionText, setCorrectionText] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleThumbClick = (type: 'up' | 'down') => {
    if (feedbackState || submitted) return;
    setFeedbackState(type);
    if (type === 'up') {
      setSubmitted(true);
      onFeedback?.(msg.id, 'up');
    } else {
      setShowCorrection(true);
    }
  };

  const handleCorrectionSubmit = () => {
    onFeedback?.(msg.id, 'down', correctionText);
    setShowCorrection(false);
    setSubmitted(true);
  };

  if (msg.loading) {
    return (
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 14 }}>
        {/* Coco thinking */}
        <div style={{
          width: 34, height: 34, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <CocoAvatar size={34} animate={true} />
        </div>
        <div style={{
          background: 'var(--card-bg)', border: '1px solid var(--border-color)',
          borderRadius: '4px 14px 14px 14px', padding: '10px 14px',
          display: 'flex', gap: 6, alignItems: 'center',
        }}>
          <Loader2 size={14} style={{ color: '#f59e0b', animation: 'spin 1s linear infinite' }} />
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Coco is thinking...</span>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex', gap: 8, marginBottom: 14,
      flexDirection: isUser ? 'row-reverse' : 'row',
      alignItems: 'flex-end',
    }}>
      {/* Coco avatar for assistant messages */}
      {!isUser && (
        <div style={{
          width: 34, height: 34, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <CocoAvatar size={34} />
        </div>
      )}

      <div style={{ maxWidth: '82%' }}>
        <div style={{
          background: isUser
            ? 'linear-gradient(135deg,#059669,#10b981)'
            : msg.error ? 'rgba(239,68,68,0.06)' : 'var(--card-bg)',
          color: isUser ? '#fff' : 'var(--text-primary)',
          border: isUser ? 'none' : msg.error ? '1px solid rgba(239,68,68,0.2)' : '1px solid var(--border-color)',
          borderRadius: isUser ? '14px 4px 14px 14px' : '4px 14px 14px 14px',
          padding: '10px 14px',
          fontSize: 13,
          lineHeight: 1.6,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}>
          {msg.error && <AlertCircle size={13} style={{ marginRight: 5, color: '#ef4444', verticalAlign: 'middle' }} />}
          {msg.text}
        </div>

        {!isUser && msg.data && <DataCard data={msg.data} intent={msg.intent} />}

        {!isUser && msg.suggested_followups && msg.suggested_followups.length > 0 && (
          <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {msg.suggested_followups.map((q, i) => (
              <button
                key={i}
                onClick={() => onFollowup(q)}
                style={{
                  fontSize: 11, fontWeight: 500, padding: '4px 10px', borderRadius: 20,
                  background: 'var(--card-bg, #ffffff)', border: '1px solid #059669',
                  color: '#059669', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
                  transition: 'all 0.15s',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = '#f0fdf4')}
                onMouseLeave={e => (e.currentTarget.style.background = 'var(--card-bg, #ffffff)')}
              >
                <ChevronRight size={10} /> {q}
              </button>
            ))}
          </div>
        )}

        {/* â”€â”€ Feedback UI â”€â”€ */}
        {!isUser && !msg.error && msg.id !== 'greeting' && (
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {!showCorrection && !submitted && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Was this helpful?</span>
                <button
                  onClick={() => handleThumbClick('up')}
                  style={{
                    background: feedbackState === 'up' ? '#ecfdf5' : 'transparent',
                    border: '1px solid ' + (feedbackState === 'up' ? '#10b981' : '#cbd5e1'),
                    borderRadius: 6, width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', color: feedbackState === 'up' ? '#10b981' : '#64748b', transition: 'all 0.15s',
                  }}
                  title="Yes"
                >
                  <ThumbsUp size={12} />
                </button>
                <button
                  onClick={() => handleThumbClick('down')}
                  style={{
                    background: feedbackState === 'down' ? '#fef2f2' : 'transparent',
                    border: '1px solid ' + (feedbackState === 'down' ? '#ef4444' : '#cbd5e1'),
                    borderRadius: 6, width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', color: feedbackState === 'down' ? '#ef4444' : '#64748b', transition: 'all 0.15s',
                  }}
                  title="No"
                >
                  <ThumbsDown size={12} />
                </button>
              </div>
            )}
            
            {showCorrection && !submitted && (
              <div style={{
                background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px',
                display: 'flex', flexDirection: 'column', gap: 6, animation: 'ai-slide-up 0.2s ease-out'
              }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: '#334155' }}>Help Coco learn! What should the answer be?</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    placeholder="Type correct info..."
                    value={correctionText}
                    onChange={e => setCorrectionText(e.target.value)}
                    style={{
                      flex: 1, border: '1px solid #cbd5e1', borderRadius: 4, padding: '4px 8px', fontSize: 11,
                      outline: 'none', background: '#fff'
                    }}
                    onKeyDown={e => e.key === 'Enter' && handleCorrectionSubmit()}
                  />
                  <button
                    onClick={handleCorrectionSubmit}
                    style={{
                      background: '#10b981', color: '#fff', border: 'none', borderRadius: 4, padding: '0 10px',
                      fontSize: 11, fontWeight: 600, cursor: 'pointer'
                    }}
                  >
                    Send
                  </button>
                </div>
              </div>
            )}

            {submitted && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#10b981', fontSize: 11, fontWeight: 500 }}>
                <CheckCircle2 size={12} />
                Thanks for your feedback!
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// â”€â”€â”€ Main Panel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const AIChatPanel: React.FC<AIChatPanelProps> = ({ initialMessage, onClose }) => {
  const { isChatOpen, closeChat } = useCoco();
  const [isOpen, setIsOpen] = useState(!!initialMessage || isChatOpen);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isHoveringTrigger, setIsHoveringTrigger] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const initialSent = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Show greeting on first open
  useEffect(() => {
    if (isOpen && messages.length === 0 && !initialMessage) {
      setMessages([{
        id: 'greeting',
        role: 'assistant',
        text: "Hey there! ðŸ¿ï¸ I'm Coco, your Zitr Task buddy!\n\nI can help you check on projects, tasks, team workload, follow-ups, and more. Tap a suggestion below or just ask me anything!",
        suggested_followups: SUGGESTED_QUESTIONS.slice(0, 4),
      }]);
    }
  }, [isOpen]);

  // Auto-send initialMessage
  useEffect(() => {
    if (isOpen && initialMessage && !initialSent.current) {
      initialSent.current = true;
      sendMessage(initialMessage);
    }
  }, [isOpen, initialMessage]);

  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const closePanel = useCallback(() => {
    if (closeTimerRef.current) return;
    setIsClosing(true);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setIsClosing(false);
      setIsOpen(false);
      onCloseRef.current?.();
      closeChat(); // Coco stays IDLE
    }, 250);
  }, [closeChat]);

  // Sync panel open state from CocoContext (Coco click / dismiss).
  useEffect(() => {
    if (isChatOpen) {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setIsClosing(false);
      setIsOpen(true);
      setTimeout(() => inputRef.current?.focus(), 80);
    } else if (isOpenRef.current && !isClosing) {
      // Context closed chat (e.g. mascot X) — hide panel without re-notifying context.
      setIsOpen(false);
      setIsClosing(false);
    }
  }, [isChatOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    const question = text.trim();
    if (!question || isLoading) return;

    const userMsgId = `u-${Date.now()}`;
    const loadingMsgId = `l-${Date.now()}`;

    setMessages(prev => [
      ...prev,
      { id: userMsgId, role: 'user', text: question },
      { id: loadingMsgId, role: 'assistant', text: '', loading: true },
    ]);
    setIsLoading(true);
    setInput('');

    try {
      const res = await api.post('/ai-assistant/chat/', { message: question });
      const { answer, data, suggested_followups, intent } = res.data;
      setMessages(prev => prev.map(m =>
        m.id === loadingMsgId
          ? { id: loadingMsgId, role: 'assistant', text: answer, data, suggested_followups, intent }
          : m
      ));
    } catch (err: any) {
      const errText = err?.response?.data?.error || 'Something went wrong. Please try again.';
      setMessages(prev => prev.map(m =>
        m.id === loadingMsgId
          ? { id: loadingMsgId, role: 'assistant', text: errText, error: true }
          : m
      ));
    } finally {
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleClear = () => {
    setMessages([]);
    initialSent.current = false;
  };

  // â”€â”€ Floating Trigger Button (closed state) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (!isOpen) {
    return (
      <button
        id="ai-chat-trigger"
        onClick={() => setIsOpen(true)}
        style={{ display: 'none' }}
        aria-hidden="true"
      />
    );
  }


  // â”€â”€ Full Chat Panel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  return (
    <>
      <style>{COCO_STYLES}</style>
      
      {/* Invisible backdrop for click-outside to close */}
      <div 
        onClick={closePanel}
        style={{ position: 'fixed', inset: 0, zIndex: 9997, pointerEvents: isClosing ? 'none' : 'auto' }}
      />

      <div style={{
        position: 'fixed', bottom: 20, right: 20, zIndex: 9999,
        width: isExpanded ? 540 : 420, maxWidth: 'calc(100vw - 32px)',
        height: isExpanded ? 620 : 530, maxHeight: 'calc(100vh - 40px)',
        display: 'flex', flexDirection: 'column',
        background: 'var(--app-bg, #ffffff)',
        border: '1px solid var(--border-color, #e2e8f0)',
        borderRadius: 20,
        boxShadow: '0 20px 60px rgba(0,0,0,0.15), 0 4px 20px rgba(5,150,105,0.12)',
        animation: isClosing ? 'ai-shrink-out 0.25s ease-in forwards' : 'ai-slide-up 0.25s ease-out',
        transformOrigin: 'bottom right',
        pointerEvents: isClosing ? 'none' : 'auto',
        transition: 'width 0.25s ease, height 0.25s ease',
        overflow: 'hidden',
      }}>

        {/* â”€â”€ Header â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <div style={{
          padding: '10px 14px 10px 12px',
          background: 'linear-gradient(135deg, #059669 0%, #10b981 55%, #06b6d4 100%)',
          display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0,
          paddingBottom: 14,
          position: 'relative',
          overflow: 'visible',
        }}>

          {/* Title */}
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 15, fontWeight: 800, color: '#fff' }}>Ask Coco</span>
              <span style={{
                fontSize: 9, fontWeight: 800,
                background: 'rgba(255,255,255,0.22)',
                color: '#fff', padding: '2px 6px', borderRadius: 8, letterSpacing: 0.5,
                animation: 'coco-badge-pulse 2.5s ease-in-out infinite',
              }}>BETA</span>
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.78)', marginTop: 1 }}>
              Your project buddy ðŸ¤–
            </div>
          </div>

          {/* Controls */}
          <div style={{ display: 'flex', gap: 5 }}>
            <button
              onClick={() => setIsExpanded(prev => !prev)}
              title={isExpanded ? "Standard view" : "Expand view"}
              style={{
                background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8,
                width: 28, height: 28, display: 'flex', alignItems: 'center',
                justifyContent: 'center', cursor: 'pointer', color: '#fff',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.28)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.15)')}
            >
              {isExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
            <button
              onClick={handleClear}
              title="Clear conversation"
              style={{
                background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8,
                width: 28, height: 28, display: 'flex', alignItems: 'center',
                justifyContent: 'center', cursor: 'pointer', color: '#fff',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.28)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.15)')}
            >
              <RefreshCw size={13} />
            </button>
            <button
              onClick={closePanel}
              style={{
                background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8,
                width: 28, height: 28, display: 'flex', alignItems: 'center',
                justifyContent: 'center', cursor: 'pointer', color: '#fff',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.28)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.15)')}
            >
              <Minus size={13} />
            </button>
            <button
              onClick={closePanel}
              style={{
                background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8,
                width: 28, height: 28, display: 'flex', alignItems: 'center',
                justifyContent: 'center', cursor: 'pointer', color: '#fff',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.4)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.15)')}
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {/* â”€â”€ Suggested chips â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        {messages.length <= 1 && (
          <div style={{
            padding: '10px 14px 0', display: 'flex', flexWrap: 'wrap', gap: 6, flexShrink: 0,
          }}>
            {SUGGESTED_QUESTIONS.map((q, i) => (
              <button
                key={i}
                onClick={() => sendMessage(q)}
                style={{
                  fontSize: 11, fontWeight: 500, padding: '5px 10px', borderRadius: 20,
                  background: 'var(--card-bg)', border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 4,
                  transition: 'all 0.15s',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = 'rgba(251,191,36,0.12)';
                  e.currentTarget.style.borderColor = '#f59e0b';
                  e.currentTarget.style.color = '#d97706';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'var(--card-bg)';
                  e.currentTarget.style.borderColor = 'var(--border-color)';
                  e.currentTarget.style.color = 'var(--text-primary)';
                }}
              >
                <Sparkles size={10} /> {q}
              </button>
            ))}
          </div>
        )}

        {/* â”€â”€ Messages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <div
          className="coco-hide-scrollbar"
          style={{
            flex: 1, overflowY: 'auto', padding: '14px 14px 0',
          }}
        >
          {messages.map(msg => (
            <MessageBubble 
              key={msg.id} 
              msg={msg} 
              onFollowup={sendMessage} 
              onFeedback={(id, type, correction) => {
                // Here we would normally fire an API call to log the feedback
                // api.post('/ai-assistant/feedback/', { msgId: id, type, correction });
                console.log('Feedback submitted:', { id, type, correction });
              }}
            />
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* â”€â”€ Input â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <form
          onSubmit={handleSubmit}
          style={{
            padding: '10px 14px 14px', flexShrink: 0,
            borderTop: '1px solid var(--border-color)',
            display: 'flex', gap: 8, alignItems: 'center',
            background: 'var(--card-bg)',
          }}
        >
          <input
            ref={inputRef}
            id="ai-chat-input"
            type="text"
            placeholder="Ask Coco anything about your projects..."
            value={input}
            onChange={e => setInput(e.target.value)}
            disabled={isLoading}
            style={{
              flex: 1, border: '1px solid var(--border-color)', borderRadius: 24,
              padding: '9px 14px', fontSize: 13, outline: 'none',
              background: 'var(--app-bg)', color: 'var(--text-primary)',
              transition: 'border-color 0.15s',
            }}
            onFocus={e => (e.currentTarget.style.borderColor = '#f59e0b')}
            onBlur={e => (e.currentTarget.style.borderColor = 'var(--border-color)')}
          />
          <button
            id="ai-chat-send"
            type="submit"
            disabled={!input.trim() || isLoading}
            title="Send"
            style={{
              width: 36, height: 36, borderRadius: '50%', border: 'none', flexShrink: 0,
              background: !input.trim() || isLoading
                ? 'var(--border-color)'
                : 'linear-gradient(135deg, #fbbf24, #f59e0b)',
              color: '#fff', cursor: !input.trim() || isLoading ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'all 0.15s',
              boxShadow: !input.trim() || isLoading ? 'none' : '0 2px 8px rgba(251,191,36,0.4)',
            }}
          >
            {isLoading
              ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
              : <Send size={15} />
            }
          </button>
        </form>
      </div>
    </>
  );
};

export default AIChatPanel;
