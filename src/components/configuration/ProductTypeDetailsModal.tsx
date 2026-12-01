import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { format } from 'date-fns';
import { Box, GitBranch, Clock, User, Activity, Tag, FileText, CheckCircle2, XCircle, ChevronDown } from 'lucide-react';
import { TruncatedText } from '../../components/common/TruncatedText';

const WorkflowsDropdown = ({ workflows }: { workflows: any[] }) => {
  const [isOpen, setIsOpen] = React.useState(false);
  if (!workflows || workflows.length === 0) return <span style={{ fontSize: '14px', color: '#1e293b' }}>0 Assigned</span>;
  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div 
        style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', userSelect: 'none', width: 'fit-content', color: '#1e293b', fontSize: '14px' }}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span>{workflows.length} Assigned</span>
        <ChevronDown size={14} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
      </div>
      {isOpen && (
        <div style={{ 
          position: 'absolute', 
          top: '100%', 
          left: 0, 
          marginTop: 4, 
          background: 'white', 
          border: '1px solid #E2E8F0', 
          borderRadius: 6, 
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
          padding: '8px 0',
          zIndex: 10,
          minWidth: '200px',
          maxHeight: '200px',
          overflowY: 'auto'
        }}>
          {workflows.map((wf: any) => (
            <div key={wf.id} style={{ padding: '6px 12px', fontSize: 13, color: '#334155' }}>
              {wf.name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface ProductTypeDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  productType: any;
}

export const ProductTypeDetailsModal: React.FC<ProductTypeDetailsModalProps> = ({ isOpen, onClose, productType }) => {
  if (!isOpen || !productType) return null;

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
        
        {/* Header Section */}
        <div style={{ padding: '24px 32px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(4, 169, 131, 0.3)'
            }}>
              <Box size={24} color="white" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#1e293b' }}>
                  {productType.name}
                </h2>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                Viewing details for {productType.name}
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
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <ReadOnlyField 
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>}
              label="Name" 
              value={productType.name} 
            />
            <ReadOnlyField 
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="9" x2="20" y2="9"></line><line x1="4" y1="15" x2="20" y2="15"></line><line x1="10" y1="3" x2="8" y2="21"></line><line x1="16" y1="3" x2="14" y2="21"></line></svg>}
              label="Display Alias" 
              value={productType.display_alias || '-'} 
              isOptional
            />
          </div>

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="17" y1="3" x2="17" y2="3"></line><line x1="3" y1="3" x2="3" y2="3"></line><line x1="14" y1="8" x2="14" y2="8"></line><line x1="6" y1="8" x2="6" y2="8"></line><line x1="17" y1="13" x2="17" y2="13"></line><line x1="3" y1="13" x2="3" y2="13"></line><line x1="14" y1="18" x2="14" y2="18"></line><line x1="6" y1="18" x2="6" y2="18"></line></svg>
              Description <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optional)</span>
            </label>
            <div style={{
              width: '100%', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc',
              fontSize: '14px', color: '#1e293b', boxSizing: 'border-box', minHeight: '80px', whiteSpace: 'pre-wrap',
              wordBreak: 'break-word', overflowWrap: 'anywhere'
            }}>
              {productType.description || '-'}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <ReadOnlyField 
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>}
              label="Work Model" 
              value={productType.work_model_display} 
            />
            <ReadOnlyField 
              icon={<GitBranch size={14} color="#64748b" />}
              label="Linked Workflows" 
              value={productType.work_model === 'workflow_based' ? <WorkflowsDropdown workflows={productType.workflows} /> : 'Not applicable'} 
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <ReadOnlyField 
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>}
              label="Icon & Color" 
              value={
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: 16, height: 16, borderRadius: 4, background: productType.color || '#04A983' }} />
                  <span style={{ textTransform: 'capitalize' }}>{productType.icon || 'box'}</span>
                </div>
              } 
              isOptional
            />
            <ReadOnlyField 
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>}
              label="Default Priority" 
              value={<span style={{ textTransform: 'capitalize' }}>{productType.default_priority || 'None'}</span>} 
              isOptional
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
                Billing
              </label>
              <div style={{ 
                display: 'flex', alignItems: 'center', gap: '12px',
                padding: '12px 14px', border: '1px solid #e2e8f0', borderRadius: '8px', 
                backgroundColor: '#f8fafc'
              }}>
                <div style={{
                    width: '36px', height: '20px', borderRadius: '12px', 
                    background: productType.is_billable ? '#04A983' : '#e2e8f0',
                    position: 'relative', flexShrink: 0
                }}>
                  <div style={{
                    width: '16px', height: '16px', borderRadius: '50%', background: 'var(--color-surface)',
                    position: 'absolute', top: '2px', left: productType.is_billable ? '18px' : '2px',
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
                Status
              </label>
              <div style={{ 
                display: 'flex', alignItems: 'center', gap: '12px',
                padding: '12px 14px', border: '1px solid #e2e8f0', borderRadius: '8px', 
                backgroundColor: '#f8fafc'
              }}>
                <div style={{
                    width: '36px', height: '20px', borderRadius: '12px', 
                    background: productType.is_active ? '#04A983' : '#e2e8f0',
                    position: 'relative', flexShrink: 0
                }}>
                  <div style={{
                    width: '16px', height: '16px', borderRadius: '50%', background: 'var(--color-surface)',
                    position: 'absolute', top: '2px', left: productType.is_active ? '18px' : '2px',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
                  }} />
                </div>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>{productType.is_active ? 'Active' : 'Inactive'}</div>
                </div>
              </div>
            </div>
          </div>


          <div style={{ padding: '8px 0', marginTop: '8px' }}>
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>System Data</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px', color: '#64748b' }}>
                  <User size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Created By</div>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>{productType.created_by_name || 'System User'}</div>
                  <div style={{ fontSize: '12px', color: '#94a3b8' }}>{format(new Date(productType.created_at), 'MMM d, yyyy h:mm a')}</div>
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px', color: '#64748b' }}>
                  <Clock size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Last Modified</div>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>{productType.last_modified_by_name || 'System User'}</div>
                  <div style={{ fontSize: '12px', color: '#94a3b8' }}>{format(new Date(productType.updated_at), 'MMM d, yyyy h:mm a')}</div>
                </div>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
};

