import React, { useState, useRef, useEffect } from 'react';
import { CheckCircle2, Clock, ListTodo, Users, Flag, Circle, CheckCircle, PieChart, Check, MoreVertical, Edit2, Trash2 } from 'lucide-react';
import { formatHours } from '../../utils/formatHours';
import { usePermission } from '../../hooks/usePermission';

interface StageTimelineProps {
  stages: any[];
  onSelectStage: (id: string) => void;
  onEditStage?: (id: string) => void;
  onDeleteStage?: (id: string) => void;
}

export default function StageTimeline({ stages, onSelectStage, onEditStage, onDeleteStage }: StageTimelineProps) {
  const { canEditStages, canDeleteStages } = usePermission();
  const allowEdit = !!onEditStage && canEditStages;
  const allowDelete = !!onDeleteStage && canDeleteStages;
  const showStageMenu = allowEdit || allowDelete;
  
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sort by order
  const sortedStages = [...stages].sort((a, b) => a.order - b.order);

  const getInitials = (name: string) => {
    if (!name) return '??';
    return name.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase()).join('');
  };

  return (
    <div className="custom-scrollbar" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(280px, 1fr))', columnGap: 24, rowGap: 32, alignItems: 'stretch', padding: '20px 0 16px 0', width: '100%' }}>
      {sortedStages.map((stage, index) => {
        const rowIdx = Math.floor(index / 3);
        const isEvenRow = rowIdx % 2 === 0;
        const posInRow = index % 3;
        
        const gridRow = rowIdx + 1;
        const gridCol = isEvenRow ? posInRow + 1 : 3 - posInRow;

        const totalTasks = stage.task_summary?.total !== undefined ? stage.task_summary.total : (stage.tasks ? stage.tasks.length : 0);
        const completedTasks = stage.task_summary?.completed !== undefined ? stage.task_summary.completed : (stage.tasks ? stage.tasks.filter((t: any) => t.status === 'completed').length : 0);
        
        let completionPct = stage.completion_percentage !== undefined && stage.completion_percentage !== null ? Number(stage.completion_percentage) : 0;
        if (totalTasks > 0) {
          completionPct = Math.round((completedTasks / totalTasks) * 100);
        }

        const isOnHold = stage.status === 'on_hold';
        const isCancelled = stage.status === 'cancelled';
        const isSkipped = stage.status === 'skipped';
        const isCompleted = !isOnHold && !isCancelled && !isSkipped
          && completionPct >= 100
          && (totalTasks === 0 || completedTasks === totalTasks);
        const inProgress = !isCompleted && !isOnHold && !isCancelled && !isSkipped
          && (stage.status === 'in_progress' || completionPct > 0 || (totalTasks > 0 && completedTasks < totalTasks));
        const isWaiting = stage.status === 'waiting' && !isCompleted && !inProgress && !isOnHold && !isCancelled && !isSkipped;
        const notStarted = !isCompleted && !inProgress && !isWaiting && !isOnHold && !isCancelled && !isSkipped;
        
        // Colors for connecting line (solid green if completed or in_progress / has progress)
        const isNextLineGreen = isCompleted || inProgress;
        const lineColor = isNextLineGreen ? '#10b981' : '#cbd5e1';
        const lineStyle = isNextLineGreen ? 'solid' : 'dashed';

        // Colors for bar and badges
        let barColor = '#10b981';
        let badgeBg = '#ecfdf5';
        let badgeText = '#10b981';
        let badgeLabel = 'Completed';

        if (isCancelled) {
          barColor = '#ef4444';
          badgeBg = 'rgba(239,68,68,0.12)';
          badgeText = '#ef4444';
          badgeLabel = 'Cancelled';
        } else if (isOnHold) {
          barColor = '#f59e0b';
          badgeBg = 'rgba(245,158,11,0.12)';
          badgeText = '#f59e0b';
          badgeLabel = 'On Hold';
        } else if (isSkipped) {
          barColor = '#94a3b8';
          badgeBg = 'rgba(148,163,184,0.15)';
          badgeText = '#64748b';
          badgeLabel = 'Skipped';
        } else if (isCompleted) {
          barColor = '#10b981';
          badgeBg = '#ecfdf5';
          badgeText = '#10b981';
          badgeLabel = 'Completed';
        } else if (inProgress) {
          barColor = '#10b981';
          badgeBg = '#eff6ff';
          badgeText = '#3b82f6';
          badgeLabel = 'In Progress';
        } else if (isWaiting) {
          barColor = completionPct > 0 ? '#10b981' : '#f59e0b';
          badgeBg = '#fffbeb';
          badgeText = '#f59e0b';
          badgeLabel = 'Waiting';
        } else if (notStarted) {
          barColor = completionPct > 0 ? '#10b981' : '#cbd5e1';
          badgeBg = '#f8fafc';
          badgeText = '#64748b';
          badgeLabel = 'Not Started';
        }

        return (
          <div key={stage.id} style={{ position: 'relative', gridRow, gridColumn: gridCol }}>
            {/* Stage Content Card */}
            <div 
              onClick={() => onSelectStage(stage.id)}
              style={{ 
                background: 'var(--color-surface)',
                border: '1px solid #e2e8f0', 
                borderRadius: 16, 
                padding: '16px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                zIndex: 2,
                height: '100%',
                boxSizing: 'border-box'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0, 0, 0, 0.1)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.05)'; }}
            >
              {/* Top Row: Title & Status */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, paddingRight: 8 }}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', flexShrink: 0 }}>{String(index + 1).padStart(2, '0')}</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={stage.name}>
                    {stage.name}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: 10, fontWeight: 600, background: badgeBg, color: badgeText, whiteSpace: 'nowrap' }}>
                    {badgeLabel}
                  </span>
                  {isCompleted && (
                    <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#10b981', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Check size={12} strokeWidth={3} />
                    </div>
                  )}
                  {inProgress && (
                    <div style={{ width: 18, height: 18, color: '#3b82f6', flexShrink: 0 }}>
                      <PieChart size={18} />
                    </div>
                  )}
                  {showStageMenu && (
                    <div style={{ position: 'relative' }} ref={openDropdownId === stage.id ? dropdownRef : null}>
                      <button 
                        className="icon-btn" 
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenDropdownId(openDropdownId === stage.id ? null : stage.id);
                        }}
                        style={{ padding: 4 }}
                        title="Options"
                      >
                        <MoreVertical size={16} />
                      </button>
                      {openDropdownId === stage.id && (
                        <div style={{
                          position: 'absolute', right: 0, top: '100%', marginTop: 4,
                          background: 'white', border: '1px solid #e2e8f0', borderRadius: 8,
                          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', zIndex: 10, minWidth: 120,
                          padding: '4px 0'
                        }}>
                          {allowEdit && (
                            <button
                              onClick={(e) => { e.stopPropagation(); setOpenDropdownId(null); onEditStage?.(stage.id); }}
                              style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 12, color: '#334155', textAlign: 'left' }}
                              className="dropdown-item hover:bg-slate-50"
                            >
                              <Edit2 size={14} /> Edit
                            </button>
                          )}
                          {allowDelete && (
                            <button
                              onClick={(e) => { e.stopPropagation(); setOpenDropdownId(null); onDeleteStage?.(stage.id); }}
                              style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 12, color: '#ef4444', textAlign: 'left' }}
                              className="dropdown-item hover:bg-slate-50"
                            >
                              <Trash2 size={14} /> Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Metadata Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: 11, color: '#475569' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {stage.owner_avatar ? (
                    <img src={stage.owner_avatar} style={{ width: 20, height: 20, borderRadius: '50%', objectFit: 'cover' }} alt="Avatar" />
                  ) : (
                    <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#e2e8f0', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 600 }}>
                      {getInitials(stage.owner_name || 'UC')}
                    </div>
                  )}
                  <span style={{ maxWidth: 70, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }}>{stage.owner_name || 'Unassigned'}</span>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} color="#94a3b8" />
                  <span style={{ fontWeight: 500 }}>{stage.planned_start_date ? new Date(stage.planned_start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'TBD'}</span>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Flag size={12} color="#f59e0b" fill="#f59e0b" />
                  <span style={{ fontWeight: 500 }}>Medium</span>
                </div>
              </div>

              {/* Progress Bar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ flex: 1, position: 'relative', height: 4, background: '#f1f5f9', borderRadius: 2 }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: `${completionPct}%`, background: barColor, borderRadius: 2, transition: 'width 0.5s ease' }} />
                  <div style={{ position: 'absolute', top: '50%', left: `${completionPct}%`, transform: 'translate(-50%, -50%)', width: 10, height: 10, borderRadius: '50%', background: barColor, border: '2px solid #fff', boxShadow: '0 1px 2px rgba(0,0,0,0.1)', transition: 'left 0.5s ease' }} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', minWidth: 36, textAlign: 'right' }}>
                  {completionPct}%
                </div>
              </div>

              {/* Footer Icons */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: 11, color: '#64748b', marginTop: 'auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Total Tasks">
                  <ListTodo size={14} color="#94a3b8" /> {stage.task_summary?.total || 0}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Completed Tasks">
                  <CheckCircle2 size={14} color="#94a3b8" /> {stage.task_summary?.completed || 0}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Actual / Estimated Hours">
                  <Clock size={14} color="#94a3b8" /> {formatHours(stage.actual_hours)} / {formatHours(stage.estimated_hours)}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Team Size">
                  <Users size={14} color="#94a3b8" /> {stage.team_size || 0}
                </div>
              </div>
            </div>
            
            {/* Horizontal Arrow connecting to next card */}
            {posInRow !== 2 && index < sortedStages.length - 1 && (
              <div style={{ 
                position: 'absolute',
                top: '50%',
                transform: 'translateY(-50%)',
                [isEvenRow ? 'right' : 'left']: -40,
                width: 40,
                height: 2,
                borderTop: `2px ${lineStyle} ${lineColor}`,
                zIndex: 1
              }}>
                {/* Dot at start */}
                <div style={{ position: 'absolute', [isEvenRow ? 'left' : 'right']: -3, top: -4, width: 6, height: 6, borderRadius: '50%', background: lineColor }} />
                {/* Arrow at end */}
                <div style={{
                  position: 'absolute',
                  [isEvenRow ? 'right' : 'left']: -2,
                  top: -6,
                  width: 0, height: 0,
                  borderTop: '5px solid transparent',
                  borderBottom: '5px solid transparent',
                  [isEvenRow ? 'borderLeft' : 'borderRight']: `6px solid ${lineColor}`,
                }} />
              </div>
            )}

            {/* Vertical Snake Bracket connecting to next row */}
            {posInRow === 2 && index < sortedStages.length - 1 && (
              <div style={{ 
                position: 'absolute',
                top: '50%',
                [isEvenRow ? 'right' : 'left']: -20,
                width: 20,
                height: 'calc(100% + 32px)',
                borderTop: `2px ${lineStyle} ${lineColor}`,
                [isEvenRow ? 'borderRight' : 'borderLeft']: `2px ${lineStyle} ${lineColor}`,
                borderBottom: `2px ${lineStyle} ${lineColor}`,
                borderTopRightRadius: isEvenRow ? 16 : 0,
                borderBottomRightRadius: isEvenRow ? 16 : 0,
                borderTopLeftRadius: !isEvenRow ? 16 : 0,
                borderBottomLeftRadius: !isEvenRow ? 16 : 0,
                zIndex: 1
              }}>
                {/* Dot at start */}
                <div style={{ position: 'absolute', [isEvenRow ? 'left' : 'right']: -3, top: -4, width: 6, height: 6, borderRadius: '50%', background: lineColor }} />
                {/* Downward arrow in middle */}
                <div style={{
                  position: 'absolute',
                  [isEvenRow ? 'right' : 'left']: -6,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 0, height: 0,
                  borderLeft: '5px solid transparent',
                  borderRight: '5px solid transparent',
                  borderTop: `6px solid ${lineColor}`,
                }} />
                {/* Arrow at end */}
                <div style={{
                  position: 'absolute',
                  [isEvenRow ? 'left' : 'right']: -2,
                  bottom: -6,
                  width: 0, height: 0,
                  borderTop: '5px solid transparent',
                  borderBottom: '5px solid transparent',
                  [isEvenRow ? 'borderRight' : 'borderLeft']: `6px solid ${lineColor}`,
                }} />
              </div>
            )}
          </div>
        );
      })}
      
      {/* Legend Footer */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        gap: 28, 
        marginTop: 24, 
        paddingTop: 16, 
        borderTop: '1px solid #f1f5f9',
        gridColumn: '1 / -1',
        fontSize: 12,
        fontWeight: 600,
        color: '#64748b'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 16, height: 3, background: '#10b981', borderRadius: 2 }} />
          <span>Completed</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 16, height: 3, background: '#3b82f6', borderRadius: 2 }} />
          <span>In Progress</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 16, height: 3, background: '#f59e0b', borderRadius: 2 }} />
          <span>Waiting</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 16, height: 0, borderTop: '2px dashed #cbd5e1' }} />
          <span>Not Started</span>
        </div>
      </div>
    </div>
  );
}

