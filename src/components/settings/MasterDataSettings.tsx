import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { Archive, CheckCircle, Database, Edit2, MoreHorizontal, Plus, Trash2, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { ConfirmDialog } from '../ConfirmDialog';
import PermissionGate from '../../lib/permissions/PermissionGate';
import { usePermission } from '../../hooks/usePermission';

type MasterTab = {
  id: string;
  label: string;
};

const MASTER_TABS: MasterTab[] = [
  { id: 'product_follow_up_type', label: 'Follow Up Type' },
];

type FollowUpTypeRow = {
  id: string;
  name: string;
  icon_url?: string | null;
  is_active?: boolean;
  created_at?: string;
};

function unwrapList(payload: any): FollowUpTypeRow[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function isSvgFile(file: File): boolean {
  const name = (file.name || '').toLowerCase();
  const type = (file.type || '').toLowerCase();
  return name.endsWith('.svg') || type === 'image/svg+xml' || type === 'image/svg';
}

function mediaSrc(url?: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      // Prefer same-origin /media proxy in local Vite so icons load without CORS issues
      if (parsed.pathname.startsWith('/media/')) return parsed.pathname + parsed.search;
    } catch {
      /* keep absolute */
    }
    return url;
  }
  return url.startsWith('/') ? url : `/${url}`;
}

function FollowUpTypeModal({
  isOpen,
  onClose,
  onSaved,
  editRow,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  editRow: FollowUpTypeRow | null;
}) {
  const [name, setName] = useState('');
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEdit = !!editRow;

  useEffect(() => {
    if (!isOpen) return;
    setName(editRow?.name || '');
    setIconFile(null);
    setIconPreview(mediaSrc(editRow?.icon_url) || null);
    setIsSubmitting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [isOpen, editRow]);

  useEffect(() => {
    if (!iconFile) return;
    const objectUrl = URL.createObjectURL(iconFile);
    setIconPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [iconFile]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setIconFile(null);
      return;
    }
    if (!isSvgFile(file)) {
      toast.error('Only SVG files are allowed');
      e.target.value = '';
      return;
    }
    setIconFile(file);
  };

  const clearIconSelection = () => {
    setIconFile(null);
    setIconPreview(mediaSrc(editRow?.icon_url) || null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error('Name is required');
      return;
    }
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', trimmed);
      // Multipart omits coerce BooleanField to false — always send explicitly on create
      if (!isEdit) {
        formData.append('is_active', 'true');
      }
      if (iconFile) {
        formData.append('icon', iconFile);
      }

      if (isEdit && editRow) {
        await api.patch(
          `/product-types/v1/product-follow-up-types-retrieve-update-destroy/${editRow.id}/`,
          formData,
        );
        toast.success('Follow Up Type updated');
      } else {
        await api.post('/product-types/v1/product-follow-up-types-list/', formData);
        toast.success('Follow Up Type created');
      }
      onSaved();
      onClose();
    } catch (err: any) {
      const data = err?.response?.data;
      const message =
        data?.message
        || data?.name?.[0]
        || data?.icon?.[0]
        || data?.detail
        || `Failed to ${isEdit ? 'update' : 'create'} Follow Up Type`;
      toast.error(String(message));
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="modal-overlay" style={{ zIndex: 9999 }} onClick={isSubmitting ? undefined : onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <h2 className="modal-title">{isEdit ? 'Edit Follow Up Type' : 'Add Follow Up Type'}</h2>
          <button className="icon-btn" type="button" onClick={onClose} disabled={isSubmitting}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label required" htmlFor="follow-up-type-name">
                Name
              </label>
              <input
                id="follow-up-type-name"
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Call, Email, Meeting"
                autoFocus
                disabled={isSubmitting}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="follow-up-type-icon">
                Icon (SVG)
              </label>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 12,
                  border: '1px dashed var(--color-border, #E2E8F0)',
                  borderRadius: 10,
                  background: '#F8FAFC',
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 8,
                    background: '#fff',
                    border: '1px solid #E2E8F0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    flexShrink: 0,
                  }}
                >
                  {iconPreview ? (
                    <img src={iconPreview} alt="" style={{ width: 28, height: 28, objectFit: 'contain' }} />
                  ) : (
                    <Upload size={18} color="#94A3B8" />
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <input
                    ref={fileInputRef}
                    id="follow-up-type-icon"
                    type="file"
                    accept=".svg,image/svg+xml"
                    onChange={handleFileChange}
                    disabled={isSubmitting}
                    style={{ fontSize: 13, maxWidth: '100%' }}
                  />
                  <p style={{ margin: '6px 0 0', fontSize: 12, color: '#94A3B8' }}>
                    SVG only. {isEdit && !iconFile ? 'Leave empty to keep the current icon.' : 'Optional custom icon.'}
                  </p>
                </div>
                {iconFile && (
                  <button type="button" className="icon-btn" onClick={clearIconSelection} disabled={isSubmitting} title="Clear selection">
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline" type="button" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit" disabled={isSubmitting || !name.trim()}>
              {isSubmitting ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

const MENU_WIDTH = 176;
const MENU_HEIGHT = 148; // 3 action rows + padding

function FollowUpTypePanel() {
  const { can } = usePermission();
  const canEditType = can('canEditProductTypes');
  const canDeleteType = can('canDeleteProductTypes');
  const showTypeMenu = canEditType || canDeleteType;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editRow, setEditRow] = useState<FollowUpTypeRow | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['product-follow-up-types'],
    queryFn: async () => {
      const res = await api.get('/product-types/v1/product-follow-up-types-list/?include_inactive=true');
      return unwrapList(res.data);
    },
  });

  const rows = useMemo(() => data || [], [data]);
  const openRow = useMemo(() => rows.find((r) => r.id === openMenuId) || null, [rows, openMenuId]);

  const closeMenu = () => {
    setOpenMenuId(null);
    setMenuPos(null);
  };

  const openActionsMenu = (rowId: string, anchor: HTMLElement) => {
    if (openMenuId === rowId) {
      closeMenu();
      return;
    }
    const rect = anchor.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < MENU_HEIGHT + 8 && rect.top > MENU_HEIGHT + 8;
    const top = openUp
      ? Math.max(8, rect.top - MENU_HEIGHT - 4)
      : Math.min(rect.bottom + 4, window.innerHeight - MENU_HEIGHT - 8);
    const left = Math.min(
      Math.max(8, rect.right - MENU_WIDTH),
      window.innerWidth - MENU_WIDTH - 8,
    );
    setMenuPos({ top, left });
    setOpenMenuId(rowId);
  };

  useEffect(() => {
    if (!openMenuId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target)) return;
      if ((target as HTMLElement)?.closest?.('[data-follow-up-type-trigger]')) return;
      closeMenu();
    };
    const onViewportChange = () => closeMenu();
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [openMenuId]);

  const openAdd = () => {
    setEditRow(null);
    setIsModalOpen(true);
  };

  const openEdit = (row: FollowUpTypeRow) => {
    closeMenu();
    setEditRow(row);
    setIsModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/product-types/v1/product-follow-up-types-retrieve-update-destroy/${deleteId}/`);
      toast.success('Deleted successfully');
      setDeleteId(null);
      refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete');
    }
  };

  const handleArchiveToggle = async (row: FollowUpTypeRow) => {
    closeMenu();
    const nextActive = row.is_active === false;
    try {
      await api.patch(
        `/product-types/v1/product-follow-up-types-retrieve-update-destroy/${row.id}/`,
        { is_active: nextActive },
      );
      toast.success(nextActive ? 'Follow Up Type reactivated' : 'Follow Up Type archived');
      refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || `Failed to ${nextActive ? 'reactivate' : 'archive'}`);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 16 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0F172A' }}>
            Follow Up Type
          </h3>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748B', lineHeight: 1.5 }}>
            Define the follow-up types available across Zitr Task.
          </p>
        </div>
        <PermissionGate permission="canCreateProductTypes">
          <button className="btn btn-primary" type="button" onClick={openAdd} style={{ flexShrink: 0 }}>
            <Plus size={16} /> Add Follow Up Type
          </button>
        </PermissionGate>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'visible' }}>
        {isLoading || isFetching ? (
          <div style={{ padding: 32, textAlign: 'center', color: '#64748B', fontSize: 13 }}>Loading...</div>
        ) : rows.length === 0 ? (
          <div className="empty-state" style={{ padding: 40 }}>
            <Database size={28} style={{ opacity: 0.45, marginBottom: 12 }} />
            <p style={{ margin: 0, color: '#64748B', fontSize: 13 }}>No follow-up types yet.</p>
          </div>
        ) : (
          <div className="table-wrapper" style={{ overflow: 'visible' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 56 }}>Icon</th>
                  <th>Name</th>
                  <th style={{ width: 110 }}>Status</th>
                  <th style={{ textAlign: 'right', width: 90 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const icon = mediaSrc(row.icon_url);
                  const isArchived = row.is_active === false;
                  return (
                    <tr key={row.id} style={{ opacity: isArchived ? 0.72 : 1 }}>
                      <td>
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            border: '1px solid #E2E8F0',
                            background: '#F8FAFC',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                          }}
                        >
                          {icon ? (
                            <img src={icon} alt="" style={{ width: 20, height: 20, objectFit: 'contain' }} />
                          ) : (
                            <span style={{ fontSize: 11, color: '#94A3B8' }}>—</span>
                          )}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600, color: '#0F172A' }}>{row.name}</td>
                      <td>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: isArchived ? '#F1F5F9' : 'rgba(16,185,129,0.12)',
                            color: isArchived ? '#64748B' : '#059669',
                          }}
                        >
                          {isArchived ? 'Archived' : 'Active'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        {showTypeMenu && (
                          <button
                            type="button"
                            className="icon-btn"
                            title="Actions"
                            data-follow-up-type-trigger
                            onClick={(e) => {
                              e.stopPropagation();
                              openActionsMenu(row.id, e.currentTarget);
                            }}
                          >
                            <MoreHorizontal size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {openRow && menuPos && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: menuPos.top,
            left: menuPos.left,
            zIndex: 100000,
            width: MENU_WIDTH,
            background: 'var(--color-surface, #fff)',
            border: '1px solid var(--color-border, #E2E8F0)',
            borderRadius: 12,
            boxShadow: '0 16px 40px rgba(15, 23, 42, 0.18)',
            overflow: 'hidden',
            textAlign: 'left',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {canEditType && (
            <button
              type="button"
              className="dropdown-item"
              role="menuitem"
              onClick={() => openEdit(openRow)}
            >
              <Edit2 size={14} /> Edit
            </button>
          )}
          {canEditType && (
            <button
              type="button"
              className="dropdown-item"
              role="menuitem"
              onClick={() => handleArchiveToggle(openRow)}
            >
              {openRow.is_active === false ? (
                <><CheckCircle size={14} /> Reactivate</>
              ) : (
                <><Archive size={14} /> Archive</>
              )}
            </button>
          )}
          {canDeleteType && (
            <button
              type="button"
              className="dropdown-item danger"
              role="menuitem"
              onClick={() => {
                setDeleteId(openRow.id);
                closeMenu();
              }}
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>,
        document.body,
      )}

      <FollowUpTypeModal
        isOpen={isModalOpen}
        editRow={editRow}
        onClose={() => {
          setIsModalOpen(false);
          setEditRow(null);
        }}
        onSaved={() => refetch()}
      />

      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Follow Up Type"
        message="Are you sure you want to delete this follow-up type? This action cannot be undone."
        confirmText="Delete"
        isDestructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}

/** Master Data hub — horizontal tabs; first module is Follow Up Type. */
export const MasterDataSettings: React.FC = () => {
  const [activeTab, setActiveTab] = useState(MASTER_TABS[0].id);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <Database size={18} color="var(--color-primary)" />
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0F172A' }}>
          Master Data
        </h3>
      </div>
      <p style={{ margin: '0 0 16px', fontSize: 13, color: '#64748B', lineHeight: 1.5 }}>
        Create and manage foundational system data used across Zitr Task.
      </p>

      <div
        className="tabs"
        style={{
          display: 'flex',
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 4,
          borderBottom: '1px solid var(--color-border)',
          marginBottom: 20,
        }}
      >
        {MASTER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab${activeTab === tab.id ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'product_follow_up_type' && <FollowUpTypePanel />}
    </div>
  );
};

export default MasterDataSettings;
