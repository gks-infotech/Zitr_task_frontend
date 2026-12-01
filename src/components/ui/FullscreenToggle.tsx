import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

function isFullscreenActive(): boolean {
  return Boolean(
    document.fullscreenElement
    || (document as any).webkitFullscreenElement
    || (document as any).msFullscreenElement,
  );
}

/** Topbar control — expand / exit browser fullscreen for the app shell. */
export default function FullscreenToggle() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const sync = () => setActive(isFullscreenActive());
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync as EventListener);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync as EventListener);
    };
  }, []);

  const toggle = async () => {
    try {
      if (isFullscreenActive()) {
        const exit =
          document.exitFullscreen
          || (document as any).webkitExitFullscreen
          || (document as any).msExitFullscreen;
        if (exit) await exit.call(document);
        return;
      }
      const el = document.documentElement;
      const req =
        el.requestFullscreen
        || (el as any).webkitRequestFullscreen
        || (el as any).msRequestFullscreen;
      if (req) await req.call(el);
    } catch {
      /* browser blocked fullscreen without gesture / policy */
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={active ? 'Exit full view' : 'Expand full view'}
      aria-label={active ? 'Exit full view' : 'Expand full view'}
      aria-pressed={active}
      style={{
        width: 34,
        height: 34,
        borderRadius: '50%',
        border: 'none',
        background: '#04A983',
        color: '#fff',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        flexShrink: 0,
        boxShadow: '0 1px 3px rgba(4, 169, 131, 0.35)',
      }}
    >
      {active ? <Minimize2 size={15} strokeWidth={2.4} /> : <Maximize2 size={15} strokeWidth={2.4} />}
    </button>
  );
}
