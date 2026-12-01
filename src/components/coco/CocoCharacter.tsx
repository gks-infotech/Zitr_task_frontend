import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { COCO_STATES, CocoState, POSES, getFrameUrl, AnchorPos } from './cocoAnimations';
import { CocoSpeechBubble } from './CocoSpeechBubble';

interface CocoCharacterProps {
  state: CocoState;
  anchor: AnchorPos;
  /** Resolved idle/chat screen position (parked across routes). */
  idlePos: AnchorPos;
  onOpenChat: () => void;
  onClose: () => void;
  greetingText?: string;
  isWavingPeriodically?: boolean;
}

export const CocoCharacter: React.FC<CocoCharacterProps> = ({
  state,
  anchor,
  idlePos,
  onOpenChat,
  onClose,
  greetingText = "👋 Hi, I'm Coco! Ask me anything!",
  isWavingPeriodically = false,
}) => {
  const [frameIndex, setFrameIndex] = useState<number>(0);

  // Play frame sequence loop during active motion states
  useEffect(() => {
    if (
      state === COCO_STATES.GETTING_UP ||
      state === COCO_STATES.WALKING_IN ||
      state === COCO_STATES.WALKING_BACK
    ) {
      const interval = setInterval(() => {
        setFrameIndex((prev) => (prev + 1) % 24);
      }, 75);

      return () => clearInterval(interval);
    }
  }, [state]);

  if (state === COCO_STATES.HIDDEN) {
    return null;
  }

  // Anchor and Target coordinates matching Image 2 exact position
  const startX = anchor.x + 15;
  const startY = anchor.y + 10;

  const lookX = anchor.x + 25;
  const lookY = anchor.y + 10;

  // Idle/chat target comes from context (live Ask-AI coords or frozen parkedPos).
  const targetX = idlePos.x;
  const targetY = idlePos.y;

  let currentX = startX;
  let currentY = startY;
  let scale = 0.72;
  let rotation = 0;
  let opacity = 1;
  let imageSrc: string = POSES.POSE_01;

  switch (state) {
    case COCO_STATES.HAND_ON_BUTTON:
      currentX = startX;
      currentY = startY;
      scale = 0.72;
      opacity = 0.9;
      imageSrc = POSES.POSE_01;
      break;

    case COCO_STATES.GETTING_UP:
      currentX = startX - 8;
      currentY = startY - 8;
      scale = 0.78;
      rotation = -2;
      imageSrc = getFrameUrl(frameIndex);
      break;

    case COCO_STATES.LOOKING:
      currentX = lookX;
      currentY = lookY;
      scale = 0.82;
      rotation = -2;
      imageSrc = POSES.POSE_02;
      break;

    case COCO_STATES.WALKING_IN:
      currentX = targetX;
      currentY = targetY;
      scale = 0.75;
      rotation = 0;
      imageSrc = getFrameUrl(frameIndex);
      break;

    case COCO_STATES.TURNING:
      currentX = targetX;
      currentY = targetY;
      scale = 0.75;
      rotation = 0;
      imageSrc = POSES.POSE_03;
      break;

    case COCO_STATES.IDLE:
    case COCO_STATES.CHAT_OPEN:
      currentX = targetX;
      currentY = targetY;
      scale = 0.75; // Reduced size as requested
      rotation = 0; // Upright posture
      imageSrc = getFrameUrl(0);
      break;

    case COCO_STATES.WALKING_BACK:
      currentX = lookX;
      currentY = lookY;
      scale = 0.82;
      rotation = -1;
      imageSrc = getFrameUrl(frameIndex);
      break;

    case COCO_STATES.ENTERING_ASSISTANT:
      currentX = startX;
      currentY = startY;
      scale = 0.15;
      opacity = 0;
      imageSrc = POSES.POSE_04;
      break;

    default:
      currentX = targetX;
      currentY = targetY;
      scale = 0.75;
      imageSrc = POSES.POSE_04;
      break;
  }

  const isInteractive =
    state === COCO_STATES.IDLE ||
    state === COCO_STATES.CHAT_OPEN ||
    state === COCO_STATES.TURNING ||
    state === COCO_STATES.LOOKING;

  const isWaving = isWavingPeriodically;

  return (
    <div
      style={{
        position: 'fixed', // Fixed screen lock as requested
        top: 0,
        left: 0,
        transform: `translate3d(${currentX}px, ${currentY}px, 0) scale(${scale}) rotate(${rotation}deg)`,
        transformOrigin: 'bottom center',
        transition:
          state === COCO_STATES.WALKING_IN || state === COCO_STATES.WALKING_BACK
            ? 'transform 0.8s cubic-bezier(0.34, 1.25, 0.64, 1), opacity 0.4s ease'
            : state === COCO_STATES.ENTERING_ASSISTANT
              ? 'transform 0.5s cubic-bezier(0.55, 0, 0.75, 0.2), opacity 0.5s ease-in'
              : 'transform 0.35s ease, opacity 0.35s ease',
        width: 110,
        height: 130,
        opacity,
        zIndex: 9990,
        pointerEvents: isInteractive ? 'auto' : 'none',
        cursor: isInteractive ? 'pointer' : 'default',
      }}
      onClick={() => {
        if (isInteractive) onOpenChat();
      }}
      onKeyDown={(e) => {
        if (isInteractive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onOpenChat();
        }
      }}
      role="button"
      tabIndex={isInteractive ? 0 : -1}
      aria-label="Open Coco chat"
    >
      {(state === COCO_STATES.IDLE || state === COCO_STATES.TURNING) && (
        <CocoSpeechBubble message={greetingText} onClick={onOpenChat} />
      )}

      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        {isInteractive && (
          <button
            type="button"
            aria-label="Close Coco assistant"
            title="Close"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            onKeyDown={(e) => e.stopPropagation()}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#ef4444'; e.currentTarget.style.color = '#fff'; e.currentTarget.style.transform = 'scale(1.1)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = '#475569'; e.currentTarget.style.transform = 'scale(1)'; }}
            style={{
              position: 'absolute',
              top: 12,
              right: 2,
              zIndex: 3,
              width: 26,
              height: 26,
              padding: 0,
              borderRadius: '50%',
              border: '1px solid #e2e8f0',
              background: '#fff',
              color: '#475569',
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.18)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              pointerEvents: 'auto',
              transition: 'background 0.15s, color 0.15s, transform 0.15s',
              animation: 'cocoBubblePop 0.3s ease-out',
            }}
          >
            <X size={15} strokeWidth={2.75} />
          </button>
        )}
        {(state === COCO_STATES.IDLE || state === COCO_STATES.CHAT_OPEN || state === COCO_STATES.TURNING) && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: '90px',
              height: '90px',
              backgroundColor: 'white',
              borderRadius: '50%',
              boxShadow: '0 0 20px 8px rgba(255, 255, 255, 0.9), 0 0 40px 15px rgba(255, 255, 255, 0.6)',
              zIndex: 0,
            }}
          />
        )}
        <img
          src={imageSrc}
          alt="Coco AI Assistant mascot"
          style={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            filter:
              'drop-shadow(0 10px 16px rgba(16, 185, 129, 0.26)) drop-shadow(0 4px 6px rgba(0, 0, 0, 0.12))',
            animation: isWaving
              ? 'cocoWave 1.2s ease-in-out infinite'
              : 'none',
          }}
        />
      </div>
    </div>
  );
};
