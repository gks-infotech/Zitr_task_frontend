import React, { useEffect, useMemo, useState } from 'react';
// @ts-ignore
import { getSkyColors, getSunState, currentHourFraction } from './skyEngine.js';

/**
 * SkyBanner
 * A real-time day/night navbar banner: sun position and sky color
 * both derive from the visitor's system clock (new Date()).
 *
 * Layer order (this is what makes the sun "hide" behind the hills —
 * no z-index or opacity trick needed, just SVG paint order):
 *   1. Sky gradient  (background, painted first)
 *   2. Sun + glow    (middle,     painted second)
 *   3. Hills/trees/birds (foreground, painted last -> occludes the sun)
 *
 * Update strategy: recompute state every 30s (real sun motion is slow,
 * no need for 60fps). CSS `transition` on transform/background makes
 * each 30s step animate smoothly instead of jumping.
 */
export default function SkyBanner({
  sunriseHour = 6,
  sunsetHour = 18,
  updateIntervalMs = 30_000,
  className = '',
}) {
  const [hourFraction, setHourFraction] = useState(() => currentHourFraction());

  useEffect(() => {
    const id = setInterval(() => setHourFraction(currentHourFraction()), updateIntervalMs);
    return () => clearInterval(id);
  }, [updateIntervalMs]);

  const sky = useMemo(() => getSkyColors(hourFraction), [hourFraction]);
  const sun = useMemo(
    () => getSunState(hourFraction, sunriseHour, sunsetHour),
    [hourFraction, sunriseHour, sunsetHour]
  );

  return (
    <div className={`sky-banner ${className}`}>
      <svg
        viewBox="0 0 2150 480"
        preserveAspectRatio="xMidYMax slice"
        className="sky-banner__svg"
      >
        <defs>
          <radialGradient id="sb-glow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#ffe6a8" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#fff1cf" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="sb-backHill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cfe0d3" />
            <stop offset="100%" stopColor="#bcd6c2" />
          </linearGradient>
          <linearGradient id="sb-frontHill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3f9a70" />
            <stop offset="100%" stopColor="#0f5c40" />
          </linearGradient>
          <linearGradient id="sb-foliage" x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor="#7ed09a" />
            <stop offset="55%" stopColor="#3fa568" />
            <stop offset="100%" stopColor="#186b41" />
          </linearGradient>
        </defs>

        {/* ---------- LAYER 1: SKY (background) ---------- */}
        <rect
          width="2150"
          height="480"
          fill={sky.top}
          style={{ transition: 'fill 30s ease' }}
        />
        <rect
          width="2150"
          height="480"
          fill={sky.bottom}
          opacity="0.55"
          style={{ transition: 'fill 30s ease' }}
        />

        {/* ---------- LAYER 2: SUN (middle) ---------- */}
        <g
          transform={`translate(${sun.x} ${sun.y})`}
          style={{
            opacity: sun.opacity,
            transition: `transform ${updateIntervalMs}ms linear, opacity 2s ease`,
          }}
        >
          <ellipse className="sb-pulse" cx="0" cy="0" rx="650" ry="420" fill="url(#sb-glow)" />
          <circle cx="0" cy="0" r="82" fill="#f9c96b" />
        </g>

        {/* ---------- LAYER 3: FOREGROUND (mountains/trees/birds) ---------- */}
        {/* Painted last, so it naturally occludes the sun near/below the hill line. */}

        <g className="sb-cloud sb-cloud-a" fill="#e6ecea" opacity="0.9">
          <ellipse cx="620" cy="185" rx="70" ry="30" />
          <ellipse cx="690" cy="165" rx="55" ry="28" />
          <ellipse cx="560" cy="170" rx="45" ry="24" />
        </g>
        <g className="sb-cloud sb-cloud-b" fill="#eef2f0" opacity="0.85">
          <ellipse cx="1830" cy="235" rx="55" ry="24" />
          <ellipse cx="1880" cy="220" rx="40" ry="20" />
        </g>

        <g className="sb-bird sb-bird-f1" transform="translate(1690,235)">
          <path d="M0,0 Q-10,-13 -20,0" stroke="#2e5c46" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M0,0 Q10,-13 20,0" stroke="#2e5c46" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
        <g className="sb-bird sb-bird-f2" transform="translate(1740,255)">
          <path d="M0,0 Q-9,-11 -17,0" stroke="#2e5c46" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M0,0 Q9,-11 17,0" stroke="#2e5c46" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </g>

        <path
          fill="url(#sb-backHill)"
          d="M400,340 C520,290 620,260 760,255 C880,250 950,235 1050,230
             C1160,225 1260,245 1360,270 C1440,290 1500,300 1560,320
             L1560,480 L400,480 Z"
        />
        <path
          fill="url(#sb-frontHill)"
          d="M0,400 C120,372 220,348 320,338 C420,328 480,304 560,294
             C660,282 720,254 820,238 C900,226 960,234 1040,248
             C1140,266 1190,310 1280,340 C1350,363 1430,350 1500,322
             C1610,282 1710,258 1810,250 C1920,241 2040,252 2150,232
             L2150,480 L0,480 Z"
        />

        {TREES.map((t) => (
          <Tree key={t.id} {...t} />
        ))}
      </svg>

      <style>{`
        .sky-banner { position: relative; width: 100%; height: 100%; border-radius: 0; overflow: hidden; }
        .sky-banner__svg { display: block; width: 100%; height: 100%; }

        .sb-pulse { animation: sb-pulse 4s ease-in-out infinite; transform-origin: center; }
        @keyframes sb-pulse { 0%, 100% { opacity: .6; } 50% { opacity: .9; } }

        .sb-cloud { animation: sb-drift linear infinite; }
        .sb-cloud-a { animation-duration: 42s; }
        .sb-cloud-b { animation-duration: 58s; animation-delay: -14s; }
        @keyframes sb-drift { from { transform: translateX(-80px); } to { transform: translateX(2300px); } }

        .sb-bird { animation: sb-fly linear infinite; }
        .sb-bird-f1 { animation-duration: 18s; }
        .sb-bird-f2 { animation-duration: 24s; animation-delay: -7s; }
        @keyframes sb-fly { from { transform: translate(-60px, 20px); } to { transform: translate(2300px, -40px); } }

        .sb-tree-foliage { transform-box: fill-box; transform-origin: 50% 100%; animation: sb-sway 3.6s ease-in-out infinite; }
        @keyframes sb-sway { 0%, 100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg); } }
      `}</style>
    </div>
  );
}

const TREES = [
  { id: 't1', x: 260, y: 345, trunkW: 8,  trunkH: 34, r: 0.7, delay: '0s' },
  { id: 't2', x: 365, y: 320, trunkW: 10, trunkH: 48, r: 1,   delay: '-1s' },
  { id: 't3', x: 500, y: 355, trunkW: 7,  trunkH: 28, r: 0.58,delay: '-2s' },
  { id: 't4', x: 1620, y: 355, trunkW: 8, trunkH: 34, r: 0.7, delay: '-.6s' },
  { id: 't5', x: 1930, y: 345, trunkW: 8, trunkH: 34, r: 0.7, delay: '-1.8s' },
];

function Tree({ x, y, trunkW, trunkH, r, delay }: any) {
  // Base foliage path scaled by r, sitting on top of the trunk.
  const s = r;
  const path = `M0,${-100 * s} C${-30 * s},${-100 * s} ${-46 * s},${-68 * s} ${-42 * s},${-40 * s}
    C${-56 * s},${-32 * s} ${-56 * s},${-6 * s} ${-36 * s},${4 * s}
    C${-14 * s},${14 * s} ${14 * s},${14 * s} ${36 * s},${4 * s}
    C${56 * s},${-6 * s} ${56 * s},${-32 * s} ${42 * s},${-40 * s}
    C${46 * s},${-68 * s} ${30 * s},${-100 * s} 0,${-100 * s} Z`;
  return (
    <g transform={`translate(${x},${y})`}>
      <rect x={-trunkW / 2} y="0" width={trunkW} height={trunkH} fill="#6b4a2f" />
      <g className="sb-tree-foliage" style={{ animationDelay: delay }}>
        <path fill="url(#sb-foliage)" d={path} />
      </g>
    </g>
  );
}
