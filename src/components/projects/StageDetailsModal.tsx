import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, CheckCircle, Clock, AlertTriangle, ListTodo, Activity, History, Edit3, Layers, SkipForward, Paperclip } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { formatHours } from '../../utils/formatHours';
import { TaskModal } from '../TaskModal';
import { EditStageModal } from './EditStageModal';
import { useAuth } from '../../contexts/AuthContext';
import PermissionGate from '../../lib/permissions/PermissionGate';

const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;
const TERMINAL_TASK = new Set(['completed', 'cancelled', 'archived']);

interface StageDetailsModalProps {
  stageId: string | null;
  stageData?: any;
  isOpen: boolean;
  onClose: () => void;
}

export default function StageDetailsModal({ stageId, stageData, isOpen, onClose }: StageDetailsModalProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdminOrManager = user?.role === 'admin' || user?.role === 'manager';
  const [selectedTask, setSelectedTask] = React.useState<any>(null);
  const [selectedPrefillData, setSelectedPrefillData] = React.useState<any>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = React.useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = React.useState(false);
  const [confirmPending, setConfirmPending] = React.useState(false);
  const [confirmReason, setConfirmReason] = React.useState('');
  const [confirmFile, setConfirmFile] = React.useState<File | null>(null);
  const [confirmFileError, setConfirmFileError] = React.useState<string | null>(null);
  const [completing, setCompleting] = React.useState(false);
  const [pendingVisibleCount, setPendingVisibleCount] = React.useState(10);
  const confirmFileInputRef = React.useRef<HTMLInputElement>(null);

  const { data: stage, isLoading } = useQuery({
    queryKey: ['stage', stageId],
    queryFn: async () => {
      const res = await api.get(`/projects/v1/stage-instances-retrieve-update-destroy/${stageId}/`);
      return res.data;
    },
    enabled: !!stageId,
    initialData: stageData,
  });

  const { data: history } = useQuery({
    queryKey: ['stage-history', stageId],
    queryFn: async () => {
      const res = await api.get(`/projects/v1/stage-instance-activity-history/${stageId}/`);
      return res.data;
    },
    enabled: !!stageId,
  });

  const instantiatedTaskTitles = stage?.tasks?.map((t: any) => t.title?.toLowerCase().trim()) || [];
  const pendingPredefinedTasks = stage?.predefined_tasks?.filter((pt: any) => !instantiatedTaskTitles.includes(pt.name?.toLowerCase().trim())) || [];
  const totalTasksCount = (stage?.tasks?.length || 0) + pendingPredefinedTasks.length;
  const tasksList = stage?.tasks || [];
  const completedTasksCount = stage?.task_summary?.completed !== undefined 
    ? stage.task_summary.completed 
    : tasksList.filter((t: any) => t.status === 'completed').length;
  const totalTasksCountCalc = stage?.task_summary?.total !== undefined 
    ? stage.task_summary.total 
    : totalTasksCount;
  const calcPct = totalTasksCountCalc > 0 
    ? Math.round((completedTasksCount / totalTasksCountCalc) * 100) 
    : Number(stage?.completion_percentage || 0);

  const displayStatus = (calcPct >= 100 && completedTasksCount === totalTasksCountCalc && totalTasksCountCalc > 0)
    ? 'completed'
    : (calcPct > 0 || completedTasksCount < totalTasksCountCalc ? 'in_progress' : (stage?.status || 'not_started'));

  const incompleteTasks = React.useMemo(
    () => (stage?.tasks || []).filter((t: any) => !TERMINAL_TASK.has(String(t.status || '').toLowerCase())),
    [stage?.tasks],
  );
  const pendingCount = incompleteTasks.length + pendingPredefinedTasks.length;

  const resetPendingConfirm = () => {
    setConfirmPending(false);
    setConfirmReason('');
    setConfirmFile(null);
    setConfirmFileError(null);
    setPendingVisibleCount(10);
    if (confirmFileInputRef.current) confirmFileInputRef.current.value = '';
  };

  const handleConfirmFilePick = (picked: File | null) => {
    if (!picked) {
      setConfirmFile(null);
      setConfirmFileError(null);
      return;
    }
    if (picked.size > DOCUMENT_MAX_BYTES) {
      setConfirmFileError(`File must be ${DOCUMENT_MAX_BYTES / (1024 * 1024)} MB or smaller.`);
      setConfirmFile(null);
      if (confirmFileInputRef.current) confirmFileInputRef.current.value = '';
      return;
    }
    setConfirmFileError(null);
    setConfirmFile(picked);
  };

  const uploadStageDocument = async (file: File | null) => {
    if (!file || !stage?.project) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_note', confirmReason.trim() || `Attached on stage "${stage.name}" completion`);
    formData.append('project', stage.project);
    formData.append('name', file.name);
    formData.append('object_type', 'stage');
    formData.append('object_id', String(stageId));
    await api.post('/documents/', formData);
  };

  const finalizeStage = async (action: 'complete' | 'skip', opts?: { reason?: string; file?: File | null; resolvePending?: boolean }) => {
    if (!stageId || completing) return;
    setCompleting(true);
    try {
      const reason = (opts?.reason ?? '').trim();
      await api.post(`/projects/v1/stage-instance-complete-stage/${stageId}/`, {
        action,
        resolve_pending: Boolean(opts?.resolvePending),
        ...(reason ? { completion_notes: reason } : {}),
      });
      try {
        await uploadStageDocument(opts?.file || null);
      } catch (uploadErr: any) {
        toast.error(
          uploadErr?.response?.data?.detail
          || uploadErr?.response?.data?.message
          || 'Stage updated, but the document could not be uploaded.',
        );
      }
      toast.success(action === 'skip' ? 'Stage skipped.' : 'Stage marked as completed!');
      resetPendingConfirm();
      queryClient.invalidateQueries({ queryKey: ['project'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['stage', stageId] });
      if (action === 'skip' || action === 'complete') onClose();
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      if (detail) {
        toast.error(detail);
        if (err.response?.data?.pending_tasks) {
          setConfirmReason(opts?.reason || '');
          setConfirmPending(true);
        }
      } else {
        toast.error(action === 'skip' ? 'Failed to skip stage.' : 'Failed to complete stage.');
      }
    } finally {
      setCompleting(false);
    }
  };

  const handleMarkCompleteClick = () => {
    if (completing) return;
    if (pendingCount > 0) {
      setConfirmReason('');
      setConfirmFile(null);
      setConfirmFileError(null);
      setPendingVisibleCount(10);
      setConfirmPending(true);
      return;
    }
    void finalizeStage('complete', { resolvePending: false });
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.5)', zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
    }}>
      <div className="card" style={{ width: '100%', maxWidth: 750, maxHeight: '90vh', display: 'flex', flexDirection: 'column', borderRadius: 16, overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}>
        
        {/* Header */}
        <div style={{ padding: '24px 32px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div style={{ 
              width: 48, height: 48, borderRadius: 12, background: '#ECFDF5', 
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10B981' 
            }}>
              <Layers size={24} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
                <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0F172A', margin: 0 }}>
                  {isLoading ? 'Loading...' : stage?.name}
                </h2>
                {stage && (
                  <span style={{ 
                    padding: '2px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                    background: displayStatus === 'completed' ? '#ECFDF5' : displayStatus === 'in_progress' ? '#EFF6FF' : '#F1F5F9',
                    color: displayStatus === 'completed' ? '#10B981' : displayStatus === 'in_progress' ? '#3B82F6' : '#64748B'
                  }}>
                    {displayStatus ? String(displayStatus).replace('_', ' ') : 'Unknown'}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 14, color: '#64748B' }}>
                Stage details and progress overview
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <PermissionGate permission="canEditStages">
              <button 
                onClick={() => setIsEditModalOpen(true)} 
                style={{ 
                  padding: '6px 14px', 
                  borderRadius: '8px', 
                  border: '1px solid #e2e8f0', 
                  background: '#fff', 
                  color: '#64748b', 
                  fontWeight: 600, 
                  fontSize: 13,
                  cursor: 'pointer', 
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#fff'; e.currentTarget.style.color = '#64748b'; }}
              >
                <Edit3 size={14} /> Edit Stage
              </button>
            </PermissionGate>
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', padding: 4 }}>
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: '32px', overflowY: 'auto', flex: 1, background: 'var(--color-surface)' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#64748B' }}>Loading details...</div>
          ) : stage ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
              
              {/* Performance & Health Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
                <div style={{ padding: 16, border: '1px solid #E2E8F0', borderRadius: 12, background: 'var(--color-surface)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#64748B', marginBottom: 12 }}>
                    <ListTodo size={14} /> <span style={{ fontSize: 12, fontWeight: 600 }}>Tasks</span>
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#0F172A', marginBottom: 4 }}>
                    {calcPct}%
                  </div>
                  <div style={{ fontSize: 12, color: '#64748B' }}>
                    {completedTasksCount} of {totalTasksCountCalc} completed
                  </div>
                </div>

                <div style={{ padding: 16, border: '1px solid #E2E8F0', borderRadius: 12, background: 'var(--color-surface)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#64748B', marginBottom: 12 }}>
                    <Clock size={14} /> <span style={{ fontSize: 12, fontWeight: 600 }}>Duration</span>
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#0F172A', marginBottom: 4 }}>
                    {stage.performance?.actual_duration || 0} <span style={{ fontSize: 14, fontWeight: 500, color: '#64748B' }}>days</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#64748B' }}>
                    Planned: {stage.performance?.planned_duration || 0} days
                  </div>
                </div>

                <div style={{ padding: 16, border: '1px solid #E2E8F0', borderRadius: 12, background: stage.health?.status === 'delayed' ? '#FEF2F2' : '#fff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: stage.health?.status === 'delayed' ? '#991B1B' : '#64748B', marginBottom: 12 }}>
                    {stage.health?.status === 'delayed' ? <AlertTriangle size={14} /> : <Activity size={14} />} 
                    <span style={{ fontSize: 12, fontWeight: 600 }}>Health</span>
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: stage.health?.status === 'delayed' ? '#991B1B' : '#0F172A', textTransform: 'capitalize', marginBottom: 4 }}>
                    {stage.health?.status ? String(stage.health.status).replace('_', ' ') : 'Unknown'}
                  </div>
                  {stage.health?.status === 'delayed' && (
                    <div style={{ fontSize: 12, color: '#991B1B' }}>
                      {stage.health?.overdue_days} days overdue
                    </div>
                  )}
                </div>
              </div>

              {/* Tasks List */}
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0F172A', marginBottom: 16, borderBottom: '1px solid #F1F5F9', paddingBottom: 12 }}>
                  Tasks ({totalTasksCount})
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {/* Assigned Tasks */}
                  {stage.tasks?.map((task: any) => (
                    <div
                      key={task.id}
                      style={{
                        padding: '16px 20px', border: '1px solid #E2E8F0', borderRadius: 8,
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        cursor: 'pointer', transition: 'all 0.2s', background: 'var(--color-surface)'
                      }}
                      onClick={() => {
                        onClose(); // Close the modal
                        navigate(`/tasks/view/${task.id}`);
                      }}
                      onMouseEnter={e => (e.currentTarget.style.borderColor = '#10B981')}
                      onMouseLeave={e => (e.currentTarget.style.borderColor = '#E2E8F0')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <CheckCircle size={24} color={task.status === 'completed' ? '#10B981' : '#CBD5E1'} strokeWidth={1.5} />
                        <div>
                          <div style={{ fontWeight: 600, color: '#0F172A', marginBottom: 4 }}>{task.title}</div>
                          <div style={{ fontSize: 13, color: '#64748B', textTransform: 'capitalize' }}>
                            {task.task_type ? String(task.task_type).replace('_', ' ') : 'Task'} • {task.priority || 'Medium'} priority {task.estimated_hours ? `• ${formatHours(task.estimated_hours)}` : ''} {task.assignee_name ? <span>• Assigned to <strong style={{ color: '#0F172A' }}>{task.assignee_name}</strong></span> : <span>• Unassigned</span>}
                          </div>
                        </div>
                      </div>
                      <span style={{
                        padding: '4px 12px', borderRadius: 16, fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                        background: task.status === 'completed' ? '#ECFDF5' : '#F1F5F9',
                        color: task.status === 'completed' ? '#10B981' : '#64748B'
                      }}>
                        {task.status ? String(task.status).replace('_', ' ') : 'Unknown'}
                      </span>
                    </div>
                  ))}

                  {/* Predefined Tasks (Not yet instantiated) */}
                  {pendingPredefinedTasks.map((pt: any) => (
                    <div
                      key={`pt-${pt.id}`}
                      onClick={() => {
                        if (isAdminOrManager) {
                          setSelectedPrefillData(pt);
                          setIsTaskModalOpen(true);
                        }
                      }}
                      style={{
                        padding: '16px 20px', border: '1px solid #E2E8F0', borderRadius: 8,
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        background: 'var(--color-surface)', cursor: isAdminOrManager ? 'pointer' : 'default',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={e => {
                        if (isAdminOrManager) e.currentTarget.style.borderColor = '#10B981';
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.borderColor = '#E2E8F0';
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <CheckCircle size={24} color="#CBD5E1" strokeWidth={1.5} />
                        <div>
                          <div style={{ fontWeight: 600, color: '#0F172A', marginBottom: 4 }}>
                            {pt.name}
                            {pt.is_mandatory && (
                              <span style={{ marginLeft: 6, fontSize: 10, color: '#EF4444', fontWeight: 700 }} title="Mandatory">●</span>
                            )}
                          </div>
                          <div style={{ fontSize: 13, color: '#64748B', textTransform: 'capitalize' }}>
                            Predefined • {pt.priority || 'Medium'} priority {pt.estimated_hours ? `• ${formatHours(pt.estimated_hours)}` : ''}
                          </div>
                        </div>
                      </div>
                      <span style={{
                        padding: '4px 12px', borderRadius: 16, fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                        background: '#F1F5F9', color: '#64748B'
                      }}>
                        NOT CREATED
                      </span>
                    </div>
                  ))}
                </div>

                {/* Empty state */}
                {totalTasksCount === 0 && (
                  <div style={{ fontSize: 14, color: '#64748B', padding: '16px 0' }}>No tasks predefined or assigned yet.</div>
                )}
              </div>

              {/* Activity History */}
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0F172A', marginBottom: 16, borderBottom: '1px solid #F1F5F9', paddingBottom: 12 }}>Activity History</h3>
                {!history ? (
                  <div style={{ padding: '16px 20px', border: '1px solid #E2E8F0', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12, color: '#64748B', fontSize: 14 }}>
                    <History size={18} /> Loading history...
                  </div>
                ) : history.length === 0 ? (
                  <div style={{ padding: '16px 20px', border: '1px solid #E2E8F0', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12, color: '#64748B', fontSize: 14 }}>
                    <History size={18} /> No activity recorded yet.
                  </div>
                ) : (
                  <div className="activity-log-scroll" style={{
                    display: 'flex', flexDirection: 'column', gap: 12,
                    maxHeight: 'min(40vh, 320px)', overflowY: 'auto', overflowX: 'hidden', minWidth: 0,
                  }}>
                    {history.map((log: any) => (
                      <div key={log.id} style={{
                        display: 'flex', gap: 16, fontSize: 14, padding: '12px 16px',
                        background: '#F8FAFC', borderRadius: 8, minWidth: 0,
                      }}>
                        <div style={{ color: '#64748B', width: 100, flexShrink: 0 }}>
                          {new Date(log.timestamp).toLocaleDateString()}
                        </div>
                        <div style={{ color: '#334155', flex: 1, minWidth: 0, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                          <strong style={{ color: '#0F172A' }}>{log.actor}</strong> {log.action ? String(log.action).replace('_', ' ') : 'updated'}
                          {log.change_reason && (
                            <div style={{ marginTop: 4, fontSize: 12, color: '#64748B', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                              {log.change_reason}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          ) : null}
        </div>

        {/* Footer Actions */}
        <div style={{ padding: '20px 32px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: 12, background: 'var(--color-surface)' }}>
          <button className="btn" style={{ background: 'var(--color-surface)', border: '1px solid #E2E8F0', color: '#0F172A', fontWeight: 600, padding: '8px 24px', borderRadius: 8 }} onClick={onClose} disabled={completing}>Close</button>
          {stage?.status !== 'completed' && stage?.status !== 'skipped' ? (
            <button
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, padding: '8px 24px', borderRadius: 8, opacity: completing ? 0.7 : 1 }}
              onClick={handleMarkCompleteClick}
              disabled={completing}
            >
              <CheckCircle size={18} /> Mark as Complete
            </button>
          ) : (
            <button className="btn btn-primary" style={{ fontWeight: 600, padding: '8px 24px', borderRadius: 8 }} onClick={onClose}>
              View Stage Details
            </button>
          )}
        </div>

      </div>

      {/* Pending-tasks Complete / Skip — reason + file in the same prompt */}
      {confirmPending && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="sprint-stage-complete-confirm-title"
          style={{
            position: 'fixed', inset: 0, zIndex: 1100,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
          }}
          onClick={() => !completing && resetPendingConfirm()}
        >
          <div
            style={{
              width: '100%', maxWidth: 720, maxHeight: 'calc(100vh - 48px)',
              background: '#fff', borderRadius: 16, overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
              display: 'flex', flexDirection: 'column',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '24px 24px 16px', display: 'flex', alignItems: 'flex-start', gap: 16 }}>
              <div style={{
                width: 48, height: 48, borderRadius: '50%', background: '#fef3c7', color: '#d97706',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 id="sprint-stage-complete-confirm-title" style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                  Complete or Skip &quot;{stage?.name || 'Stage'}&quot;?
                </h3>
                <p style={{ margin: '6px 0 0', fontSize: 14, color: '#64748b' }}>
                  Do you want to Complete this Stage or Skip this Stage?
                </p>
              </div>
            </div>

            <div style={{ padding: '0 24px 8px', overflow: 'auto', flex: 1 }}>
              <div style={{
                background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10,
                padding: '12px 16px', marginBottom: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
              }}>
                <span style={{ fontWeight: 600, color: '#92400e', fontSize: 14 }}>{stage?.name}</span>
                <span style={{
                  background: '#f59e0b', color: '#fff', borderRadius: 999, fontSize: 12, fontWeight: 600,
                  padding: '6px 12px',
                }}>
                  {pendingCount} of {totalTasksCountCalc || pendingCount} tasks are incomplete
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  ...incompleteTasks.map((t: any) => ({
                    key: String(t.id),
                    title: t.title,
                    status: String(t.status || 'created').replace(/_/g, ' '),
                  })),
                  ...pendingPredefinedTasks.map((pt: any) => ({
                    key: `pt-${pt.id}`,
                    title: pt.name,
                    status: 'not created',
                  })),
                ].slice(0, pendingVisibleCount).map((row) => (
                  <div
                    key={row.key}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                      padding: '12px 16px', border: '1px solid #e2e8f0', borderRadius: 10, fontSize: 14,
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#334155', minWidth: 0 }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', border: '2px solid #d97706', flexShrink: 0 }} />
                      <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.title}</span>
                    </span>
                    <span style={{
                      background: '#fef3c7', color: '#b45309', borderRadius: 999, fontSize: 11, fontWeight: 700,
                      padding: '5px 10px', textTransform: 'uppercase', flexShrink: 0,
                    }}>
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8,
                fontSize: 13, color: '#64748b', padding: '12px 0 8px',
              }}>
                <span>Showing {Math.min(pendingVisibleCount, pendingCount)} of {pendingCount} incomplete tasks</span>
                {pendingVisibleCount < pendingCount && (
                  <button
                    type="button"
                    className="btn"
                    style={{ fontSize: 13, padding: '6px 14px', borderRadius: 999, border: '1px solid #e2e8f0', background: '#fff' }}
                    onClick={() => setPendingVisibleCount((c) => c + 10)}
                  >
                    Load more ({pendingCount - pendingVisibleCount} remaining)
                  </button>
                )}
              </div>

              <div style={{ padding: '4px 0 12px' }}>
                <label htmlFor="sprint-mark-complete-reason" style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 8 }}>
                  Comment / reason <span style={{ fontWeight: 400, color: '#94a3b8' }}>(optional)</span>
                </label>
                <textarea
                  id="sprint-mark-complete-reason"
                  rows={3}
                  placeholder="Add context for this stage change…"
                  value={confirmReason}
                  disabled={completing}
                  onChange={(e) => setConfirmReason(e.target.value)}
                  style={{
                    width: '100%', fontSize: 14, borderRadius: 10, border: '1px solid #e2e8f0',
                    padding: 12, resize: 'vertical', minHeight: 80, maxHeight: 160, boxSizing: 'border-box',
                  }}
                />
                <div style={{ marginTop: 12 }}>
                  <label htmlFor="sprint-mark-complete-file" style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 8 }}>
                    Attach document{' '}
                    <span style={{ fontWeight: 400, color: '#94a3b8' }}>
                      (optional — max {DOCUMENT_MAX_BYTES / (1024 * 1024)} MB)
                    </span>
                  </label>
                  <input
                    id="sprint-mark-complete-file"
                    ref={confirmFileInputRef}
                    type="file"
                    disabled={completing}
                    onChange={(e) => handleConfirmFilePick(e.target.files?.[0] || null)}
                    style={{ width: '100%', fontSize: 14, borderRadius: 10, border: '1px solid #e2e8f0', padding: 8, boxSizing: 'border-box' }}
                  />
                  {confirmFile && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 12, color: '#475569' }}>
                      <Paperclip size={14} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={confirmFile.name}>{confirmFile.name}</span>
                      <button
                        type="button"
                        disabled={completing}
                        onClick={() => {
                          handleConfirmFilePick(null);
                          if (confirmFileInputRef.current) confirmFileInputRef.current.value = '';
                        }}
                        style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 12 }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  {confirmFileError && (
                    <div style={{ color: '#dc2626', fontSize: 12, marginTop: 4 }}>{confirmFileError}</div>
                  )}
                </div>
              </div>
            </div>

            <div style={{
              display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
              background: '#f8fafc', borderTop: '1px solid #e2e8f0', padding: '16px 24px',
            }}>
              <button
                type="button"
                className="btn"
                disabled={completing}
                onClick={resetPendingConfirm}
                style={{ height: 44, padding: '0 20px', borderRadius: 10, fontSize: 15, border: '1px solid #e2e8f0', background: '#fff' }}
              >
                Cancel
              </button>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={completing}
                  onClick={() => void finalizeStage('skip', {
                    reason: confirmReason,
                    file: confirmFile,
                    resolvePending: true,
                  })}
                  style={{
                    height: 44, padding: '0 20px', borderRadius: 10, fontSize: 15, fontWeight: 600,
                    background: '#fff', color: '#b45309', border: '1px solid #f59e0b',
                    display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer',
                  }}
                  title="Mark this stage and its pending tasks as skipped"
                >
                  <SkipForward size={16} /> Skip Stage
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={completing}
                  onClick={() => void finalizeStage('complete', {
                    reason: confirmReason,
                    file: confirmFile,
                    resolvePending: true,
                  })}
                  style={{
                    height: 44, padding: '0 22px', borderRadius: 10, fontSize: 15, fontWeight: 600,
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                  }}
                  title="Mark this stage completed and complete its pending tasks"
                >
                  <CheckCircle size={16} /> {completing ? 'Saving…' : 'Complete Stage'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {isTaskModalOpen && (
        <TaskModal 
          isOpen={isTaskModalOpen} 
          onClose={() => {
            setIsTaskModalOpen(false);
            setSelectedTask(null);
            setSelectedPrefillData(null);
          }} 
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['projects'] });
            queryClient.invalidateQueries({ queryKey: ['project'] });
            queryClient.invalidateQueries({ queryKey: ['stage', stageId] });
            setIsTaskModalOpen(false);
            setSelectedTask(null);
            setSelectedPrefillData(null);
          }}
          task={selectedTask}
          prefillData={selectedPrefillData}
          projectId={stage?.project}
          stageInstanceId={stageId ?? undefined}
        />
      )}
      
      <EditStageModal 
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        stageId={stageId!}
        stageData={stage}
      />
    </div>
  );
}
