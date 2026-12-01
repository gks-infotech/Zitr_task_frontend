import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { ArrowLeft, ChevronLeft, Plus, Trash2, Edit2, History, List, GripVertical, Users, Clock, Download, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import PermissionGate from '../../lib/permissions/PermissionGate';
import { useAuth } from '../../contexts/AuthContext';
import { hasPermission, Role } from '../../lib/permissions';

export default function ChecklistDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, permissions } = useAuth();
  const canCreateChecklists = user && hasPermission(user.role as Role, 'canCreateChecklists', permissions);
  const canEditChecklists = user && hasPermission(user.role as Role, 'canEditChecklists', permissions);
  const canDeleteChecklists = user && hasPermission(user.role as Role, 'canDeleteChecklists', permissions);
  const [activeTab, setActiveTab] = useState<'items' | 'history'>('items');
  const [newItemContent, setNewItemContent] = useState('');
  const [editingItem, setEditingItem] = useState<{ id: string, content: string, item_type: string, is_mandatory: boolean } | null>(null);
  const [confirmState, setConfirmState] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; isDestructive: boolean }>({
    isOpen: false, title: '', message: '', onConfirm: () => {}, isDestructive: false
  });

  const { data: checklist, refetch: refetchChecklist, isLoading: checklistLoading } = useQuery({
    queryKey: ['checklist', id],
    queryFn: async () => {
      const res = await api.get(`/product-types/v1/checklist-repositorys-retrieve-update-destroy/${id}/`);
      return res.data?.data || res.data;
    },
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });

  // Prefer nested template_items from detail payload — avoids a second full-page walk on open.
  const nestedItems = Array.isArray(checklist?.template_items) ? checklist.template_items : null;

  const { data: fetchedItems, refetch: refetchItems, isLoading: itemsLoading } = useQuery({
    queryKey: ['checklist-items', id],
    queryFn: async (): Promise<any> => {
      const all: any[] = [];
      for (let page = 1; ; page++) {
        const res = await api.get('/product-types/v1/checklist-template-items-list/', {
          params: { checklist: id, page, page_size: 200 },
        });
        if (Array.isArray(res.data)) {
          all.push(...res.data);
          break;
        }
        all.push(...(res.data?.results || res.data?.data?.results || []));
        if (!res.data?.next && !res.data?.data?.next) break;
      }
      return all.sort((a: any, b: any) => a.order - b.order);
    },
    enabled: !!id && !nestedItems,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });

  const items = (nestedItems
    ? [...nestedItems].sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
    : fetchedItems) || [];

  const refreshItems = async () => {
    await refetchChecklist();
    if (!nestedItems) await refetchItems();
  };

  const { data: history } = useQuery({
    queryKey: ['checklist-history', id],
    queryFn: async () => (await api.get(`/product-types/v1/checklist-repository-activity-history/${id}/`)).data,
    enabled: activeTab === 'history',
    staleTime: 60_000,
  });

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemContent.trim()) return;

    try {
      await api.post('/product-types/v1/checklist-template-items-list/', {
        checklist: id,
        content: newItemContent.trim(),
        order: items?.length || 0,
      });
      setNewItemContent('');
      await refreshItems();
      toast.success('Item added successfully');
    } catch (error: any) {
      let errorMsg = 'Failed to add item';
      const errData = error.response?.data;
      if (errData && typeof errData === 'object' && !Array.isArray(errData)) {
        if (errData.detail) errorMsg = String(errData.detail);
        else {
          const allErrors = Object.values(errData).flat();
          if (allErrors.length > 0 && typeof allErrors[0] === 'string') errorMsg = allErrors[0];
        }
      } else if (typeof errData === 'string' && error.response?.status === 404) {
        errorMsg = 'API endpoint not found (404).';
      }
      toast.error(errorMsg);
    }
  };

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingItem.content.trim()) return;

    try {
      await api.patch(`/product-types/v1/checklist-template-items-retrieve-update-destroy/${editingItem.id}/`, {
        content: editingItem.content.trim(),
        item_type: editingItem.item_type,
        is_mandatory: editingItem.is_mandatory,
      });
      setEditingItem(null);
      await refreshItems();
      toast.success('Item updated successfully');
    } catch (error: any) {
      let errorMsg = 'Failed to update item';
      if (error.response?.data && typeof error.response.data === 'object' && !Array.isArray(error.response.data)) {
        if (error.response.data.detail) errorMsg = String(error.response.data.detail);
        else {
          const allErrors = Object.values(error.response.data).flat();
          if (allErrors.length > 0 && typeof allErrors[0] === 'string') errorMsg = allErrors[0];
        }
      }
      toast.error(errorMsg);
    }
  };

  const handleDeleteItem = (itemId: string) => {
    if (items.length <= 1) {
      toast.error('A checklist must have at least one item.');
      return;
    }
    
    setConfirmState({
      isOpen: true,
      title: 'Delete Item',
      message: 'Are you sure you want to delete this item?',
      isDestructive: true,
      onConfirm: async () => {
        setConfirmState(prev => ({ ...prev, isOpen: false }));
        try {
          await api.delete(`/product-types/v1/checklist-template-items-retrieve-update-destroy/${itemId}/`);
          await refreshItems();
          toast.success('Item deleted');
        } catch (error: any) {
          toast.error(error.response?.data?.detail || 'Failed to delete item');
        }
      }
    });
  };

  const handleMoveUp = async (index: number) => {
    if (index === 0) return;
    const newItems = [...items];
    const temp = newItems[index];
    newItems[index] = newItems[index - 1];
    newItems[index - 1] = temp;
    await updateOrder(newItems);
  };

  const handleMoveDown = async (index: number) => {
    if (index === items.length - 1) return;
    const newItems = [...items];
    const temp = newItems[index];
    newItems[index] = newItems[index + 1];
    newItems[index + 1] = temp;
    await updateOrder(newItems);
  };

  const updateOrder = async (newItems: any[]) => {
    const itemIds = newItems.map(i => i.id);
    try {
      await api.post(`/product-types/v1/checklist-template-item-reorder/`, {
        checklist_id: id,
        item_ids: itemIds
      });
      await refreshItems();
    } catch (error) {
      toast.error('Failed to reorder items');
    }
  };

  if (checklistLoading || (!checklist && (itemsLoading || !id))) {
    return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading checklist…</div>;
  }
  if (!checklist) return <div style={{ padding: 40, textAlign: 'center' }}>Checklist not found</div>;

  const handleBack = () => {
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/configuration/checklists');
    }
  };

  return (
    <div className="checklist-details-page">
      <div className="page-header" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button className="icon-btn" onClick={handleBack} style={{ background: 'var(--color-surface)', border: '1px solid var(--border-color)' }}>
            <ChevronLeft size={20} />
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <h1 className="page-title" style={{ margin: 0 }}>
                {checklist.name} 
                {checklist.version && <span style={{ fontSize: 14, color: 'var(--text-tertiary)', marginLeft: 8, fontWeight: 'normal' }}>(v{checklist.version})</span>}
              </h1>
              <span className={`status-badge status-${checklist.is_active ? 'active' : 'inactive'}`}>
                {checklist.is_active ? 'Active' : 'Archived'}
              </span>
            </div>
            {checklist.code && <p className="page-subtitle" style={{ margin: '4px 0 0 0' }}>{checklist.code}</p>}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 24, alignItems: 'start' }}>
        {/* Left Column: Details */}
        <div className="card">
          <div className="card-header">
            <h3>Checklist Details</h3>
          </div>
          <div className="card-body">
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>Description</div>
              <div style={{ fontSize: 14 }}>{checklist.description || 'No description provided.'}</div>
            </div>
            {checklist.category && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>Category</div>
                <div style={{ fontSize: 14 }}>{checklist.category}</div>
              </div>
            )}
            {checklist.upload_file && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Uploaded File</div>
                <a 
                  href={checklist.upload_file} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  style={{ 
                    display: 'inline-flex', alignItems: 'center', gap: 8, 
                    padding: '8px 12px', background: '#f8fafc', 
                    border: '1px solid #e2e8f0', borderRadius: 8,
                    color: '#0f172a', textDecoration: 'none', fontSize: 13,
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#04A983';
                    e.currentTarget.style.color = '#04A983';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#e2e8f0';
                    e.currentTarget.style.color = '#0f172a';
                  }}
                >
                  <FileText size={16} color="#64748b" />
                  <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {checklist.upload_file.split('/').pop()}
                  </span>
                  <Download size={14} style={{ marginLeft: 8 }} />
                </a>
              </div>
            )}
            <hr style={{ borderTop: '1px solid var(--border-color)', margin: '16px 0' }} />
            <div style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
              <Users size={14} /> Created By: <span style={{ color: 'var(--text-primary)' }}>{checklist.created_by_name || 'System'}</span>
            </div>
            <div style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
              <Clock size={14} /> Created At: <span style={{ color: 'var(--text-primary)' }}>{checklist.created_at ? new Date(checklist.created_at).toLocaleString() : '-'}</span>
            </div>
            <div style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
              <Edit2 size={14} /> Last Modified By: <span style={{ color: 'var(--text-primary)' }}>{checklist.last_modified_by_name || '-'}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Items & History */}
        <div className="card" style={{ padding: 0 }}>
          <div className="tabs" style={{ padding: '0 24px', borderBottom: '1px solid var(--border-color)' }}>
            <button 
              className={`tab ${activeTab === 'items' ? 'active' : ''}`}
              onClick={() => setActiveTab('items')}
            >
              <List size={16} /> Items ({items?.length || 0})
            </button>
            <button 
              className={`tab ${activeTab === 'history' ? 'active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              <History size={16} /> Activity History
            </button>
          </div>

          <div style={{ padding: 24 }}>
            {activeTab === 'items' && (
              <div>
                {canCreateChecklists && (
                  <form onSubmit={handleAddItem} style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
                    <input 
                      type="text" 
                      className="form-control" 
                      style={{ flex: 1 }} 
                      placeholder="Type new item..." 
                      value={newItemContent}
                      onChange={(e) => setNewItemContent(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary" disabled={!newItemContent.trim()}>
                      <Plus size={16} /> Add
                    </button>
                  </form>
                )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {items?.map((item: any, index: number) => (
                  <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', background: 'var(--color-surface-hover)', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                    {canEditChecklists && (
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <button className="icon-btn" style={{ padding: 2 }} onClick={() => handleMoveUp(index)} disabled={index === 0}>▲</button>
                        <button className="icon-btn" style={{ padding: 2 }} onClick={() => handleMoveDown(index)} disabled={index === items.length - 1}>▼</button>
                      </div>
                    )}
                    <div style={{ flex: 1 }}>
                      {editingItem?.id === item.id ? (
                        <form onSubmit={handleUpdateItem} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <input 
                            type="text" 
                            className="form-control" 
                            style={{ flex: 1, minWidth: '200px' }} 
                            value={editingItem!.content}
                            onChange={(e) => setEditingItem(prev => prev ? { ...prev, content: e.target.value } : null)}
                            autoFocus
                          />
                          <select 
                            className="form-control" 
                            value={editingItem!.item_type} 
                            onChange={(e) => setEditingItem(prev => prev ? { ...prev, item_type: e.target.value } : null)}
                          >
                            <option value="checkbox">Checkbox</option>
                            <option value="text">Text Input</option>
                            <option value="rating">Rating</option>
                          </select>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <input 
                              type="checkbox" 
                              checked={editingItem!.is_mandatory} 
                              onChange={(e) => setEditingItem(prev => prev ? { ...prev, is_mandatory: e.target.checked } : null)}
                            />
                            Mandatory
                          </label>
                          <button type="submit" className="btn btn-primary btn-sm">Save</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingItem(null)}>Cancel</button>
                        </form>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span>{item.content}</span>
                          <div style={{ display: 'flex', gap: 8, fontSize: 12, color: 'var(--color-text-secondary)' }}>
                            <span className="badge badge-neutral">{item.item_type === 'checkbox' ? 'Checkbox' : item.item_type === 'text' ? 'Text Input' : 'Rating'}</span>
                            {item.is_mandatory && <span className="badge badge-warning">Mandatory</span>}
                          </div>
                        </div>
                      )}
                    </div>
                    {editingItem?.id !== item.id && (canEditChecklists || canDeleteChecklists) && (
                      <div style={{ display: 'flex', gap: 4 }}>
                        {canEditChecklists && (
                          <button className="icon-btn" onClick={() => setEditingItem({ id: item.id, content: item.content, item_type: item.item_type || 'checkbox', is_mandatory: item.is_mandatory || false })}>
                            <Edit2 size={16} />
                          </button>
                        )}
                        {canDeleteChecklists && (
                          <button className="icon-btn" style={{ color: 'var(--color-danger)' }} onClick={() => handleDeleteItem(item.id)}>
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {items?.length === 0 && (
                  <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-tertiary)', background: 'var(--color-surface-hover)', borderRadius: 8, border: '1px dashed var(--color-border)' }}>
                    No items found. Add the first item above.
                  </div>
                )}
              </div>
              </div>
            )}

            {activeTab === 'history' && (
              <div className="history-list activity-log-scroll" style={{ maxHeight: 'min(70vh, 640px)', overflowY: 'auto', overflowX: 'hidden', minWidth: 0 }}>
                {history?.map((entry: any) => (
                  <div key={entry.id} style={{ padding: '16px 0', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: 16, minWidth: 0 }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--color-surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-secondary)', flexShrink: 0 }}>
                      {entry.user_initials || 'U'}
                    </div>
                    <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      <p style={{ margin: '0 0 4px 0', fontSize: 14, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                        <span style={{ fontWeight: 600 }}>{entry.user_name || 'User'}</span> {entry.action}
                      </p>
                      {entry.change_reason && (
                        <p style={{ margin: '0 0 4px 0', fontSize: 12, color: 'var(--color-text-secondary)', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                          {entry.change_reason}
                        </p>
                      )}
                      <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-tertiary)' }}>
                        {format(new Date(entry.timestamp), 'MMM d, yyyy h:mm a')}
                      </p>
                    </div>
                  </div>
                ))}
                {(!history || history.length === 0) && (
                  <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-tertiary)' }}>
                    No activity history found.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <ConfirmDialog
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
        isDestructive={confirmState.isDestructive}
      />
    </div>
  );
}
