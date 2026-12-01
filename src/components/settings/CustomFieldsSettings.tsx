import React, { useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import {
  Eye, EyeOff, GripVertical, Layers, Plus, RotateCcw, Save, X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { useUserTableColumns } from '../../hooks/useUserTableColumns';
import {
  DEFAULT_TABLE_COLUMNS,
  TABLE_MODULES,
  mergeTableColumns,
  slugifyKey,
  type TableColumnDef,
  type TableModuleDef,
} from '../../lib/tableColumns';
import { useAuth } from '../../contexts/AuthContext';

function SortableFieldRow({
  col,
  onToggle,
}: {
  col: TableColumnDef;
  onToggle: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: col.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.85 : 1,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 14px',
    background: '#fff',
    borderBottom: '1px solid #F1F5F9',
  };

  const hidden = col.visible === false;

  return (
    <div ref={setNodeRef} style={style}>
      <button
        type="button"
        {...attributes}
        {...listeners}
        title="Drag to reorder"
        style={{
          border: 'none',
          background: 'transparent',
          cursor: 'grab',
          color: '#94A3B8',
          display: 'flex',
          padding: 4,
        }}
      >
        <GripVertical size={16} />
      </button>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: hidden ? '#94A3B8' : '#0F172A' }}>
            {col.label}
          </span>
          {hidden && (
            <span style={{ fontSize: 10, fontWeight: 700, color: '#64748B', background: '#F1F5F9', padding: '2px 6px', borderRadius: 999 }}>
              HIDDEN
            </span>
          )}
          {col.locked && (
            <span style={{ fontSize: 10, fontWeight: 700, color: '#0D9E7E', background: 'rgba(13,158,126,0.1)', padding: '2px 6px', borderRadius: 999 }}>
              REQUIRED
            </span>
          )}
        </div>
        <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 2 }}>{col.id}</div>
      </div>

      <button
        type="button"
        title={col.locked ? 'This column cannot be hidden' : hidden ? 'Show column' : 'Hide column'}
        disabled={!!col.locked}
        onClick={() => onToggle(col.id)}
        style={{
          border: 'none',
          background: hidden ? '#F1F5F9' : 'rgba(13,158,126,0.1)',
          color: col.locked ? '#CBD5E1' : hidden ? '#64748B' : '#0D9E7E',
          width: 36,
          height: 36,
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: col.locked ? 'not-allowed' : 'pointer',
        }}
      >
        {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

function AddCustomFieldModal({
  isOpen,
  modules,
  currentModuleKey,
  onClose,
  onSubmit,
  isSubmitting,
}: {
  isOpen: boolean;
  modules: TableModuleDef[];
  currentModuleKey: string;
  onClose: () => void;
  onSubmit: (payload: Record<string, string>) => Promise<void>;
  isSubmitting: boolean;
}) {
  const [label, setLabel] = useState('');
  const [key, setKey] = useState('');
  const [targetModule, setTargetModule] = useState(currentModuleKey);
  const [keyTouched, setKeyTouched] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLabel('');
    setKey('');
    setTargetModule(currentModuleKey);
    setKeyTouched(false);
  }, [isOpen, currentModuleKey]);

  const existingColumns = useMemo(
    () => modules.find((m) => m.table_key === targetModule)?.columns || [],
    [modules, targetModule],
  );

  const normalizedLabel = label.trim().toLowerCase();
  const normalizedKey = slugifyKey(key);
  const labelDuplicate = !!normalizedLabel && existingColumns.some(
    (c) => (c.label || '').trim().toLowerCase() === normalizedLabel,
  );
  const keyDuplicate = !!normalizedKey && existingColumns.some(
    (c) => c.id === normalizedKey,
  );
  const canSubmit = !!label.trim() && !!normalizedKey && !labelDuplicate && !keyDuplicate && !isSubmitting;

  if (!isOpen) return null;

  const handleLabelChange = (value: string) => {
    setLabel(value);
    if (!keyTouched) setKey(slugifyKey(value));
  };

  const inputBorder = (hasError: boolean) =>
    hasError ? '1px solid #EF4444' : '1px solid #E2E8F0';

  return createPortal(
    <div className="modal-overlay" style={{ zIndex: 9999 }} onClick={isSubmitting ? undefined : onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <h2 className="modal-title">Add Custom Field</h2>
          <button className="icon-btn" type="button" onClick={onClose} disabled={isSubmitting}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ margin: 0, fontSize: 13, color: '#64748B', lineHeight: 1.5 }}>
            Add a column definition to an existing module. It becomes available for reorder/visibility immediately.
          </p>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600, color: '#475569' }}>
            Target module
            <select
              value={targetModule}
              onChange={(e) => setTargetModule(e.target.value)}
              disabled={isSubmitting}
              style={{ height: 38, borderRadius: 8, border: '1px solid #E2E8F0', padding: '0 10px' }}
            >
              {modules.map((m) => (
                <option key={m.table_key} value={m.table_key}>{m.label}</option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600, color: '#475569' }}>
            Field label
            <input
              value={label}
              onChange={(e) => handleLabelChange(e.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. Region"
              aria-invalid={labelDuplicate}
              style={{ height: 38, borderRadius: 8, border: inputBorder(labelDuplicate), padding: '0 10px' }}
            />
            {labelDuplicate && (
              <span style={{ fontSize: 12, fontWeight: 500, color: '#EF4444' }}>
                This Field Name already exists in the selected module.
              </span>
            )}
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600, color: '#475569' }}>
            Field key (id)
            <input
              value={key}
              onChange={(e) => {
                setKeyTouched(true);
                setKey(slugifyKey(e.target.value));
              }}
              disabled={isSubmitting}
              placeholder="region"
              aria-invalid={keyDuplicate}
              style={{ height: 38, borderRadius: 8, border: inputBorder(keyDuplicate), padding: '0 10px', fontFamily: 'monospace' }}
            />
            {keyDuplicate && (
              <span style={{ fontSize: 12, fontWeight: 500, color: '#EF4444' }}>
                This Field Key already exists in the selected module.
              </span>
            )}
          </label>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" type="button" onClick={onClose} disabled={isSubmitting}>Cancel</button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={!canSubmit}
            onClick={() => onSubmit({
              action: 'add_field',
              table_key: targetModule,
              field_id: key,
              field_label: label,
            })}
          >
            {isSubmitting ? 'Saving...' : 'Add Field'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export const CustomFieldsSettings: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = ['admin', 'ceo', 'manager'].includes((user?.role || '').toLowerCase());

  const { data: registryData, isLoading: registryLoading } = useQuery({
    queryKey: ['table_module_registry'],
    queryFn: async () => {
      const res = await api.get('/users/v1/table-module-registry/');
      return (res.data?.results || []) as TableModuleDef[];
    },
    staleTime: 30_000,
  });

  const modules: TableModuleDef[] = useMemo(() => {
    if (registryData && registryData.length > 0) return registryData;
    // Offline / first-load fallback
    return TABLE_MODULES.map((m) => ({
      table_key: m.key,
      label: m.label,
      description: m.description,
      columns: DEFAULT_TABLE_COLUMNS[m.key] || [],
      is_system: true,
      is_custom: false,
      can_delete_module: false,
    }));
  }, [registryData]);

  const [moduleKey, setModuleKey] = useState('projects');
  const activeModule = modules.find((m) => m.table_key === moduleKey) || modules[0];
  // Builtin defs are the SSOT for system columns; registry supplies custom fields + labels.
  // mergeTableColumns appends any newly added builtin columns (e.g. Project / Parent Task)
  // that are missing from an older registry/user snapshot.
  const defaults = useMemo(() => {
    const builtin = DEFAULT_TABLE_COLUMNS[moduleKey] || [];
    const fromRegistry = activeModule?.columns || [];
    if (!builtin.length) return fromRegistry;
    return mergeTableColumns(builtin, fromRegistry.length ? fromRegistry : null);
  }, [activeModule, moduleKey]);

  useEffect(() => {
    if (!modules.some((m) => m.table_key === moduleKey) && modules[0]) {
      setModuleKey(modules[0].table_key);
    }
  }, [modules, moduleKey]);

  const { columns: savedColumns, isLoading, isSaving, saveColumns } = useUserTableColumns(
    moduleKey,
    defaults,
  );

  const [draft, setDraft] = useState<TableColumnDef[]>(defaults);
  const [dirty, setDirty] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addSubmitting, setAddSubmitting] = useState(false);

  const openAddField = () => setAddOpen(true);

  useEffect(() => {
    setDraft(savedColumns);
    setDirty(false);
  }, [savedColumns, moduleKey]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setDraft((items) => {
      const oldIndex = items.findIndex((i) => i.id === active.id);
      const newIndex = items.findIndex((i) => i.id === over.id);
      return arrayMove(items, oldIndex, newIndex);
    });
    setDirty(true);
  };

  const toggleVisibility = (id: string) => {
    setDraft((items) =>
      items.map((c) => {
        if (c.id !== id || c.locked) return c;
        return { ...c, visible: c.visible === false };
      }),
    );
    setDirty(true);
  };

  const handleSave = async () => {
    try {
      await saveColumns(draft);
      setDirty(false);
      toast.success('Your table view preferences were saved.');
    } catch {
      toast.error('Failed to save preferences.');
    }
  };

  const handleReset = async () => {
    // Active module only — never touch other modules' preference rows.
    const next = defaults.map((d) => ({ ...d, visible: true }));
    setDraft(next);
    setDirty(false);
    try {
      await saveColumns(next);
      toast.success(`Reset ${activeModule?.label || 'module'} columns.`);
    } catch {
      toast.error('Failed to reset preferences.');
    }
  };

  const handleAddSubmit = async (payload: Record<string, string>) => {
    setAddSubmitting(true);
    try {
      const res = await api.post('/users/v1/table-module-registry/', {
        ...payload,
        action: 'add_field',
      });
      toast.success(res.data?.message || 'Field added.');
      await queryClient.invalidateQueries({ queryKey: ['table_module_registry'] });
      await queryClient.invalidateQueries({ queryKey: ['user_table_preferences', payload.table_key || moduleKey] });
      if (payload.table_key) setModuleKey(payload.table_key);
      setAddOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to add field.');
    } finally {
      setAddSubmitting(false);
    }
  };

  return (
    <div className="card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 20 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <Layers size={18} color="var(--color-primary)" style={{ flexShrink: 0 }} />
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap' }}>
              Custom Fields / Table View
            </h3>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: '#64748B', lineHeight: 1.5 }}>
            Reorder and show/hide columns for your own table views. Changes apply only to your account.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {canManage && (
            <button
              className="btn btn-outline"
              type="button"
              onClick={openAddField}
            >
              <Plus size={14} /> Add Field
            </button>
          )}
          <button className="btn btn-outline" type="button" onClick={handleReset} disabled={isSaving || isLoading}>
            <RotateCcw size={14} /> Reset
          </button>
          <button className="btn btn-primary" type="button" onClick={handleSave} disabled={!dirty || isSaving || isLoading}>
            <Save size={14} /> {isSaving ? 'Saving...' : 'Save Layout'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
        {modules.map((mod) => {
          const active = mod.table_key === moduleKey;
          return (
            <button
              key={mod.table_key}
              type="button"
              onClick={() => setModuleKey(mod.table_key)}
              style={{
                border: active ? '1px solid transparent' : '1px solid #E2E8F0',
                background: active ? '#F1F5F9' : '#fff',
                color: active ? '#0F172A' : '#64748B',
                fontWeight: active ? 700 : 500,
                fontSize: 13,
                padding: '8px 14px',
                borderRadius: 8,
                cursor: 'pointer',
              }}
            >
              {mod.label}
              {mod.is_custom ? ' •' : ''}
            </button>
          );
        })}
        {canManage && (
          <button
            type="button"
            title="Add custom field"
            onClick={openAddField}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              border: '1px dashed #94A3B8',
              background: '#fff',
              color: '#0D9E7E',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Plus size={18} />
          </button>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#0F172A' }}>
            {activeModule?.label || 'Module'} Columns
          </div>
          <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
            Drag the handle on the left to reorder. Use the eye icon to show or hide a column.
          </div>
        </div>
      </div>

      <div style={{ border: '1px solid #E2E8F0', borderRadius: 12, overflow: 'hidden', background: '#F8FAFC' }}>
        {(isLoading || registryLoading) ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>
            Loading your preferences...
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={draft.map((c) => c.id)} strategy={verticalListSortingStrategy}>
              {draft.map((col) => (
                <SortableFieldRow key={col.id} col={col} onToggle={toggleVisibility} />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>

      <AddCustomFieldModal
        isOpen={addOpen}
        modules={modules}
        currentModuleKey={moduleKey}
        onClose={() => setAddOpen(false)}
        onSubmit={handleAddSubmit}
        isSubmitting={addSubmitting}
      />
    </div>
  );
};

export default CustomFieldsSettings;
