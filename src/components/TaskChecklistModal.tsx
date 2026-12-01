import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { X, CheckCircle, Circle, Plus, ListChecks, Loader2 } from 'lucide-react';

interface TaskChecklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: any;
  onSuccess: () => void;
}

function unwrapList(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

export const TaskChecklistModal: React.FC<TaskChecklistModalProps> = ({ isOpen, onClose, task, onSuccess }) => {
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [isMandatory, setIsMandatory] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [localChecklists, setLocalChecklists] = useState<any[]>([]);
  const [togglingIds, setTogglingIds] = useState<Set<string>>(new Set());

  // Sync local checklist state when modal opens for a task
  useEffect(() => {
    if (!isOpen || !task) return;
    setSelectedTemplate('');
    setIsMandatory(false);
    setIsAssigning(false);
    setTogglingIds(new Set());
    setLocalChecklists(Array.isArray(task.checklists) ? task.checklists : []);
  }, [isOpen, task?.id]);

  const refreshLocalChecklists = useCallback(async () => {
    if (!task?.id) return;
    try {
      const res = await api.get(`/tasks/v1/tasks-retrieve-update-destroy/${task.id}/`);
      const data = res.data?.data || res.data;
      setLocalChecklists(Array.isArray(data?.checklists) ? data.checklists : []);
    } catch {
      /* keep current local state */
    }
  }, [task?.id]);

  const { data: templatesData, isLoading: templatesLoading } = useQuery({
    queryKey: ['active-checklists-summary'],
    queryFn: async () => {
      const res = await api.get('/product-types/v1/checklist-repositorys-options/?is_active=true');
      return unwrapList(res.data);
    },
    enabled: isOpen,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

  const templates = useMemo(
    () => (Array.isArray(templatesData) ? templatesData : []),
    [templatesData],
  );

  const handleAssign = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate || !task?.id || isAssigning) return;
    setIsAssigning(true);
    try {
      await api.post(`/tasks/v1/task-assign-checklist/${task.id}/`, {
        template_id: selectedTemplate,
        is_mandatory: isMandatory,
      });
      toast.success('Checklist assigned successfully');
      setSelectedTemplate('');
      setIsMandatory(false);
      await refreshLocalChecklists();
      onSuccess();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to assign checklist');
    } finally {
      setIsAssigning(false);
    }
  }, [selectedTemplate, isMandatory, task?.id, isAssigning, onSuccess, refreshLocalChecklists]);

  const toggleItem = useCallback(async (itemId: string, currentStatus: boolean) => {
    if (togglingIds.has(itemId)) return;
    setTogglingIds((prev) => new Set(prev).add(itemId));
    // Optimistic UI — don't refetch the entire tasks page
    setLocalChecklists((prev) => prev.map((cl) => ({
      ...cl,
      items: (cl.items || []).map((item: any) => (
        item.id === itemId
          ? { ...item, is_completed: !currentStatus }
          : item
      )),
    })));
    try {
      await api.post(`/tasks/v1/task-checklist-item-toggle-completion/${itemId}/`, {
        is_completed: !currentStatus,
      });
    } catch {
      // Revert on failure
      setLocalChecklists((prev) => prev.map((cl) => ({
        ...cl,
        items: (cl.items || []).map((item: any) => (
          item.id === itemId
            ? { ...item, is_completed: currentStatus }
            : item
        )),
      })));
      toast.error('Failed to update item');
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  }, [togglingIds]);

  if (!isOpen || !task) return null;

  return createPortal(
    <div className="modal-overlay" style={{ zIndex: 9999 }} onClick={onClose}>
      <div
        className="modal"
        style={{ width: 600, maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Task Checklists</h2>
          <button className="icon-btn" type="button" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="modal-body" style={{ overflowY: 'auto' }}>
          <form
            onSubmit={handleAssign}
            style={{
              display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 24,
              padding: 16, background: 'var(--color-surface-hover)', borderRadius: 8,
            }}
          >
            <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
              <label className="form-label">Assign Checklist Template</label>
              <select
                className="form-control"
                value={selectedTemplate}
                onChange={(e) => setSelectedTemplate(e.target.value)}
                required
                disabled={templatesLoading || isAssigning}
              >
                <option value="">
                  {templatesLoading ? 'Loading templates…' : 'Select a template...'}
                </option>
                {templates.map((t: any) => (
                  <option key={t.id} value={t.id}>
                    {t.name}{t.category ? ` (${Array.isArray(t.category) ? t.category.join(', ') : t.category})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0, paddingBottom: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={isMandatory}
                  onChange={(e) => setIsMandatory(e.target.checked)}
                  disabled={isAssigning}
                />
                Mandatory
              </label>
            </div>
            <button type="submit" className="btn btn-primary" disabled={!selectedTemplate || isAssigning} style={{ height: 38 }}>
              {isAssigning ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
              {isAssigning ? 'Assigning…' : 'Assign'}
            </button>
          </form>

          {localChecklists.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {localChecklists.map((checklist: any) => {
                const items = checklist.items || [];
                const total = items.length;
                const completed = items.filter((i: any) => i.is_completed).length;
                const progress = total === 0 ? 0 : Math.round((completed / total) * 100);

                return (
                  <div key={checklist.id} style={{ border: '1px solid var(--color-border)', borderRadius: 8, overflow: 'hidden' }}>
                    <div style={{
                      background: 'var(--color-surface-hover)', padding: '12px 16px',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      borderBottom: '1px solid var(--color-border)',
                    }}>
                      <div>
                        <h4 style={{ margin: 0 }}>{checklist.name}</h4>
                        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                          {completed} of {total} items completed ({progress}%)
                          {checklist.is_mandatory && (
                            <span className="badge badge-neutral" style={{ marginLeft: 8, padding: '2px 6px', fontSize: 11 }}>
                              Mandatory
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div style={{ padding: '8px 0' }}>
                      {items.map((item: any) => (
                        <div key={item.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '8px 16px' }}>
                          <button
                            type="button"
                            className="icon-btn"
                            disabled={togglingIds.has(item.id)}
                            style={{
                              color: item.is_completed ? 'var(--color-success)' : 'var(--color-text-tertiary)',
                              padding: 0,
                              opacity: togglingIds.has(item.id) ? 0.6 : 1,
                            }}
                            onClick={() => toggleItem(item.id, item.is_completed)}
                          >
                            {item.is_completed ? <CheckCircle size={20} /> : <Circle size={20} />}
                          </button>
                          <div style={{
                            flex: 1,
                            textDecoration: item.is_completed ? 'line-through' : 'none',
                            color: item.is_completed ? 'var(--color-text-tertiary)' : 'inherit',
                            paddingTop: 2,
                          }}>
                            {item.content}
                          </div>
                          {item.is_completed && item.completed_by && (
                            <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', whiteSpace: 'nowrap' }}>
                              By {item.completed_by}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: 32 }}>
              <ListChecks size={40} style={{ color: 'var(--color-text-tertiary)', marginBottom: 12 }} />
              <p>No checklists assigned to this task yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
