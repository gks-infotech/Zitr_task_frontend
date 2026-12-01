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
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Eye, EyeOff, GripVertical, PanelLeft, RotateCcw, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { useOrganizationSettings } from '../../contexts/OrganizationSettingsContext';
import { useUserSidebarLayout } from '../../hooks/useUserSidebarLayout';
import {
  SIDEBAR_NAV_CATALOG,
  type SidebarItemId,
  type SidebarLayout,
  type SidebarSectionId,
} from '../../lib/sidebarNavCatalog';
import { SidebarColorSettings } from '../SidebarColorSettings';

type DraftItem = {
  id: SidebarItemId;
  label: string;
  visible: boolean;
  required: boolean;
};

type DraftSection = {
  id: SidebarSectionId;
  label: string;
  items: DraftItem[];
};

function SortableRow({
  item,
  onToggle,
}: {
  item: DraftItem;
  onToggle: (id: SidebarItemId) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.85 : 1,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 14px',
        borderRadius: 10,
        border: '1px solid var(--color-border)',
        background: 'var(--color-surface)',
        marginBottom: 8,
        boxShadow: isDragging ? '0 8px 20px rgba(0,0,0,0.08)' : 'none',
      }}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        title="Drag to reorder"
        style={{
          border: 'none',
          background: 'transparent',
          color: 'var(--color-text-tertiary)',
          cursor: 'grab',
          padding: 4,
          display: 'inline-flex',
        }}
      >
        <GripVertical size={16} />
      </button>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, color: 'var(--color-text)', fontSize: 14 }}>
          {item.label}
        </div>
        {item.required && (
          <div
            style={{
              marginTop: 2,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.04em',
              color: 'var(--color-text-tertiary)',
              textTransform: 'uppercase',
            }}
          >
            Required
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => onToggle(item.id)}
        disabled={item.required}
        title={item.required ? 'Required — cannot hide' : item.visible ? 'Hide from sidebar' : 'Show in sidebar'}
        style={{
          border: 'none',
          background: item.visible ? 'var(--color-primary-50)' : 'transparent',
          color: item.visible ? 'var(--color-primary)' : 'var(--color-text-tertiary)',
          width: 36,
          height: 36,
          borderRadius: 8,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: item.required ? 'not-allowed' : 'pointer',
          opacity: item.required ? 0.55 : 1,
        }}
      >
        {item.visible ? <Eye size={16} /> : <EyeOff size={16} />}
      </button>
    </div>
  );
}

function buildDraft(layout: SidebarLayout, t: (key: string, fallback: string) => string): DraftSection[] {
  return SIDEBAR_NAV_CATALOG.map((catalogSection) => {
    const stored = layout.sections.find((s) => s.id === catalogSection.id);
    const byId = new Map((stored?.items || []).map((item) => [item.id, item]));
    const orderedIds = (stored?.items || []).map((i) => i.id);
    const remaining = catalogSection.items.filter((i) => !orderedIds.includes(i.id));
    const orderedCatalog = [
      ...orderedIds
        .map((id) => catalogSection.items.find((i) => i.id === id))
        .filter(Boolean),
      ...remaining,
    ] as typeof catalogSection.items;

    return {
      id: catalogSection.id,
      label: t(catalogSection.labelKey, catalogSection.defaultLabel),
      items: orderedCatalog.map((catalogItem) => {
        const storedItem = byId.get(catalogItem.id);
        const required = Boolean(catalogItem.required);
        return {
          id: catalogItem.id,
          label: t(catalogItem.labelKey, catalogItem.defaultLabel),
          visible: required ? true : Boolean(storedItem?.visible ?? true),
          required,
        };
      }),
    };
  });
}

export const SidebarLayoutSettings: React.FC = () => {
  const { t } = useOrganizationSettings();
  const {
    sidebarLayout,
    isLoading,
    saveSidebarLayout,
    resetSidebarLayout,
    isSaving,
  } = useUserSidebarLayout();

  const [draft, setDraft] = useState<DraftSection[]>([]);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) {
      setDraft(buildDraft(sidebarLayout, t));
    }
  }, [sidebarLayout, t, dirty]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const itemIdsBySection = useMemo(
    () => Object.fromEntries(draft.map((section) => [section.id, section.items.map((i) => i.id)])),
    [draft],
  );

  const toggleVisible = (sectionId: SidebarSectionId, itemId: SidebarItemId) => {
    setDirty(true);
    setDraft((prev) =>
      prev.map((section) => {
        if (section.id !== sectionId) return section;
        return {
          ...section,
          items: section.items.map((item) => {
            if (item.id !== itemId || item.required) return item;
            return { ...item, visible: !item.visible };
          }),
        };
      }),
    );
  };

  const handleDragEnd = (sectionId: SidebarSectionId) => (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setDirty(true);
    setDraft((prev) =>
      prev.map((section) => {
        if (section.id !== sectionId) return section;
        const oldIndex = section.items.findIndex((i) => i.id === active.id);
        const newIndex = section.items.findIndex((i) => i.id === over.id);
        if (oldIndex < 0 || newIndex < 0) return section;
        return { ...section, items: arrayMove(section.items, oldIndex, newIndex) };
      }),
    );
  };

  const toPayload = (sections: DraftSection[]): SidebarLayout => ({
    sections: sections.map((section) => ({
      id: section.id,
      items: section.items.map((item) => ({
        id: item.id,
        visible: item.required ? true : item.visible,
        required: item.required,
      })),
    })),
  });

  const handleSave = async () => {
    try {
      await saveSidebarLayout(toPayload(draft));
      setDirty(false);
      toast.success('Sidebar layout saved');
    } catch (err: any) {
      const detail =
        err?.response?.data?.message
        || err?.response?.data?.detail
        || 'Failed to save sidebar layout';
      toast.error(typeof detail === 'string' ? detail : 'Failed to save sidebar layout');
    }
  };

  const handleReset = async () => {
    try {
      await resetSidebarLayout();
      setDirty(false);
      toast.success('Sidebar layout reset');
    } catch (err: any) {
      const detail =
        err?.response?.data?.message
        || err?.response?.data?.detail
        || 'Failed to reset sidebar layout';
      toast.error(typeof detail === 'string' ? detail : 'Failed to reset sidebar layout');
    }
  };

  if (isLoading && draft.length === 0) {
    return <div style={{ padding: 24 }}>Loading...</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SidebarColorSettings />

      <div className="card">
        <div
          className="card-header"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <PanelLeft size={18} /> Sidebar Layout
            </span>
            <p style={{ color: 'var(--color-text-secondary)', margin: '8px 0 0', fontSize: 13 }}>
              Reorder menu items within each section and show or hide them. Permissions still apply.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleReset}
              disabled={isSaving}
            >
              <RotateCcw size={16} /> Reset
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSave}
              disabled={isSaving || !dirty}
            >
              <Save size={16} /> {isSaving ? 'Saving...' : 'Save Layout'}
            </button>
          </div>
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {draft.map((section) => (
            <div key={section.id}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: 'var(--color-text-tertiary)',
                  marginBottom: 10,
                }}
              >
                {section.label}
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd(section.id)}
              >
                <SortableContext
                  items={itemIdsBySection[section.id] || []}
                  strategy={verticalListSortingStrategy}
                >
                  {section.items.map((item) => (
                    <SortableRow
                      key={item.id}
                      item={item}
                      onToggle={(id) => toggleVisible(section.id, id)}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
