import React from 'react';
import PendulumHero from './PendulumHero';

type AuthStatusScreenProps = {
  message: string;
  error?: string;
};

export default function AuthStatusScreen({ message, error }: AuthStatusScreenProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(248, 250, 252, 0.96)',
        padding: 20,
      }}
    >
      <div style={{ width: '100%', maxWidth: 440, textAlign: 'center' }}>
        {!error ? (
          <PendulumHero compact statusText={message} />
        ) : (
          <div style={{ color: '#b91c1c', fontWeight: 600, fontSize: 16 }}>{error}</div>
        )}
      </div>
    </div>
  );
}
