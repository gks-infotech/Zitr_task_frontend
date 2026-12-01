import React from 'react';
import { Box, CheckCircle2, XCircle, Tag, Clock, CheckSquare, Settings, Check } from 'lucide-react';

interface WorkflowDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  workflow: any;
}

export const WorkflowDetailsModal: React.FC<WorkflowDetailsModalProps> = ({ isOpen, onClose, workflow }) => {
  if (!isOpen || !workflow) return null;

  const ReadOnlyField = ({ icon, label, value, isOptional = false }: { icon: React.ReactNode, label: string, value: React.ReactNode, isOptional?: boolean }) => (
    <div>
      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
        {icon}
        {label} {isOptional && <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optional)</span>}
      </label>
      <div style={{
        width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', 
        fontSize: '14px', color: '#1e293b', boxSizing: 'border-box', minHeight: '42px', display: 'flex', alignItems: 'center',
        wordBreak: 'break-word', overflowWrap: 'anywhere'
      }}>
        {value}
      </div>
    </div>
  );

  const booleanToText = (value: boolean) => value ? 'Yes' : 'No';

  return (
    <div className="modal-overlay" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 9999 }}>
      <div style={{
        background: 'var(--color-surface)',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '850px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        maxHeight: '90vh'
      }}>
        
        {/* Header Section */}
        <div style={{ padding: '24px 32px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(4, 169, 131, 0.3)'
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
              </svg>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#1e293b' }}>
                  {workflow.name}
                </h2>
                <span style={{ 
                  padding: '2px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: 500,
                  background: workflow.is_active ? '#dcfce7' : '#f1f5f9',
                  color: workflow.is_active ? '#166534' : '#475569',
                  border: `1px solid ${workflow.is_active ? '#bbf7d0' : '#e2e8f0'}`
                }}>
                  {workflow.is_active ? 'Active' : 'Archived'}
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                Viewing details for {workflow.name}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{
              background: '#f8fafc', border: 'none', width: '32px', height: '32px', borderRadius: '8px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b',
              cursor: 'pointer', transition: 'all 0.2s'
            }}
            onMouseEnter={e => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; }}
            onMouseLeave={e => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.color = '#64748b'; }}
          >
            <XCircle size={18} strokeWidth={2.5} />
          </button>
        </div>

        {/* Body Section */}
        <div style={{ padding: '24px 32px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* Workflow Details Section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '20px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Workflow Details</h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <ReadOnlyField 
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>}
              label="Workflow Name" 
              value={workflow.name} 
            />
            <ReadOnlyField 
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>}
              label="Workflow Code" 
              value={workflow.code || '-'} 
              isOptional
            />
          </div>

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              Description <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optional)</span>
            </label>
            <div style={{
              width: '100%', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', 
              fontSize: '14px', color: '#1e293b', minHeight: '80px', boxSizing: 'border-box',
              wordBreak: 'break-word', overflowWrap: 'anywhere'
            }}>
              {workflow.description || <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>No description provided.</span>}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <ReadOnlyField 
              icon={<Tag size={14} color="#64748b" />}
              label="Industry Tag" 
              value={workflow.industry_tag || '-'} 
              isOptional
            />
            <ReadOnlyField 
              icon={<Clock size={14} color="#64748b" />}
              label="Estimated Total Duration" 
              value={workflow.estimated_total_duration_days ? `${workflow.estimated_total_duration_days} Days` : '-'} 
              isOptional
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <ReadOnlyField 
              icon={<CheckSquare size={14} color="#64748b" />}
              label="Allow Ad-hoc Tasks" 
              value={booleanToText(workflow.allow_ad_hoc_tasks)} 
            />
            <ReadOnlyField 
              icon={<Settings size={14} color="#64748b" />}
              label="Is Default Workflow" 
              value={booleanToText(workflow.is_default_workflow)} 
              isOptional
            />
          </div>
          </div> {/* End Workflow Details Section */}

          {/* Workflow Stages View Section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '20px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Workflow Stages</h3>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>
              Linked Stages ({workflow.stages?.length || 0})
            </label>
            <div style={{
              width: '100%', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', 
              boxSizing: 'border-box', overflow: 'hidden'
            }}>
              {(!workflow.stages || workflow.stages.length === 0) ? (
                <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '14px', fontStyle: 'italic' }}>
                  No stages have been linked to this workflow.
                </div>
              ) : (
                <div style={{ padding: '8px' }}>
                  {workflow.stages.map((stage: any, index: number) => {
                    const isArchived = stage.is_active === false || stage.is_archived === true;
                    return (
                      <div key={stage.id} style={{ 
                        display: 'flex', alignItems: 'center', gap: '16px', padding: '12px 16px', 
                        borderBottom: index < workflow.stages.length - 1 ? '1px solid #e2e8f0' : 'none',
                        background: 'var(--color-surface)', borderRadius: '8px', marginBottom: index < workflow.stages.length - 1 ? '4px' : '0',
                        opacity: isArchived ? 0.85 : 1
                      }}>
                        <div style={{ 
                          width: '28px', height: '28px', borderRadius: '50%', background: isArchived ? '#f1f5f9' : '#e0f2fe', color: isArchived ? '#64748b' : '#0284c7', 
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 600 
                        }}>
                          {index + 1}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '14px', fontWeight: 500, color: isArchived ? '#64748b' : '#1e293b' }}>
                            {stage.name}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{stage.code || 'No code'} • {stage.expected_duration_days || 0} days</div>
                        </div>
                        {isArchived && (
                          <span style={{ fontSize: '11px', fontWeight: 500, color: '#64748b', background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '2px 8px', borderRadius: '12px' }}>
                            Archived
                          </span>
                        )}
                        {stage.invoice_trigger && (
                          <span style={{ fontSize: '11px', fontWeight: 500, color: '#059669', background: '#ecfdf5', padding: '2px 8px', borderRadius: '12px' }}>
                            Invoice Trigger
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div> {/* End Workflow Stages View Section */}
          {/* System Data — Read Only */}
          <div style={{ marginTop: '16px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', paddingBottom: '12px', borderBottom: '1px solid #f1f5f9', marginBottom: '16px' }}>
              SYSTEM DATA
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              
              {/* Created By */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ 
                  width: '42px', height: '42px', borderRadius: '10px', 
                  border: '1px solid #e2e8f0', background: '#f8fafc',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#64748b', flexShrink: 0
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 500, color: '#64748b', marginBottom: '2px' }}>Created By</div>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e293b', marginBottom: '2px' }}>{workflow.created_by_name || '—'}</div>
                  <div style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 500 }}>
                    {workflow.created_at ? new Date(workflow.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }) : '—'}
                  </div>
                </div>
              </div>

              {/* Last Modified */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ 
                  width: '42px', height: '42px', borderRadius: '10px', 
                  border: '1px solid #e2e8f0', background: '#f8fafc',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#64748b', flexShrink: 0
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 500, color: '#64748b', marginBottom: '2px' }}>Last Modified</div>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e293b', marginBottom: '2px' }}>{workflow.last_modified_by_name || '—'}</div>
                  <div style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 500 }}>
                    {workflow.updated_at ? new Date(workflow.updated_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }) : '—'}
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Footer Section */}
        <div style={{ padding: '20px 32px', borderTop: '1px solid #f1f5f9', background: '#f8fafc', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
          <button 
            type="button" 
            onClick={onClose} 
            style={{
              padding: '10px 24px', fontSize: '14px', fontWeight: 500,
              background: 'var(--color-surface)', color: '#475569', border: '1px solid #cbd5e1',
              borderRadius: '8px', cursor: 'pointer', transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#f1f5f9'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
