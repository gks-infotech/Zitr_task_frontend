import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../lib/api';
import toast from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import { Search, ChevronDown, Box, Layers, FileText, Activity, Package, Building, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const ICON_MAP: Record<string, React.ElementType> = {
  box: Box,
  layers: Layers,
  filetext: FileText,
  activity: Activity,
  package: Package,
  building: Building,
  users: Users,
};

interface ProductTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editData?: any;
}

interface MultiSelectDropdownProps {
  options: { value: number; label: string }[];
  selectedValues: number[];
  onChange: (values: number[]) => void;
  placeholder?: string;
}

const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = ({ options, selectedValues, onChange, placeholder = "Select options..." }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options
    .filter(opt => opt.label.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      const aSelected = selectedValues.includes(a.value);
      const bSelected = selectedValues.includes(b.value);
      if (aSelected && !bSelected) return -1;
      if (!aSelected && bSelected) return 1;
      return 0;
    });

  const toggleSelection = (value: number) => {
    if (selectedValues.includes(value)) {
      onChange(selectedValues.filter(v => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
    inputRef.current?.focus();
  };

  return (
    <div className="multi-select-dropdown" ref={dropdownRef} style={{ position: 'relative', width: '100%' }}>
      <div 
        className="form-control form-control-sm" 
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'text', backgroundColor: 'var(--color-surface)', minHeight: '32px', flexWrap: 'wrap', gap: '4px', padding: '2px 8px' }}
        onClick={() => {
          setIsOpen(true);
          inputRef.current?.focus();
        }}
      >
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: '6px', minWidth: 0 }}>
          {selectedValues.length > 0 && (
            <div style={{ backgroundColor: '#e5e7eb', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', color: '#374151', whiteSpace: 'nowrap' }}>
              {selectedValues.length} selected
            </div>
          )}
          <input
            ref={inputRef}
            type="text"
            placeholder={selectedValues.length ? "Search..." : placeholder}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsOpen(true);
            }}
            style={{ border: 'none', outline: 'none', flex: 1, minWidth: '50px', fontSize: '13px', backgroundColor: 'transparent', padding: '2px 0' }}
          />
        </div>
        <ChevronDown size={14} color="#6B7280" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }} />
      </div>
      
      {isOpen && (
        <div style={{ 
          position: 'absolute', top: '100%', left: 0, right: 0, 
          backgroundColor: 'var(--color-surface)', border: '1px solid #e5e7eb', borderRadius: '4px', 
          marginTop: '4px', zIndex: 50, boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
          maxHeight: '250px', display: 'flex', flexDirection: 'column'
        }}>
          <div style={{ overflowY: 'auto', padding: '4px 0', maxHeight: '180px' }}>
            {filteredOptions.length === 0 ? (
              <div style={{ padding: '8px 12px', color: '#6B7280', fontSize: '13px', textAlign: 'center' }}>No results found</div>
            ) : (
              filteredOptions.map(opt => (
                <div 
                  key={opt.value}
                  onClick={() => toggleSelection(opt.value)}
                  style={{ 
                    padding: '8px 12px', display: 'flex', alignItems: 'center', cursor: 'pointer',
                    backgroundColor: selectedValues.includes(opt.value) ? '#f3f4f6' : 'transparent',
                    fontSize: '13px', gap: '8px', transition: 'background-color 0.15s'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f9fafb'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = selectedValues.includes(opt.value) ? '#f3f4f6' : 'transparent'}
                >
                  <input 
                    type="checkbox" 
                    checked={selectedValues.includes(opt.value)} 
                    readOnly
                    style={{ cursor: 'pointer', margin: 0 }}
                  />
                  <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#374151' }}>{opt.label}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const ProductTypeModal: React.FC<ProductTypeModalProps> = ({ isOpen, onClose, onSuccess, editData }) => {
  const { hasFeature } = useAuth();
  const workflowsEnabled = hasFeature('workflows');
  const [formData, setFormData] = useState({
    name: '',
    display_alias: '',
    description: '',
    work_model: 'task_based',
    workflows: [] as number[],
    is_active: true,
    is_billable: false,
    default_priority: 'medium',
    icon: 'box',
    color: '#3B82F6',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: workflows } = useQuery<{ results: any[] }>({
    queryKey: ['workflows-active'],
    queryFn: async () => {
      const res = await api.get('/product-types/v1/workflow-templates-options/?is_active=true');
      return res.data;
    },
    enabled: isOpen && workflowsEnabled,
  });

  useEffect(() => {
    // On create only: force task-based when Workflows product feature is off
    if (!workflowsEnabled && !editData && formData.work_model === 'workflow_based') {
      setFormData((prev) => ({ ...prev, work_model: 'task_based', workflows: [] }));
    }
  }, [workflowsEnabled, editData, formData.work_model]);

  useEffect(() => {
    if (isOpen && editData) {
      setFormData({
        name: editData.name || '',
        display_alias: editData.display_alias || '',
        description: editData.description || '',
        work_model: editData.work_model || 'task_based',
        workflows: editData.workflows ? editData.workflows.map((wf: any) => typeof wf === 'object' && wf !== null ? wf.id : wf) : [],
        is_active: editData.is_active !== undefined ? editData.is_active : true,
        is_billable: editData.is_billable || false,
        default_priority: editData.default_priority || 'medium',
        icon: editData.icon || 'box',
        color: editData.color || '#3B82F6',
      });
    } else if (isOpen) {
      setFormData({
        name: '',
        display_alias: '',
        description: '',
        work_model: 'task_based',
        workflows: [],
        is_active: true,
        is_billable: false,
        default_priority: 'medium',
        icon: 'box',
        color: '#3B82F6',
      });
    }
  }, [isOpen, editData]);

  const handleClose = () => {
    if (!editData) {
      setFormData({
        name: '',
        display_alias: '',
        description: '',
        work_model: 'task_based',
        workflows: [],
        is_active: true,
        is_billable: false,
        default_priority: 'medium',
        icon: 'box',
        color: '#3B82F6',
      });
    }
    onClose();
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const name = formData.name.trim();
    if (!name) {
      toast.error('Product Type Name is required');
      return;
    }
    if (!/[A-Za-z0-9]/.test(name)) {
      toast.error('Name must contain at least one letter or number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
      };

      if (editData?.id) {
        await api.patch(`/product-types/v1/product-types-retrieve-update-destroy/${editData.id}/`, payload);
        toast.success('Product Type updated successfully');
      } else {
        await api.post('/product-types/v1/product-types-list/', payload);
        toast.success('Product Type created successfully');
      }
      onSuccess();
      onClose();
    } catch (error: any) {
      const errData = error.response?.data;
      if (errData && typeof errData === 'object' && !errData.detail) {
        if (errData.name) {
          toast.error(Array.isArray(errData.name) ? errData.name[0] : errData.name);
        } else {
          const firstKey = Object.keys(errData)[0];
          const firstError = Array.isArray(errData[firstKey]) ? errData[firstKey][0] : errData[firstKey];
          toast.error(firstError);
        }
        
        setTimeout(() => {
          const errorField = document.querySelector('.border-danger') || document.querySelector('input[name="name"]');
          if (errorField) {
            errorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            (errorField as HTMLElement).focus();
          }
        }, 100);
      } else {
        toast.error(errData?.detail || 'An error occurred');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 9999 }}>
      <div style={{
        background: 'var(--color-surface)',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '700px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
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
            {(() => {
              const SelectedIcon = ICON_MAP[formData.icon] || ICON_MAP['box'];
              return (
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  background: `${formData.color}26`, // 15% opacity
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: `0 4px 12px ${formData.color}33` // 20% opacity
                }}>
                  <SelectedIcon size={24} style={{ color: formData.color }} />
                </div>
              );
            })()}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#1e293b' }}>
                  {editData ? (formData.name || editData.name || 'Edit Product Type') : 'Create Product Type'}
                </h2>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                Define your product hierarchy and workflow
              </p>
            </div>
          </div>
          <button 
            onClick={handleClose}
            style={{
              background: '#f1f5f9',
              border: 'none',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#64748b',
              transition: 'all 0.2s'
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = '#e2e8f0';
              e.currentTarget.style.color = '#0f172a';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = '#f1f5f9';
              e.currentTarget.style.color = '#64748b';
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ overflowY: 'auto' }}>
          <div style={{ padding: '24px 32px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
                  Name <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder="e.g. Villa Design"
                  maxLength={100}
                  style={{
                    width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', 
                    fontSize: '14px', color: '#1e293b', outline: 'none', transition: 'border-color 0.2s',
                    boxSizing: 'border-box'
                  }}
                  onFocus={e => e.target.style.borderColor = '#04A983'}
                  onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                />
              </div>
              
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="9" x2="20" y2="9"></line><line x1="4" y1="15" x2="20" y2="15"></line><line x1="10" y1="3" x2="8" y2="21"></line><line x1="16" y1="3" x2="14" y2="21"></line></svg>
                  Display Alias <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optional)</span>
                </label>
                <input
                  type="text"
                  value={formData.display_alias}
                  onChange={e => setFormData({ ...formData, display_alias: e.target.value })}
                  placeholder="e.g. VD-01"
                  maxLength={50}
                  style={{
                    width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', 
                    fontSize: '14px', color: '#1e293b', outline: 'none', transition: 'border-color 0.2s',
                    boxSizing: 'border-box'
                  }}
                  onFocus={e => e.target.style.borderColor = '#04A983'}
                  onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="17" y1="3" x2="17" y2="3"></line><line x1="3" y1="3" x2="3" y2="3"></line><line x1="14" y1="8" x2="14" y2="8"></line><line x1="6" y1="8" x2="6" y2="8"></line><line x1="17" y1="13" x2="17" y2="13"></line><line x1="3" y1="13" x2="3" y2="13"></line><line x1="14" y1="18" x2="14" y2="18"></line><line x1="6" y1="18" x2="6" y2="18"></line></svg>
                Description <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optional)</span>
              </label>
              <textarea
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief product type description..."
                maxLength={150}
                rows={3}
                style={{
                  width: '100%', padding: '12px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', 
                  fontSize: '14px', color: '#1e293b', outline: 'none', transition: 'border-color 0.2s',
                  boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit'
                }}
                onFocus={e => e.target.style.borderColor = '#04A983'}
                onBlur={e => e.target.style.borderColor = '#cbd5e1'}
              />
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
                Work Model <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <select
                  value={formData.work_model}
                  onChange={e => {
                    const val = e.target.value;
                    setFormData({ ...formData, work_model: val, workflows: val === 'task_based' ? [] : formData.workflows });
                  }}
                  disabled={!!editData}
                  style={{
                    width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', 
                    fontSize: '14px', color: '#1e293b', outline: 'none', appearance: 'none', backgroundColor: editData ? '#f8fafc' : '#fff',
                    transition: 'border-color 0.2s', boxSizing: 'border-box',
                    cursor: editData ? 'not-allowed' : 'pointer',
                    opacity: editData ? 0.7 : 1
                  }}
                  onFocus={e => e.target.style.borderColor = '#04A983'}
                  onBlur={e => e.target.style.borderColor = '#cbd5e1'}
                >
                  <option value="task_based">Simple & Flexible (Task-Based)</option>
                  {(workflowsEnabled || formData.work_model === 'workflow_based') && (
                    <option value="workflow_based">Structured (Workflow-Based)</option>
                  )}
                </select>
                <ChevronDown size={16} color="#64748b" style={{ position: 'absolute', right: '14px', top: '12px', pointerEvents: 'none' }} />
              </div>
              {!workflowsEnabled && !editData && (
                <p style={{ margin: '6px 0 0', fontSize: 12, color: '#64748b' }}>
                  Structured / workflow-based model is unavailable because Workflows is not enabled for this organization.
                </p>
              )}
            </div>

            {formData.work_model === 'workflow_based' && workflowsEnabled && (
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><line x1="3" y1="12" x2="9" y2="12"></line><line x1="15" y1="12" x2="21" y2="12"></line><line x1="12" y1="3" x2="12" y2="9"></line><line x1="12" y1="15" x2="12" y2="21"></line></svg>
                  Assign Workflows
                </label>
                <MultiSelectDropdown
                  options={(workflows?.results || (Array.isArray(workflows) ? workflows : [])).map((wf: any) => ({
                    value: wf.id,
                    label: wf.name
                  }))}
                  selectedValues={formData.workflows}
                  onChange={(newValues) => setFormData({ ...formData, workflows: newValues })}
                  placeholder="Select workflows..."
                />
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                  Icon & Color <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optional)</span>
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="color"
                    value={formData.color}
                    onChange={e => setFormData({ ...formData, color: e.target.value })}
                    style={{
                      width: '40px', height: '40px', padding: '0', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', flexShrink: 0
                    }}
                  />
                  <select
                    value={formData.icon}
                    onChange={e => setFormData({ ...formData, icon: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', 
                      fontSize: '14px', color: '#1e293b', outline: 'none', appearance: 'none', backgroundColor: 'var(--color-surface)',
                      transition: 'border-color 0.2s', boxSizing: 'border-box'
                    }}
                  >
                    <option value="box">Box</option>
                    <option value="layers">Layers</option>
                    <option value="filetext">File Text</option>
                    <option value="activity">Activity</option>
                    <option value="package">Package</option>
                    <option value="building">Building</option>
                    <option value="users">Users</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
                  Default Priority <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optional)</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <select
                    value={formData.default_priority}
                    onChange={e => setFormData({ ...formData, default_priority: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', 
                      fontSize: '14px', color: '#1e293b', outline: 'none', appearance: 'none', backgroundColor: 'var(--color-surface)',
                      transition: 'border-color 0.2s', boxSizing: 'border-box'
                    }}
                  >
                    <option value="">None</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                  <ChevronDown size={16} color="#64748b" style={{ position: 'absolute', right: '14px', top: '12px', pointerEvents: 'none' }} />
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
                  Billing
                </label>
                <div 
                  onClick={() => setFormData({ ...formData, is_billable: !formData.is_billable })}
                  style={{ 
                    display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', 
                    padding: '12px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', 
                    transition: 'border-color 0.2s', backgroundColor: formData.is_billable ? '#f8fafc' : '#fff' 
                  }}
                >
                  <div style={{
                      width: '36px', height: '20px', borderRadius: '12px', 
                      background: formData.is_billable ? '#04A983' : '#e2e8f0',
                      position: 'relative', flexShrink: 0,
                      transition: 'background-color 0.3s ease-in-out'
                  }}>
                    <div style={{
                      width: '16px', height: '16px', borderRadius: '50%', background: 'var(--color-surface)',
                      position: 'absolute', top: '2px', left: formData.is_billable ? '18px' : '2px',
                      transition: 'left 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)', 
                      boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
                    }} />
                  </div>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>Billable Projects</div>
                  </div>
                </div>
              </div>

              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                  Status <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div 
                  onClick={() => setFormData({ ...formData, is_active: !formData.is_active })}
                  style={{ 
                    display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', 
                    padding: '12px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', 
                    transition: 'border-color 0.2s', backgroundColor: formData.is_active ? '#f8fafc' : '#fff' 
                  }}
                >
                  <div style={{
                      width: '36px', height: '20px', borderRadius: '12px', 
                      background: formData.is_active ? '#04A983' : '#e2e8f0',
                      position: 'relative', flexShrink: 0,
                      transition: 'background-color 0.3s ease-in-out'
                  }}>
                    <div style={{
                      width: '16px', height: '16px', borderRadius: '50%', background: 'var(--color-surface)',
                      position: 'absolute', top: '2px', left: formData.is_active ? '18px' : '2px',
                      transition: 'left 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)', 
                      boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
                    }} />
                  </div>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>{formData.is_active ? 'Active' : 'Inactive'}</div>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Footer */}
          <div style={{ 
            padding: '20px 32px', 
            borderTop: '1px solid #f1f5f9', 
            display: 'flex', 
            justifyContent: 'flex-end', 
            gap: '12px',
            backgroundColor: '#f8fafc'
          }}>
            <button 
              type="button" 
              onClick={handleClose}
              style={{
                padding: '10px 20px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: 'var(--color-surface)',
                color: '#475569',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
              onMouseLeave={e => e.currentTarget.style.background = '#fff'}
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={isSubmitting}
              style={{
                padding: '10px 24px',
                borderRadius: '8px',
                border: 'none',
                background: '#04A983',
                color: '#fff',
                fontSize: '14px',
                fontWeight: 600,
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                opacity: isSubmitting ? 0.7 : 1,
                boxShadow: '0 4px 6px -1px rgba(4, 169, 131, 0.2), 0 2px 4px -1px rgba(4, 169, 131, 0.1)',
                transition: 'all 0.2s'
              }}
              onMouseEnter={e => {
                if (!isSubmitting) {
                  e.currentTarget.style.background = '#079977';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }
              }}
              onMouseLeave={e => {
                if (!isSubmitting) {
                  e.currentTarget.style.background = '#04A983';
                  e.currentTarget.style.transform = 'translateY(0)';
                }
              }}
            >
              {isSubmitting ? 'Saving...' : (editData ? 'Save Changes' : 'Create Type')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
