import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { X, Plus, Search, ArrowUp, ArrowDown, Trash2, ChevronDown, GripVertical, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { StageModal } from './StageModal';
import { SearchableSelect } from '../common/SearchableSelect';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  defaultDropAnimationSideEffects
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const SortableStageItem = ({ stage, index, totalStages, setSelectedStageForView, setViewStageModalOpen, handleMoveStageUp, handleMoveStageDown, handleStageRemove }: any) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: stage.id.toString() });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
    padding: '10px 12px',
    border: isDragging ? '2px dashed #cbd5e1' : '1px solid #e2e8f0',
    backgroundColor: isDragging ? '#f8fafc' : '#ffffff',
    opacity: isDragging ? 0.4 : 1,
    boxShadow: isDragging ? 'none' : '0 1px 2px rgba(0,0,0,0.05)',
    cursor: isDragging ? 'grabbing' : 'grab', 
    borderRadius: '8px', 
    marginBottom: '8px'
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ color: '#cbd5e1', display: 'flex' }} title="Drag to reorder">
          <GripVertical size={16} />
        </div>
        <div>
          <div style={{ fontSize: '13px', fontWeight: 500, color: '#334155' }}>{stage.name}</div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{stage.code || 'No code'}</div>
        </div>
      </div>
      <div 
        style={{ display: 'flex', alignItems: 'center', gap: '4px' }} 
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          type="button" 
          style={{ background: 'transparent', border: 'none', padding: '4px', cursor: 'pointer', color: '#04A983', borderRadius: '4px' }}
          onClick={(e) => { e.stopPropagation(); setSelectedStageForView(stage); setViewStageModalOpen(true); }}
          title="View stage"
        >
          <Eye size={14} />
        </button>
        <button 
          type="button" 
          style={{ background: 'transparent', border: 'none', padding: '4px', cursor: index === 0 ? 'default' : 'pointer', color: index === 0 ? '#cbd5e1' : '#64748b', borderRadius: '4px' }}
          disabled={index === 0}
          onClick={(e) => { e.stopPropagation(); handleMoveStageUp(index); }}
          title="Move up"
        >
          <ArrowUp size={14} />
        </button>
        <button 
          type="button" 
          style={{ background: 'transparent', border: 'none', padding: '4px', cursor: index === totalStages - 1 ? 'default' : 'pointer', color: index === totalStages - 1 ? '#cbd5e1' : '#64748b', borderRadius: '4px' }}
          disabled={index === totalStages - 1}
          onClick={(e) => { e.stopPropagation(); handleMoveStageDown(index); }}
          title="Move down"
        >
          <ArrowDown size={14} />
        </button>
        <button 
          type="button" 
          style={{ background: 'transparent', border: 'none', padding: '4px', cursor: 'pointer', color: '#ef4444', borderRadius: '4px' }}
          onClick={(e) => { e.stopPropagation(); handleStageRemove(stage.id); }}
          title="Remove stage"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
};

interface WorkflowModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editData?: any;
}

export const WorkflowModal: React.FC<WorkflowModalProps> = ({ isOpen, onClose, onSuccess, editData }) => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    industry_tag: '',
    estimated_total_duration_days: '',
    allow_ad_hoc_tasks: false,
    is_default_workflow: false,
    is_active: true,
    product_types: [] as number[],
    stage_ids: [] as number[],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [viewStageModalOpen, setViewStageModalOpen] = useState(false);
  const [selectedStageForView, setSelectedStageForView] = useState<any>(null);
  const [stageSearch, setStageSearch] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const [isProductTypeDropdownOpen, setIsProductTypeDropdownOpen] = useState(false);
  const [productTypeSearch, setProductTypeSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProductTypeDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const { data: productTypesData } = useQuery({
    queryKey: ['product-types'],
    queryFn: async () => (await api.get('/product-types/v1/product-types-list/')).data,
    enabled: isOpen,
  });

  const { data: stagesData } = useQuery({
    queryKey: ['stage-definitions'],
    queryFn: async () => (await api.get('/product-types/v1/stage-definitions-options/')).data,
    enabled: isOpen,
  });

  const productTypes = (productTypesData?.results || (Array.isArray(productTypesData) ? productTypesData : []))
    .filter((pt: any) => pt.work_model === 'workflow_based');
  const stages = stagesData?.results || (Array.isArray(stagesData) ? stagesData : []);

  useEffect(() => {
    if (isOpen) {
      if (editData) {
        // If editData.stages is an array of objects, map it to IDs (assumes backend returns ordered stages)
        const initialStageIds = editData.stages?.map((s: any) => s.id) || [];
        
        setFormData({
          name: editData.name || '',
          code: editData.code || '',
          description: editData.description || '',
          industry_tag: editData.industry_tag || '',
          estimated_total_duration_days: editData.estimated_total_duration_days || '',
          allow_ad_hoc_tasks: editData.allow_ad_hoc_tasks !== undefined ? editData.allow_ad_hoc_tasks : false,
          is_default_workflow: editData.is_default_workflow || false,
          is_active: editData.is_active !== undefined ? editData.is_active : true,
          product_types: editData.product_types || [],
          stage_ids: initialStageIds,
        });
      } else {
        setFormData({
          name: '',
          code: '',
          description: '',
          industry_tag: '',
          estimated_total_duration_days: '',
          allow_ad_hoc_tasks: false,
          is_default_workflow: false,
          is_active: true,
          product_types: [],
          stage_ids: [],
        });
      }
      setStageSearch('');
    }
  }, [isOpen, editData]);

  const handleClose = () => {
    if (!editData) {
      setFormData({
        name: '',
        code: '',
        description: '',
        industry_tag: '',
        estimated_total_duration_days: '',
        allow_ad_hoc_tasks: false,
        is_default_workflow: false,
        is_active: true,
        product_types: [],
        stage_ids: [],
      });
      setStageSearch('');
    }
    onClose();
  };

  const availableStages = useMemo(() => {
    return stages.filter((s: any) => 
      s.is_active !== false && !s.is_archived &&
      !formData.stage_ids.includes(s.id) &&
      (s.name.toLowerCase().includes(stageSearch.toLowerCase()) || 
       (s.code && s.code.toLowerCase().includes(stageSearch.toLowerCase())))
    );
  }, [stages, formData.stage_ids, stageSearch]);

  const selectedStagesDetails = useMemo(() => {
    return formData.stage_ids.map(id => stages.find((s: any) => s.id === id)).filter(Boolean);
  }, [stages, formData.stage_ids]);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    if (type === 'checkbox') {
      setFormData(prev => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleProductTypeToggle = (id: number) => {
    setFormData(prev => {
      const isSelected = prev.product_types.includes(id);
      return {
        ...prev,
        product_types: isSelected 
          ? prev.product_types.filter(pt => pt !== id)
          : [...prev.product_types, id]
      };
    });
  };

  const handleStageAdd = (id: number) => {
    setFormData(prev => ({
      ...prev,
      stage_ids: [...prev.stage_ids, id]
    }));
  };

  const handleStageRemove = (id: number) => {
    setFormData(prev => ({
      ...prev,
      stage_ids: prev.stage_ids.filter(sid => sid !== id)
    }));
  };

  const handleMoveStageUp = (index: number) => {
    if (index === 0) return;
    setFormData(prev => {
      const newStageIds = [...prev.stage_ids];
      const temp = newStageIds[index];
      newStageIds[index] = newStageIds[index - 1];
      newStageIds[index - 1] = temp;
      return { ...prev, stage_ids: newStageIds };
    });
  };

  const handleMoveStageDown = (index: number) => {
    if (index >= formData.stage_ids.length - 1) return;
    const newStageIds = [...formData.stage_ids];
    const temp = newStageIds[index];
    newStageIds[index] = newStageIds[index + 1];
    newStageIds[index + 1] = temp;
    setFormData({ ...formData, stage_ids: newStageIds });
  };

  const handleDragStart = (event: any) => {
    setActiveId(event.active.id);
  };

  const handleDragEnd = (event: any) => {
    setActiveId(null);
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setFormData((prev) => {
        const oldIndex = prev.stage_ids.findIndex(id => id.toString() === active.id.toString());
        const newIndex = prev.stage_ids.findIndex(id => id.toString() === over.id.toString());
        
        return {
          ...prev,
          stage_ids: arrayMove(prev.stage_ids, oldIndex, newIndex),
        };
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Workflow Name is required');
      return;
    }

    const selectedStages = formData.stage_ids.map(id => stages.find((s: any) => s.id === id)).filter(Boolean);
    const inactiveStages = selectedStages.filter((s: any) => s.is_active === false || s.is_archived === true);
    if (inactiveStages.length > 0) {
      toast.error(`Inactive stage(s) cannot be added to a workflow: ${inactiveStages.map((s: any) => s.name).join(', ')}`);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        estimated_total_duration_days: formData.estimated_total_duration_days ? parseInt(formData.estimated_total_duration_days.toString()) : null,
      };

      if (editData) {
        await api.patch(`/product-types/v1/workflow-templates-retrieve-update-destroy/${editData.id}/`, payload);
        toast.success('Workflow updated successfully');
      } else {
        await api.post('/product-types/v1/workflow-templates-list/', payload);
        toast.success('Workflow created successfully');
      }
      onSuccess();
      onClose();
    } catch (error: any) {
      if (error.response?.data) {
        const data = error.response.data;
        // Extract the first meaningful error message without field name prefix
        if (data.name) toast.error(Array.isArray(data.name) ? data.name[0] : data.name);
        else if (data.code) toast.error(Array.isArray(data.code) ? data.code[0] : data.code);
        else if (data.is_default_workflow) toast.error(Array.isArray(data.is_default_workflow) ? data.is_default_workflow[0] : data.is_default_workflow);
        else if (data.stage_ids) toast.error(Array.isArray(data.stage_ids) ? data.stage_ids[0] : data.stage_ids);
        else if (data.non_field_errors) toast.error(Array.isArray(data.non_field_errors) ? data.non_field_errors[0] : data.non_field_errors);
        else if (data.detail) toast.error(data.detail);
        else {
          const firstKey = Object.keys(data)[0];
          if (firstKey && Array.isArray(data[firstKey])) {
            toast.error(data[firstKey][0]);
          } else {
            toast.error('Failed to save workflow');
          }
        }
        
        setTimeout(() => {
          const errorField = document.querySelector('.border-danger') || document.querySelector('input[name="name"]');
          if (errorField) {
            errorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            (errorField as HTMLElement).focus();
          }
        }, 100);
      } else {
        toast.error('Failed to save workflow');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="modal-overlay" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 9999 }}>
        <div style={{
          background: '#f8fafc',
          borderRadius: '24px',
          width: '100%',
          maxWidth: '850px',
          boxShadow: 'rgba(0, 0, 0, 0.1) 0px 20px 25px -5px, rgba(0, 0, 0, 0.04) 0px 10px 10px -5px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh'
        }}>
          
          {/* Header */}
          <div style={{ 
            padding: '24px 32px 20px', 
            borderBottom: '1px solid #f1f5f9', 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'flex-start' 
          }}>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(4, 169, 131, 0.3)'
              }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
                </svg>
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#1e293b' }}>
                    {editData ? (formData.name || editData.name || 'Edit Workflow') : 'Create Workflow'}
                  </h2>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: '14px', color: '#64748b' }}>
                  Configure your workflow stages and settings
                </p>
              </div>
            </div>
            <button 
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              style={{
                background: 'transparent', border: 'none',
                padding: '8px', cursor: 'pointer',
                color: '#94a3b8', borderRadius: '8px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#f1f5f9';
                e.currentTarget.style.color = '#0f172a';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = '#94a3b8';
              }}
            >
              <X size={20} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '32px' }} className="hide-scrollbar">
            <form onSubmit={handleSubmit} id="workflow-form" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              
              {/* Workflow Details Section */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '24px', background: 'var(--color-surface)', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Workflow Details</h3>
                
                {/* Row 1: Name and Code */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    placeholder=" "
                    maxLength={100}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: 'all 0.2s',
                      background: '#fff', color: '#0f172a'
                    }}
                    onFocus={(e) => {
                      e.target.style.background = '#fff';
                      e.target.style.borderColor = '#04A983';
                      e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.background = '#fff';
                      e.target.style.borderColor = '#e2e8f0';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                  <label style={{
                    position: 'absolute', left: '16px', top: '12px',
                    fontSize: '14px', color: '#64748b', pointerEvents: 'none',
                    transition: 'all 0.2s', transformOrigin: 'left top',
                    ...(formData.name ? { transform: 'translateY(-20px) scale(0.85)', color: '#64748b', background: '#fff', padding: '0 4px' } : {})
                  }}>
                    Workflow Name <span style={{color: '#ef4444'}}>*</span>
                  </label>
                </div>
                
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleChange}
                    placeholder=" "
                    maxLength={50}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: 'all 0.2s',
                      background: '#fff', color: '#0f172a'
                    }}
                    onFocus={(e) => {
                      e.target.style.background = '#fff';
                      e.target.style.borderColor = '#04A983';
                      e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.background = '#fff';
                      e.target.style.borderColor = '#e2e8f0';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                  <label style={{
                    position: 'absolute', left: '16px', top: '12px',
                    fontSize: '14px', color: '#64748b', pointerEvents: 'none',
                    transition: 'all 0.2s', transformOrigin: 'left top',
                    ...(formData.code ? { transform: 'translateY(-20px) scale(0.85)', color: '#64748b', background: '#fff', padding: '0 4px' } : {})
                  }}>
                    Workflow Code
                  </label>
                </div>
              </div>

              {/* Row 2: Description */}
              <div style={{ position: 'relative' }}>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder=" "
                  rows={2}
                  maxLength={500}
                  style={{
                    width: '100%', padding: '12px 16px', fontSize: '14px',
                    border: '1px solid #e2e8f0', borderRadius: '12px',
                    outline: 'none', transition: 'all 0.2s',
                    background: '#fff', color: '#0f172a', resize: 'none'
                  }}
                  onFocus={(e) => {
                    e.target.style.background = '#fff';
                    e.target.style.borderColor = '#04A983';
                    e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                  }}
                  onBlur={(e) => {
                    e.target.style.background = '#fff';
                    e.target.style.borderColor = '#e2e8f0';
                    e.target.style.boxShadow = 'none';
                  }}
                />
                <label style={{
                  position: 'absolute', left: '16px', top: '12px',
                  fontSize: '14px', color: '#64748b', pointerEvents: 'none',
                  transition: 'all 0.2s', transformOrigin: 'left top',
                  ...(formData.description ? { transform: 'translateY(-20px) scale(0.85)', color: '#64748b', background: '#fff', padding: '0 4px' } : {})
                }}>
                  Description
                </label>
              </div>

              {/* Row 3: Product Types Dropdown (Swapped) */}
              <div style={{ position: 'relative', zIndex: 200 }} ref={dropdownRef}>
                <div style={{ position: 'relative' }}>
                  <div 
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: 'all 0.2s',
                      background: isProductTypeDropdownOpen ? '#fff' : '#f8fafc', 
                      borderColor: isProductTypeDropdownOpen ? '#04A983' : '#e2e8f0',
                      boxShadow: isProductTypeDropdownOpen ? '0 0 0 3px rgba(4, 169, 131, 0.1)' : 'none',
                      color: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'text'
                    }}
                    onClick={() => setIsProductTypeDropdownOpen(true)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', flex: 1, gap: '8px' }}>
                      <Search size={14} style={{ color: '#94a3b8' }} />
                      <input
                        type="text"
                        placeholder={formData.product_types.length > 0 
                          ? formData.product_types.length === 1 
                            ? `${productTypes.find((p: any) => p.id === formData.product_types[0])?.name} (Search...)`
                            : `${formData.product_types.length} selected (Search...)`
                          : 'Search product types...'}
                        value={productTypeSearch}
                        onChange={(e) => setProductTypeSearch(e.target.value)}
                        style={{ border: 'none', outline: 'none', background: 'transparent', width: '100%', color: 'inherit', padding: 0, margin: 0, fontSize: 'inherit' }}
                      />
                    </div>
                    <ChevronDown size={16} style={{ color: '#64748b', cursor: 'pointer', flexShrink: 0, marginLeft: 8 }} onClick={(e) => { e.stopPropagation(); setIsProductTypeDropdownOpen(!isProductTypeDropdownOpen); }} />
                  </div>
                  <label style={{
                    position: 'absolute', left: '16px', top: '-10px',
                    fontSize: '11.9px', color: '#64748b', background: '#fff', padding: '0 4px',
                    pointerEvents: 'none', transition: 'all 0.2s'
                  }}>
                    Linked Product Types
                  </label>
                </div>
                
                {isProductTypeDropdownOpen && (
                  <div style={{ 
                    position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '8px', zIndex: 10,
                    backgroundColor: 'var(--color-surface)', border: '1px solid #e2e8f0', borderRadius: '12px', 
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)'
                  }}>
                    <div className="hide-scrollbar" style={{ maxHeight: '180px', overflowY: 'auto', padding: '8px' }}>
                      {productTypes.filter((pt: any) => pt.is_active || formData.product_types.includes(pt.id)).length === 0 && <div style={{ color: '#94a3b8', fontSize: '13px', padding: '8px' }}>No product types available</div>}
                      {productTypes.filter((pt: any) => (pt.is_active || formData.product_types.includes(pt.id)) && pt.name.toLowerCase().includes(productTypeSearch.toLowerCase())).length === 0 && productTypes.filter((pt: any) => pt.is_active || formData.product_types.includes(pt.id)).length > 0 && (
                        <div style={{ color: '#94a3b8', fontSize: '13px', padding: '8px' }}>No matching product types</div>
                      )}
                      {productTypes
                        .filter((pt: any) => pt.is_active || formData.product_types.includes(pt.id))
                        .filter((pt: any) => pt.name.toLowerCase().includes(productTypeSearch.toLowerCase()))
                        .map((pt: any) => (
                          <label key={pt.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', cursor: 'pointer', fontSize: '13px', margin: 0, borderRadius: '6px', color: '#334155' }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                          >
                            <input 
                              type="checkbox" 
                              checked={formData.product_types.includes(pt.id)}
                              onChange={() => handleProductTypeToggle(pt.id)}
                              style={{ width: '16px', height: '16px', borderRadius: '4px', cursor: 'pointer' }}
                            />
                            {pt.name}
                          </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Row 4: Industry & Duration (Swapped) */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr auto', gap: '16px', alignItems: 'center', position: 'relative', zIndex: 100 }}>
                <div style={{ position: 'relative' }}>
                  <SearchableSelect
                    name="industry_tag"
                    value={formData.industry_tag}
                    onChange={(val) => setFormData(p => ({ ...p, industry_tag: val as string }))}
                    options={[
                      { value: '', label: 'None' },
                      { value: 'Architecture', label: 'Architecture' },
                      { value: 'Construction', label: 'Construction' },
                      { value: 'Consulting', label: 'Consulting' },
                      { value: 'IT', label: 'IT' },
                      { value: 'Manufacturing', label: 'Manufacturing' }
                    ]}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: 'all 0.2s',
                      background: '#fff', color: '#0f172a'
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.background = '#fff';
                      e.currentTarget.style.borderColor = '#04A983';
                      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.background = '#f8fafc';
                      e.currentTarget.style.borderColor = '#e2e8f0';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  />
                  <label style={{
                    position: 'absolute', left: '16px', top: '12px',
                    fontSize: '14px', color: '#64748b', pointerEvents: 'none',
                    transition: 'all 0.2s', transformOrigin: 'left top',
                    transform: 'translateY(-20px) scale(0.85)', background: '#fff', padding: '0 4px'
                  }}>
                    Industry Tag
                  </label>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingRight: '8px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', position: 'relative' }}>
                    <input type="checkbox" name="allow_ad_hoc_tasks" checked={formData.allow_ad_hoc_tasks} onChange={handleChange} style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }} />
                    <div style={{ width: '36px', height: '20px', backgroundColor: formData.allow_ad_hoc_tasks ? '#04A983' : '#cbd5e1', borderRadius: '20px', transition: 'background-color 0.2s', position: 'relative' }}>
                      <div style={{ width: '16px', height: '16px', backgroundColor: 'var(--color-surface)', borderRadius: '50%', position: 'absolute', top: '2px', left: formData.allow_ad_hoc_tasks ? '18px' : '2px', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)' }} />
                    </div>
                  </label>
                  <span style={{ fontSize: '13px', color: '#475569', fontWeight: 500, whiteSpace: 'nowrap' }}>Ad-hoc Tasks <span style={{ color: '#ef4444' }}>*</span></span>
                </div>

                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    min="0"
                    name="estimated_total_duration_days"
                    value={formData.estimated_total_duration_days}
                    onChange={handleChange}
                    placeholder=" "
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: 'all 0.2s',
                      background: '#fff', color: '#0f172a'
                    }}
                    onFocus={(e) => {
                      e.target.style.background = '#fff';
                      e.target.style.borderColor = '#04A983';
                      e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.background = '#fff';
                      e.target.style.borderColor = '#e2e8f0';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                  <label style={{
                    position: 'absolute', left: '16px', top: '12px',
                    fontSize: '14px', color: '#64748b', pointerEvents: 'none',
                    transition: 'all 0.2s', transformOrigin: 'left top',
                    ...(formData.estimated_total_duration_days !== '' ? { transform: 'translateY(-20px) scale(0.85)', color: '#04A983', background: '#fff', padding: '0 4px' } : {})
                  }}>
                    Duration (Days)
                  </label>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', position: 'relative' }}>
                    <input type="checkbox" name="is_default_workflow" checked={formData.is_default_workflow} onChange={handleChange} style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }} />
                    <div style={{ width: '36px', height: '20px', backgroundColor: formData.is_default_workflow ? '#04A983' : '#cbd5e1', borderRadius: '20px', transition: 'background-color 0.2s', position: 'relative' }}>
                      <div style={{ width: '16px', height: '16px', backgroundColor: 'var(--color-surface)', borderRadius: '50%', position: 'absolute', top: '2px', left: formData.is_default_workflow ? '18px' : '2px', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)' }} />
                    </div>
                  </label>
                  <span style={{ fontSize: '13px', color: '#475569', fontWeight: 500, whiteSpace: 'nowrap' }}>Is Default</span>
                </div>
              </div>

              </div> {/* End Workflow Details Section */}

              {/* Workflow Stages Section */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px', background: 'var(--color-surface)', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Workflow Stages</h3>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  {/* Available Stages pane */}
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', display: 'flex', flexDirection: 'column', background: 'var(--color-surface)', overflow: 'hidden' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>Available Stages</span>
                      <button type="button" onClick={() => setIsStageModalOpen(true)} style={{ 
                        background: '#e0f2fe', color: '#0284c7', border: 'none', padding: '4px 10px', 
                        borderRadius: '6px', fontSize: '12px', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' 
                      }}>
                        <Plus size={12} /> Create Stage
                      </button>
                    </div>
                    <div style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>
                      <div style={{ position: 'relative' }}>
                        <Search size={14} style={{ position: 'absolute', left: '12px', top: '10px', color: '#94a3b8' }} />
                        <input 
                          type="text" 
                          placeholder="Search" 
                          style={{ 
                            width: '100%', padding: '8px 12px 8px 32px', fontSize: '13px',
                            border: '1px solid #e2e8f0', borderRadius: '8px', outline: 'none',
                            background: '#f8fafc', transition: 'all 0.2s'
                          }}
                          value={stageSearch}
                          onChange={(e) => setStageSearch(e.target.value)}
                          onFocus={(e) => e.target.style.borderColor = '#04A983'}
                          onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
                        />
                      </div>
                    </div>
                    <div className="hide-scrollbar" style={{ padding: '8px', height: '260px', overflowY: 'auto' }}>
                      {availableStages.length === 0 && <div style={{ color: '#94a3b8', fontSize: '13px', textAlign: 'center', marginTop: '40px' }}>No stages found</div>}
                      {availableStages.map((stage: any) => (
                        <div 
                          key={stage.id} 
                          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', cursor: 'pointer', borderRadius: '8px', transition: 'background 0.2s', marginBottom: '4px' }}
                          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                          onClick={() => handleStageAdd(stage.id)}
                        >
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 500, color: '#334155' }}>{stage.name}</div>
                            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{stage.code || 'No code'}</div>
                          </div>
                          <div style={{ background: '#ecfdf5', color: '#059669', borderRadius: '50%', padding: '4px', display: 'flex' }}>
                            <Plus size={14} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Selected Stages pane */}
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', display: 'flex', flexDirection: 'column', background: 'var(--color-surface)', overflow: 'hidden' }}>
                    <div style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>Selected Stages ({formData.stage_ids.length})</span>
                    </div>
                    <div className="hide-scrollbar" style={{ padding: '8px', height: '313px', overflowY: 'auto' }}>
                      {selectedStagesDetails.length === 0 && <div style={{ color: '#94a3b8', fontSize: '13px', textAlign: 'center', marginTop: '60px' }}>No stages selected</div>}
                      <DndContext 
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                      >
                        <SortableContext 
                          items={selectedStagesDetails.map((s: any) => s.id.toString())}
                          strategy={verticalListSortingStrategy}
                        >
                          {selectedStagesDetails.map((stage: any, index: number) => (
                            <SortableStageItem 
                              key={stage.id} 
                              stage={stage} 
                              index={index} 
                              totalStages={selectedStagesDetails.length}
                              setSelectedStageForView={setSelectedStageForView}
                              setViewStageModalOpen={setViewStageModalOpen}
                              handleMoveStageUp={handleMoveStageUp}
                              handleMoveStageDown={handleMoveStageDown}
                              handleStageRemove={handleStageRemove}
                            />
                          ))}
                        </SortableContext>
                        <DragOverlay dropAnimation={{
                          sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.4' } } })
                        }}>
                          {activeId ? (
                            <div style={{
                              display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                              padding: '10px 12px',
                              border: '1px solid #04A983',
                              backgroundColor: 'var(--color-surface)',
                              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                              borderRadius: '8px', marginBottom: '8px',
                              cursor: 'grabbing'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{ color: '#04A983', display: 'flex' }}>
                                  <GripVertical size={16} />
                                </div>
                                <div>
                                  <div style={{ fontSize: '13px', fontWeight: 500, color: '#334155' }}>
                                    {selectedStagesDetails.find((s:any) => s.id.toString() === activeId)?.name}
                                  </div>
                                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                                    {selectedStagesDetails.find((s:any) => s.id.toString() === activeId)?.code || 'No code'}
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', opacity: 0.5 }}>
                                <Eye size={14} color="#04A983" style={{margin: '4px'}} />
                                <ArrowUp size={14} color="#cbd5e1" style={{margin: '4px'}} />
                                <ArrowDown size={14} color="#cbd5e1" style={{margin: '4px'}} />
                                <Trash2 size={14} color="#ef4444" style={{margin: '4px'}} />
                              </div>
                            </div>
                          ) : null}
                        </DragOverlay>
                      </DndContext>
                    </div>
                  </div>
                </div>
              </div>


            </form>
          </div>
          
          {/* Footer */}
          <div style={{ 
            padding: '20px 32px', 
            borderTop: '1px solid #e2e8f0', 
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>Status <span style={{ color: '#ef4444' }}>*</span></label>
              <select
                name="is_active"
                value={formData.is_active ? 'active' : 'archived'}
                onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.value === 'active' }))}
                style={{
                  padding: '7px 32px 7px 12px',
                  fontSize: '13px',
                  fontWeight: 500,
                  border: `1px solid ${formData.is_active ? '#86efac' : '#cbd5e1'}`,
                  borderRadius: '8px',
                  background: formData.is_active ? '#f0fdf4' : '#f8fafc',
                  color: formData.is_active ? '#059669' : '#64748b',
                  cursor: 'pointer',
                  outline: 'none',
                  appearance: 'none',
                  WebkitAppearance: 'none',
                  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'right 10px center',
                }}
              >
                <option value="active">✦ Active</option>
                <option value="archived">⊘ Archived</option>
              </select>
            </div>
            
            <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                type="button" 
                onClick={handleClose} 
                disabled={isSubmitting}
                style={{
                  padding: '10px 20px', fontSize: '14px', fontWeight: 500,
                  background: 'var(--color-surface)', color: '#475569', border: '1px solid #cbd5e1',
                  borderRadius: '8px', cursor: 'pointer', transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}
              >
                Cancel
              </button>
              <button 
                type="submit" 
                form="workflow-form" 
                disabled={isSubmitting}
                style={{
                  padding: '10px 24px', fontSize: '14px', fontWeight: 500,
                  background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
                  color: 'white', border: 'none', borderRadius: '8px',
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                  opacity: isSubmitting ? 0.7 : 1, transition: 'all 0.2s',
                  boxShadow: '0 4px 6px rgba(4, 169, 131, 0.2)'
                }}
                onMouseEnter={(e) => { if(!isSubmitting) e.currentTarget.style.boxShadow = '0 6px 12px rgba(4, 169, 131, 0.3)'; }}
                onMouseLeave={(e) => { if(!isSubmitting) e.currentTarget.style.boxShadow = '0 4px 6px rgba(4, 169, 131, 0.2)'; }}
              >
                {isSubmitting ? 'Saving...' : 'Save Workflow'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <StageModal
        isOpen={isStageModalOpen}
        onClose={() => setIsStageModalOpen(false)}
        onSuccess={(newStage) => {
          setIsStageModalOpen(false);
          queryClient.invalidateQueries({ queryKey: ['stage-definitions'] });
          
          if (newStage && newStage.id) {
            setFormData(prev => {
              const newStageIds = [...prev.stage_ids];
              if (!newStageIds.includes(newStage.id)) {
                const predIdStr = newStage.predecessor_stage;
                const predId = typeof predIdStr === 'object' && predIdStr !== null ? predIdStr.id : predIdStr;
                
                if (predId) {
                  const predIndex = newStageIds.findIndex(id => id.toString() === predId.toString());
                  if (predIndex !== -1) {
                    newStageIds.splice(predIndex + 1, 0, newStage.id);
                  } else {
                    newStageIds.push(newStage.id);
                  }
                } else {
                  newStageIds.push(newStage.id);
                }
              }
              return { ...prev, stage_ids: newStageIds };
            });
          }
        }}
        workflowStages={selectedStagesDetails}
      />

      {viewStageModalOpen && selectedStageForView && (
        <StageModal
          isOpen={viewStageModalOpen}
          onClose={() => setViewStageModalOpen(false)}
          onSuccess={() => setViewStageModalOpen(false)}
          editData={selectedStageForView}
          viewOnly={true}
          workflowStages={selectedStagesDetails}
        />
      )}
    </>
  );
};
