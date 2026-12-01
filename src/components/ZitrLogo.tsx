import React, { useEffect, useState } from 'react';
import brandLogo from '../assets/zitr_task_logo.png';
import brandIcon from '../assets/zitr_task_icon.png';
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

  // Product lockup (Z emblem + "Zitr Task")
  if (showText) {
    return (
      <div
        className="zitr-logo zitr-logo--full"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-start',
          width: '100%',
          minWidth: 0,
          height: '100%',
          boxSizing: 'border-box',
          overflow: 'hidden',
          padding: '4px 0',
        }}
      >
        <img
          src={brandLogo}
          alt={`${APP_NAME} logo`}
          style={{
            width: 'auto',
            height: 'auto',
            maxHeight: expandedHeight,
            maxWidth: '100%',
            objectFit: 'contain',
            objectPosition: 'left center',
            display: 'block',
            background: 'transparent',
            mixBlendMode,
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="zitr-logo zitr-logo--icon"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
      }}
      aria-label={APP_NAME}
    >
      <img
        src={brandIcon}
        alt={`${APP_NAME} logo`}
        width={collapsedZSize}
        height={collapsedZSize}
        style={{
          width: collapsedZSize,
          height: collapsedZSize,
          aspectRatio: '1 / 1',
          objectFit: 'contain',
          objectPosition: 'center',
          display: 'block',
          flexShrink: 0,
          background: 'transparent',
          mixBlendMode,
        }}
      />
    </div>
  );
};
