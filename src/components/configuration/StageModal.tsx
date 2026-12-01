import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { X, ChevronDown, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { SearchableSelect } from '../common/SearchableSelect';

const ToggleSwitch = ({ checked, onChange, name, id }: { checked: boolean, onChange: (e: any) => void, name: string, id: string }) => (
  <div style={{ position: 'relative', width: 36, height: 20, flexShrink: 0, display: 'inline-block' }}>
    <input 
      type="checkbox" 
      name={name} 
      id={id} 
      checked={checked} 
      onChange={onChange} 
      style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }} 
    />
    <label 
      htmlFor={id} 
      style={{ 
        position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0, 
        backgroundColor: checked ? 'var(--color-primary-light)' : '#cbd5e1', 
        transition: 'background-color 0.2s', borderRadius: 20 
      }}
    >
      <span 
        style={{ 
          position: 'absolute', height: 16, width: 16, left: checked ? 18 : 2, bottom: 2, 
          backgroundColor: 'var(--color-surface)', transition: 'left 0.2s', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' 
        }} 
      />
    </label>
  </div>
);

interface StageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (data?: any) => void;
  editData?: any;
  nextOrder?: number;
  workflowId?: string | number;
  viewOnly?: boolean;
  workflowStages?: any[];
  projectId?: string;
}

export const StageModal: React.FC<StageModalProps> = ({ isOpen, onClose, onSuccess, editData, nextOrder, workflowId, viewOnly = false, workflowStages, projectId }) => {
  const [formData, setFormData] = useState(() => {
    if (editData) {
      return {
        name: editData.name || '',
        code: editData.code || '',
        order: editData.order || nextOrder || '',
        description: editData.description || '',
        expected_duration_days: editData.expected_duration_days || '',
        color: editData.color || '#3B82F6',
        invoice_trigger: editData.invoice_trigger || false,
        invoice_percentage: editData.invoice_percentage || '',
        predecessor_stage: editData.predecessor_stage || '',
        linked_checklist: editData.linked_checklist || '',
        deliverable: editData.deliverable || '',
        client_approval_required: editData.client_approval_required || false,
        is_active: editData.is_active !== undefined ? editData.is_active : true,
        predefined_tasks: editData.predefined_tasks || [],
      };
    }
    return {
      name: '',
      code: '',
      order: nextOrder || '',
      description: '',
      expected_duration_days: '',
      color: '#3B82F6',
      invoice_trigger: false,
      invoice_percentage: '',
      predecessor_stage: '',
      linked_checklist: '',
      deliverable: '',
      client_approval_required: false,
      is_active: true,
      predefined_tasks: [] as Array<{id?: number, name: string, estimated_hours: string, priority?: string, is_mandatory?: boolean}>,
    };
  });
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | number>(workflowId || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: workflowsData } = useQuery({
    queryKey: ['workflows_list'],
    queryFn: async () => (await api.get('/product-types/v1/workflow-templates-options/')).data,
    enabled: isOpen && !workflowId && !workflowStages,
  });

  const activeWfId = workflowId || selectedWorkflowId;

  const { data: stagesData } = useQuery({
    queryKey: ['stages_for_predecessor', activeWfId],
    queryFn: async () => {
      if (activeWfId) {
        const wf = (await api.get(`/product-types/v1/workflow-templates-retrieve-update-destroy/${activeWfId}/`)).data;
        return { results: wf.stages || [] };
      }
      return (await api.get('/product-types/v1/stage-definitions-options/')).data;
    },
    enabled: isOpen && !workflowStages,
  });

  const { data: checklistsData } = useQuery({
    queryKey: ['checklists_for_stage'],
    queryFn: async () => (await api.get('/product-types/v1/checklist-repositorys-options/')).data,
    enabled: isOpen,
  });

  const workflowsList = Array.isArray(workflowsData?.results) ? workflowsData.results : (Array.isArray(workflowsData) ? workflowsData : []);
  const workflows = Array.isArray(workflowsList) ? workflowsList : [];

  const rawStages = workflowStages ? workflowStages : (Array.isArray(stagesData?.results) ? stagesData.results : (Array.isArray(stagesData) ? stagesData : []));
  const stages = Array.isArray(rawStages) ? rawStages : [];

  const rawChecklists = Array.isArray(checklistsData?.results) ? checklistsData.results : (Array.isArray(checklistsData) ? checklistsData : []);
  const checklists = Array.isArray(rawChecklists) ? rawChecklists : [];

  // Sync form data whenever the modal opens or editData changes
  useEffect(() => {
    if (isOpen) {
      setSelectedWorkflowId(workflowId || editData?.workflow || '');
      if (editData) {
        setFormData({
          name: editData.name || '',
          code: editData.code || '',
          order: editData.order || nextOrder || '',
          description: editData.description || '',
          expected_duration_days: editData.expected_duration_days || '',
          color: editData.color || '#3B82F6',
          invoice_trigger: editData.invoice_trigger || false,
          invoice_percentage: editData.invoice_percentage || '',
          predecessor_stage: (typeof editData.predecessor_stage === 'object' && editData.predecessor_stage !== null) ? editData.predecessor_stage.id : (editData.predecessor_stage || ''),
          linked_checklist: (typeof editData.linked_checklist === 'object' && editData.linked_checklist !== null) ? editData.linked_checklist.id : (editData.linked_checklist || ''),
          deliverable: editData.deliverable || '',
          client_approval_required: editData.client_approval_required || false,
          is_active: editData.is_active !== undefined ? editData.is_active : true,
          predefined_tasks: editData.predefined_tasks || [],
        });
      } else {
        setFormData({
          name: '',
          code: '',
          order: nextOrder || '',
          description: '',
          expected_duration_days: '',
          color: '#3B82F6',
          invoice_trigger: false,
          invoice_percentage: '',
          predecessor_stage: '',
          linked_checklist: '',
          deliverable: '',
          client_approval_required: false,
          is_active: true,
          predefined_tasks: [],
        });
      }
    }
  }, [isOpen, editData]);

  const handleClose = () => {
    if (!editData && !viewOnly) {
      setFormData({
        name: '',
        code: '',
        order: nextOrder || '',
        description: '',
        expected_duration_days: '',
        color: '#3B82F6',
        invoice_trigger: false,
        invoice_percentage: '',
        predecessor_stage: '',
        linked_checklist: '',
        deliverable: '',
        client_approval_required: false,
        is_active: true,
        predefined_tasks: [],
      });
      setSelectedWorkflowId(workflowId || '');
    }
    onClose();
  };

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    if (type === 'checkbox') {
      setFormData(prev => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Stage Name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const durationRaw = String(formData.expected_duration_days).trim();
      const orderRaw = String(formData.order).trim();

      const payload: any = {
        name: formData.name,
        code: formData.code || '',
        order: orderRaw ? parseInt(orderRaw) : (nextOrder || stages.length + 1),
        description: formData.description || '',
        expected_duration_days: durationRaw ? parseInt(durationRaw) : 0,
        color: formData.color || '#3B82F6',
        invoice_trigger: formData.invoice_trigger,
        invoice_percentage: formData.invoice_trigger && formData.invoice_percentage ? parseFloat(String(formData.invoice_percentage)) : null,
        predecessor_stage: formData.predecessor_stage && String(formData.predecessor_stage).trim() ? String(formData.predecessor_stage).trim() : null,
        linked_checklist: formData.linked_checklist && String(formData.linked_checklist).trim() ? String(formData.linked_checklist).trim() : null,
        deliverable: formData.deliverable || '',
        client_approval_required: formData.client_approval_required,
        is_active: formData.is_active,
        predefined_tasks: formData.predefined_tasks.map((task: any) => ({
          ...(task.id ? { id: task.id } : {}),
          name: task.name,
          estimated_hours: task.estimated_hours !== '' && task.estimated_hours !== undefined && task.estimated_hours !== null
            ? parseFloat(String(task.estimated_hours))
            : null,
          priority: task.priority || 'medium',
          is_mandatory: task.is_mandatory !== undefined ? task.is_mandatory : true,
        })),
      };

      const effectiveWfId = workflowId || selectedWorkflowId;
      if (effectiveWfId) {
        payload.workflow = effectiveWfId;
      }

      let returnedStage = undefined;
      
      if (projectId) {
        // Mode: Adding a stage to a live project
        const projectPayload = {
          project: projectId,
          name: payload.name,
          order: payload.order,
          description: payload.description,
          color: payload.color,
          invoice_trigger: payload.invoice_trigger,
          predefined_tasks_input: payload.predefined_tasks
        };
        console.log('[StageModal] Submitting to project payload:', JSON.stringify(projectPayload, null, 2));
        const res = await api.post('/projects/v1/stage-instances-list/', projectPayload);
        if (res.data?.status === 'failed') {
          throw new Error(res.data.message || 'Failed to create project stage');
        }
        returnedStage = res.data;
        toast.success('Stage added to project successfully');
      } else {
        // Mode: Configuration (StageDefinition)
        console.log('[StageModal] Submitting payload v2:', JSON.stringify(payload, null, 2));
        if (editData) {
          const res = await api.patch(`/product-types/v1/stage-definitions-retrieve-update-destroy/${editData.id}/`, payload);
          console.log('[StageModal] PATCH response:', res.status, JSON.stringify(res.data));
          if (res.data?.status === 'failed') {
            throw new Error(res.data.message || res.data.error || 'Failed to update stage');
          }
          returnedStage = res.data;
          toast.success('Stage updated successfully');
        } else {
          const res = await api.post('/product-types/v1/stage-definitions-list/', payload);
          if (res.data?.status === 'failed') {
            throw new Error(res.data.message || 'Failed to create stage');
          }
          returnedStage = res.data;
          toast.success('Stage added successfully');
        }
      }
      
      onSuccess(returnedStage);
      onClose();
    } catch (error: any) {

      let errorMessage = 'Failed to save stage';
      
      // Manually thrown errors (from our status==='failed' check above) have .message but no .response
      if (!error.response && error.message && error.message !== 'Failed to save stage') {
        errorMessage = error.message;
      } else if (error.response?.data) {
        const data = error.response.data;
        if (typeof data === 'object' && !Array.isArray(data)) {
           if (data.message && data.message !== 'Something went wrong while updating StageDefinitionDetailAPIView.') {
             errorMessage = data.message;
           } else if (data.name) {
             errorMessage = Array.isArray(data.name) ? data.name[0] : data.name;
           } else if (data.detail) {
             errorMessage = data.detail;
           } else {
             const firstKey = Object.keys(data)[0];
             if (firstKey && Array.isArray(data[firstKey])) {
               if (typeof data[firstKey][0] === 'object') {
                 const errorObj = data[firstKey].find((obj: any) => obj && Object.keys(obj).length > 0);
                 if (errorObj) {
                   const nestedKey = Object.keys(errorObj)[0];
                   const nestedError = Array.isArray(errorObj[nestedKey]) ? errorObj[nestedKey][0] : errorObj[nestedKey];
                   errorMessage = `Task Error: ${nestedError}`;
                 }
               } else {
                 errorMessage = data[firstKey][0];
               }
             } else if (firstKey && typeof data[firstKey] === 'string') {
               errorMessage = data[firstKey];
             }
           }
        }
      }
      toast.error(errorMessage);
      
      setTimeout(() => {
        const errorField = document.querySelector('.border-danger') || document.querySelector('input[name="name"]');
        if (errorField) {
          errorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
          (errorField as HTMLElement).focus();
        }
      }, 100);

    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 10000, animation: viewOnly ? 'none' : undefined }}>
      <div style={{
        background: 'var(--color-surface)',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '700px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        maxHeight: '90vh',
        animation: viewOnly ? 'none' : undefined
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
                  <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#0f172a' }}>
                    {viewOnly || editData ? (formData.name || editData?.name || 'Stage') : 'Add Stage'}
                  </h2>
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                {viewOnly ? 'View the details of this workflow stage.' : editData ? 'Update the details of this stage.' : 'Create a new workflow stage blueprint.'}
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={handleClose} 
            disabled={isSubmitting}
            style={{ 
              background: 'none', border: 'none', cursor: 'pointer', padding: '8px',
              color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: '8px', transition: viewOnly ? 'none' : 'all 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94a3b8'; }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="hide-scrollbar" style={{ padding: '32px', overflowY: 'auto', flex: 1, backgroundColor: '#f8fafc' }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <fieldset disabled={viewOnly} style={{ border: 'none', padding: 0, margin: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            {/* Form Content Wrapper */}
            <div style={{ background: '#f8fafc', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '16px' }}>
                {/* Stage Name */}
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder=" "
                    required
                    maxLength={100}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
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
                    transition: viewOnly ? 'none' : 'all 0.2s', transformOrigin: 'left top',
                    ...(formData.name ? { transform: 'translateY(-20px) scale(0.85)', color: '#0f172a', background: '#fff', padding: '0 4px' } : {})
                  }}>
                    Stage Name <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                </div>
                
                {/* Stage Code */}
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
                      outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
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
                    transition: viewOnly ? 'none' : 'all 0.2s', transformOrigin: 'left top',
                    ...(formData.code ? { transform: 'translateY(-20px) scale(0.85)', color: '#0f172a', background: '#fff', padding: '0 4px' } : {})
                  }}>
                    Stage Code
                  </label>
                </div>

                {/* Stage Order */}
                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    min="1"
                    name="order"
                    value={formData.order}
                    onChange={handleChange}
                    placeholder=" "
                    required
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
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
                    transition: viewOnly ? 'none' : 'all 0.2s', transformOrigin: 'left top', whiteSpace: 'nowrap',
                    ...(formData.order !== '' ? { transform: 'translateY(-20px) scale(0.85)', color: '#0f172a', background: '#fff', padding: '0 4px' } : {})
                  }}>
                    Stage Order <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                </div>
              </div>

              {/* Description */}
              <div style={{ position: 'relative' }}>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder=" "
                  rows={2}
                  maxLength={150}
                  style={{
                    width: '100%', padding: '12px 16px', fontSize: '14px',
                    border: '1px solid #e2e8f0', borderRadius: '12px',
                    outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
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
                  transition: viewOnly ? 'none' : 'all 0.2s', transformOrigin: 'left top',
                  ...(formData.description ? { transform: 'translateY(-20px) scale(0.85)', color: '#0f172a', background: '#fff', padding: '0 4px' } : {})
                }}>
                  Stage Description
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                {/* Duration */}
                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    min="1"
                    name="expected_duration_days"
                    value={formData.expected_duration_days}
                    onChange={handleChange}
                    placeholder=" "
                    required
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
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
                    transition: viewOnly ? 'none' : 'all 0.2s', transformOrigin: 'left top',
                    ...(formData.expected_duration_days !== '' ? { transform: 'translateY(-20px) scale(0.85)', color: '#0f172a', background: '#fff', padding: '0 4px' } : {})
                  }}>
                    Estimated Duration (Days) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                </div>
                
                {/* Color */}
                <div style={{ position: 'relative' }}>
                  <input
                    type="color"
                    name="color"
                    value={formData.color}
                    onChange={handleChange}
                    style={{
                      width: '100%', height: '46px', padding: '4px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s', cursor: 'pointer',
                      background: '#f8fafc'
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
                    position: 'absolute', left: '16px', top: '-10px',
                    fontSize: '11.9px', color: '#0f172a', background: '#fff', padding: '0 4px',
                    pointerEvents: 'none', transition: viewOnly ? 'none' : 'all 0.2s'
                  }}>
                    Stage Color
                  </label>
                </div>
              </div>

              {!workflowId && !workflowStages && (
                <div style={{ position: 'relative' }}>
                  <SearchableSelect
                    name="selectedWorkflowId"
                    value={selectedWorkflowId}
                    onChange={(val) => {
                      setSelectedWorkflowId(val);
                      setFormData(p => ({ ...p, predecessor_stage: '' }));
                    }}
                    disabled={viewOnly}
                    options={[
                      { value: '', label: 'None (Standalone Stage)' },
                      ...workflows.map((wf: any) => ({ value: wf.id, label: wf.name }))
                    ]}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
                      background: '#fff', color: '#0f172a'
                    }}
                  />
                  <label style={{
                    position: 'absolute', left: '16px', top: '-10px',
                    fontSize: '11.9px', color: '#0f172a', background: '#fff', padding: '0 4px',
                    pointerEvents: 'none'
                  }}>
                    Associated Workflow
                  </label>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                {/* Predecessor */}
                <div style={{ position: 'relative' }}>
                  <SearchableSelect
                    name="predecessor_stage"
                    value={formData.predecessor_stage}
                    onChange={(val) => setFormData(p => ({ ...p, predecessor_stage: val }))}
                    disabled={viewOnly}
                    options={[
                      { value: '', label: 'None (Can start immediately)' },
                      ...stages.filter((s: any) => s.id !== editData?.id).map((s: any) => ({ value: s.id, label: `${s.name} (Step ${s.order})` }))
                    ]}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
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
                    position: 'absolute', left: '16px', top: '-10px',
                    fontSize: '11.9px', color: '#0f172a', background: '#fff', padding: '0 4px',
                    pointerEvents: 'none', transition: viewOnly ? 'none' : 'all 0.2s'
                  }}>
                    Predecessor Stage
                  </label>
                </div>

                {/* Checklist */}
                <div style={{ position: 'relative' }}>
                  <SearchableSelect
                    name="linked_checklist"
                    value={formData.linked_checklist}
                    onChange={(val) => setFormData(p => ({ ...p, linked_checklist: val }))}
                    disabled={viewOnly}
                    options={[
                      { value: '', label: 'None' },
                      ...checklists.map((c: any) => ({ value: c.id, label: c.name }))
                    ]}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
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
                    position: 'absolute', left: '16px', top: '-10px',
                    fontSize: '11.9px', color: '#0f172a', background: '#fff', padding: '0 4px',
                    pointerEvents: 'none', transition: viewOnly ? 'none' : 'all 0.2s'
                  }}>
                    Linked Checklist
                  </label>
                </div>
              </div>

              {/* Deliverable */}
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  name="deliverable"
                  value={formData.deliverable}
                  onChange={handleChange}
                  placeholder=" "
                  maxLength={100}
                  style={{
                    width: '100%', padding: '12px 16px', fontSize: '14px',
                    border: '1px solid #e2e8f0', borderRadius: '12px',
                    outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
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
                  transition: viewOnly ? 'none' : 'all 0.2s', transformOrigin: 'left top',
                  ...(formData.deliverable ? { transform: 'translateY(-20px) scale(0.85)', color: '#0f172a', background: '#fff', padding: '0 4px' } : {})
                }}>
                  Deliverable / Output
                </label>
              </div>

              {/* Predefined Tasks Section */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Predefined Tasks</label>
                  {!viewOnly && (
                  <button 
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({
                        ...prev,
                        predefined_tasks: [...prev.predefined_tasks, { name: '', estimated_hours: '', is_mandatory: true }]
                      }));
                    }}
                    style={{
                      background: 'none', border: 'none', color: '#04A983', fontSize: '13px', fontWeight: 600,
                      display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', padding: '4px 8px', borderRadius: '6px',
                      transition: 'background-color 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(4, 169, 131, 0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <Plus size={16} /> Add Task
                  </button>
                  )}
                </div>

                {formData.predefined_tasks.length === 0 ? (
                  <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0, fontStyle: 'italic', textAlign: 'center', padding: '12px 0' }}>No tasks added yet. These tasks will be automatically created when this stage is started.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {formData.predefined_tasks.map((task: any, idx: number) => (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: viewOnly ? '1fr 120px' : '1fr 120px 40px', gap: '8px', alignItems: 'center', background: 'var(--color-surface)', padding: '8px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <input
                          type="text"
                          placeholder="Task Name"
                          readOnly={viewOnly}
                          value={task.name}
                          onChange={(e) => {
                            const newTasks = [...formData.predefined_tasks];
                            newTasks[idx].name = e.target.value;
                            setFormData(prev => ({ ...prev, predefined_tasks: newTasks }));
                          }}
                          required
                          maxLength={150}
                          style={{
                            width: '100%', padding: '8px 12px', fontSize: '13px',
                            border: '1px solid #e2e8f0', borderRadius: '6px', outline: 'none'
                          }}
                        />
                        <input
                          type="number"
                          placeholder="Est. Hours"
                          readOnly={viewOnly}
                          value={task.estimated_hours}
                          onChange={(e) => {
                            const newTasks = [...formData.predefined_tasks];
                            newTasks[idx].estimated_hours = e.target.value;
                            setFormData(prev => ({ ...prev, predefined_tasks: newTasks }));
                          }}
                          min="0"
                          step="0.5"
                          style={{
                            width: '100%', padding: '8px 12px', fontSize: '13px',
                            border: '1px solid #e2e8f0', borderRadius: '6px', outline: 'none'
                          }}
                        />
                        {!viewOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            const newTasks = [...formData.predefined_tasks];
                            newTasks.splice(idx, 1);
                            setFormData(prev => ({ ...prev, predefined_tasks: newTasks }));
                          }}
                          style={{
                            background: '#fee2e2', border: 'none', color: '#ef4444',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            width: '32px', height: '32px', borderRadius: '6px', cursor: 'pointer'
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Toggles Container */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', alignItems: 'center', padding: '12px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                
                {/* Client Approval */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Client Approval</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ToggleSwitch name="client_approval_required" id="client_approval" checked={formData.client_approval_required} onChange={handleChange} />
                    <label htmlFor="client_approval" style={{ cursor: 'pointer', margin: 0, fontSize: '14px', fontWeight: 500, color: formData.client_approval_required ? '#0f172a' : '#64748b', transition: 'color 0.2s' }}>
                      Required
                    </label>
                  </div>
                </div>

                {/* Invoice Trigger */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Invoicing</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ToggleSwitch name="invoice_trigger" id="invoice_trigger" checked={formData.invoice_trigger} onChange={handleChange} />
                    <label htmlFor="invoice_trigger" style={{ cursor: 'pointer', margin: 0, fontSize: '14px', fontWeight: 500, color: formData.invoice_trigger ? '#0f172a' : '#64748b', transition: 'color 0.2s' }}>
                      Triggers Invoice
                    </label>
                  </div>
                </div>

                {/* Status */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ToggleSwitch name="is_active" id="is_active" checked={formData.is_active} onChange={handleChange} />
                    <label htmlFor="is_active" style={{ cursor: 'pointer', margin: 0, fontSize: '14px', fontWeight: 500, color: formData.is_active ? '#04A983' : '#64748b', transition: 'color 0.2s' }}>
                      {formData.is_active ? 'Active' : 'Archived'}
                    </label>
                  </div>
                </div>
              </div>

              {formData.invoice_trigger && (
                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    name="invoice_percentage"
                    value={formData.invoice_percentage}
                    onChange={handleChange}
                    placeholder=" "
                    required={formData.invoice_trigger}
                    style={{
                      width: '100%', padding: '12px 16px', fontSize: '14px',
                      border: '1px solid #e2e8f0', borderRadius: '12px',
                      outline: 'none', transition: viewOnly ? 'none' : 'all 0.2s',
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
                    transition: viewOnly ? 'none' : 'all 0.2s', transformOrigin: 'left top',
                    ...(formData.invoice_percentage !== '' ? { transform: 'translateY(-20px) scale(0.85)', color: '#0f172a', background: '#fff', padding: '0 4px' } : {})
                  }}>
                    Invoice Percentage (%) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                </div>
              )}
            </div>
            </fieldset>

            {/* Footer Buttons */}
            <div style={{ 
              display: 'flex', 
              justifyContent: 'flex-end', 
              gap: '12px',
              padding: '24px 0 0 0',
              borderTop: '1px solid #e2e8f0'
            }}>
              <button 
                type="button" 
                onClick={handleClose} 
                disabled={isSubmitting}
                style={{
                  padding: '12px 24px',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  background: 'var(--color-surface)',
                  color: '#64748b',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                  transition: viewOnly ? 'none' : 'all 0.2s'
                }}
                onMouseEnter={(e) => { if(!isSubmitting) { e.currentTarget.style.backgroundColor = '#f8fafc'; e.currentTarget.style.color = '#0f172a'; } }}
                onMouseLeave={(e) => { if(!isSubmitting) { e.currentTarget.style.backgroundColor = '#fff'; e.currentTarget.style.color = '#64748b'; } }}
              >
                {viewOnly ? 'Close' : 'Cancel'}
              </button>
              {!viewOnly && (
              <button 
                type="submit" 
                disabled={isSubmitting}
                style={{
                  padding: '12px 24px',
                  borderRadius: '12px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
                  color: '#fff',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 6px rgba(4, 169, 131, 0.2)',
                  transition: viewOnly ? 'none' : 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
                onMouseEnter={(e) => { if(!isSubmitting) e.currentTarget.style.boxShadow = '0 6px 12px rgba(4, 169, 131, 0.3)'; }}
                onMouseLeave={(e) => { if(!isSubmitting) e.currentTarget.style.boxShadow = '0 4px 6px rgba(4, 169, 131, 0.2)'; }}
              >
                {isSubmitting ? 'Saving...' : 'Save Stage'}
              </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
