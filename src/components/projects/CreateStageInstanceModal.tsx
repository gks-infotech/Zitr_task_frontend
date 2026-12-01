import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { X, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { SearchableSelect } from '../common/SearchableSelect';

const EMPTY_STAGE_FORM = {
  name: '',
  code: '',
  order: '',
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
  predefined_tasks: [] as Array<{ name: string; estimated_hours: string; priority?: string; is_mandatory?: boolean }>,
};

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
        backgroundColor: checked ? 'var(--color-primary-light, #04A983)' : '#cbd5e1',
        transition: 'background-color 0.2s', borderRadius: 20
      }}
    >
      <span
        style={{
          position: 'absolute', height: 16, width: 16, left: checked ? 18 : 2, bottom: 2,
          backgroundColor: 'var(--color-surface, #fff)', transition: 'left 0.2s', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}
      />
    </label>
  </div>
);

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '12px 16px', fontSize: '14px',
  border: '1px solid #e2e8f0', borderRadius: '12px',
  outline: 'none', transition: 'all 0.2s',
  background: '#fff', color: '#0f172a', boxSizing: 'border-box',
};

const focusInput = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
  e.target.style.borderColor = '#04A983';
  e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
};
const blurInput = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
  e.target.style.borderColor = '#e2e8f0';
  e.target.style.boxShadow = 'none';
};

interface CreateStageInstanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  projectId: string;
  existingStages?: any[];
}

export const CreateStageInstanceModal: React.FC<CreateStageInstanceModalProps> = ({
  isOpen, onClose, onSuccess, projectId, existingStages = []
}) => {
  const [formData, setFormData] = useState(() => ({ ...EMPTY_STAGE_FORM, predefined_tasks: [] as Array<{ name: string; estimated_hours: string; priority?: string; is_mandatory?: boolean }> }));
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: checklistsData } = useQuery({
    queryKey: ['checklists_for_stage_instance'],
    queryFn: async () => (await api.get('/product-types/v1/checklist-repositorys-options/')).data,
    enabled: isOpen,
  });

  const checklists = checklistsData?.results || (Array.isArray(checklistsData) ? checklistsData : []);

  const resetForm = () => {
    setFormData({ ...EMPTY_STAGE_FORM, predefined_tasks: [] });
  };

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen]);

  const handleClose = () => {
    resetForm();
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
    if (!formData.order) {
      toast.error('Stage Order is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const duration = parseInt(String(formData.expected_duration_days)) || 0;
      let planned_start_date = null;
      let planned_end_date = null;
      if (duration > 0) {
        const today = new Date();
        planned_start_date = today.toISOString().split('T')[0];
        const end = new Date();
        end.setDate(today.getDate() + duration);
        planned_end_date = end.toISOString().split('T')[0];
      }

      await api.post('/projects/v1/stage-instances-list/', {
        project: projectId,
        name: formData.name.trim(),
        code: formData.code || '',
        order: parseInt(String(formData.order)) || 1,
        description: formData.description.trim(),
        color: formData.color,
        invoice_trigger: formData.invoice_trigger,
        invoice_percentage: formData.invoice_trigger && formData.invoice_percentage
          ? parseFloat(String(formData.invoice_percentage))
          : null,
        planned_start_date,
        planned_end_date,
        deliverable: formData.deliverable,
        predecessor_stage: formData.predecessor_stage || null,
        linked_checklist: formData.linked_checklist || null,
        client_approval_required: formData.client_approval_required,
        predefined_tasks_input: formData.predefined_tasks
          .filter(t => t.name.trim())
          .map(t => ({
            name: t.name.trim(),
            estimated_hours: t.estimated_hours ? parseFloat(String(t.estimated_hours)) : null,
            priority: t.priority || 'medium',
            is_mandatory: t.is_mandatory !== undefined ? t.is_mandatory : true,
          })),
      });

      toast.success('Stage added successfully');
      setFormData({
        name: '', code: '', order: '', description: '', expected_duration_days: '',
        color: '#3B82F6', invoice_trigger: false, invoice_percentage: '',
        predecessor_stage: '', linked_checklist: '', deliverable: '',
        client_approval_required: false, is_active: true, predefined_tasks: [],
      });
      onSuccess();
      onClose();
    } catch (error: any) {
      const data = error.response?.data;
      let msg = 'Failed to create stage';
      if (data) {
        msg = data.name?.[0] || data.detail || data.message || msg;
      }
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const floatLabel = (value: any): React.CSSProperties =>
    value !== '' && value !== null && value !== undefined
      ? { transform: 'translateY(-20px) scale(0.85)', color: '#0f172a', background: '#fff', padding: '0 4px' }
      : {};

  return (
    <div className="modal-overlay" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 10000 }}>
      <div style={{
        background: 'var(--color-surface, #fff)',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '700px',
        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        maxHeight: '90vh',
      }}>

        {/* Header */}
        <div style={{
          padding: '24px 32px 20px',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(4, 169, 131, 0.3)',
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#0f172a' }}>Add Stage</h2>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>Create a new workflow stage blueprint.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: '8px',
              color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: '8px', transition: 'all 0.2s',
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
            <div style={{ background: '#f8fafc', borderRadius: '16px', padding: '24px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '20px' }}>

              {/* Row 1: Name, Code, Order */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '16px' }}>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text" name="name" value={formData.name} onChange={handleChange}
                    placeholder=" " required maxLength={100}
                    style={inputStyle} onFocus={focusInput} onBlur={blurInput}
                  />
                  <label style={{ position: 'absolute', left: '16px', top: '12px', fontSize: '14px', color: '#64748b', pointerEvents: 'none', transition: 'all 0.2s', transformOrigin: 'left top', ...floatLabel(formData.name) }}>
                    Stage Name <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text" name="code" value={formData.code} onChange={handleChange}
                    placeholder=" " maxLength={50}
                    style={inputStyle} onFocus={focusInput} onBlur={blurInput}
                  />
                  <label style={{ position: 'absolute', left: '16px', top: '12px', fontSize: '14px', color: '#64748b', pointerEvents: 'none', transition: 'all 0.2s', transformOrigin: 'left top', ...floatLabel(formData.code) }}>
                    Stage Code
                  </label>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type="number" min="1" name="order" value={formData.order} onChange={handleChange}
                    placeholder=" " required
                    style={inputStyle} onFocus={focusInput} onBlur={blurInput}
                  />
                  <label style={{ position: 'absolute', left: '16px', top: '12px', fontSize: '14px', color: '#64748b', pointerEvents: 'none', transition: 'all 0.2s', transformOrigin: 'left top', whiteSpace: 'nowrap', ...floatLabel(formData.order) }}>
                    Stage Order <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                </div>
              </div>

              {/* Row 2: Description */}
              <div style={{ position: 'relative' }}>
                <textarea
                  name="description" value={formData.description} onChange={handleChange}
                  placeholder=" " rows={2} maxLength={150}
                  style={{ ...inputStyle, resize: 'none' }}
                  onFocus={focusInput as any} onBlur={blurInput as any}
                />
                <label style={{ position: 'absolute', left: '16px', top: '12px', fontSize: '14px', color: '#64748b', pointerEvents: 'none', transition: 'all 0.2s', transformOrigin: 'left top', ...floatLabel(formData.description) }}>
                  Stage Description
                </label>
              </div>

              {/* Row 3: Duration + Color */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div style={{ position: 'relative' }}>
                  <input
                    type="number" min="1" name="expected_duration_days" value={formData.expected_duration_days} onChange={handleChange}
                    placeholder=" " required
                    style={inputStyle} onFocus={focusInput} onBlur={blurInput}
                  />
                  <label style={{ position: 'absolute', left: '16px', top: '12px', fontSize: '14px', color: '#64748b', pointerEvents: 'none', transition: 'all 0.2s', transformOrigin: 'left top', ...floatLabel(formData.expected_duration_days) }}>
                    Estimated Duration (Days) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type="color" name="color" value={formData.color} onChange={handleChange}
                    style={{ ...inputStyle, height: '46px', padding: '4px', cursor: 'pointer', background: '#f8fafc' }}
                  />
                  <label style={{ position: 'absolute', left: '16px', top: '-10px', fontSize: '11.9px', color: '#0f172a', background: '#fff', padding: '0 4px', pointerEvents: 'none' }}>
                    Stage Color
                  </label>
                </div>
              </div>

              {/* Row 4: Predecessor + Linked Checklist */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div style={{ position: 'relative' }}>
                  <SearchableSelect
                    name="predecessor_stage"
                    value={formData.predecessor_stage}
                    onChange={(val) => setFormData(p => ({ ...p, predecessor_stage: String(val) }))}
                    options={[
                      { value: '', label: 'None (Can start immediately)' },
                      ...existingStages.map((s: any) => ({ value: s.id, label: `${s.name} (Step ${s.order})` })),
                    ]}
                    style={{ ...inputStyle }}
                  />
                  <label style={{ position: 'absolute', left: '16px', top: '-10px', fontSize: '11.9px', color: '#0f172a', background: '#fff', padding: '0 4px', pointerEvents: 'none' }}>
                    Predecessor Stage
                  </label>
                </div>
                <div style={{ position: 'relative' }}>
                  <SearchableSelect
                    name="linked_checklist"
                    value={formData.linked_checklist}
                    onChange={(val) => setFormData(p => ({ ...p, linked_checklist: String(val) }))}
                    options={[
                      { value: '', label: 'None' },
                      ...checklists.map((c: any) => ({ value: c.id, label: c.name })),
                    ]}
                    style={{ ...inputStyle }}
                  />
                  <label style={{ position: 'absolute', left: '16px', top: '-10px', fontSize: '11.9px', color: '#0f172a', background: '#fff', padding: '0 4px', pointerEvents: 'none' }}>
                    Linked Checklist
                  </label>
                </div>
              </div>

              {/* Row 5: Deliverable */}
              <div style={{ position: 'relative' }}>
                <input
                  type="text" name="deliverable" value={formData.deliverable} onChange={handleChange}
                  placeholder=" " maxLength={100}
                  style={inputStyle} onFocus={focusInput} onBlur={blurInput}
                />
                <label style={{ position: 'absolute', left: '16px', top: '12px', fontSize: '14px', color: '#64748b', pointerEvents: 'none', transition: 'all 0.2s', transformOrigin: 'left top', ...floatLabel(formData.deliverable) }}>
                  Deliverable / Output
                </label>
              </div>

              {/* Predefined Tasks */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Predefined Tasks</label>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, predefined_tasks: [...prev.predefined_tasks, { name: '', estimated_hours: '', is_mandatory: true }] }))}
                    style={{ background: 'none', border: 'none', color: '#04A983', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', padding: '4px 8px', borderRadius: '6px', transition: 'background-color 0.2s' }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(4, 169, 131, 0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <Plus size={16} /> Add Task
                  </button>
                </div>
                {formData.predefined_tasks.length === 0 ? (
                  <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0, fontStyle: 'italic', textAlign: 'center', padding: '12px 0' }}>
                    No tasks added yet. These tasks will be automatically created when this stage is started.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {formData.predefined_tasks.map((task, idx) => (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 120px 40px', gap: '8px', alignItems: 'center', background: 'var(--color-surface, #fff)', padding: '8px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <input
                          type="text" placeholder="Task Name" value={task.name} required maxLength={150}
                          onChange={(e) => {
                            const t = [...formData.predefined_tasks];
                            t[idx].name = e.target.value;
                            setFormData(p => ({ ...p, predefined_tasks: t }));
                          }}
                          style={{ width: '100%', padding: '8px 12px', fontSize: '13px', border: '1px solid #e2e8f0', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }}
                        />
                        <input
                          type="number" placeholder="Est. Hours" value={task.estimated_hours} min="0" step="0.5"
                          onChange={(e) => {
                            const v = e.target.value;
                            if (v !== '' && Number(v) < 0) return;
                            const t = [...formData.predefined_tasks];
                            t[idx].estimated_hours = v;
                            setFormData(p => ({ ...p, predefined_tasks: t }));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          style={{ width: '100%', padding: '8px 12px', fontSize: '13px', border: '1px solid #e2e8f0', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const t = [...formData.predefined_tasks];
                            t.splice(idx, 1);
                            setFormData(p => ({ ...p, predefined_tasks: t }));
                          }}
                          style={{ background: '#fee2e2', border: 'none', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '6px', cursor: 'pointer' }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Toggles */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', alignItems: 'center', padding: '12px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Client Approval</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ToggleSwitch name="client_approval_required" id="csi_client_approval" checked={formData.client_approval_required} onChange={handleChange} />
                    <label htmlFor="csi_client_approval" style={{ cursor: 'pointer', margin: 0, fontSize: '14px', fontWeight: 500, color: formData.client_approval_required ? '#0f172a' : '#64748b' }}>
                      Required
                    </label>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Invoicing</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ToggleSwitch name="invoice_trigger" id="csi_invoice_trigger" checked={formData.invoice_trigger} onChange={handleChange} />
                    <label htmlFor="csi_invoice_trigger" style={{ cursor: 'pointer', margin: 0, fontSize: '14px', fontWeight: 500, color: formData.invoice_trigger ? '#0f172a' : '#64748b' }}>
                      Triggers Invoice
                    </label>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ToggleSwitch name="is_active" id="csi_is_active" checked={formData.is_active} onChange={handleChange} />
                    <label htmlFor="csi_is_active" style={{ cursor: 'pointer', margin: 0, fontSize: '14px', fontWeight: 500, color: formData.is_active ? '#04A983' : '#64748b' }}>
                      {formData.is_active ? 'Active' : 'Archived'}
                    </label>
                  </div>
                </div>
              </div>

              {/* Invoice percentage */}
              {formData.invoice_trigger && (
                <div style={{ position: 'relative' }}>
                  <input
                    type="number" min="0" max="100" step="0.01"
                    name="invoice_percentage" value={formData.invoice_percentage} onChange={handleChange}
                    placeholder=" " required={formData.invoice_trigger}
                    style={inputStyle} onFocus={focusInput} onBlur={blurInput}
                  />
                  <label style={{ position: 'absolute', left: '16px', top: '12px', fontSize: '14px', color: '#64748b', pointerEvents: 'none', transition: 'all 0.2s', transformOrigin: 'left top', ...floatLabel(formData.invoice_percentage) }}>
                    Invoice Percentage (%) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                </div>
              )}
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', padding: '24px 0 0 0', borderTop: '1px solid #e2e8f0' }}>
              <button
                type="button" onClick={handleClose} disabled={isSubmitting}
                style={{ padding: '12px 24px', borderRadius: '12px', border: '1px solid #e2e8f0', background: 'var(--color-surface, #fff)', color: '#64748b', fontSize: '14px', fontWeight: 600, cursor: isSubmitting ? 'not-allowed' : 'pointer', transition: 'all 0.2s' }}
                onMouseEnter={(e) => { if (!isSubmitting) { e.currentTarget.style.backgroundColor = '#f8fafc'; e.currentTarget.style.color = '#0f172a'; } }}
                onMouseLeave={(e) => { if (!isSubmitting) { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#64748b'; } }}
              >
                Cancel
              </button>
              <button
                type="submit" disabled={isSubmitting}
                style={{ padding: '12px 24px', borderRadius: '12px', border: 'none', background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)', color: '#fff', fontSize: '14px', fontWeight: 600, cursor: isSubmitting ? 'not-allowed' : 'pointer', boxShadow: '0 4px 6px rgba(4, 169, 131, 0.2)', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '8px' }}
                onMouseEnter={(e) => { if (!isSubmitting) e.currentTarget.style.boxShadow = '0 6px 12px rgba(4, 169, 131, 0.3)'; }}
                onMouseLeave={(e) => { if (!isSubmitting) e.currentTarget.style.boxShadow = '0 4px 6px rgba(4, 169, 131, 0.2)'; }}
              >
                {isSubmitting ? 'Saving...' : 'Save Stage'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
