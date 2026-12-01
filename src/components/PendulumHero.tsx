import React, { useEffect, useRef } from 'react';
import './PendulumHero.css';

/** Exact heading → locator letter mapping (7 beats) */
const HEADING_BEATS = [
  {
    heading: 'Task',
    letter: 'T',
    blurb: 'The work item to execute — what needs to get done.',
  },
  {
    heading: 'Responsible',
    letter: 'R',
    blurb: 'Where work flows into process',
  },
  {
    heading: 'Action',
    letter: 'A',
    blurb: 'Where work flows into process',
  },
  {
    heading: 'Timeline',
    letter: 'T',
    blurb: 'Where work flows into process',
  },
  {
    heading: 'Reporting To',
    letter: 'R',
    blurb: 'Where work flows into process',
  },
  {
    heading: 'Supported By',
    letter: 'S',
    blurb: 'Where work flows into process',
  },
  {
    heading: 'Priority',
    letter: 'P',
    blurb: 'Urgency of the work — Critical, High, Medium, or Low.',
  },
] as const;

/** Sample F — soft cloud + pale aqua (both near-white on green) */
const COLOR_A = '#F8FAFC';
const COLOR_B = '#ECFEFF';

/** Full pendulum period (left → right → left), ms */
const SWING_MS = 5200;
/** Peak rotation from vertical (CSS degrees) */
const MAX_ANGLE = 47;

type Props = {
  className?: string;
  compact?: boolean;
  statusText?: string;
};

function beatColor(index: number) {
  return index % 2 === 0 ? COLOR_A : COLOR_B;
}

function applyClip(el: HTMLElement | null, clip: string) {
  if (!el) return;
  el.style.clipPath = clip;
  el.style.setProperty('-webkit-clip-path', clip);
}

/**
 * Where the CSS-rotated cord crosses a box (top & bottom edges),
 * as % of that box’s width. Matches the visible string exactly.
 *
 * CSS rotate(+θ) is clockwise from hanging down:
 * direction = (−sinθ, cosθ) in screen space (+y down).
 */
function cordEdgePercents(
  pivotX: number,
  pivotY: number,
  angleDeg: number,
  box: DOMRect,
): { xTop: number; xBot: number } {
  const rad = (angleDeg * Math.PI) / 180;
  const dirX = -Math.sin(rad);
  const dirY = Math.cos(rad);
  const safeDy = Math.abs(dirY) < 1e-4 ? (dirY < 0 ? -1e-4 : 1e-4) : dirY;

  const tTop = (box.top - pivotY) / safeDy;
  const tBot = (box.bottom - pivotY) / safeDy;
  const xTopPx = pivotX + tTop * dirX;
  const xBotPx = pivotX + tBot * dirX;
  const w = Math.max(1, box.width);

  return {
    xTop: ((xTopPx - box.left) / w) * 100,
    xBot: ((xBotPx - box.left) / w) * 100,
  };
}

function clipLeftOfEdge(xTop: number, xBot: number): string {
  return `polygon(0% 0%, ${xTop.toFixed(2)}% 0%, ${xBot.toFixed(2)}% 100%, 0% 100%)`;
}

function clipRightOfEdge(xTop: number, xBot: number): string {
  return `polygon(${xTop.toFixed(2)}% 0%, 100% 0%, 100% 100%, ${xBot.toFixed(2)}% 100%)`;
}

/**
 * Pendulum at ±MAX_ANGLE. Text wipe edge = real cord line through the glyphs.
 */
export const PendulumHero: React.FC<Props> = ({
  className = '',
  compact = false,
  statusText,
}) => {
  const startRef = useRef(performance.now());
  const rootRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const subStackRef = useRef<HTMLDivElement>(null);
  const armRef = useRef<HTMLDivElement>(null);
  const nextHeadRef = useRef<HTMLHeadingElement>(null);
  const prevHeadRef = useRef<HTMLHeadingElement>(null);
  const nextSubRef = useRef<HTMLParagraphElement>(null);
  const prevSubRef = useRef<HTMLParagraphElement>(null);
  const bobLetterRef = useRef<HTMLSpanElement>(null);

  const lastExtremeRef = useRef(-1);
  const indexRef = useRef(0);
  const swingingRightRef = useRef(true);
  const wipingRef = useRef(false);
  const statusRef = useRef(statusText);
  statusRef.current = statusText;

  const setLayer = (
    head: HTMLHeadingElement | null,
    sub: HTMLParagraphElement | null,
    index: number,
  ) => {
    const beat = HEADING_BEATS[index];
    const color = beatColor(index);
    if (head) {
      head.textContent = beat.heading;
      head.style.color = color;
    }
    if (sub && !statusRef.current) {
      sub.textContent = beat.blurb;
    }
  };

  const paintFrame = (angleDeg: number) => {
    if (armRef.current) {
      armRef.current.style.transform = `rotate(${angleDeg}deg)`;
    }

    const root = rootRef.current;
    const stack = stackRef.current;
    if (!root || !stack) return;

    const rootBox = root.getBoundingClientRect();
    // Pivot matches .pendulum-hero__arm { top: -2%; left: 50%; transform-origin: 50% 0 }
    const pivotX = rootBox.left + rootBox.width / 2;
    const pivotY = rootBox.top - rootBox.height * 0.02;

    const hidePrev = 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)';

    if (!wipingRef.current) {
      applyClip(nextHeadRef.current, 'none');
      applyClip(prevHeadRef.current, hidePrev);
      applyClip(nextSubRef.current, 'none');
      applyClip(prevSubRef.current, hidePrev);
      return;
    }

    const headBox = stack.getBoundingClientRect();
    const headEdge = cordEdgePercents(pivotX, pivotY, angleDeg, headBox);
    const swingingRight = swingingRightRef.current;

    // Side the cord has already swept = next heading
    const nextHeadClip = swingingRight
      ? clipLeftOfEdge(headEdge.xTop, headEdge.xBot)
      : clipRightOfEdge(headEdge.xTop, headEdge.xBot);
    const prevHeadClip = swingingRight
      ? clipRightOfEdge(headEdge.xTop, headEdge.xBot)
      : clipLeftOfEdge(headEdge.xTop, headEdge.xBot);

    applyClip(nextHeadRef.current, nextHeadClip);
    applyClip(prevHeadRef.current, prevHeadClip);

    if (!statusRef.current && subStackRef.current) {
      const subBox = subStackRef.current.getBoundingClientRect();
      const subEdge = cordEdgePercents(pivotX, pivotY, angleDeg, subBox);
      const nextSubClip = swingingRight
        ? clipLeftOfEdge(subEdge.xTop, subEdge.xBot)
        : clipRightOfEdge(subEdge.xTop, subEdge.xBot);
      const prevSubClip = swingingRight
        ? clipRightOfEdge(subEdge.xTop, subEdge.xBot)
        : clipLeftOfEdge(subEdge.xTop, subEdge.xBot);
      applyClip(nextSubRef.current, nextSubClip);
      applyClip(prevSubRef.current, prevSubClip);
    }
  };

  useEffect(() => {
    setLayer(nextHeadRef.current, nextSubRef.current, 0);
    setLayer(prevHeadRef.current, prevSubRef.current, 0);
    applyClip(nextHeadRef.current, 'none');
    applyClip(nextSubRef.current, 'none');
    applyClip(prevHeadRef.current, 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)');
    applyClip(prevSubRef.current, 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)');
    if (bobLetterRef.current) {
      bobLetterRef.current.textContent = HEADING_BEATS[0].letter;
      bobLetterRef.current.style.color = beatColor(0);
    }

    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const cycle = (elapsed % SWING_MS) / SWING_MS;
      // Exact ±MAX_ANGLE peak each half-swing
      const angle = Math.sin(cycle * Math.PI * 2) * MAX_ANGLE;

      const extreme = Math.floor(cycle * 4);
      if (extreme !== lastExtremeRef.current) {
        lastExtremeRef.current = extreme;
        if (extreme % 2 === 1) {
          const prev = indexRef.current;
          const next = (prev + 1) % HEADING_BEATS.length;
          indexRef.current = next;
          wipingRef.current = true;
          // +MAX_ANGLE = visual left → next swing goes right
          swingingRightRef.current = extreme % 4 === 1;

          setLayer(prevHeadRef.current, prevSubRef.current, prev);
          setLayer(nextHeadRef.current, nextSubRef.current, next);
          if (bobLetterRef.current) {
            bobLetterRef.current.textContent = HEADING_BEATS[next].letter;
            bobLetterRef.current.style.color = beatColor(next);
          }
        }
      }

      paintFrame(angle);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      ref={rootRef}
      className={`pendulum-hero ${compact ? 'pendulum-hero--compact' : ''} ${className}`.trim()}
      aria-hidden={compact ? true : undefined}
    >
      <div className="pendulum-hero__shade" />

      <div className="pendulum-hero__content">
        <p className="pendulum-hero__eyebrow">Zitr Task</p>

        <div ref={stackRef} className="pendulum-hero__headline-stack">
          <h2
            ref={prevHeadRef}
            className="pendulum-hero__headline pendulum-hero__headline--layer"
            aria-hidden
          />
          <h2
            ref={nextHeadRef}
            className="pendulum-hero__headline pendulum-hero__headline--layer"
          />
        </div>

        <div ref={subStackRef} className="pendulum-hero__sub-stack">
          {statusText ? (
            <p className="pendulum-hero__status">{statusText}</p>
          ) : (
            <>
              <p
                ref={prevSubRef}
                className="pendulum-hero__sub pendulum-hero__sub--layer"
                aria-hidden
              />
              <p ref={nextSubRef} className="pendulum-hero__sub pendulum-hero__sub--layer" />
            </>
          )}
        </div>
      </div>

      <div className="pendulum-hero__stage" aria-hidden>
        <div ref={armRef} className="pendulum-hero__arm">
          <div className="pendulum-hero__cord" />
          <div className="pendulum-hero__tile">
            <div className="pendulum-hero__tile-shine" />
            <span ref={bobLetterRef} className="pendulum-hero__bob-letter" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default PendulumHero;
