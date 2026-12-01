import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { hasPermission, Role } from '../../lib/permissions';
import { StageModal } from '../../components/configuration/StageModal';
import { PredefinedTaskModal } from '../../components/configuration/PredefinedTaskModal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ChevronLeft, Plus, Edit2, Trash2, Clock, Users, Activity, FileText, MoveUp, MoveDown, Layers, ChevronDown, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { ArchiveIcon } from '../../components/icons/ArchiveIcon';

export const WorkflowDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, permissions } = useAuth();
  const canCreateStages = user && hasPermission(user.role as Role, 'canCreateStages', permissions);
  const canEditStages = user && hasPermission(user.role as Role, 'canEditStages', permissions);
  const canDeleteStages = user && hasPermission(user.role as Role, 'canDeleteStages', permissions);
  const canManageStageTasks = canEditStages || canDeleteStages;

  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState<'stages' | 'audit'>('stages');
  
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [editStageData, setEditStageData] = useState<any>(null);
  
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editTaskData, setEditTaskData] = useState<any>(null);
  const [activeStageId, setActiveStageId] = useState<string>('');
  const [confirmArchive, setConfirmArchive] = useState<{ id: string, type: 'stage' | 'task' | 'delete-stage', name: string } | null>(null);
  const [expandedStages, setExpandedStages] = useState<string[]>([]);

  const dragItem = React.useRef<number | null>(null);
  const dragOverItem = React.useRef<number | null>(null);

  const handleDragSort = async () => {
    if (dragItem.current === null || dragOverItem.current === null || dragItem.current === dragOverItem.current || !workflow.stages) {
      dragItem.current = null;
      dragOverItem.current = null;
      return;
    }
    
    const stages = [...workflow.stages].sort((a, b) => a.order - b.order);
    const draggedStage = stages.splice(dragItem.current, 1)[0];
    stages.splice(dragOverItem.current, 0, draggedStage);
    
    const stageIds = stages.map(s => s.id);
    
    try {
      await api.post('/product-types/v1/stage-definition-reorder/', {
        workflow_id: id,
        stage_ids: stageIds
      });
      queryClient.invalidateQueries({ queryKey: ['workflow', id] });
      toast.success('Stages reordered');
    } catch (error) {
      toast.error('Failed to reorder stages');
    }
    
    dragItem.current = null;
    dragOverItem.current = null;
  };

  const toggleStage = (stageId: string) => {
    setExpandedStages(prev => 
      prev.includes(stageId) ? prev.filter(id => id !== stageId) : [...prev, stageId]
    );
  };

  const { data: workflow, isLoading } = useQuery({
    queryKey: ['workflow', id],
    queryFn: async () => {
      const res = await api.get(`/product-types/v1/workflow-templates-retrieve-update-destroy/${id}/`);
      return res.data;
    },
    enabled: !!id
  });

  const { data: auditLogs } = useQuery({
    queryKey: ['workflow-audit', id],
    queryFn: async () => {
      const res = await api.get(`/activity-log/v1/activity-logs-list/?object_type=WorkflowTemplate&object_id=${id}`);
      return res.data?.results || (Array.isArray(res.data) ? res.data : []);
    },
    enabled: activeTab === 'audit' && !!id
  });

  if (isLoading) return <div style={{ padding: 40, textAlign: 'center' }}>Loading...</div>;
  if (!workflow) return <div style={{ padding: 40, textAlign: 'center' }}>Workflow not found</div>;

  const handleBack = () => {
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/configuration/workflows');
    }
  };

  const handleAddStage = () => {
    setEditStageData(null);
    setIsStageModalOpen(true);
  };

  const handleEditStage = (stage: any) => {
    setEditStageData(stage);
    setIsStageModalOpen(true);
  };

  const handleAddTask = (stageId: string) => {
    setActiveStageId(stageId);
    setEditTaskData(null);
    setIsTaskModalOpen(true);
  };

  const handleEditTask = (task: any, stageId: string) => {
    setActiveStageId(stageId);
    setEditTaskData(task);
    setIsTaskModalOpen(true);
  };

  const handleMoveStage = async (index: number, direction: 'up' | 'down') => {
    if (!workflow.stages) return;
    
    const stages = [...workflow.stages].sort((a, b) => a.order - b.order);
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    
    if (newIndex < 0 || newIndex >= stages.length) return;
    
    // Swap
    const temp = stages[index];
    stages[index] = stages[newIndex];
    stages[newIndex] = temp;
    
    const stageIds = stages.map(s => s.id);
    
    try {
      await api.post('/product-types/v1/stage-definition-reorder/', {
        workflow_id: id,
        stage_ids: stageIds
      });
      queryClient.invalidateQueries({ queryKey: ['workflow', id] });
    } catch (error) {
      toast.error('Failed to reorder stages');
    }
  };

  const confirmAction = async () => {
    if (!confirmArchive) return;
    try {
      if (confirmArchive.type === 'stage') {
        await api.post(`/product-types/v1/stage-definition-archive/${confirmArchive.id}/`);
        toast.success('Stage archived');
      } else if (confirmArchive.type === 'delete-stage') {
        await api.delete(`/product-types/v1/stage-definitions-retrieve-update-destroy/${confirmArchive.id}/`);
        toast.success('Stage deleted');
      } else {
        await api.delete(`/product-types/v1/predefined-tasks-retrieve-update-destroy/${confirmArchive.id}/`);
        toast.success('Task deleted');
      }
      queryClient.invalidateQueries({ queryKey: ['workflow', id] });
      setConfirmArchive(null);
    } catch (error) {
      toast.error('Operation failed');
    }
  };

  const sortedStages = [...(workflow.stages || [])].sort((a, b) => a.order - b.order).filter(s => s.is_active);

  return (
    <div className="workflow-details-page">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button className="icon-btn" onClick={handleBack} style={{ background: 'var(--color-surface)', border: '1px solid var(--border-color)' }}>
            <ChevronLeft size={20} />
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <h1 className="page-title" style={{ margin: 0 }}>{workflow.name}</h1>
              <span className={`status-badge status-${workflow.is_active ? 'active' : 'inactive'}`}>
                {workflow.is_active ? 'Active' : 'Archived'}
              </span>
            </div>
            <p className="page-subtitle" style={{ margin: '4px 0 0 0' }}>{workflow.code}</p>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 24, alignItems: 'start' }}>
        {/* Left Column: Details */}
        <div className="card">
          <div className="card-header">
            <h3>Workflow Details</h3>
          </div>
          <div className="card-body">
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>Description</div>
              <div style={{ fontSize: 14 }}>{workflow.description || 'No description provided.'}</div>
            </div>
            <hr style={{ borderTop: '1px solid var(--border-color)', margin: '16px 0' }} />
            <div style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
              <Users size={14} /> Created By: <span style={{ color: 'var(--text-primary)' }}>{workflow.created_by_name || 'System'}</span>
            </div>
            <div style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
              <Clock size={14} /> Created At: <span style={{ color: 'var(--text-primary)' }}>{new Date(workflow.created_at).toLocaleString()}</span>
            </div>
            <div style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
              <Edit2 size={14} /> Last Modified By: <span style={{ color: 'var(--text-primary)' }}>{workflow.last_modified_by_name || '-'}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Stages & Tasks / Audit */}
        <div className="card" style={{ padding: 0 }}>
          <div className="tabs" style={{ padding: '0 24px', borderBottom: '1px solid var(--border-color)' }}>
            <button 
              className={`tab ${activeTab === 'stages' ? 'active' : ''}`}
              onClick={() => setActiveTab('stages')}
            >
              <Layers size={16} /> Stages & Tasks
            </button>
            <button 
              className={`tab ${activeTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              <Activity size={16} /> Audit Log
            </button>
          </div>

          <div style={{ padding: 24 }}>
            {activeTab === 'stages' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                  <h3 style={{ margin: 0 }}>Workflow Stages</h3>
                  {canCreateStages && (
                    <button className="btn btn-primary btn-sm" onClick={handleAddStage}>
                      <Plus size={16} /> Add Stage
                    </button>
                  )}
                </div>

                {sortedStages.length === 0 ? (
                  <div className="empty-state" style={{ padding: '40px 20px' }}>
                    <div className="empty-state-icon">
                      <Layers size={32} />
                    </div>
                    <h3>No stages configured</h3>
                    <p>Add your first stage to start building this workflow.</p>
                  </div>
                ) : (
                  <div className="stage-list" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {sortedStages.map((stage: any, index: number) => (
                      <div 
                        key={stage.id} 
                        style={{ border: '1px solid var(--border-color)', borderRadius: 8, overflow: 'hidden' }}
                        draggable={!!canEditStages}
                        onDragStart={(e) => {
                          dragItem.current = index;
                          // Required for Firefox
                          if (e.dataTransfer) {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/html', e.currentTarget.outerHTML);
                          }
                        }}
                        onDragEnter={() => dragOverItem.current = index}
                        onDragEnd={handleDragSort}
                        onDragOver={(e) => e.preventDefault()}
                      >
                        <div 
                          style={{ 
                            padding: '12px 16px', 
                            background: '#f8fafc', 
                            borderBottom: '1px solid var(--border-color)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: 'pointer'
                          }}
                          onClick={() => toggleStage(stage.id)}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            {expandedStages.includes(stage.id) ? <ChevronUp size={16} color="var(--text-secondary)" /> : <ChevronDown size={16} color="var(--text-secondary)" />}
                            <div style={{ 
                              width: 24, height: 24, borderRadius: '50%', 
                              background: stage.color || '#3B82F6', 
                              color: '#fff', display: 'flex', alignItems: 'center', 
                              justifyContent: 'center', fontSize: 12, fontWeight: 'bold' 
                            }}>
                              {index + 1}
                            </div>
                            <div>
                              <div style={{ fontWeight: 600 }}>{stage.name}</div>
                              {(stage.expected_duration_days > 0 || stage.invoice_trigger) && (
                                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                                  {stage.expected_duration_days > 0 ? `Duration: ${stage.expected_duration_days} days` : ''} 
                                  {stage.expected_duration_days > 0 && stage.invoice_trigger ? ' • ' : ''}
                                  {stage.invoice_trigger ? 'Invoice Trigger' : ''}
                                </div>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                            {canEditStages && (
                              <>
                                <button className="icon-btn" onClick={() => handleMoveStage(index, 'up')} disabled={index === 0} title="Move Up">
                                  <MoveUp size={16} />
                                </button>
                                <button className="icon-btn" onClick={() => handleMoveStage(index, 'down')} disabled={index === sortedStages.length - 1} title="Move Down">
                                  <MoveDown size={16} />
                                </button>
                                <button className="icon-btn" onClick={() => handleEditStage(stage)} title="Edit Stage">
                                  <Edit2 size={16} />
                                </button>
                                <button className="icon-btn" onClick={() => setConfirmArchive({ id: stage.id, type: 'stage', name: stage.name })} title="Archive Stage">
                                  <ArchiveIcon size={16} />
                                </button>
                              </>
                            )}
                            {canDeleteStages && (
                              <button className="icon-btn" style={{ color: 'var(--color-danger)' }} onClick={() => setConfirmArchive({ id: stage.id, type: 'delete-stage', name: stage.name })} title="Delete Stage">
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </div>
                        
                        {expandedStages.includes(stage.id) && (
                          <div style={{ padding: '16px' }} onClick={(e) => e.stopPropagation()}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>PREDEFINED TASKS</div>
                            {canCreateStages && (
                              <button 
                                onClick={() => handleAddTask(stage.id)}
                                style={{ fontSize: 12, color: 'var(--primary-color)', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                              >
                                <Plus size={14} /> Add Task
                              </button>
                            )}
                          </div>
                          
                          {(!stage.predefined_tasks || stage.predefined_tasks.length === 0) ? (
                            <div style={{ fontSize: 13, color: 'var(--text-tertiary)', fontStyle: 'italic', padding: '8px 0' }}>
                              No tasks defined for this stage yet.
                            </div>
                          ) : (
                            <table className="table" style={{ margin: 0 }}>
                              <thead>
                                <tr>
                                  <th style={{ padding: '8px 12px' }}>Task Name</th>
                                  <th style={{ padding: '8px 12px', width: '100px' }}>Est. Hours</th>
                                  <th style={{ padding: '8px 12px', width: '100px' }}>Priority</th>
                                  {canManageStageTasks && <th style={{ padding: '8px 12px', width: '80px', textAlign: 'right' }}>Actions</th>}
                                </tr>
                              </thead>
                              <tbody>
                                {stage.predefined_tasks.map((task: any) => (
                                  <tr key={task.id}>
                                    <td style={{ padding: '8px 12px' }}>
                                      <div style={{ fontSize: 13, fontWeight: 500 }}>{task.name}</div>
                                      {task.reviewer_name && <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Reviewer: {task.reviewer_name}</div>}
                                    </td>
                                    <td style={{ padding: '8px 12px', fontSize: 13 }}>{task.estimated_hours || '-'}</td>
                                    <td style={{ padding: '8px 12px' }}>
                                      <span className={`priority-badge priority-${task.priority.toLowerCase()}`} style={{ fontSize: 11, padding: '2px 6px' }}>
                                        {task.priority}
                                      </span>
                                    </td>
                                    {canManageStageTasks && (
                                      <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                                          {canEditStages && (
                                            <button className="icon-btn" onClick={() => handleEditTask(task, stage.id)} style={{ padding: 4 }}>
                                              <Edit2 size={14} />
                                            </button>
                                          )}
                                          {canDeleteStages && (
                                            <button className="icon-btn" onClick={() => setConfirmArchive({ id: task.id, type: 'task', name: task.name })} style={{ padding: 4 }}>
                                              <Trash2 size={14} />
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    )}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                      )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'audit' && (
              <div>
                <h3 style={{ margin: '0 0 20px 0' }}>Workflow Audit Log</h3>
                {(!auditLogs || auditLogs.length === 0) ? (
                  <div className="empty-state" style={{ padding: '40px 20px' }}>
                    <div className="empty-state-icon">
                      <FileText size={32} />
                    </div>
                    <p>No audit records found for this workflow.</p>
                  </div>
                ) : (
                  <div className="activity-log-scroll" style={{ maxHeight: 'min(70vh, 640px)', overflowY: 'auto', overflowX: 'hidden', minWidth: 0 }}>
                    <table className="table activity-log-table" style={{ tableLayout: 'fixed', width: '100%' }}>
                      <thead>
                        <tr>
                          <th>Date & Time</th>
                          <th>User</th>
                          <th>Action</th>
                          <th>Component</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.map((log: any) => (
                          <tr key={log.id}>
                            <td style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{new Date(log.created_at).toLocaleString()}</td>
                            <td style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{log.actor_name || 'System'}</td>
                            <td>
                              <span style={{ 
                                background: '#f1f5f9', padding: '4px 8px', 
                                borderRadius: 4, fontSize: 12, fontWeight: 500,
                                textTransform: 'capitalize', display: 'inline-block',
                                overflowWrap: 'anywhere', wordBreak: 'break-word',
                              }}>
                                {log.action.replace('_', ' ')}
                              </span>
                            </td>
                            <td style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{log.object_repr}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <StageModal
        isOpen={isStageModalOpen}
        onClose={() => setIsStageModalOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['workflow', id] })}
        editData={editStageData}
        workflowId={id!}
        nextOrder={sortedStages.length > 0 ? sortedStages[sortedStages.length - 1].order + 1 : 0}
      />

      <PredefinedTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['workflow', id] })}
        editData={editTaskData}
        stageId={activeStageId}
      />

      <ConfirmDialog
        isOpen={!!confirmArchive}
        title={confirmArchive?.type === 'delete-stage' ? "Confirm Delete" : "Confirm Action"}
        message={`Are you sure you want to ${confirmArchive?.type === 'stage' ? 'archive' : 'delete'} "${confirmArchive?.name}"? ${confirmArchive?.type === 'stage' ? 'This will hide it from future projects.' : 'This action cannot be undone.'}`}
        confirmText={confirmArchive?.type === 'stage' ? 'Archive' : 'Delete'}
        isDestructive={confirmArchive?.type !== 'stage'}
        onConfirm={confirmAction}
        onCancel={() => setConfirmArchive(null)}
      />
    </div>
  );
};

export default WorkflowDetailsPage;
