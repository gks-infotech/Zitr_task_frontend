import React from 'react';
import { X, Plus, Clock, Download, Calendar, Users, MessageSquare, Briefcase, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface QuickActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickActionsModal: React.FC<QuickActionsModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();

  if (!isOpen) return null;

  const actions = [
    { label: 'New Project', icon: <Briefcase size={16} />, color: '#3B82F6', onClick: () => { onClose(); navigate('/projects'); } },
    { label: 'New Task', icon: <Plus size={16} />, color: '#10B981', onClick: () => { onClose(); navigate('/tasks'); } },
    { label: 'Log Time', icon: <Clock size={16} />, color: '#F59E0B', onClick: () => { onClose(); navigate('/timesheet'); } },
    { label: 'Upload Document', icon: <Download size={16} />, color: '#8B5CF6', onClick: () => { onClose(); navigate('/documents'); } },
    { label: 'Add Follow Up', icon: <Calendar size={16} />, color: '#EC4899', onClick: () => { onClose(); navigate('/follow-ups'); } },
    { label: 'Request Review', icon: <Users size={16} />, color: '#14B8A6', onClick: () => { onClose(); navigate('/reviews'); } },
    { label: 'Add Comment', icon: <MessageSquare size={16} />, color: '#6366F1', onClick: () => { onClose(); navigate('/tasks'); } },
    { label: 'New Report', icon: <FileText size={16} />, color: '#F97316', onClick: () => { onClose(); navigate('/reports'); } },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose} style={{
      position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
      backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999,
      padding: '20px'
    }}>
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{
        backgroundColor: 'var(--color-surface)', borderRadius: '16px', width: '100%', maxWidth: '400px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '20px', borderBottom: '1px solid #F1F5F9',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0F172A', margin: 0 }}>Quick Actions</h2>
            <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0' }}>Select an action to proceed</p>
          </div>
          <button onClick={onClose} style={{
            background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8',
            padding: '4px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center'
          }} className="hover-bg">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          {actions.map(a => (
            <button key={a.label} className="btn hover-elevate" style={{
              justifyContent: 'flex-start', height: '44px', gap: '10px',
              color: '#0F172A', fontSize: '12px', fontWeight: 600,
              padding: '0 12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              transition: 'all 0.2s ease'
            }} onClick={a.onClick}
            onMouseEnter={e => {
              e.currentTarget.style.background = '#fff';
              e.currentTarget.style.borderColor = a.color;
              e.currentTarget.style.boxShadow = `0 4px 6px -1px ${a.color}20`;
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = '#F8FAFC';
              e.currentTarget.style.borderColor = '#E2E8F0';
              e.currentTarget.style.boxShadow = 'none';
            }}
            >
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: a.color, flexShrink: 0, width: '24px', height: '24px',
                background: `${a.color}15`, borderRadius: '6px'
              }}>
                {a.icon}
              </div>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
