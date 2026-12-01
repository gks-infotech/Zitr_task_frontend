import React, { useCallback } from 'react';
import { COCO_STATES } from './cocoAnimations';
import { CocoCharacter } from './CocoCharacter';
import { useCoco } from '../../contexts/CocoContext';

/**
 * Global floating Coco mascot — mounted once in AppLayout.
 * Visibility and park position live in CocoContext so route changes never hide Coco.
 */
export const CocoAssistant: React.FC = () => {
  const {
    state,
    anchor,
    isWavingPeriodically,
    resolveIdlePos,
    openChat,
    dismissCoco,
  } = useCoco();

  const handleOpenChatClick = useCallback(() => {
    if (
      state === COCO_STATES.IDLE ||
      state === COCO_STATES.TURNING ||
      state === COCO_STATES.LOOKING ||
      state === COCO_STATES.CHAT_OPEN
    ) {
      openChat();
    }
  }, [state, openChat]);

  if (state === COCO_STATES.HIDDEN) {
    return null;
  }

  const idlePos = resolveIdlePos();

  return (
    // Above chat backdrop (9997), below chat panel (9999).
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9998 }}>
      <CocoCharacter
        state={state}
        anchor={anchor}
        idlePos={idlePos}
        onOpenChat={handleOpenChatClick}
        onClose={dismissCoco}
        isWavingPeriodically={isWavingPeriodically}
      />
    </div>
  );
};
