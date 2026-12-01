import React from 'react';
import { X, Check } from 'lucide-react';

interface SuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: React.ReactNode;
}

export const SuccessModal: React.FC<SuccessModalProps> = ({ isOpen, onClose, title, message }) => {
  if (!isOpen) return null;

  return (
    <div 
      style={{
        position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
        background: 'rgba(0,0,0,0.5)', zIndex: 2000,
        display: 'flex', alignItems: 'center', justifyContent: 'center'
      }}
      onClick={onClose}
    >
      <div 
        style={{
          background: 'var(--color-surface)', width: 400, borderRadius: 12,
          padding: 32, boxShadow: 'var(--shadow-lg)', position: 'relative',
          display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'
        }}
        onClick={e => e.stopPropagation()}
      >
        <button 
          type="button"
          onClick={onClose}
          style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
        >
          <X size={20} />
        </button>
        
        <div style={{ 
          width: 64, height: 64, borderRadius: '50%', 
          background: 'rgba(16, 185, 129, 0.1)', color: '#10B981', 
          display: 'flex', alignItems: 'center', justifyContent: 'center', 
          marginBottom: 24 
        }}>
          <Check size={32} strokeWidth={3} style={{ transform: 'translate(2px, 1px)' }} />
        </div>
        
        <h2 style={{ margin: '0 0 12px', color: 'var(--text-primary)' }}>{title}</h2>
        <div style={{ color: 'var(--text-secondary)', margin: '0 0 24px', lineHeight: 1.5, fontSize: 14 }}>
          {message}
        </div>
        
        <button className="btn btn-primary" onClick={onClose} style={{ minWidth: 120 }}>
          Okay
        </button>
      </div>
    </div>
  );
};
