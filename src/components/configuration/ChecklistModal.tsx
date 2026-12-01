import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { X, Upload, FileText, CheckSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import mammoth from 'mammoth';
import { useQuery } from '@tanstack/react-query';
import { SearchableSelect } from '../common/SearchableSelect';

interface ChecklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editData?: any;
}

export const ChecklistModal: React.FC<ChecklistModalProps> = ({ isOpen, onClose, onSuccess, editData }) => {
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    category: '',
    linked_workflow_stage: '',
  });
  const [bulkInputMethod, setBulkInputMethod] = useState<'paste' | 'upload'>('paste');
  const [bulkText, setBulkText] = useState('');
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch workflow stages
  const { data: stagesData } = useQuery({
    queryKey: ['stage-definitions'],
    queryFn: async () => {
      const res = await api.get('/product-types/v1/stage-definitions-options/');
      return res.data;
    },
    enabled: isOpen,
  });

  const stages = stagesData?.results || (Array.isArray(stagesData) ? stagesData : []);
  const stageOptions = [
    { value: '', label: 'None' },
    ...stages.map((stage: any) => ({ value: stage.id, label: stage.name }))
  ];

  useEffect(() => {
    if (isOpen) {
      if (editData) {
        setFormData({
          name: editData.name || '',
          code: editData.code || '',
          description: editData.description || '',
          category: Array.isArray(editData.category) ? editData.category.join(', ') : (editData.category || ''),
          linked_workflow_stage: editData.linked_workflow_stage || '',
        });
      } else {
        setFormData({
          name: '',
          code: '',
          description: '',
          category: '',
          linked_workflow_stage: '',
        });
        setBulkInputMethod('paste');
        setBulkText('');
        setBulkFile(null);
      }
    }
  }, [isOpen, editData]);

  const handleClose = () => {
    if (!editData) {
      setFormData({
        name: '',
        code: '',
        description: '',
        category: '',
        linked_workflow_stage: '',
      });
      setBulkInputMethod('paste');
      setBulkText('');
      setBulkFile(null);
    }
    onClose();
  };

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Checklist Name is required');
      return;
    }

    setIsSubmitting(true);
    
    let finalBulkItems: string[] = [];
    let payloadPasteText = '';
    
    if (!editData) {
      if (bulkInputMethod === 'paste') {
        finalBulkItems = bulkText.split('\n').filter(line => line.trim() !== '');
        payloadPasteText = bulkText;
      } else if (bulkInputMethod === 'upload' && bulkFile) {
        try {
          const fileName = bulkFile.name.toLowerCase();
          if (fileName.endsWith('.docx') || fileName.endsWith('.doc')) {
            const arrayBuffer = await bulkFile.arrayBuffer();
            const result = await mammoth.extractRawText({ arrayBuffer });
            finalBulkItems = result.value.split('\n').filter(line => line.trim() !== '');
          } else {
            const text = await bulkFile.text();
            finalBulkItems = text.split('\n').filter(line => line.trim() !== '');
          }
        } catch (error) {
          console.error(error);
          toast.error('Failed to read file content');
          setIsSubmitting(false);
          return;
        }
      }
    }

    const payload: any = {
      name: formData.name,
      code: formData.code,
      description: formData.description,
      category: formData.category ? formData.category.split(',').map(c => c.trim()).filter(Boolean) : [],
      linked_workflow_stage: formData.linked_workflow_stage || null,
      is_active: true,
    };

    if (!editData) {
      payload.bulk_items = finalBulkItems;
      payload.bulk_input_method = bulkInputMethod;
      payload.paste_text_area = payloadPasteText;
    }

    try {
      if (editData) {
        await api.patch(`/product-types/v1/checklist-repositorys-retrieve-update-destroy/${editData.id}/`, payload);
        toast.success('Checklist updated successfully');
      } else {
        if (bulkInputMethod === 'upload' && bulkFile) {
          const formDataObj = new FormData();
          formDataObj.append('name', payload.name || '');
          formDataObj.append('code', payload.code || '');
          formDataObj.append('description', payload.description || '');
          formDataObj.append('bulk_input_method', 'upload');
          formDataObj.append('is_active', 'true');
          
          formDataObj.set('category', JSON.stringify(payload.category || []));
          
          if (payload.linked_workflow_stage) {
            formDataObj.append('linked_workflow_stage', String(payload.linked_workflow_stage));
          }
          formDataObj.append('upload_file', bulkFile);
          
          // Send bulk_items as a single JSON array string to avoid TooManyFieldsSent error
          // (Django's DATA_UPLOAD_MAX_NUMBER_FIELDS limit is hit when each item is a separate field)
          formDataObj.append('bulk_items_json', JSON.stringify(finalBulkItems));
          
          await api.post('/product-types/v1/checklist-repositorys-list/', formDataObj);
        } else {
          await api.post('/product-types/v1/checklist-repositorys-list/', payload);
        }
        toast.success('Checklist added successfully');
      }
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Checklist save error:', error.response?.data || error);
      let errorMsg = 'Failed to save checklist';
      
      const errData = error.response?.data;
      if (errData) {
        if (typeof errData === 'object' && !Array.isArray(errData)) {
          if (errData.detail) {
            errorMsg = String(errData.detail);
          } else if (errData.error) {
            errorMsg = String(errData.error);
          } else if (errData.message) {
            errorMsg = String(errData.message);
          } else {
            // Find the first field-specific error array
            const firstErrorValue = Object.values(errData).find(val => Array.isArray(val) && val.length > 0) as any[];
            if (firstErrorValue && typeof firstErrorValue[0] === 'string') {
              errorMsg = firstErrorValue[0];
            } else {
              const allErrors = Object.values(errData).flat();
              if (allErrors.length > 0 && typeof allErrors[0] === 'string') {
                errorMsg = allErrors[0];
              }
            }
          }
        } else if (typeof errData === 'string') {
          // Fallback if backend returned raw text (like 404 HTML or 500 error)
          if (error.response?.status === 404) {
            errorMsg = 'API endpoint not found (404).';
          } else if (error.response?.status >= 500) {
            errorMsg = 'Server error occurred.';
          } else {
            errorMsg = errData;
          }
        }
      } else if (error.message) {
        errorMsg = error.message;
      }
      
      toast.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div className="modal" style={{ width: 800, maxHeight: '90vh', display: 'flex', flexDirection: 'column', background: 'var(--color-surface)', borderRadius: '16px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden' }}>
        
        {/* Header */}
        <div style={{ padding: '24px 32px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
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
              <CheckSquare size={24} color="white" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#1e293b' }}>
                  {editData ? 'Edit Checklist Template' : 'Add Checklist Template'}
                </h2>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '14px', color: '#64748b' }}>
                Configure your checklist requirements and settings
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

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '32px' }} className="hide-scrollbar">
          <form onSubmit={handleSubmit} id="checklist-form" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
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
                    background: '#f8fafc', color: '#0f172a'
                  }}
                  onFocus={(e) => {
                    e.target.style.background = '#fff';
                    e.target.style.borderColor = '#04A983';
                    e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                  }}
                  onBlur={(e) => {
                    e.target.style.background = '#f8fafc';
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
                  Checklist Name <span style={{color: '#ef4444'}}>*</span>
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
                    background: '#f8fafc', color: '#0f172a'
                  }}
                  onFocus={(e) => {
                    e.target.style.background = '#fff';
                    e.target.style.borderColor = '#04A983';
                    e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                  }}
                  onBlur={(e) => {
                    e.target.style.background = '#f8fafc';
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
                  Checklist Code
                </label>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', position: 'relative', zIndex: 100 }}>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  placeholder=" "
                  style={{
                    width: '100%', padding: '12px 16px', fontSize: '14px',
                    border: '1px solid #e2e8f0', borderRadius: '12px',
                    outline: 'none', transition: 'all 0.2s',
                    background: '#f8fafc', color: '#0f172a'
                  }}
                  onFocus={(e) => {
                    e.target.style.background = '#fff';
                    e.target.style.borderColor = '#04A983';
                    e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                  }}
                  onBlur={(e) => {
                    e.target.style.background = '#f8fafc';
                    e.target.style.borderColor = '#e2e8f0';
                    e.target.style.boxShadow = 'none';
                  }}
                />
                <label style={{
                  position: 'absolute', left: '16px', top: '12px',
                  fontSize: '14px', color: '#64748b', pointerEvents: 'none',
                  transition: 'all 0.2s', transformOrigin: 'left top',
                  ...(formData.category ? { transform: 'translateY(-20px) scale(0.85)', color: '#64748b', background: '#fff', padding: '0 4px' } : {})
                }}>
                  Category (Comma-separated)
                </label>
              </div>

              <div style={{ position: 'relative' }}>
                <SearchableSelect
                  name="linked_workflow_stage"
                  value={formData.linked_workflow_stage}
                  onChange={(val) => setFormData(p => ({ ...p, linked_workflow_stage: val as string }))}
                  options={stageOptions}
                  style={{
                    width: '100%', padding: '12px 16px', fontSize: '14px',
                    border: '1px solid #e2e8f0', borderRadius: '12px',
                    outline: 'none', transition: 'all 0.2s',
                    background: '#f8fafc', color: '#0f172a'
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
                  Linked Workflow Stage
                </label>
              </div>
            </div>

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
                  background: '#f8fafc', color: '#0f172a', resize: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.background = '#fff';
                  e.target.style.borderColor = '#04A983';
                  e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.background = '#f8fafc';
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

            {!editData && (
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '24px', background: '#f8fafc' }}>
                <label style={{ fontSize: '14px', fontWeight: 600, color: '#1e293b', marginBottom: '16px', display: 'block' }}>
                  Bulk Input Method <span style={{color: '#ef4444'}}>*</span>
                </label>
                
                <div style={{ display: 'flex', gap: '32px', marginBottom: '20px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', color: '#334155' }}>
                    <div style={{ 
                      width: '20px', height: '20px', borderRadius: '50%', 
                      border: `2px solid ${bulkInputMethod === 'paste' ? '#04A983' : '#cbd5e1'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      {bulkInputMethod === 'paste' && <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#04A983' }} />}
                    </div>
                    <input 
                      type="radio" 
                      name="bulkInputMethod" 
                      value="paste" 
                      checked={bulkInputMethod === 'paste'} 
                      onChange={() => setBulkInputMethod('paste')}
                      style={{ display: 'none' }}
                    />
                    Paste Text
                  </label>
                  
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', color: '#334155' }}>
                    <div style={{ 
                      width: '20px', height: '20px', borderRadius: '50%', 
                      border: `2px solid ${bulkInputMethod === 'upload' ? '#04A983' : '#cbd5e1'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      {bulkInputMethod === 'upload' && <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#04A983' }} />}
                    </div>
                    <input 
                      type="radio" 
                      name="bulkInputMethod" 
                      value="upload" 
                      checked={bulkInputMethod === 'upload'} 
                      onChange={() => setBulkInputMethod('upload')}
                      style={{ display: 'none' }}
                    />
                    Upload File (.txt, .doc, .docx)
                  </label>
                </div>

                {bulkInputMethod === 'paste' ? (
                  <textarea 
                    placeholder="Paste checklist items here (one item per line)" 
                    value={bulkText} 
                    onChange={(e) => setBulkText(e.target.value)} 
                    rows={6} 
                    style={{ 
                      width: '100%', padding: '16px', borderRadius: '12px', border: '1px solid #cbd5e1', 
                      resize: 'vertical', fontFamily: 'monospace', fontSize: '13px', outline: 'none',
                      boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#04A983';
                      e.target.style.boxShadow = '0 0 0 3px rgba(4, 169, 131, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#cbd5e1';
                      e.target.style.boxShadow = 'inset 0 2px 4px rgba(0,0,0,0.02)';
                    }}
                  />
                ) : (
                  <div 
                    style={{
                      border: '2px dashed #cbd5e1', borderRadius: '12px', padding: '40px 24px',
                      textAlign: 'center', backgroundColor: 'var(--color-surface)', transition: 'all 0.2s',
                      cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = '#04A983';
                      e.currentTarget.style.backgroundColor = '#f0fdf4';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = '#cbd5e1';
                      e.currentTarget.style.backgroundColor = '#fff';
                    }}
                  >
                    <label style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', width: '100%' }}>
                      <div style={{ width: 56, height: 56, borderRadius: '50%', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}>
                        {bulkFile ? <FileText size={28} color="#04A983" /> : <Upload size={28} />}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '15px' }}>
                          {bulkFile ? bulkFile.name : 'Click to upload a document'}
                        </span>
                        <span style={{ fontSize: '14px', color: '#64748b' }}>
                          {bulkFile ? `${(bulkFile.size / 1024).toFixed(1)} KB` : 'Supported formats: .txt, .doc, .docx'}
                        </span>
                      </div>
                      <input 
                        type="file" 
                        style={{ display: 'none' }}
                        accept=".txt,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={(e) => setBulkFile(e.target.files?.[0] || null)} 
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </form>
        </div>

        {/* Footer */}
        <div style={{ 
          padding: '20px 32px', 
          borderTop: '1px solid #e2e8f0', 
          background: '#f8fafc',
          display: 'flex', 
          justifyContent: 'flex-end', 
          gap: '12px'
        }}>
          <button 
            type="button" 
            onClick={handleClose} 
            disabled={isSubmitting}
            style={{ 
              padding: '10px 24px', borderRadius: '10px', fontSize: '14px', fontWeight: 600,
              backgroundColor: 'var(--color-surface)', color: '#475569', border: '1px solid #cbd5e1', 
              cursor: 'pointer', transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#fff'}
          >
            Cancel
          </button>
          <button 
            type="submit" 
            form="checklist-form"
            disabled={isSubmitting || !formData.name.trim()}
            style={{ 
              padding: '10px 24px', borderRadius: '10px', fontSize: '14px', fontWeight: 600,
              background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)', 
              color: '#fff', border: 'none', cursor: 'pointer',
              opacity: (isSubmitting || !formData.name.trim()) ? 0.7 : 1,
              boxShadow: '0 4px 12px rgba(4, 169, 131, 0.2)',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              if (!isSubmitting && formData.name.trim()) {
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.boxShadow = '0 6px 16px rgba(4, 169, 131, 0.3)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isSubmitting && formData.name.trim()) {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(4, 169, 131, 0.2)';
              }
            }}
          >
            {isSubmitting ? 'Saving...' : 'Save Checklist'}
          </button>
        </div>
      </div>
    </div>
  );
};
