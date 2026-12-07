import React, { useEffect, useState } from 'react';
import brandMark from '../assets/zitr_brand_mark.png';
import { useAuth } from '../contexts/AuthContext';

interface ZitrLogoProps {
  height?: number;
  showText?: boolean;
  textColor?: string;
  darkBg?: boolean;
  mixBlendMode?: any;
}

const APP_NAME = (import.meta.env.VITE_APP_NAME as string | undefined)?.trim() || 'Zitr Task';

export const ZitrLogo: React.FC<ZitrLogoProps> = ({
  showText = true,
  textColor,
  darkBg = false,
  mixBlendMode,
  height,
}) => {
  const { company } = useAuth();
  const customLogo = (company?.logo_url || '').trim();
  const [customFailed, setCustomFailed] = useState(false);

  useEffect(() => {
    setCustomFailed(false);
  }, [customLogo]);

  const useCustom = !!customLogo && !customFailed;
  const expandedHeight = height ?? 36;
  const collapsedZSize = height ?? 30;
  const markSize = showText
    ? Math.max(22, Math.round(expandedHeight * 0.78))
    : collapsedZSize;
  const labelColor = textColor || (darkBg ? '#FFFFFF' : '#0F172A');

  if (useCustom) {
    return (
      <div
        className="zitr-logo zitr-logo--custom"
        style={{
          display: 'flex',
          alignItems: 'center',
          width: '100%',
          minWidth: 0,
          height: '100%',
        }}
      >
        <img
          key={customLogo}
          src={customLogo}
          alt={`${company?.name || APP_NAME} logo`}
          onError={() => setCustomFailed(true)}
          style={{
            height: showText ? expandedHeight : collapsedZSize,
            width: 'auto',
            maxWidth: '100%',
            maxHeight: '100%',
            flexShrink: 0,
            objectFit: 'contain',
            objectPosition: 'left center',
            mixBlendMode,
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`zitr-logo${showText ? ' zitr-logo--full' : ' zitr-logo--icon'}`}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: showText ? 'flex-start' : 'center',
        gap: showText ? 10 : 0,
        width: '100%',
        minWidth: 0,
        height: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden',
        padding: showText ? '4px 0' : 0,
      }}
      aria-label={APP_NAME}
    >
      <img
        src={brandMark}
        alt=""
        height={markSize}
        className="zitr-logo-mark"
        style={{
          width: 'auto',
          height: markSize,
          objectFit: 'contain',
          objectPosition: 'center',
          display: 'block',
          flexShrink: 0,
          background: 'transparent',
          backgroundColor: 'transparent',
          border: 'none',
          borderRadius: 0,
          boxShadow: 'none',
          mixBlendMode,
        }}
      />
      {showText && (
        <span
          className="zitr-logo-wordmark"
          style={{
            color: labelColor,
            fontFamily: "var(--font-display, 'Plus Jakarta Sans', Inter, system-ui, sans-serif)",
            fontWeight: 700,
            fontSize: Math.max(14, Math.round(expandedHeight * 0.42)),
            letterSpacing: '-0.02em',
            lineHeight: 1,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {APP_NAME}
        </span>
      )}
    </div>
  );
};
