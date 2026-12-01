export const COCO_STATES = {
  HIDDEN: 'hidden',
  HAND_ON_BUTTON: 'hand_on_button',
  GETTING_UP: 'getting_up',
  LOOKING: 'looking',
  WALKING_IN: 'walking_in',
  TURNING: 'turning',
  IDLE: 'idle',
  CHAT_OPEN: 'chat_open',
  WALKING_OUT: 'walking_out',
  WALKING_BACK: 'walking_back',
  ENTERING_ASSISTANT: 'entering_assistant',
} as const;

export type CocoState = typeof COCO_STATES[keyof typeof COCO_STATES];

export const TOTAL_FRAMES = 24;

export const getFrameUrl = (index: number): string => {
  const paddedIndex = String(index % TOTAL_FRAMES).padStart(3, '0');
  return `/assets/coco/frames/frame-${paddedIndex}.png`;
};

export const POSES = {
  POSE_01: '/assets/coco/poses/coco-pose-01.png',
  POSE_02: '/assets/coco/poses/coco-pose-02.png',
  POSE_03: '/assets/coco/poses/coco-pose-03.png',
  POSE_04: '/assets/coco/poses/coco-pose-04.png',
  REFERENCE: '/assets/coco/coco-reference.png',
} as const;

export interface AnchorPos {
  x: number;
  y: number;
}

export const calculateAnchorPosition = (triggerId: string = 'ask-ai-anything-btn'): AnchorPos => {
  const triggerEl = document.getElementById(triggerId) || document.querySelector('.ai-chat-trigger-btn');
  if (triggerEl) {
    const rect = triggerEl.getBoundingClientRect();
    return {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
  }
  return {
    x: window.innerWidth - 160,
    y: 350,
  };
};
