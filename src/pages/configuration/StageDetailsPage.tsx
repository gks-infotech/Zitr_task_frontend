import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { ChevronLeft, ChevronDown, Edit2, Clock, Folder, Search } from 'lucide-react';
import { StageModal } from '../../components/configuration/StageModal';
import { StageEditForm } from '../../components/configuration/StageEditForm';
import PermissionGate from '../../lib/permissions/PermissionGate';

const AssociatedWorkflowsDropdown: React.FC<{ workflows?: any[] }> = ({ workflows }) => {
  const [isOpen, setIsOpen] = useState(false);
  
  if (!workflows || workflows.length === 0) {
    return <div style={{ fontSize: 14, color: '#0F172A' }}>None</div>;
  }

  return (
    <div style={{ position: 'relative' }}>
      <div 
        style={{ fontSize: 14, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', userSelect: 'none', width: 'fit-content' }}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span>{workflows.length} {workflows.length === 1 ? 'Workflow' : 'Workflows'}</span>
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

const StageProjectsList: React.FC<{ stageName: string }> = ({ stageName }) => {
  const navigate = useNavigate();
  const { data: projectsData, isLoading } = useQuery({
    queryKey: ['stage-projects', stageName],
    queryFn: async () => {
      // Fetch list of projects and filter locally
      const res = await api.get(`/projects/v1/projects-list/?page_size=1000&include_stages=true`);
      const allProjects = res.data.results || (Array.isArray(res.data) ? res.data : []);
      // Filter logic matches Dashboard: check stage_instances or current_stage_name
      return allProjects.filter((p: any) => {
        if (Array.isArray(p.stage_instances) && p.stage_instances.length > 0) {
          return p.stage_instances.some((s: any) => {
            const sn = s.name || s.stage_definition_name || s.title || s.stage_name;
            return sn === stageName;
          });
        }
        return p.current_stage_name === stageName;
      });
    },
    enabled: !!stageName
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const filteredProjects = projectsData?.filter((p: any) => p.name.toLowerCase().includes(searchQuery.toLowerCase())) || [];

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#0F172A' }}>Projects in this Stage</h3>
          {projectsData && (
            <span style={{ background: '#F1F5F9', color: '#475569', padding: '2px 8px', borderRadius: 12, fontSize: 12, fontWeight: 600 }}>
              {projectsData.length}
            </span>
          )}
        </div>
        <button 
          className="btn btn-ghost" 
          style={{ padding: '6px' }} 
          onClick={() => setIsSearchOpen(!isSearchOpen)}
        >
          <Search size={16} color="#64748B" />
        </button>
      </div>

      {isSearchOpen && (
        <div style={{ marginBottom: 16, flexShrink: 0 }}>
          <div style={{ position: 'relative' }}>
            <Search size={14} color="#64748B" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input 
              type="text" 
              placeholder="Search projects..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '100%', padding: '8px 12px 8px 32px', borderRadius: 6, border: '1px solid #E2E8F0', fontSize: 13, outline: 'none' }}
              autoFocus
            />
          </div>
        </div>
      )}

      {isLoading ? (
        <div style={{ fontSize: 13, color: '#64748B', textAlign: 'center', padding: '16px 0' }}>Loading projects...</div>
      ) : !projectsData || projectsData.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748B', textAlign: 'center', padding: '16px 0' }}>No projects currently in this stage.</div>
      ) : filteredProjects.length === 0 ? (
        <div style={{ fontSize: 13, color: '#64748B', textAlign: 'center', padding: '16px 0' }}>No matching projects found.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, overflowY: 'auto', paddingRight: 4, minHeight: 0 }}>
          {filteredProjects.map((project: any) => {
            const stageInstance = Array.isArray(project.stage_instances)
              ? project.stage_instances.find((s: any) => (s.name || s.stage_definition_name || s.title || s.stage_name) === stageName)
              : null;
            const progress = stageInstance ? (Number(stageInstance.completion_percentage) || 0) : 0;

            return (
              <div 
                key={project.id} 
                onClick={() => navigate(`/projects/${project.id}?tab=stages`, { state: { openStageName: stageName } })}
                style={{ 
                  padding: '12px 16px', 
                  background: '#F8FAFC', 
                  borderRadius: 8, 
                  border: '1px solid #E2E8F0', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: 12,
                  cursor: 'pointer',
                  transition: 'background-color 0.2s ease'
                }}
                onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#F1F5F9'}
                onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#F8FAFC'}
              >
                <div style={{ width: 32, height: 32, borderRadius: 6, background: '#DBEAFE', color: '#3B82F6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Folder size={16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.name}</div>
                  <div style={{ fontSize: 12, color: '#64748B' }}>{project.client_name || 'No Client'}</div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10 }}>
                    <div style={{ flex: 1, height: 6, background: '#E2E8F0', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ width: `${progress}%`, height: '100%', background: progress === 100 ? '#10B981' : '#3B82F6', borderRadius: 3, transition: 'width 0.3s ease' }} />
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', minWidth: '36px', textAlign: 'right' }}>{progress}%</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
    )}
    </>
  );
};

export const StageDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  
  const [isEditMode, setIsEditMode] = useState(false);


  const { data: stage, isLoading } = useQuery({
    queryKey: ['stage-definition', id],
    queryFn: async () => {
      const res = await api.get(`/product-types/v1/stage-definitions-retrieve-update-destroy/${id}/`);
      return res.data;
    },
    enabled: !!id
  });

  if (isLoading) return <div style={{ padding: 40, textAlign: 'center' }}>Loading stage details...</div>;
  if (!stage) return <div style={{ padding: 40, textAlign: 'center' }}>Stage not found</div>;

  const handleBack = () => {
    if (isEditMode) {
      setIsEditMode(false);
      return;
    }
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/configuration/stages');
    }
  };

  return (
    <div style={{ padding: '24px 32px', maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <button className="btn btn-ghost" style={{ padding: '8px' }} onClick={handleBack}>
          <ChevronLeft size={20} />
        </button>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: stage.color || '#3B82F6', flexShrink: 0 }} />
            {stage.name}
            <span style={{ fontSize: 12, padding: '4px 10px', background: stage.is_active ? '#ECFDF5' : '#F1F5F9', color: stage.is_active ? '#10B981' : '#64748B', borderRadius: 20, fontWeight: 600 }}>
              {stage.is_active ? 'Active' : 'Archived'}
            </span>
          </h1>
          <div style={{ fontSize: 13, color: '#64748B', marginTop: 4 }}>
            Stage Code: {stage.code || 'None'} • Order: {stage.order}
          </div>
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <PermissionGate permission="canEditStages">
            <button 
              className="btn hover-elevate" 
              style={{ background: '#10B981', color: 'white', border: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', borderRadius: 8, fontWeight: 600, transition: 'all 0.2s', boxShadow: '0 4px 6px rgba(16, 185, 129, 0.2)' }}
              onClick={() => setIsEditMode(true)}
            >
              <Edit2 size={16} /> Edit Stage
            </button>
          </PermissionGate>
        </div>
      </div>

      {isEditMode ? (
        <div style={{ background: '#fff', borderRadius: 12, padding: 32, boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)' }}>
          <StageEditForm 
            editData={stage}
            onCancel={() => setIsEditMode(false)}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['stage-definition', id] });
              setIsEditMode(false);
            }}
          />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24, position: 'relative' }}>
          <div className="card" style={{ padding: 24 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: '#0F172A' }}>Stage Information</h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px 16px' }}>
              <div>
                <div style={{ fontSize: 13, color: '#64748B', marginBottom: 4 }}>Description</div>
                <div style={{ fontSize: 14, color: '#0F172A' }}>{stage.description || 'None'}</div>
              </div>
              <div>
                <div style={{ fontSize: 13, color: '#64748B', marginBottom: 4 }}>Estimated Duration</div>
                <div style={{ fontSize: 14, color: '#0F172A' }}>{stage.expected_duration_days} Days</div>
              </div>
              <div>
                <div style={{ fontSize: 13, color: '#64748B', marginBottom: 4 }}>Associated Workflow</div>
                <AssociatedWorkflowsDropdown workflows={stage.associated_workflows} />
              </div>
              <div>
                <div style={{ fontSize: 13, color: '#64748B', marginBottom: 4 }}>Predecessor Stage</div>
                <div style={{ fontSize: 14, color: '#0F172A' }}>
                  {stage.predecessor_stage && typeof stage.predecessor_stage === 'object' 
                    ? stage.predecessor_stage.name 
                    : (stage.predecessor_stage_name || 'None')}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 13, color: '#64748B', marginBottom: 4 }}>Linked Checklist</div>
                <div style={{ fontSize: 14, color: '#0F172A' }}>
                  {stage.linked_checklist && typeof stage.linked_checklist === 'object' 
                    ? stage.linked_checklist.name 
                    : (stage.linked_checklist_name || 'None')}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 13, color: '#64748B', marginBottom: 4 }}>Deliverable / Output</div>
                <div style={{ fontSize: 14, color: '#0F172A' }}>{stage.deliverable || 'None'}</div>
              </div>
            </div>

            <h3 style={{ margin: '32px 0 16px', fontSize: 16, fontWeight: 600, color: '#0F172A', borderTop: '1px solid #F1F5F9', paddingTop: 24 }}>Predefined Tasks</h3>
            {stage.predefined_tasks && stage.predefined_tasks.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {stage.predefined_tasks.map((task: any, idx: number) => (
                  <div key={task.id || idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px', background: '#F8FAFC', borderRadius: 8, border: '1px solid #E2E8F0' }}>
                    <div>
                      <div style={{ fontWeight: 600, color: '#0F172A', fontSize: 14 }}>{task.name}</div>
                      <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>Priority: {task.priority ? task.priority.charAt(0).toUpperCase() + task.priority.slice(1) : 'Medium'}</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      {task.estimated_hours && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#64748B', fontSize: 13 }}>
                          <Clock size={14} />
                          {task.estimated_hours} hrs
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: 24, textAlign: 'center', background: '#F8FAFC', borderRadius: 8, color: '#64748B', fontSize: 14 }}>
                No predefined tasks for this stage.
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginTop: 32, borderTop: '1px solid #F1F5F9', paddingTop: 24 }}>
              <div>
                <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: '#0F172A' }}>Billing Settings</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: stage.invoice_trigger ? '#10B981' : '#CBD5E1' }} />
                  <div style={{ fontSize: 14, color: '#0F172A', fontWeight: 500 }}>
                    {stage.invoice_trigger ? 'Triggers Invoice' : 'Does not trigger invoice'}
                  </div>
                </div>
                {stage.invoice_trigger && stage.invoice_percentage && (
                  <div style={{ fontSize: 13, color: '#64748B', marginLeft: 22 }}>
                    Invoice Percentage: <span style={{ fontWeight: 600, color: '#0F172A' }}>{stage.invoice_percentage}%</span>
                  </div>
                )}
              </div>
              
              <div>
                <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: '#0F172A' }}>Client Approval</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: stage.client_approval_required ? '#3B82F6' : '#CBD5E1' }} />
                  <div style={{ fontSize: 14, color: '#0F172A', fontWeight: 500 }}>
                    {stage.client_approval_required ? 'Approval Required' : 'Approval Not Required'}
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <div style={{ position: 'relative' }}>
            <div className="card" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, padding: 24, display: 'flex', flexDirection: 'column' }}>
              <StageProjectsList stageName={stage.name} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StageDetailsPage;
