import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  COCO_STATES,
  CocoState,
  calculateAnchorPosition,
  AnchorPos,
} from '../components/coco/cocoAnimations';

export type ParkedPos = { x: number; y: number };

export function hasAskAiTrigger(): boolean {
  return !!(
    document.getElementById('ask-ai-anything-btn') ||
    document.getElementById('ai-assistant-widget')
  );
}

/** Idle screen coords when Ask AI is present (employee = above button). */
export function computeCocoIdleTarget(preferWidgetTop: boolean): ParkedPos {
  const btn = document.getElementById('ask-ai-anything-btn');
  const widget =
    document.getElementById('ai-assistant-widget') ||
    (btn?.closest('.card') as HTMLElement | null | undefined);

  if (preferWidgetTop) {
    if (btn) {
      const br = btn.getBoundingClientRect();
      return {
        x: Math.min(window.innerWidth - 145, br.left + br.width / 2 - 55),
        y: Math.max(72, br.top - 118),
      };
    }
    if (widget) {
      const r = widget.getBoundingClientRect();
      return {
        x: Math.min(window.innerWidth - 145, r.right - 120),
        y: Math.max(72, r.bottom - 150),
      };
    }
  } else if (btn) {
    const rect = btn.getBoundingClientRect();
    const anchorX = rect.left + rect.width * 0.5;
    const anchorY = rect.top + rect.height * 0.5;
    return {
      x: Math.min(window.innerWidth - 145, anchorX + 25),
      y: anchorY + 45,
    };
  }

  return {
    x: window.innerWidth - 145,
    y: Math.max(72, window.innerHeight - 220),
  };
}

export function fallbackParkedPos(): ParkedPos {
  return {
    x: window.innerWidth - 145,
    y: Math.max(72, window.innerHeight - 220),
  };
}

interface CocoContextValue {
  state: CocoState;
  isChatOpen: boolean;
  parkedPos: ParkedPos | null;
  anchor: AnchorPos;
  preferWidgetTop: boolean;
  isWavingPeriodically: boolean;
  /** Resolved idle/chat screen position (parked when trigger is gone). */
  resolveIdlePos: () => ParkedPos;
  updateAnchor: () => void;
  setParkedPos: (pos: ParkedPos | null) => void;
  summonCoco: () => void;
  dismissCoco: () => void;
  openChat: () => void;
  closeChat: () => void;
}

const CocoContext = createContext<CocoContextValue | null>(null);

interface CocoProviderProps {
  children: React.ReactNode;
  /** Employee: lock idle Coco above the Ask AI button when the widget is present. */
  preferWidgetTop?: boolean;
}

export const CocoProvider: React.FC<CocoProviderProps> = ({
  children,
  preferWidgetTop = false,
}) => {
  const [state, setState] = useState<CocoState>(COCO_STATES.HIDDEN);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [parkedPos, setParkedPos] = useState<ParkedPos | null>(null);
  const [anchor, setAnchor] = useState<AnchorPos>({
    x: window.innerWidth - 180,
    y: 350,
  });
  const [isWavingPeriodically, setIsWavingPeriodically] = useState(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const updateAnchor = useCallback(() => {
    setAnchor(calculateAnchorPosition('ask-ai-anything-btn'));
  }, []);

  const resolveIdlePos = useCallback((): ParkedPos => {
    if (hasAskAiTrigger()) {
      return computeCocoIdleTarget(preferWidgetTop);
    }
    return parkedPos ?? fallbackParkedPos();
  }, [preferWidgetTop, parkedPos]);

  useEffect(() => {
    updateAnchor();
    window.addEventListener('resize', updateAnchor);
    return () => {
      window.removeEventListener('resize', updateAnchor);
      clearAllTimers();
    };
  }, [updateAnchor, clearAllTimers]);

  // Periodic wave while idle
  useEffect(() => {
    if (state !== COCO_STATES.IDLE) return undefined;
    const interval = setInterval(() => {
      setIsWavingPeriodically(true);
      setTimeout(() => setIsWavingPeriodically(false), 2400);
    }, 15000);
    return () => clearInterval(interval);
  }, [state]);

  // Capture parked coords whenever Ask AI is on screen and Coco is settled.
  useEffect(() => {
    if (
      state !== COCO_STATES.IDLE &&
      state !== COCO_STATES.CHAT_OPEN &&
      state !== COCO_STATES.TURNING
    ) {
      return;
    }
    if (!hasAskAiTrigger()) return;
    const next = computeCocoIdleTarget(preferWidgetTop);
    setParkedPos((prev) =>
      prev && prev.x === next.x && prev.y === next.y ? prev : next
    );
  }, [state, preferWidgetTop, anchor]);

  const openChat = useCallback(() => {
    setState(COCO_STATES.CHAT_OPEN);
    setIsChatOpen(true);
  }, []);

  const closeChat = useCallback(() => {
    setIsChatOpen(false);
    setState((prev) => (prev === COCO_STATES.CHAT_OPEN ? COCO_STATES.IDLE : prev));
  }, []);

  const summonCoco = useCallback(() => {
    const current = stateRef.current;
    if (
      current !== COCO_STATES.HIDDEN &&
      current !== COCO_STATES.ENTERING_ASSISTANT &&
      current !== COCO_STATES.WALKING_BACK
    ) {
      return;
    }
    clearAllTimers();
    updateAnchor();
    // Seed park from current trigger if present
    if (hasAskAiTrigger()) {
      setParkedPos(computeCocoIdleTarget(preferWidgetTop));
    }

    setState(COCO_STATES.HAND_ON_BUTTON);

    const t1 = setTimeout(() => setState(COCO_STATES.GETTING_UP), 350);
    const t2 = setTimeout(() => setState(COCO_STATES.LOOKING), 800);
    const t3 = setTimeout(() => setState(COCO_STATES.WALKING_IN), 1400);
    const t4 = setTimeout(() => setState(COCO_STATES.TURNING), 2200);
    const t5 = setTimeout(() => setState(COCO_STATES.IDLE), 2800);
    timersRef.current.push(t1, t2, t3, t4, t5);
  }, [clearAllTimers, updateAnchor, preferWidgetTop]);

  const dismissCoco = useCallback(() => {
    clearAllTimers();
    setIsChatOpen(false);
    setState(COCO_STATES.WALKING_BACK);

    const t1 = setTimeout(() => setState(COCO_STATES.ENTERING_ASSISTANT), 800);
    const t2 = setTimeout(() => {
      setState(COCO_STATES.HIDDEN);
      setParkedPos(null);
    }, 1400);
    timersRef.current.push(t1, t2);
  }, [clearAllTimers]);

  // Bridge legacy CustomEvents from dashboard cards / managers.
  useEffect(() => {
    const onTrigger = (e: Event) => {
      e.preventDefault();
      summonCoco();
    };
    const onReturn = () => {
      if (stateRef.current !== COCO_STATES.HIDDEN) dismissCoco();
    };
    window.addEventListener('coco:trigger-entry', onTrigger);
    window.addEventListener('coco:trigger-return', onReturn);
    return () => {
      window.removeEventListener('coco:trigger-entry', onTrigger);
      window.removeEventListener('coco:trigger-return', onReturn);
    };
  }, [summonCoco, dismissCoco]);

  const value = useMemo<CocoContextValue>(
    () => ({
      state,
      isChatOpen,
      parkedPos,
      anchor,
      preferWidgetTop,
      isWavingPeriodically,
      resolveIdlePos,
      updateAnchor,
      setParkedPos,
      summonCoco,
      dismissCoco,
      openChat,
      closeChat,
    }),
    [
      state,
      isChatOpen,
      parkedPos,
      anchor,
      preferWidgetTop,
      isWavingPeriodically,
      resolveIdlePos,
      updateAnchor,
      summonCoco,
      dismissCoco,
      openChat,
      closeChat,
    ]
  );

  return <CocoContext.Provider value={value}>{children}</CocoContext.Provider>;
};

export function useCoco(): CocoContextValue {
  const ctx = useContext(CocoContext);
  if (!ctx) throw new Error('useCoco must be used within CocoProvider');
  return ctx;
}
