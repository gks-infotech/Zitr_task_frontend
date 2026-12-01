import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Plus, X, Calendar, Flag, Repeat, CheckCircle, Circle, Edit2, Info, ListTodo } from 'lucide-react';
import { TasksPage } from './TasksPage';
import { useAuth } from '../contexts/AuthContext';

interface PersonalTask {
  id: string;
  title: string;
  priority: 'critical' | 'high' | 'medium' | 'low' | null;
  due_date: string | null;
  is_completed: boolean;
  is_recurring: boolean;
  created_at: string;
  completed_at: string | null;
  notes?: string;
  recurrence_rule?: {
    repeat_type: 'daily' | 'weekly' | 'monthly' | 'custom';
    days_of_week?: number[];
    days_of_month?: number[];
    custom_interval?: number;
    custom_interval_unit?: 'days' | 'weeks' | 'months';
    end_type: 'never' | 'after_n' | 'on_date';
    end_after_count?: number;
    end_on_date?: string | null;
    is_paused?: boolean;
    is_ended?: boolean;
  } | null;
}

// Helper to get default recurrence
const DEFAULT_RECURRENCE = {
  repeat_type: 'daily' as const,
  days_of_week: [] as number[],
  days_of_month: [] as number[],
  custom_interval: 1,
  custom_interval_unit: 'days' as const,
  end_type: 'never' as const,
  end_after_count: 10,
  end_on_date: null,
  is_paused: false,
  is_ended: false
};

const PRIORITY_COLORS = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#3b82f6'
};

const PRIORITY_LABELS = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low'
};

const PersonalTasksPage: React.FC = () => {
  const { user } = useAuth();
  const showTabs = user?.role === 'manager';
  
  const [activeTab, setActiveTab] = useState<'my_tasks' | 'personal_tasks'>(showTabs ? 'my_tasks' : 'personal_tasks');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [selectedTask, setSelectedTask] = useState<Partial<PersonalTask> | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: tasksData, isLoading, refetch } = useQuery<{ results: PersonalTask[] }>({
    queryKey: ['personal-tasks'],
    queryFn: async () => {
      const res = await api.get('/personal-tasks/v1/personal-tasks-list/');
      return res.data;
    }
  });

  const tasks = tasksData?.results || (Array.isArray(tasksData) ? tasksData : []);

  const filteredTasks = tasks.filter((task: PersonalTask) => {
    const q = searchQuery.toLowerCase();
    if (!q) return true;
    return (
      task.title?.toLowerCase().includes(q) ||
      (task.priority || '').toLowerCase().includes(q) ||
      (task.notes || '').toLowerCase().includes(q)
    );
  });

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    
    await api.post('/personal-tasks/v1/personal-tasks-list/', {
      title: newTaskTitle,
      priority: 'medium'
    });
    setNewTaskTitle('');
    refetch();
  };

  const toggleComplete = async (task: PersonalTask, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    await api.patch(`/personal-tasks/v1/personal-tasks-retrieve-update-destroy/${task.id}/`, {
      is_completed: !task.is_completed,
      completed_at: !task.is_completed ? new Date().toISOString() : null
    });
    refetch();
  };

  const handleSaveDetails = async () => {
    if (!selectedTask?.title?.trim()) return;

    // Validate due date is not in the past
    if (selectedTask.due_date) {
      const todayStr = new Date().toISOString().split('T')[0];
      if (selectedTask.due_date < todayStr) {
        alert('Due date cannot be in the past. Please select today or a future date.');
        return;
      }
    }

    
    const payload = {
      title: selectedTask.title,
      due_date: selectedTask.due_date || null,
      priority: selectedTask.priority || 'medium',
      is_recurring: selectedTask.is_recurring || false,
      is_completed: selectedTask.is_completed || false,
      completed_at: selectedTask.is_completed ? (selectedTask.completed_at || new Date().toISOString()) : null,
      notes: selectedTask.notes || '',
      recurrence_rule: selectedTask.is_recurring ? (selectedTask.recurrence_rule || DEFAULT_RECURRENCE) : null
    };

    if (selectedTask.id) {
      // Update
      await api.patch(`/personal-tasks/v1/personal-tasks-retrieve-update-destroy/${selectedTask.id}/`, payload);
    } else {
      // Create
      await api.post('/personal-tasks/v1/personal-tasks-list/', payload);
    }
    
    setIsModalOpen(false);
    setSelectedTask(null);
    setNewTaskTitle('');
    refetch();
  };

  const today = new Date().toISOString().split('T')[0];

  const updateRecurrence = (field: string, value: any) => {
    setSelectedTask(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        recurrence_rule: {
          ...DEFAULT_RECURRENCE,
          ...(prev.recurrence_rule || {}),
          [field]: value
        }
      };
    });
  };

  const openNewTaskModal = () => {
    setSelectedTask({
      title: newTaskTitle,
      priority: 'medium',
      is_completed: false,
      is_recurring: false,
      recurrence_rule: { ...DEFAULT_RECURRENCE }
    });
    setIsViewMode(false);
    setIsModalOpen(true);
  };

  const openEditModal = (task: PersonalTask) => {
    setSelectedTask({
      ...task,
      recurrence_rule: task.recurrence_rule || { ...DEFAULT_RECURRENCE }
    });
    setIsViewMode(true);
    setIsModalOpen(true);
  };

  return (
    <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div className="page-header" style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start', paddingBottom: !showTabs ? undefined : 0 }}>
        <div>
          <h1 className="page-title">{!showTabs ? 'My Personal Tasks' : 'My Tasks'}</h1>
          <p className="page-subtitle">
            {!showTabs ? 'Private to you only. Not visible to anyone else.' : 'Manage your assigned project tasks and private personal tasks.'}
          </p>
        </div>
        
        {showTabs && (
          <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border-color)', width: '100%' }}>
            <button 
              className={`tab-btn ${activeTab === 'my_tasks' ? 'active' : ''}`}
              onClick={() => setActiveTab('my_tasks')}
              style={{ 
                padding: '8px 16px', background: 'none', border: 'none', fontSize: '14px', fontWeight: 600,
                color: activeTab === 'my_tasks' ? 'var(--primary-color)' : 'var(--text-secondary)',
                borderBottom: activeTab === 'my_tasks' ? '2px solid var(--primary-color)' : '2px solid transparent',
                cursor: 'pointer', marginBottom: '-1px'
              }}
            >
              My Tasks
            </button>
            <button 
              className={`tab-btn ${activeTab === 'personal_tasks' ? 'active' : ''}`}
              onClick={() => setActiveTab('personal_tasks')}
              style={{ 
                padding: '8px 16px', background: 'none', border: 'none', fontSize: '14px', fontWeight: 600,
                color: activeTab === 'personal_tasks' ? 'var(--primary-color)' : 'var(--text-secondary)',
                borderBottom: activeTab === 'personal_tasks' ? '2px solid var(--primary-color)' : '2px solid transparent',
                cursor: 'pointer', marginBottom: '-1px'
              }}
            >
              My Personal Tasks
            </button>
          </div>
        )}
      </div>

      {showTabs && activeTab === 'my_tasks' ? (
        <TasksPage hideHeader={true} hideWrapper={true} forceAssignee="me" />
      ) : (
        <>
          {/* Toolbar: Search + Add */}
          <div className="list-toolbar" style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center' }}>
            <div style={{ position: 'relative', width: 260, flexShrink: 0 }}>
              <svg
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }}
                width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 16px 10px 40px',
                  borderRadius: 8,
                  border: '1px solid var(--border-color)',
                  background: 'var(--color-surface)',
                  fontSize: 14,
                  color: 'var(--text-primary)',
                  boxSizing: 'border-box',
                  outline: 'none'
                }}
              />
            </div>
            <form onSubmit={handleQuickCreate} style={{ display: 'flex', gap: 12, flex: 1 }}>
              <input
                type="text"
                placeholder="Quick add task title..."
                value={newTaskTitle}
                onChange={e => setNewTaskTitle(e.target.value)}
                style={{
                  padding: '10px 14px', borderRadius: 8,
                  border: '1px solid var(--border-color)', background: 'var(--color-surface)',
                  fontSize: 14, flex: 1, boxSizing: 'border-box'
                }}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={openNewTaskModal}
                style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                <Plus size={16} /> Add Task
              </button>
            </form>
          </div>

          {/* Table */}
          <div
            style={{
              display: 'flex', flexDirection: 'column', gap: 0,
              background: 'transparent'
            }}
          >
            {/* Table Header - Green */}
            {filteredTasks.length > 0 && (
              <div style={{
                display: 'grid',
                gridTemplateColumns: '40px 1fr 110px 130px 110px 110px',
                padding: '13px 20px',
                background: '#059669',
                borderRadius: '8px',
                gap: 12,
                marginBottom: '8px'
              }}>
                {[
                  { key: '', label: '' },
                  { key: 'name', label: 'TASK NAME' },
                  { key: 'priority', label: 'PRIORITY' },
                  { key: 'due', label: 'DUE DATE' },
                  { key: 'status', label: 'STATUS' },
                  { key: 'recurring', label: 'RECURRING' },
                ].map((col) => (
                  <div key={col.key} style={{
                    fontSize: 11, fontWeight: 700, color: '#ffffff',
                    letterSpacing: '0.07em'
                  }}>{col.label}</div>
                ))}
              </div>
            )}

            {isLoading ? (
              <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading tasks...</div>
            ) : filteredTasks.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>
                {searchQuery ? `No tasks found matching "${searchQuery}"` : "You don't have any personal tasks yet."}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {filteredTasks.map((task: PersonalTask) => (
                  <div
                    key={task.id}
                    onClick={() => openEditModal(task)}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '40px 1fr 110px 130px 110px 110px',
                      padding: '14px 20px',
                      background: 'var(--color-surface)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 8,
                      alignItems: 'center',
                      gap: 12,
                      cursor: 'pointer',
                      transition: 'background 0.18s ease, box-shadow 0.18s ease',
                      opacity: task.is_completed ? 0.65 : 1,
                      boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = '#e6f7f3';
                      e.currentTarget.style.boxShadow = '0 2px 8px rgba(5,150,105,0.10)';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = 'var(--color-surface)';
                      e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04)';
                    }}
                  >
                    {/* Checkbox */}
                    <div
                      onClick={e => toggleComplete(task, e)}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      {task.is_completed
                        ? <CheckCircle size={20} color="#059669" />
                        : <Circle size={20} color="#cbd5e1" />}
                    </div>

                    {/* Task Name */}
                    <div style={{
                      fontWeight: 500, fontSize: 14, color: '#1e293b',
                      textDecoration: task.is_completed ? 'line-through' : 'none',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                    }}>
                      {task.title}
                    </div>

                    {/* Priority */}
                    <div>
                      {task.priority ? (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          fontSize: 12, fontWeight: 600,
                          color: PRIORITY_COLORS[task.priority],
                          background: PRIORITY_COLORS[task.priority] + '18',
                          padding: '3px 10px', borderRadius: 20
                        }}>
                          <Flag size={10} /> {PRIORITY_LABELS[task.priority].toUpperCase()}
                        </span>
                      ) : <span style={{ color: '#cbd5e1', fontSize: 13 }}>—</span>}
                    </div>

                    {/* Due Date */}
                    <div style={{ fontSize: 13, color: '#64748b', display: 'flex', alignItems: 'center', gap: 5 }}>
                      {task.due_date
                        ? <><Calendar size={13} /> {new Date(task.due_date).toLocaleDateString()}</>
                        : <span style={{ color: '#cbd5e1' }}>N/A</span>}
                    </div>

                    {/* Status */}
                    <div>
                      <span style={{
                        display: 'inline-block', fontSize: 11, fontWeight: 600,
                        padding: '3px 10px', borderRadius: 20,
                        background: task.is_completed ? '#d1fae5' : '#f1f5f9',
                        color: task.is_completed ? '#059669' : '#64748b',
                        letterSpacing: '0.04em'
                      }}>
                        {task.is_completed ? 'DONE' : 'PENDING'}
                      </span>
                    </div>

                    {/* Recurring */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: task.is_recurring ? '#059669' : '#cbd5e1' }}>
                      {task.is_recurring ? <><Repeat size={14} /> Yes</> : '—'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Task Details Modal */}
      {isModalOpen && selectedTask && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
          background: 'rgba(0,0,0,0.5)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '20px 16px'
        }}>
          <div style={{
            background: 'var(--color-surface)', borderRadius: 12, width: '100%', maxWidth: 560,
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
            display: 'flex', flexDirection: 'column',
            maxHeight: 'calc(100vh - 40px)',
            overflow: 'hidden'
          }}>
            {/* Sticky Header */}
            <div style={{ 
              display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
              padding: '20px 24px 16px',
              borderBottom: '1px solid var(--border-color)',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                <div style={{ 
                  width: 48, height: 48, borderRadius: 12, 
                  background: '#059669', color: '#fff', 
                  display: 'flex', alignItems: 'center', justifyContent: 'center' 
                }}>
                  <ListTodo size={24} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: '#1e293b', wordBreak: 'break-all' }}>
                    {selectedTask.id ? (selectedTask.title || 'Edit Task') : 'New Task'}
                  </h2>
                  <p style={{ margin: '4px 0 0 0', fontSize: 13, color: '#64748b' }}>
                    {isViewMode ? 'View task details and notes' : 'Configure task details and track your progress'}
                  </p>
                </div>
              </div>
              <button onClick={() => { setIsModalOpen(false); setSelectedTask(null); setNewTaskTitle(''); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 4 }}>
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div style={{ overflowY: 'auto', flex: 1, padding: '20px 24px' }}>

            {isViewMode ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>TASK NAME</label>
                  <div style={{ fontSize: 15, color: '#1e293b', fontWeight: 500 }}>{selectedTask.title}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>DUE DATE</label>
                    <div style={{ fontSize: 14, color: '#334155' }}>
                      {selectedTask.due_date ? new Date(selectedTask.due_date).toLocaleDateString() : 'No due date set'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>PRIORITY</label>
                    <div style={{ fontSize: 14, color: selectedTask.priority ? PRIORITY_COLORS[selectedTask.priority] : '#334155', fontWeight: selectedTask.priority ? 500 : 400 }}>
                      {selectedTask.priority ? PRIORITY_LABELS[selectedTask.priority] : 'None'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
                  {selectedTask.is_completed ? (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--primary-color)', fontSize: 14, fontWeight: 500 }}>
                      <CheckCircle size={18} /> Completed
                    </span>
                  ) : (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)', fontSize: 14 }}>
                      <Circle size={18} /> Pending
                    </span>
                  )}
                  {selectedTask.is_recurring && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)', fontSize: 14 }}>
                      <Repeat size={18} /> Recurring Task
                    </span>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>NOTES</label>
                  <div style={{ 
                    fontSize: 14, 
                    color: selectedTask.notes ? '#334155' : '#94a3b8', 
                    whiteSpace: 'pre-wrap',
                    background: 'var(--bg-color)',
                    padding: '12px 16px',
                    borderRadius: 8,
                    minHeight: 60
                  }}>
                    {selectedTask.notes || 'No additional notes provided.'}
                  </div>
                </div>

                {selectedTask.id && (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div><strong>Created:</strong> {new Date(selectedTask.created_at!).toLocaleString()}</div>
                    {selectedTask.is_completed && selectedTask.completed_at && (
                      <div><strong>Completed:</strong> {new Date(selectedTask.completed_at).toLocaleString()}</div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>TASK NAME <span style={{color: 'red'}}>*</span></label>
                  <input 
                    type="text" 
                    value={selectedTask.title || ''}
                    onChange={e => setSelectedTask({...selectedTask, title: e.target.value})}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                    placeholder="Task title"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>DUE DATE</label>
                    <input 
                      type="date" 
                      value={selectedTask.due_date || ''}
                      min={today}
                      onChange={e => setSelectedTask({...selectedTask, due_date: e.target.value})}
                      style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>PRIORITY</label>
                    <select 
                      value={selectedTask.priority || 'medium'}
                      onChange={e => setSelectedTask({...selectedTask, priority: e.target.value as any})}
                      style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                    >
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <input 
                      type="checkbox" 
                      checked={selectedTask.is_completed || false}
                      onChange={e => setSelectedTask({...selectedTask, is_completed: e.target.checked})}
                      style={{ width: 16, height: 16 }}
                    />
                    <span>Mark as Done</span>
                  </label>

                  {/* Toggle Switch for Recurring Task */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <label style={{ position: 'relative', display: 'inline-block', width: 44, height: 24, cursor: 'pointer', flexShrink: 0 }}>
                      <input
                        type="checkbox"
                        checked={selectedTask.is_recurring || false}
                        onChange={e => {
                          const isChecked = e.target.checked;
                          setSelectedTask({
                            ...selectedTask,
                            is_recurring: isChecked,
                            recurrence_rule: isChecked ? (selectedTask.recurrence_rule || DEFAULT_RECURRENCE) : selectedTask.recurrence_rule
                          });
                        }}
                        style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
                      />
                      <span style={{
                        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: selectedTask.is_recurring ? '#059669' : '#cbd5e1',
                        borderRadius: 24,
                        transition: 'background-color 0.3s ease',
                        cursor: 'pointer'
                      }} />
                      <span style={{
                        position: 'absolute',
                        width: 18, height: 18,
                        backgroundColor: '#fff',
                        borderRadius: '50%',
                        top: 3,
                        left: selectedTask.is_recurring ? 23 : 3,
                        transition: 'left 0.3s ease',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                      }} />
                    </label>
                    <span style={{ fontSize: 14, color: '#334155', fontWeight: 500, cursor: 'pointer', userSelect: 'none' }}
                      onClick={() => {
                        const isChecked = !selectedTask.is_recurring;
                        setSelectedTask({
                          ...selectedTask,
                          is_recurring: isChecked,
                          recurrence_rule: isChecked ? (selectedTask.recurrence_rule || DEFAULT_RECURRENCE) : selectedTask.recurrence_rule
                        });
                      }}
                    >Recurring Task</span>
                  </div>
                </div>

                {selectedTask.is_recurring && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#0f172a' }}>Recurrence Settings</h4>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>REPEAT FREQUENCY</label>
                        <select 
                          value={selectedTask.recurrence_rule?.repeat_type || 'daily'}
                          onChange={e => updateRecurrence('repeat_type', e.target.value)}
                          style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                        >
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                          <option value="monthly">Monthly</option>
                          <option value="custom">Custom Interval</option>
                        </select>
                      </div>

                      {selectedTask.recurrence_rule?.repeat_type === 'custom' && (
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <div style={{ flex: 1 }}>
                            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>INTERVAL</label>
                            <input 
                              type="number"
                              min="1"
                              value={selectedTask.recurrence_rule?.custom_interval || 1}
                              onChange={e => updateRecurrence('custom_interval', parseInt(e.target.value) || 1)}
                              style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                            />
                          </div>
                          <div style={{ flex: 1 }}>
                            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>UNIT</label>
                            <select 
                              value={selectedTask.recurrence_rule?.custom_interval_unit || 'days'}
                              onChange={e => updateRecurrence('custom_interval_unit', e.target.value)}
                              style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                            >
                              <option value="days">Days</option>
                              <option value="weeks">Weeks</option>
                              <option value="months">Months</option>
                            </select>
                          </div>
                        </div>
                      )}

                      <div style={{ gridColumn: selectedTask.recurrence_rule?.repeat_type === 'custom' ? '1 / -1' : 'auto' }}>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>STATUS</label>
                        <select 
                          value={selectedTask.recurrence_rule?.is_ended ? 'ended' : selectedTask.recurrence_rule?.is_paused ? 'paused' : 'active'}
                          onChange={e => {
                            const val = e.target.value;
                            setSelectedTask(prev => {
                              if (!prev) return prev;
                              return {
                                ...prev,
                                recurrence_rule: {
                                  ...DEFAULT_RECURRENCE,
                                  ...(prev.recurrence_rule || {}),
                                  is_paused: val === 'paused',
                                  is_ended: val === 'ended'
                                }
                              };
                            });
                          }}
                          style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                        >
                          <option value="active">Active</option>
                          <option value="paused">Paused</option>
                          <option value="ended">Ended</option>
                        </select>
                      </div>
                    </div>

                    {selectedTask.recurrence_rule?.repeat_type === 'weekly' && (
                      <div>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, display: 'block' }}>REPEAT ON DAYS</label>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => {
                            const daysArr = selectedTask.recurrence_rule?.days_of_week || [];
                            const isSelected = daysArr.includes(idx);
                            return (
                              <div
                                key={day}
                                onClick={() => {
                                  if (isSelected) {
                                    updateRecurrence('days_of_week', daysArr.filter(d => d !== idx));
                                  } else {
                                    updateRecurrence('days_of_week', [...daysArr, idx]);
                                  }
                                }}
                                style={{
                                  padding: '6px 12px', fontSize: 13, borderRadius: 20, cursor: 'pointer',
                                  background: isSelected ? '#059669' : '#fff',
                                  color: isSelected ? '#fff' : '#64748b',
                                  border: `1px solid ${isSelected ? '#059669' : '#cbd5e1'}`
                                }}
                              >
                                {day}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {selectedTask.recurrence_rule?.repeat_type === 'monthly' && (
                      <div>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, display: 'block' }}>REPEAT ON DATES</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
                          {Array.from({ length: 31 }, (_, i) => i + 1).map(date => {
                            const daysArr = selectedTask.recurrence_rule?.days_of_month || [];
                            const isSelected = daysArr.includes(date);
                            return (
                              <div
                                key={date}
                                onClick={() => {
                                  if (isSelected) {
                                    updateRecurrence('days_of_month', daysArr.filter(d => d !== date));
                                  } else {
                                    updateRecurrence('days_of_month', [...daysArr, date]);
                                  }
                                }}
                                style={{
                                  padding: '6px', textAlign: 'center', fontSize: 13, borderRadius: 6,
                                  background: isSelected ? '#059669' : '#fff',
                                  color: isSelected ? '#fff' : '#64748b',
                                  border: `1px solid ${isSelected ? '#059669' : '#e2e8f0'}`,
                                  cursor: 'pointer'
                                }}
                              >
                                {date}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div style={{ borderTop: '1px solid #e2e8f0', margin: '4px 0' }}></div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', margin: 0, display: 'block' }}>END CONDITION</label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {[
                            { id: 'never', label: 'Never' },
                            { id: 'after_n', label: 'After X Occurrences' },
                            { id: 'on_date', label: 'On Date' }
                          ].map(opt => (
                            <label key={opt.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#334155', cursor: 'pointer' }}>
                              <input
                                type="radio"
                                name="end_type"
                                value={opt.id}
                                checked={selectedTask.recurrence_rule?.end_type === opt.id}
                                onChange={e => updateRecurrence('end_type', e.target.value)}
                                style={{ accentColor: '#059669', width: 16, height: 16 }}
                              />
                              {opt.label}
                            </label>
                          ))}
                        </div>
                      </div>

                      <div>
                        {selectedTask.recurrence_rule?.end_type === 'after_n' && (
                          <div>
                            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>OCCURRENCES COUNT</label>
                            <input 
                              type="number"
                              min="1"
                              value={selectedTask.recurrence_rule?.end_after_count || 10}
                              onChange={e => updateRecurrence('end_after_count', parseInt(e.target.value) || 1)}
                              style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                            />
                          </div>
                        )}
                        {selectedTask.recurrence_rule?.end_type === 'on_date' && (
                          <div>
                            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>END DATE</label>
                            <input 
                              type="date"
                              value={selectedTask.recurrence_rule?.end_on_date?.substring(0, 10) || ''}
                              onChange={e => updateRecurrence('end_on_date', e.target.value)}
                              style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>NOTES</label>
                  <textarea 
                    value={selectedTask.notes || ''}
                    onChange={e => setSelectedTask({...selectedTask, notes: e.target.value})}
                    rows={3}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)', boxSizing: 'border-box', fontFamily: 'inherit' }}
                    placeholder="Additional details..."
                  />
                </div>

                {selectedTask.id && (
                  <div style={{ background: 'var(--bg-color)', padding: 12, borderRadius: 6, fontSize: 12, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div><strong>Created:</strong> {new Date(selectedTask.created_at!).toLocaleString()}</div>
                    {selectedTask.is_completed && selectedTask.completed_at && (
                      <div><strong>Completed:</strong> {new Date(selectedTask.completed_at).toLocaleString()}</div>
                    )}
                  </div>
                )}
              </div>
            )}

            </div> {/* end scrollable body */}

            {/* Sticky Footer */}
            <div style={{ 
              display: 'flex', justifyContent: 'flex-end', gap: 12,
              padding: '16px 24px',
              borderTop: '1px solid var(--border-color)',
              flexShrink: 0,
              background: 'var(--color-surface)'
            }}>
              {isViewMode ? (
                <>
                  <button className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Close</button>
                  <button className="btn btn-primary" onClick={() => setIsViewMode(false)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Edit2 size={16} /> Edit Task
                  </button>
                </>
              ) : (
                <>
                  <button className="btn btn-secondary" onClick={() => selectedTask.id ? setIsViewMode(true) : (setIsModalOpen(false), setSelectedTask(null), setNewTaskTitle(''))}>Cancel</button>
                  <button className="btn btn-primary" onClick={handleSaveDetails} disabled={!selectedTask.title?.trim()}>
                    {selectedTask.id ? 'Save Changes' : 'Create Task'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PersonalTasksPage;
