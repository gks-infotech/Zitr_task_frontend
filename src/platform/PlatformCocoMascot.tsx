import React, { useEffect, useMemo, useRef, useState } from 'react';
import loginMascot from '../assets/platform_login_mascot.png';
import cocoIdle from '../assets/coco_idle.png';
import cocoTablet from '../assets/coco_tablet.png';

/**
 * How often Coco starts a new action on Platform Admin login.
 * Default: 30 seconds. Use 120_000 for a calmer 2-minute cycle.
 */
export const COCO_ACTION_INTERVAL_MS = 30_000;

/** How long each action animation runs before returning to the settled hold pose. */
export const COCO_ACTION_DURATION_MS = 2_200;

/** Delay before the first action so the entrance animation can finish. */
const COCO_FIRST_ACTION_DELAY_MS = 6_000;

type CocoActionId =
  | 'idle'
  | 'wave'
  | 'nod'
  | 'stretch'
  | 'bounce'
  | 'sway'
  | 'peek-left'
  | 'peek-right'
  | 'celebrate'
  | 'think'
  | 'bow'
  | 'hop'
  | 'lean-in'
  | 'proud'
  | 'shake'
  | 'float'
  | 'stretch-side'
  | 'check-notes'
  | 'tool-ready'
  | 'wiggle';

type CocoAction = {
  id: CocoActionId;
  label: string;
  /** Optional still swap for actions that have a matching rendered asset. */
  src?: string;
};

const BASE_SRC = loginMascot;

/** 18 distinct idle/action poses. Most use CSS motion on the welcome still;
 *  a few swap to available alternate Coco PNGs (tablet / tool) when present. */
const COCO_ACTIONS: CocoAction[] = [
  { id: 'wave', label: 'Waving hello' },
  { id: 'nod', label: 'Nodding' },
  { id: 'stretch', label: 'Stretching' },
  { id: 'bounce', label: 'Bouncing' },
  { id: 'sway', label: 'Swaying' },
  { id: 'peek-left', label: 'Peeking left' },
  { id: 'peek-right', label: 'Peeking right' },
  { id: 'celebrate', label: 'Celebrating' },
  { id: 'think', label: 'Thinking' },
  { id: 'bow', label: 'Bowing' },
  { id: 'hop', label: 'Hopping' },
  { id: 'lean-in', label: 'Leaning in' },
  { id: 'proud', label: 'Standing proud' },
  { id: 'shake', label: 'Excited shake' },
  { id: 'float', label: 'Soft float' },
  { id: 'stretch-side', label: 'Side stretch' },
  { id: 'check-notes', label: 'Checking notes', src: cocoTablet },
  { id: 'tool-ready', label: 'Tool ready', src: cocoIdle },
  { id: 'wiggle', label: 'Friendly wiggle' },
];

function shuffleActions(list: CocoAction[]): CocoAction[] {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const PlatformCocoMascot: React.FC = () => {
  const [action, setAction] = useState<CocoActionId>('idle');
  const [src, setSrc] = useState(BASE_SRC);
  const [playNonce, setPlayNonce] = useState(0);
  const [entered, setEntered] = useState(false);
  const queueRef = useRef<CocoAction[]>([]);
  const indexRef = useRef(0);

  const actionMeta = useMemo(
    () => COCO_ACTIONS.find((item) => item.id === action) || null,
    [action],
  );

  useEffect(() => {
    const enterTimer = window.setTimeout(() => setEntered(true), 50);
    return () => window.clearTimeout(enterTimer);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;

    queueRef.current = shuffleActions(COCO_ACTIONS);
    indexRef.current = 0;

    let startTimer = 0;
    let intervalId = 0;
    let settleTimer = 0;

    const settle = () => {
      setAction('idle');
      setSrc(BASE_SRC);
    };

    const playNext = () => {
      window.clearTimeout(settleTimer);
      if (indexRef.current >= queueRef.current.length) {
        queueRef.current = shuffleActions(COCO_ACTIONS);
        indexRef.current = 0;
      }
      const next = queueRef.current[indexRef.current];
      indexRef.current += 1;
      setSrc(next.src || BASE_SRC);
      setAction(next.id);
      setPlayNonce((value) => value + 1);
      settleTimer = window.setTimeout(settle, COCO_ACTION_DURATION_MS);
    };

    startTimer = window.setTimeout(() => {
      playNext();
      intervalId = window.setInterval(playNext, COCO_ACTION_INTERVAL_MS);
    }, COCO_FIRST_ACTION_DELAY_MS);

    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(intervalId);
      window.clearTimeout(settleTimer);
    };
  }, []);

  const motionClass =
    action === 'idle'
      ? 'pa-coco-action--idle'
      : `pa-coco-action--${action}`;

  return (
    <div
      className={`pa-login-mascot-stage${entered ? ' is-entered' : ''}`}
      aria-hidden="true"
    >
      <img
        key={playNonce}
        className={`pa-login-mascot pa-coco-mascot ${motionClass}`}
        src={src}
        alt=""
        draggable={false}
        data-coco-action={action}
        data-coco-label={actionMeta?.label || 'Idle'}
      />
      <span className="pa-coco-sr-only">
        Coco idle actions cycle about every {Math.round(COCO_ACTION_INTERVAL_MS / 1000)} seconds.
      </span>
    </div>
  );
};

export default PlatformCocoMascot;
