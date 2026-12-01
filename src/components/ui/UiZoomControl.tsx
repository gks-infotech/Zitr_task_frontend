import React, { useEffect, useRef, useState } from 'react';
import { ZoomIn } from 'lucide-react';
import {
  UI_ZOOM_EVENT,
  UI_ZOOM_OPTIONS,
  readUiZoom,
  writeUiZoom,
  type UiZoomPercent,
} from '../../lib/uiZoom';

/** Topbar zoom control — click opens 70%…120% menu; persists globally. */
export default function UiZoomControl() {
  const [zoom, setZoom] = useState<UiZoomPercent>(() => readUiZoom());
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = (e: Event) => {
      const detail = (e as CustomEvent<{ percent?: number }>).detail;
      setZoom(
        (detail?.percent != null ? detail.percent : readUiZoom()) as UiZoomPercent,
      );
    };
    window.addEventListener(UI_ZOOM_EVENT, sync);
    return () => window.removeEventListener(UI_ZOOM_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  return (
    <div ref={rootRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Zoom in / out"
        aria-label={`UI zoom ${zoom}%`}
        aria-expanded={open}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          height: 34,
          padding: '0 10px',
          borderRadius: 8,
          border: '1px solid #E2E8F0',
          background: '#fff',
          color: '#334155',
          cursor: 'pointer',
          fontSize: 12,
          fontWeight: 700,
          boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
        }}
      >
        <ZoomIn size={15} strokeWidth={2.25} color="#64748B" />
        <span style={{ minWidth: 34, textAlign: 'left' }}>{zoom}%</span>
      </button>

      {open && (
        <div
          role="menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            zIndex: 120,
            minWidth: 120,
            background: '#fff',
            border: '1px solid #E2E8F0',
            borderRadius: 10,
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.12)',
            padding: 6,
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: '#94A3B8', padding: '4px 8px 6px', letterSpacing: '0.04em' }}>
            SCREEN ZOOM
          </div>
          {UI_ZOOM_OPTIONS.map((opt) => {
            const active = opt === zoom;
            return (
              <button
                key={opt}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  writeUiZoom(opt);
                  setOpen(false);
                }}
                style={{
                  display: 'flex',
                  width: '100%',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  border: 'none',
                  borderRadius: 6,
                  padding: '8px 10px',
                  background: active ? '#ECFDF5' : 'transparent',
                  color: active ? '#047857' : '#334155',
                  fontSize: 13,
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span>{opt}%</span>
                {active ? <span style={{ fontSize: 11 }}>●</span> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
