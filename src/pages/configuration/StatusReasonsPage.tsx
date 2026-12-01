import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Plus, Edit2, Trash2, Tags } from 'lucide-react';
import toast from 'react-hot-toast';
import { StatusReasonModal } from '../../components/configuration/StatusReasonModal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import PermissionGate from '../../lib/permissions/PermissionGate';
import { useAuth } from '../../contexts/AuthContext';
import { useUserTableColumns } from '../../hooks/useUserTableColumns';
import { useResizableTableColumns, ResizableTh } from '../../hooks/useResizableTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../../lib/tableColumns';

const REASON_TYPES = [
  { value: 'on_hold', label: 'On Hold' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'revision', label: 'Revision' },
  { value: 'reschedule', label: 'Reschedule' },
  { value: 'cancelled', label: 'Cancellation' },
];

export default function StatusReasonsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(REASON_TYPES[0].value);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReason, setEditingReason] = useState<any>(null);
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.status_reasons, []);
  const { visibleColumns } = useUserTableColumns('status_reasons', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'status_reasons',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;

  const { data: reasons, refetch } = useQuery({
    queryKey: ['status-reasons', activeTab],
    queryFn: async () => {
      const res = await api.get(`/product-types/v1/status-reasons-list/?reason_type=${activeTab}`);
      const data = Array.isArray(res.data) ? res.data : res.data.results;
      return data.sort((a: any, b: any) => a.order - b.order);
    },
  });

  const [confirmState, setConfirmState] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; isDestructive: boolean }>({
    isOpen: false, title: '', message: '', onConfirm: () => {}, isDestructive: false
  });

  const handleDelete = (id: string) => {
    setConfirmState({
      isOpen: true,
      title: 'Delete Reason',
      message: 'Are you sure you want to delete this reason? This action cannot be undone.',
      isDestructive: true,
      onConfirm: async () => {
        setConfirmState(prev => ({ ...prev, isOpen: false }));
        try {
          await api.delete(`/product-types/v1/status-reasons-retrieve-update-destroy/${id}/`);
          toast.success('Reason deleted successfully');
          refetch();
        } catch (error) {
          toast.error('Failed to delete reason');
        }
      }
    });
  };

  const handleEdit = (reason: any) => {
    setEditingReason(reason);
    setIsModalOpen(true);
  };

  const handleAdd = () => {
    setEditingReason(null);
    setIsModalOpen(true);
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--color-primary-light)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Tags size={20} />
          </div>
          <div>
            <h1 className="page-title">Status Reasons</h1>
            <p className="page-subtitle" style={{ marginTop: 4 }}>Configure dropdown options for status changes</p>
          </div>
        </div>
        <PermissionGate permission="canCreateStatusReasons">
          <button className="btn btn-primary" onClick={handleAdd}>
            <Plus size={16} /> Add Reason
          </button>
        </PermissionGate>
      </div>

      <div className="tabs" style={{ marginBottom: 24 }}>
        {REASON_TYPES.map(type => (
          <button
            key={type.value}
            className={`tab ${activeTab === type.value ? 'active' : ''}`}
            onClick={() => setActiveTab(type.value)}
          >
            {type.label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">{REASON_TYPES.find(t => t.value === activeTab)?.label} Reasons</h3>
        </div>
        <div className="card-body">
          {!reasons || reasons.length === 0 ? (
            <div className="empty-state">
              <Tags size={32} style={{ opacity: 0.5, marginBottom: 16 }} />
              <p>No reasons configured for this status.</p>
              <PermissionGate permission="canCreateStatusReasons">
                <button className="btn btn-outline" style={{ marginTop: 16 }} onClick={handleAdd}>
                  Add Reason
                </button>
              </PermissionGate>
            </div>
          ) : (
            <div className="table-wrapper" style={{ overflowX: 'auto' }}>
              <table
                className="data-table"
                style={{
                  tableLayout: 'fixed',
                  width: 'max-content',
                  minWidth: `max(100%, ${totalMinWidth}px)`,
                }}
              >
                <thead>
                  <tr>
                    {columns.map((col) => (
                      <ResizableTh
                        key={col.id}
                        colKey={col.id}
                        width={colStyle(col.id).width as number}
                        onResizeStart={startResize}
                        style={col.id === 'actions' ? { textAlign: 'right' } : undefined}
                      >
                        {col.label}
                      </ResizableTh>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reasons.map((reason: any) => (
                    <tr key={reason.id}>
                      {columns.map((col) => {
                        switch (col.id) {
                          case 'label':
                            return <td key={col.id} style={{ ...colStyle(col.id), fontWeight: 500, overflow: 'hidden' }}>{reason.label}</td>;
                          case 'requires_free_text':
                            return (
                              <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                                {reason.requires_free_text ? (
                                  <span className="badge badge-warning">Yes</span>
                                ) : (
                                  <span className="badge badge-neutral">No</span>
                                )}
                              </td>
                            );
                          case 'actions':
                            return (
                              <td key={col.id} style={{ ...colStyle(col.id), textAlign: 'right', overflow: 'hidden' }}>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                                  <PermissionGate permission="canEditStatusReasons">
                                    <button className="icon-btn" title="Edit" onClick={() => handleEdit(reason)}>
                                      <Edit2 size={16} />
                                    </button>
                                  </PermissionGate>
                                  <PermissionGate permission="canDeleteStatusReasons">
                                    <button className="icon-btn" title="Delete" style={{ color: 'var(--color-danger)' }} onClick={() => handleDelete(reason.id)}>
                                      <Trash2 size={16} />
                                    </button>
                                  </PermissionGate>
                                </div>
                              </td>
                            );
                          default: {
                            const raw = reason[col.id] ?? reason.custom_fields?.[col.id];
                            const display = raw == null || raw === ''
                              ? '—'
                              : (typeof raw === 'object'
                                ? (raw.full_name || raw.name || raw.title || JSON.stringify(raw))
                                : String(raw));
                            return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>{display}</td>;
                          }
                        }
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <StatusReasonModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => refetch()}
        reasonType={activeTab}
        editData={editingReason}
      />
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
