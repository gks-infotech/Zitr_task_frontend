import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import StageTimeline from '../../components/projects/StageTimeline';
import StageDetailsModal from '../../components/projects/StageDetailsModal';
import { TaskModal } from '../../components/TaskModal';
import { TaskProgressModal } from '../../components/TaskProgressModal';
import { SubtaskProgressModal } from '../../components/SubtaskProgressModal';
import { ReviewModal } from '../../components/ReviewModal';
import { CreateStageInstanceModal } from '../../components/projects/CreateStageInstanceModal';
import { EditStageModal } from '../../components/projects/EditStageModal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import toast from 'react-hot-toast';
import { Plus, CheckCircle2, ListTodo, Clock, Search, X, ChevronDown } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { formatHours } from '../../utils/formatHours';
import { StageTasksSection, type TaskRowHandlers } from '../../components/projects/ProjectTaskListSections';
import { invalidateAllTaskQueries } from '../../utils/invalidateTasks';
import { useAuth } from '../../contexts/AuthContext';
import { usePermission } from '../../hooks/usePermission';

export default function ProjectStagesView({
  projectId,
  stages,
  project,
  viewType,
  canEditProject = true,
}: {
  projectId: string;
  stages: any[];
  project?: any;
  viewType?: 'stages' | 'tasks';
  /** False for assignee-only (implied) project access — hide add/edit project chrome. */
  canEditProject?: boolean;
}) {
  const location = useLocation();
  const { user } = useAuth();
  const { canCreateTask, canCreateStages, canCreateReviews } = usePermission();
  const showAddTask = canEditProject && canCreateTask;
  const showAddStage = canEditProject && canCreateStages;
  const showAddReview = canEditProject && canCreateReviews;
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);

  React.useEffect(() => {
    if (location.state?.openStageName && stages) {
      const targetStage = stages.find(s => {
        const sn = s.name || s.stage_definition_name || s.title || s.stage_name;
        return sn === location.state.openStageName;
      });
      if (targetStage) {
        setSelectedStageId(targetStage.id);
        window.history.replaceState({}, document.title);
      }
    }
  }, [location.state, stages]);

  React.useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isCreateStageModalOpen, setIsCreateStageModalOpen] = useState(false);
  const [editingStageId, setEditingStageId] = useState<string | null>(null);
  const [deletingStageId, setDeletingStageId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<any | null>(null);
  const [pendingCompletedAction, setPendingCompletedAction] = useState<'task' | 'stage' | null>(null);
  const [progressTask, setProgressTask] = useState<any | null>(null);
  const [progressSubtask, setProgressSubtask] = useState<any | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
  const queryClient = useQueryClient();

  const invalidateProjectTaskCaches = () => {
    invalidateAllTaskQueries(queryClient, { projectId });
  };

  const isTaskBased = viewType === 'tasks' || project?.work_model === 'task_based' || !stages || stages.length === 0;
  const isWorkflowProject = project?.work_model === 'workflow_based';

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Persist collapsed stages per project in localStorage so stage visibility is remembered across page visits
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(`zitrflow_project_collapsed_stages_${projectId}`);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to parse collapsed stages from localStorage', e);
    }
    return {};
  });

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(`zitrflow_project_collapsed_stages_${projectId}`);
      setCollapsedStages(saved ? JSON.parse(saved) : {});
    } catch (e) {
      setCollapsedStages({});
    }
  }, [projectId]);

  const updateCollapsedStages = (updater: (prev: Record<string, boolean>) => Record<string, boolean>) => {
    setCollapsedStages((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(`zitrflow_project_collapsed_stages_${projectId}`, JSON.stringify(next));
      } catch (e) {
        console.error('Failed to save collapsed stages to localStorage', e);
      }
      return next;
    });
  };

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleClearSearch = () => {
    setSearchQuery('');
    setDebouncedSearch('');
  };

  const trimmedSearch = debouncedSearch.trim();
  const isSearching = !!trimmedSearch;

  const { data: searchResultsCount, isLoading: isSearchCountLoading } = useQuery({
    queryKey: ['project_tasks_search_count', projectId, trimmedSearch],
    queryFn: async () => {
      const res = await api.get(`/tasks/v1/tasks-list/?project=${projectId}&search=${encodeURIComponent(trimmedSearch)}&page_size=1`);
      return Number(res.data?.count) || 0;
    },
    enabled: !!projectId && isTaskBased && isSearching,
    staleTime: 30_000,
  });

  // Lightweight KPI aggregates — no page_size=500 task dump on the Tasks tab.
  const { data: taskStats } = useQuery({
    queryKey: ['project_task_stats', projectId],
    queryFn: async () => (await api.get(`/tasks/v1/tasks-list/?project=${projectId}&stats_only=true`)).data,
    enabled: !!projectId && isTaskBased,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const { data: subtaskStats } = useQuery({
    queryKey: ['project_subtask_stats', projectId],
    queryFn: async () => (await api.get(`/tasks/v1/subtasks-list/?project=${projectId}&stats_only=true`)).data,
    enabled: !!projectId && isTaskBased,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  const stagesById = React.useMemo(() => {
    const map: Record<string, { owner?: string | null; owner_id?: string | null }> = {};
    for (const s of stages || []) {
      if (s?.id != null) {
        map[String(s.id)] = { owner: s.owner ?? null, owner_id: s.owner ?? null };
      }
    }
    return map;
  }, [stages]);

  const taskRowHandlers: TaskRowHandlers = {
    openDropdownId,
    setOpenDropdownId,
    setProgressTask,
    setProgressSubtask,
    setDeletingTaskId,
    expandedTasks,
    setExpandedTasks,
    showStageBadge: false,
    searchQuery: trimmedSearch,
    currentUser: user,
    project: project ? { owner: project.owner ?? null, owner_id: project.owner ?? null } : null,
    stagesById,
  };

  const handleAddAction = (actionType: 'task' | 'stage') => {
    if (project?.status === 'completed') {
      setPendingCompletedAction(actionType);
    } else {
      if (actionType === 'task') {
        setEditingTask(null);
        setIsTaskModalOpen(true);
      } else {
        setIsCreateStageModalOpen(true);
      }
    }
  };

  if (isTaskBased) {
    const totalTasks = Number(taskStats?.total) || Number(project?.total_tasks) || 0;
    const completedTasks = Number(taskStats?.completed) || Number(project?.completed_tasks) || 0;
    const taskProgress = totalTasks > 0
      ? Math.round(Number(taskStats?.avg_completion) || (completedTasks / totalTasks) * 100)
      : (Number(project?.completion_percentage) || 0);
    const totalHours = Number(taskStats?.estimated_hours) || 0;
    const actualHours = Number(taskStats?.actual_hours) || 0;

    const totalSubtasks = Number(subtaskStats?.total) || 0;
    const completedSubtasksCount = Number(subtaskStats?.completed) || 0;
    const subtaskProgress = totalSubtasks > 0
      ? Math.round((completedSubtasksCount / totalSubtasks) * 100)
      : 0;
    const totalSubtaskHours = Number(subtaskStats?.estimated_hours) || 0;
    const totalSubtaskActualHours = Number(subtaskStats?.actual_hours) || 0;

    const orderedStages = [...(stages || [])].sort((a: any, b: any) => (a.order || 0) - (b.order || 0));

    return (
      <div style={{ padding: '0px 0' }}>
        <div className="card" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 4px 0', color: '#1e293b' }}>
                {totalSubtasks > 0 ? 'Tasks / Actions' : 'Project Tasks'}
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                {totalSubtasks > 0 ? 'Manage all tasks and actions within this project.' : 'Manage all tasks within this project.'}
              </p>
            </div>
            {(showAddReview || showAddTask) && (
              <div style={{ display: 'flex', gap: '8px' }}>
                {showAddReview && (
                  <button className="btn btn-secondary btn-sm" onClick={() => setIsReviewModalOpen(true)}>
                    <Plus size={16} /> Add Review
                  </button>
                )}
                {showAddTask && (
                  <button className="btn btn-primary btn-sm" onClick={() => handleAddAction('task')}>
                    <Plus size={16} /> Add Task
                  </button>
                )}
              </div>
            )}
          </div>

          {/* KPI Dashboard */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 32 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
              <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)' }}>
                <div style={{ position: 'relative', width: 36, height: 36, flexShrink: 0 }}>
                  <svg viewBox="0 0 36 36" width="36" height="36" style={{ transform: 'rotate(-90deg)' }}>
                    <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#f1f5f9" strokeWidth="3" />
                    <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#10b981" strokeWidth="3" strokeDasharray={`${taskProgress || 0}, 100`} strokeLinecap="round" />
                  </svg>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Overall Task Progress</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{taskProgress || 0}%</div>
                  <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Completion Rate</div>
                </div>
              </div>

              <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)' }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: '#eff6ff', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ListTodo size={18} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Tasks Completed</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{completedTasks} / {totalTasks}</div>
                  <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Tasks Done</div>
                </div>
              </div>

              <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)' }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: '#fffbeb', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Clock size={18} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Task Est. Hours</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{formatHours(totalHours)}</div>
                  <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Total Allocated</div>
                </div>
              </div>

              <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)' }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: '#f5f3ff', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Clock size={18} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Task Actual Time</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }} title={`${Number(actualHours.toFixed(2))} hours`}>{formatHours(actualHours)}</div>
                  <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Total Actual</div>
                </div>
              </div>
            </div>

            {totalSubtasks > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
                <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)' }}>
                  <div style={{ position: 'relative', width: 36, height: 36, flexShrink: 0 }}>
                    <svg viewBox="0 0 36 36" width="36" height="36" style={{ transform: 'rotate(-90deg)' }}>
                      <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#f1f5f9" strokeWidth="3" />
                      <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#8b5cf6" strokeWidth="3" strokeDasharray={`${subtaskProgress || 0}, 100`} strokeLinecap="round" />
                    </svg>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Action Progress</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{subtaskProgress || 0}%</div>
                    <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Completion Rate</div>
                  </div>
                </div>

                <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: '#f5f3ff', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <ListTodo size={18} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Actions Completed</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{completedSubtasksCount} / {totalSubtasks}</div>
                    <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Actions Done</div>
                  </div>
                </div>

                {/* Same rectangular style as sibling KPI cards (borderRadius: 10) */}
                <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)', minHeight: 64, boxSizing: 'border-box', width: '100%' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: '#f5f3ff', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Clock size={18} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Action Est. Hours</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{formatHours(totalSubtaskHours)}</div>
                    <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Total Allocated</div>
                  </div>
                </div>

                <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)', minHeight: 64, boxSizing: 'border-box', width: '100%' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: '#f5f3ff', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Clock size={18} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Action Actual Hours</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }} title={`${Number(totalSubtaskActualHours.toFixed(2))} hours`}>{formatHours(totalSubtaskActualHours)}</div>
                    <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Total Actual</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Project Task List — server-paginated per stage (page_size=15) */}
          {totalTasks === 0 ? (
            <div style={{ padding: 48, textAlign: 'center', background: '#f8fafc', borderRadius: 12, border: '1px dashed #cbd5e1' }}>
              <ListTodo size={40} color="var(--primary-color)" style={{ marginBottom: 12, opacity: 0.8 }} />
              <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', margin: '0 0 6px 0' }}>No Tasks Added Yet</h3>
              <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 20px 0' }}>
                {showAddTask
                  ? 'This project operates on a task-based workflow. Click below to add your first task.'
                  : 'This project operates on a task-based workflow. No tasks have been added yet.'}
              </p>
              {showAddTask && (
                <button className="btn btn-primary" onClick={() => handleAddAction('task')}>
                  <Plus size={16} /> Add Task
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: (isWorkflowProject && viewType === 'tasks') ? 24 : 12 }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
                marginBottom: (isWorkflowProject && viewType === 'tasks') ? -8 : 4,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: '#1e293b' }}>
                      Project Tasks
                    </span>
                    <span style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: isSearching ? '#2563eb' : '#64748b',
                      background: isSearching ? '#eff6ff' : '#f1f5f9',
                      padding: '2px 8px',
                      borderRadius: 12,
                    }}>
                      {isSearching
                        ? (isSearchCountLoading ? 'Searching…' : `${searchResultsCount ?? 0} found`)
                        : totalTasks}
                    </span>
                  </div>

                  {isWorkflowProject && viewType === 'tasks' && orderedStages.length > 1 && !isSearching && (
                    <button
                      type="button"
                      onClick={() => {
                        const allCollapsed = orderedStages.every((s: any) => !!collapsedStages[s.id]);
                        updateCollapsedStages(() => {
                          if (allCollapsed) {
                            return {};
                          } else {
                            const next: Record<string, boolean> = {};
                            orderedStages.forEach((s: any) => { next[s.id] = true; });
                            next['unassigned'] = true;
                            return next;
                          }
                        });
                      }}
                      className="btn btn-secondary btn-sm"
                      style={{
                        fontSize: 12,
                        padding: '3px 10px',
                        height: 28,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        color: '#475569',
                      }}
                      title={orderedStages.every((s: any) => !!collapsedStages[s.id]) ? 'Expand all stages' : 'Collapse all stages'}
                    >
                      <ChevronDown
                        size={14}
                        style={{
                          transform: orderedStages.every((s: any) => !!collapsedStages[s.id]) ? 'rotate(-90deg)' : 'rotate(0deg)',
                          transition: 'transform 0.2s ease',
                        }}
                      />
                      {orderedStages.every((s: any) => !!collapsedStages[s.id]) ? 'Expand All' : 'Collapse All'}
                    </button>
                  )}
                </div>

                {/* Search Bar */}
                <div style={{ position: 'relative', width: 320, maxWidth: '100%' }}>
                  <Search
                    size={16}
                    style={{
                      position: 'absolute',
                      left: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#94a3b8',
                      pointerEvents: 'none',
                    }}
                  />
                  <input
                    id="input-project-task-search"
                    type="text"
                    className="form-control"
                    style={{
                      paddingLeft: 36,
                      paddingRight: searchQuery ? 32 : 12,
                      height: 38,
                      fontSize: 13,
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: 'var(--color-surface, #fff)',
                      boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
                    }}
                    placeholder="Search tasks..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: '#94a3b8',
                        cursor: 'pointer',
                        padding: 4,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 4,
                      }}
                      title="Clear search"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>

              {isSearching && searchResultsCount === 0 && !isSearchCountLoading ? (
                <div style={{ padding: 48, textAlign: 'center', background: '#f8fafc', borderRadius: 12, border: '1px dashed #cbd5e1', marginTop: 8 }}>
                  <Search size={36} color="#94a3b8" style={{ marginBottom: 12, opacity: 0.6 }} />
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: '#1e293b', margin: '0 0 6px 0' }}>No matching tasks found</h3>
                  <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 16px 0' }}>
                    No tasks match &ldquo;{trimmedSearch}&rdquo;. Try checking the spelling or searching for a different keyword.
                  </p>
                  <button className="btn btn-secondary btn-sm" onClick={handleClearSearch}>
                    Clear Search
                  </button>
                </div>
              ) : isWorkflowProject && viewType === 'tasks' && orderedStages.length > 0 ? (
                <>
                  {orderedStages.map((stage: any) => (
                    <StageTasksSection
                      key={stage.id}
                      projectId={projectId}
                      stageId={stage.id}
                      stageName={stage.name}
                      stageOwnerId={stage.owner ?? null}
                      search={trimmedSearch}
                      handlers={taskRowHandlers}
                      isCollapsed={!trimmedSearch && !!collapsedStages[stage.id]}
                      onToggleCollapse={() => {
                        updateCollapsedStages((prev) => ({
                          ...prev,
                          [stage.id]: !prev[stage.id],
                        }));
                      }}
                    />
                  ))}
                  <StageTasksSection
                    projectId={projectId}
                    unassigned
                    stageName="Unassigned Tasks"
                    search={trimmedSearch}
                    handlers={taskRowHandlers}
                    isCollapsed={!trimmedSearch && !!collapsedStages['unassigned']}
                    onToggleCollapse={() => {
                      updateCollapsedStages((prev) => ({
                        ...prev,
                        unassigned: !prev['unassigned'],
                      }));
                    }}
                  />
                </>
              ) : (
                <StageTasksSection
                  projectId={projectId}
                  flat
                  search={trimmedSearch}
                  handlers={taskRowHandlers}
                />
              )}
            </div>
          )}
        </div>

        <TaskModal
          projectId={projectId}
          task={editingTask}
          isOpen={isTaskModalOpen}
          onClose={() => { setIsTaskModalOpen(false); setEditingTask(null); }}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['project', projectId] });
            invalidateProjectTaskCaches();
          }}
        />

        <ConfirmDialog
          isOpen={!!deletingTaskId}
          title="Delete Task"
          message="Are you sure you want to delete this task? This action cannot be undone."
          onConfirm={async () => {
            if (!deletingTaskId) return;
            try {
              await api.delete(`/tasks/v1/tasks-retrieve-update-destroy/${deletingTaskId}/`);
              toast.success('Task deleted successfully');
              queryClient.invalidateQueries({ queryKey: ['project', projectId] });
              invalidateProjectTaskCaches();
              setDeletingTaskId(null);
            } catch (error) {
              console.error(error);
              toast.error('Failed to delete task');
            }
          }}
          onCancel={() => setDeletingTaskId(null)}
          confirmText="Delete"
          isDestructive={true}
        />

        {progressTask && (
          <TaskProgressModal
            isOpen={!!progressTask}
            task={progressTask}
            onClose={() => setProgressTask(null)}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['project', projectId] });
              invalidateProjectTaskCaches();
              setProgressTask(null);
            }}
          />
        )}

        {progressSubtask && (
          <SubtaskProgressModal
            isOpen={!!progressSubtask}
            subtask={progressSubtask}
            onClose={() => setProgressSubtask(null)}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['project', projectId] });
              invalidateProjectTaskCaches();
              setProgressSubtask(null);
            }}
          />
        )}

        <ReviewModal
          projectId={projectId}
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['project', projectId] });
            invalidateProjectTaskCaches();
          }}
        />

        <ConfirmDialog
          isOpen={!!pendingCompletedAction}
          title="Project is Completed"
          message={`This project is currently marked as Completed. Adding a new ${pendingCompletedAction} will revert its status back to "In Progress" and decrease the completion percentage. Are you sure you want to proceed?`}
          onConfirm={() => {
            if (pendingCompletedAction === 'task') {
              setEditingTask(null);
              setIsTaskModalOpen(true);
            } else if (pendingCompletedAction === 'stage') {
              setIsCreateStageModalOpen(true);
            }
            setPendingCompletedAction(null);
          }}
          onCancel={() => setPendingCompletedAction(null)}
          confirmText={`Add ${pendingCompletedAction === 'task' ? 'Task' : 'Stage'}`}
          isDestructive={false}
        />
      </div>
    );
  }

  // ─── Stage-Based (Workflow-Based) Sprint View ────────────────────────────
  const totalStages = stages?.length || 0;
  const completedStages = stages?.filter(s => s.status === 'completed' || Number(s.completion_percentage) === 100).length || 0;
  const sprintProgress = totalStages > 0 
    ? Math.round(stages.reduce((acc, s) => acc + (Number(s.completion_percentage) || 0), 0) / totalStages) 
    : 0;
    
  let totalTasks = 0;
  let completedTasks = 0;
  stages?.forEach(s => {
    if (s.task_summary) {
      totalTasks += s.task_summary.total || 0;
      completedTasks += s.task_summary.completed || 0;
    }
  });

  return (
    <>
      <div style={{ padding: '0px 0' }}>
        <div className="card" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 4px 0', color: '#1e293b' }}>
                Sprint Workflow {project?.workflow_name && <span style={{ color: '#9333EA', fontWeight: 700, fontSize: 16 }}>({project.workflow_name})</span>}
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Manage every stage of your sprint from planning to deployment.</p>
            </div>
            {(showAddTask || showAddStage) && (
              <div style={{ display: 'flex', gap: '8px' }}>
                {showAddTask && (
                  <button className="btn btn-secondary btn-sm" onClick={() => handleAddAction('task')}>
                    <Plus size={16} /> Add Task
                  </button>
                )}
                {showAddStage && (
                  <button className="btn btn-primary btn-sm" onClick={() => handleAddAction('stage')}>
                    <Plus size={16} /> Add Stage
                  </button>
                )}
              </div>
            )}
          </div>

          {/* KPI Dashboard */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, marginBottom: 32 }}>
            <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)' }}>
              <div style={{ position: 'relative', width: 36, height: 36, flexShrink: 0 }}>
                <svg viewBox="0 0 36 36" width="36" height="36" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#f1f5f9" strokeWidth="3" />
                  <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#10b981" strokeWidth="3" strokeDasharray={`${sprintProgress || 0}, 100`} strokeLinecap="round" />
                </svg>
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Sprint Progress</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{sprintProgress || 0}%</div>
                <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Overall Completion</div>
              </div>
            </div>

            <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)' }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: '#ecfdf5', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <CheckCircle2 size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Stages Completed</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{completedStages} / {totalStages}</div>
                <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Stages</div>
              </div>
            </div>

            <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, background: 'var(--color-surface)' }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: '#eff6ff', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <ListTodo size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#1e293b', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Tasks Completed</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{completedTasks} / {totalTasks}</div>
                <div style={{ fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Tasks</div>
              </div>
            </div>
          </div>

          <StageTimeline 
            stages={stages} 
            onSelectStage={(id) => setSelectedStageId(id)} 
            onEditStage={(id) => setEditingStageId(id)}
            onDeleteStage={(id) => setDeletingStageId(id)}
          />
        </div>

      <StageDetailsModal 
        stageId={selectedStageId}
        stageData={stages?.find(s => s.id === selectedStageId)}
        isOpen={!!selectedStageId}
        onClose={() => setSelectedStageId(null)} 
      />

      <TaskModal
        projectId={projectId}
        task={editingTask}
        isOpen={isTaskModalOpen}
        onClose={() => { setIsTaskModalOpen(false); setEditingTask(null); }}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['project', projectId] });
          invalidateProjectTaskCaches();
          queryClient.invalidateQueries({ queryKey: ['projects'] });
          queryClient.invalidateQueries({ queryKey: ['stages', projectId] });
        }}
      />

      <ReviewModal
        projectId={projectId}
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['project', projectId] });
          invalidateProjectTaskCaches();
        }}
      />

      <CreateStageInstanceModal
        isOpen={isCreateStageModalOpen}
        onClose={() => setIsCreateStageModalOpen(false)}
        projectId={projectId}
        existingStages={stages || []}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['project', projectId] });
          invalidateProjectTaskCaches();
          setIsCreateStageModalOpen(false);
        }}
      />

      <EditStageModal
        isOpen={!!editingStageId}
        onClose={() => setEditingStageId(null)}
        stageId={editingStageId!}
        stageData={stages?.find(s => s.id === editingStageId)}
        project={project}
      />

      <ConfirmDialog
        isOpen={!!deletingTaskId}
        title="Delete Task"
        message="Are you sure you want to delete this task? This action cannot be undone."
        onConfirm={async () => {
          if (!deletingTaskId) return;
          try {
            await api.delete(`/tasks/v1/tasks-retrieve-update-destroy/${deletingTaskId}/`);
            toast.success('Task deleted successfully');
            queryClient.invalidateQueries({ queryKey: ['project', projectId] });
            invalidateProjectTaskCaches();
            setDeletingTaskId(null);
          } catch (error) {
            console.error(error);
            toast.error('Failed to delete task');
          }
        }}
        onCancel={() => setDeletingTaskId(null)}
        confirmText="Delete"
        isDestructive={true}
      />

      <ConfirmDialog
        isOpen={!!deletingStageId}
        title="Delete Stage"
        message={(() => {
          const stage = stages?.find(s => s.id === deletingStageId);
          const taskCount = stage?.task_summary?.total || 0;
          if (taskCount > 0) {
            return `⚠️ This stage contains ${taskCount} task(s). Deleting this stage will permanently delete all ${taskCount} task(s) inside it. This action cannot be undone.`;
          }
          return "Are you sure you want to delete this stage? This action cannot be undone.";
        })()}
        onConfirm={async () => {
          try {
            const res = await api.delete(`/projects/v1/stage-instances-retrieve-update-destroy/${deletingStageId}/`);
            const tasksDeleted = res.data?.tasks_deleted || 0;
            if (tasksDeleted > 0) {
              toast.success(`Stage deleted. ${tasksDeleted} task(s) inside were also deleted.`);
            } else {
              toast.success('Stage deleted successfully');
            }
            queryClient.invalidateQueries({ queryKey: ['project'] });
            queryClient.invalidateQueries({ queryKey: ['projects'] });
            invalidateProjectTaskCaches();
            setDeletingStageId(null);
          } catch (error) {
            console.error(error);
            toast.error('Failed to delete stage');
          }
        }}
        onCancel={() => setDeletingStageId(null)}
        confirmText="Delete"
        isDestructive={true}
      />

      <ConfirmDialog
        isOpen={!!pendingCompletedAction}
        title="Project is Completed"
        message={`This project is currently marked as Completed. Adding a new ${pendingCompletedAction} will revert its status back to "In Progress" and decrease the completion percentage. Are you sure you want to proceed?`}
        onConfirm={() => {
          if (pendingCompletedAction === 'task') {
            setEditingTask(null);
            setIsTaskModalOpen(true);
          } else if (pendingCompletedAction === 'stage') {
            setIsCreateStageModalOpen(true);
          }
          setPendingCompletedAction(null);
        }}
        onCancel={() => setPendingCompletedAction(null)}
        confirmText={`Add ${pendingCompletedAction === 'task' ? 'Task' : 'Stage'}`}
        isDestructive={false}
      />
    </div>
    </>
  );
}
