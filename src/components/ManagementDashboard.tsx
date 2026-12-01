import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import {
  FolderKanban, AlertTriangle, CheckSquare, ClipboardCheck,
  Users, Clock, TrendingUp, Activity, ArrowRight, Star,
  Bell, Calendar, Plus, FileText, MessageSquare,
  CheckCircle2, Play, MoreVertical, Download, Search, Settings, Grid,
  ChevronRight, BrainCircuit, Sparkles
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTenant } from '../contexts/TenantContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';

const projectStatusData = [
  { name: 'On Track', value: 10, color: '#10B981', percentage: 56 },
  { name: 'At Risk', value: 5, color: '#F59E0B', percentage: 28 },
  { name: 'Delayed', value: 3, color: '#EF4444', percentage: 16 },
];

const stageData = [
  { name: 'Planning', tasks: 2 },
  { name: 'Design', tasks: 4 },
  { name: 'Execution', tasks: 6 },
  { name: 'Review', tasks: 3 },
  { name: 'Handover', tasks: 3 },
];

const teamWorkloadMock = [
  { name: 'Rahul P.', completion: 95, avatar: '/assets/avatar_1.png' },
  { name: 'Anita K.', completion: 78, avatar: '/assets/avatar_2.png' },
  { name: 'Arun M.', completion: 65, avatar: '/assets/avatar_3.png' },
  { name: 'Priya S.', completion: 60, avatar: '/assets/avatar_4.png' },
  { name: 'Vishnu S.', completion: 45, avatar: '/assets/avatar_5.png' },
];

const projectsAtGlance = [
  { project: 'Villa 18', client: 'Mr. James', type: 'Residential', progress: 72, health: 'On Track', due: 'May 28, 2025', status: 'Execution', img: '/assets/review_thumb_1.png' },
  { project: 'Commercial Complex', client: 'ABC Pvt Ltd', type: 'Commercial', progress: 48, health: 'At Risk', due: 'Jun 05, 2025', status: 'Execution', img: '/assets/review_thumb_2.png' },
  { project: 'Office Interior', client: 'Design Studio', type: 'Interiors', progress: 30, health: 'Delayed', due: 'May 25, 2025', status: 'Review', img: '/assets/review_thumb_1.png' },
  { project: 'School Building', client: 'Greenfield Edu', type: 'Institutional', progress: 85, health: 'On Track', due: 'Jun 12, 2025', status: 'Execution', img: '/assets/review_thumb_2.png' },
  { project: 'Warehouse Project', client: 'Logix Solutions', type: 'Industrial', progress: 60, health: 'At Risk', due: 'Jun 01, 2025', status: 'Execution', img: '/assets/review_thumb_1.png' },
];

const tasksDueThisWeek = [
  { title: 'Structural Drawing Review', project: 'Villa 18', priority: 'High', due: 'May 21' },
  { title: 'Client Feedback Incorporation', project: 'Commercial Complex', priority: 'Medium', due: 'May 22' },
  { title: 'Material Selection Approval', project: 'Office Interior', priority: 'Medium', due: 'May 23' },
  { title: 'Electrical Layout Finalization', project: 'Villa 18', priority: 'High', due: 'May 24' },
  { title: 'Site Inspection Report', project: 'School Building', priority: 'Low', due: 'May 25' },
];

const upcomingDeadlines = [
  { month: 'MAY', day: '21', title: 'Structural Review', project: 'Villa 18', left: 'Today' },
  { month: 'MAY', day: '23', title: 'Material Approval', project: 'Office Interior', left: '2 days left' },
  { month: 'MAY', day: '28', title: 'Execution Phase', project: 'Villa 18', left: '7 days left' },
  { month: 'JUN', day: '01', title: 'Site Handover', project: 'Warehouse Project', left: '11 days left' },
];

const recentActivityMock = [
  { user: 'Rahul P.', action: 'completed task', target: "'Floor Plan Design' in Villa 18", time: '20 min ago', avatar: '/assets/avatar_1.png' },
  { user: 'Anita K.', action: 'uploaded', target: "'Electrical Layout v2.pdf'", time: '1 hr ago', avatar: '/assets/avatar_2.png' },
  { user: 'Arun M.', action: 'requested review for', target: "'3D Views'", time: '2 hrs ago', avatar: '/assets/avatar_3.png' },
  { user: 'Priya S.', action: 'added a comment on', target: "'Material Selection'", time: '3 hrs ago', avatar: '/assets/avatar_4.png' },
  { user: 'Vishnu S.', action: 'marked task', target: "'Site Visit' as complete", time: 'Yesterday', avatar: '/assets/avatar_5.png' },
];

export const ManagementDashboard: React.FC = () => {
  const { projectLabel } = useTenant();
  const navigate = useNavigate();
  const { user } = useAuth();

  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Good Morning' : currentHour < 17 ? 'Good Afternoon' : 'Good Evening';
  
  const today = new Date();
  const currentDateFormatted = `Today, ${today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  const { data: projectsData, isLoading: isProjectsLoading } = useQuery<any>({
    queryKey: ['dashboard_projects'],
    queryFn: async () => {
      const res = await api.get('/projects/v1/projects-list/');
      return res.data;
    },
  });

  const rawProjects = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const activeProjects = rawProjects.filter((p: any) => p.status !== 'archived' && p.status !== 'cancelled');
  const activeProjectsCount = activeProjects.length;

  const dynamicProjectStatusData = [
    { name: 'On Track', value: activeProjects.filter((p: any) => p.status === 'in_progress').length, color: '#10B981' },
    { name: 'At Risk', value: activeProjects.filter((p: any) => p.status === 'on_hold').length, color: '#F59E0B' },
    { name: 'Completed', value: activeProjects.filter((p: any) => p.status === 'completed').length, color: '#3B82F6' },
  ].filter(d => d.value > 0);

  const displayStatusData = dynamicProjectStatusData.length > 0 ? dynamicProjectStatusData.map(d => ({
    ...d,
    percentage: Math.round((d.value / (activeProjectsCount || 1)) * 100)
  })) : projectStatusData;

  const totalChartProjects = isProjectsLoading ? '...' : activeProjectsCount;

  const { data: allTasksData, isLoading: isTasksLoading } = useQuery<any>({
    queryKey: ['dashboard_all_tasks'],
    queryFn: async () => {
      const res = await api.get('/tasks/v1/tasks-list/?limit=1000');
      return res.data;
    },
  });

  const { data: reviewsStatsData, isLoading: isReviewsLoading } = useQuery<any>({
    queryKey: ['dashboard_reviews_stats'],
    queryFn: async () => {
      const res = await api.get('/reviews/v1/review-dashboard-stats/');
      return res.data;
    },
  });

  const { data: stagesData, isLoading: isStagesLoading } = useQuery<any>({
    queryKey: ['dashboard_stages'],
    queryFn: async () => {
      const res = await api.get('/product-types/v1/stage-definitions-list/');
      return res.data;
    },
  });

  const rawTasks = allTasksData?.results || (Array.isArray(allTasksData) ? allTasksData : []);
  const todayStr = new Date().toISOString().split('T')[0];

  const activeTasksCount = rawTasks.filter((t: any) =>
    t.status !== 'completed' && t.status !== 'cancelled'
  ).length;
  
  const tasksDueTodayCount = rawTasks.filter((t: any) => 
    t.due_date === todayStr && t.status !== 'completed' && t.status !== 'cancelled'
  ).length;

  const overdueTasksCount = rawTasks.filter((t: any) => 
    t.due_date && t.due_date < todayStr && t.status !== 'completed' && t.status !== 'cancelled'
  ).length;

  const rawStages = stagesData?.results || (Array.isArray(stagesData) ? stagesData : []);
  const sortedStages = [...rawStages].sort((a: any, b: any) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  const top3Stages = sortedStages.slice(0, 3);

  const dynamicStageData = top3Stages.map((stage: any) => {
    // In a real scenario, this would count projects in this stage.
    // For now, we'll use a random distribution or expected_duration_days to show the bars.
    return {
      id: stage.id,
      name: stage.name && stage.name.length > 10 ? stage.name.substring(0, 10) + '...' : stage.name,
      tasks: stage.expected_duration_days || Math.floor(Math.random() * 5) + 1,
    };
  });
  const chartStageData = dynamicStageData.length > 0 ? dynamicStageData : stageData;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '40px' }}>
      
      {/* 1. Header Section */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, margin: '0 0 4px', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {greeting}, {user?.full_name?.split(' ')[0] || 'Manager'}! 👋
          </h1>
          <p style={{ margin: 0, color: '#64748B', fontSize: '14px' }}>
            Here's the overview of your projects, team and performance.
          </p>
        </div>
        <div style={{ background: 'var(--color-surface)', border: '1px solid #E2E8F0', padding: '8px 16px', borderRadius: '24px', display: 'flex', alignItems: 'center', gap: '8px', color: '#475569', fontSize: '13px', fontWeight: 600 }}>
          <Calendar size={16} />
          {currentDateFormatted}
        </div>
      </div>

      {/* 2. KPI Cards Row — single flex-row parent tile */}
      {/* 2. Top KPI Strip — 6 Separate Card Tiles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '16px', marginBottom: 20 }}>
        {[
          { label: 'Active Tasks',      value: isTasksLoading    ? '...' : activeTasksCount,    icon: <CheckSquare   size={20} />, color: '#3B82F6', bg: '#DBEAFE', trend: 'Open tasks',             trendColor: '#3B82F6', onClick: () => navigate('/tasks') },
          { label: 'Active Projects',   value: isProjectsLoading ? '...' : activeProjectsCount, icon: <FolderKanban size={20} />, color: '#10B981', bg: '#DCFCE7', trend: '↗ 2 vs last week',       trendColor: '#10B981', onClick: () => navigate('/projects') },
          { label: 'Tasks Due Today',   value: isTasksLoading    ? '...' : tasksDueTodayCount,  icon: <CheckCircle2  size={20} />, color: '#0EA5E9', bg: '#E0F2FE', trend: '↗ 5 vs yesterday',       trendColor: '#10B981', onClick: () => navigate('/tasks?filter=today') },
          { label: 'Overdue Tasks',     value: isTasksLoading    ? '...' : overdueTasksCount,   icon: <AlertTriangle size={20} />, color: '#EF4444', bg: '#FEE2E2', trend: '↗ 2 vs yesterday',       trendColor: '#EF4444', onClick: () => navigate('/tasks?filter=overdue') },
          { label: 'Under Review',   value: isReviewsLoading  ? '...' : ((reviewsStatsData?.pending || 0) + (reviewsStatsData?.under_review || 0)), icon: <ClipboardCheck size={20} />, color: '#8B5CF6', bg: '#EDE9FE', trend: 'View all',       trendColor: '#8B5CF6', onClick: () => navigate('/reviews?filter=under_review') },
          { label: 'Team Workload',     value: '82%',                                            icon: <Users          size={20} />, color: '#F59E0B', bg: '#FEF3C7', trend: '● Balanced',             trendColor: '#059669', onClick: () => navigate('/users') },
        ].map((kpi, idx) => (
          <div
            key={idx}
            className="card hover-elevate"
            onClick={kpi.onClick}
            style={{
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              cursor: 'pointer',
              borderRadius: '12px',
              minWidth: 0,
            }}
          >
            {/* Colored Icon Circle */}
            <div style={{
              flexShrink: 0,
              width: 40, height: 40, borderRadius: '10px',
              background: kpi.bg, color: kpi.color,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {kpi.icon}
            </div>

            {/* Text: label / value / trend stacked */}
            <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '1px' }}>
              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {kpi.label}
              </div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', lineHeight: 1.15, whiteSpace: 'nowrap' }}>
                {kpi.value}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 3. Analytics Row (4 cols) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '16px' }}>
        
        {/* Project Health Overview */}
        <div className="card">
          <div className="card-header" style={{ padding: '16px 20px', borderBottom: 'none' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Project Health Overview</span>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#3B82F6', padding: 0 }} onClick={() => navigate('/projects')}>View all projects</button>
          </div>
          <div className="card-body" style={{ padding: '0 20px 20px', display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div style={{ position: 'relative', width: '130px', height: '130px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={displayStatusData} cx="50%" cy="50%" innerRadius={45} outerRadius={65} paddingAngle={2} dataKey="value" stroke="none">
                    {displayStatusData.map((entry: any, index: number) => <Cell key={index} fill={entry.color} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: '24px', fontWeight: 800, color: '#0F172A', lineHeight: 1 }}>{totalChartProjects}</span>
                <span style={{ fontSize: '10px', color: '#64748B', fontWeight: 600, textAlign: 'center', marginTop: 2 }}>Total<br/>Projects</span>
              </div>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {displayStatusData.map((item: any) => (
                <div key={item.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: item.color }} />
                    <span style={{ color: '#475569', fontWeight: 500 }}>{item.name}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontWeight: 700, color: '#0F172A' }}>{item.value}</span>
                    <span style={{ color: '#94A3B8', fontSize: '11px', width: '32px', textAlign: 'right' }}>({item.percentage}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Projects by Stage */}
        <div className="card">
          <div className="card-header" style={{ padding: '16px 20px', borderBottom: 'none' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Projects by Stage</span>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#3B82F6', padding: 0 }} onClick={() => navigate('/configuration/stages')}>View stages</button>
          </div>
          <div className="card-body" style={{ padding: '0 20px 20px', height: '160px' }}>
            {isStagesLoading ? (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ color: '#94A3B8', fontSize: '14px' }}>Loading stages...</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartStageData} margin={{ top: 10, right: 0, bottom: 0, left: -20 }} barSize={24}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B', fontWeight: 500 }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                  <Bar dataKey="tasks" fill="#10B981" radius={[4, 4, 0, 0]} onClick={(data: any) => navigate(data && data.id ? `/configuration/stages/${data.id}` : '/configuration/stages')} style={{ cursor: 'pointer' }}>
                    {chartStageData.map((entry: any, index: number) => (
                      <Cell key={index} fill={entry.tasks > 4 ? '#10B981' : '#34D399'} style={{ cursor: 'pointer' }} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Team Workload */}
        <div className="card">
          <div className="card-header" style={{ padding: '16px 20px', borderBottom: 'none' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Team Workload</span>
            <button onClick={() => navigate('/team-workload')} className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#3B82F6', padding: 0 }}>View all</button>
          </div>
          <div className="card-body" style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {teamWorkloadMock.map((member, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <img src={member.avatar} style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', backgroundColor: '#E2E8F0' }} alt={member.name} />
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#0F172A', width: '60px' }}>{member.name}</span>
                <div style={{ flex: 1, height: '6px', background: '#F1F5F9', borderRadius: '3px', position: 'relative' }}>
                  <div style={{ 
                    position: 'absolute', left: 0, top: 0, height: '100%', borderRadius: '3px', width: `${member.completion}%`,
                    background: member.completion > 80 ? '#EF4444' : member.completion > 60 ? '#F59E0B' : '#10B981'
                  }} />
                </div>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', width: '30px', textAlign: 'right' }}>{member.completion}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* AI Assistant */}
        <div className="card" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>AI Assistant</span>
              <span style={{ background: '#D1FAE5', color: '#059669', fontSize: '10px', fontWeight: 700, padding: '2px 6px', borderRadius: '4px' }}>BETA</span>
            </div>
            <BrainCircuit size={20} color="#10B981" />
          </div>
          <div style={{ padding: '0 20px 20px' }}>
            <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '16px', lineHeight: 1.4 }}>Business decisions this dashboard supports</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              {[
                'Which project is delayed?',
                'Which employee is overloaded?',
                'Which workflow causes delays?',
                'Where should resources be reassigned?'
              ].map((q, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', color: '#0F172A', fontWeight: 500 }}>
                  <div style={{ width: 16, height: 16, borderRadius: '50%', background: '#0F172A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: '10px', marginTop: 1 }}>?</div>
                  {q}
                </div>
              ))}
            </div>
            <button
              id="ask-ai-anything-btn"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('coco:trigger-entry'));
              }}
              className="hover-elevate"
              style={{ 
                width: '100%', background: '#079b70', color: '#fff', border: 'none', borderRadius: '8px', 
                padding: '10px', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer'
              }}
            >
              <Sparkles size={16} /> Ask AI Anything
            </button>
          </div>
        </div>

      </div>

      {/* 4. Details Row (3 cols: 45% 35% 20%) */}
      <div style={{ display: 'grid', gridTemplateColumns: '12fr 9fr 5fr', gap: '16px' }}>
        
        {/* Projects at a Glance */}
        <div className="card">
          <div className="card-header" style={{ padding: '16px 20px', borderBottom: '1px solid #F1F5F9' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Projects at a Glance</span>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#3B82F6', padding: 0 }} onClick={() => navigate('/projects')}>View all projects</button>
          </div>
          <div className="card-body" style={{ padding: '0' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ fontSize: '11px', color: '#64748B', borderBottom: '1px solid #F1F5F9' }}>
                  <th style={{ padding: '12px 20px', fontWeight: 600 }}>Project</th>
                  <th style={{ padding: '12px 10px', fontWeight: 600 }}>Client</th>
                  <th style={{ padding: '12px 10px', fontWeight: 600 }}>Progress</th>
                  <th style={{ padding: '12px 10px', fontWeight: 600 }}>Health</th>
                  <th style={{ padding: '12px 10px', fontWeight: 600 }}>Due Date</th>
                  <th style={{ padding: '12px 20px', fontWeight: 600 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {projectsAtGlance.map((p, i) => (
                  <tr key={i} style={{ borderBottom: i < projectsAtGlance.length - 1 ? '1px solid #F8FAFC' : 'none', cursor: 'pointer' }}>
                    <td style={{ padding: '12px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <img src={p.img} alt="thumb" style={{ width: 40, height: 32, borderRadius: 6, objectFit: 'cover' }} />
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>{p.project}</div>
                          <div style={{ fontSize: '11px', color: '#64748B' }}>{p.type}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 10px', fontSize: '12px', color: '#475569' }}>{p.client}</td>
                    <td style={{ padding: '12px 10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#0F172A', width: '28px' }}>{p.progress}%</span>
                        <div style={{ flex: 1, minWidth: '40px', maxWidth: '60px', height: '4px', background: '#F1F5F9', borderRadius: '2px' }}>
                          <div style={{ height: '100%', background: p.health === 'On Track' ? '#10B981' : p.health === 'At Risk' ? '#F59E0B' : '#EF4444', width: `${p.progress}%`, borderRadius: '2px' }} />
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 10px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: p.health === 'On Track' ? '#10B981' : p.health === 'At Risk' ? '#F59E0B' : '#EF4444' }}>{p.health}</span>
                    </td>
                    <td style={{ padding: '12px 10px', fontSize: '12px', color: '#475569' }}>{p.due}</td>
                    <td style={{ padding: '12px 20px' }}>
                      <span style={{ background: '#EEF2FF', color: '#4F46E5', fontSize: '11px', fontWeight: 600, padding: '4px 8px', borderRadius: '4px' }}>{p.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tasks Due This Week */}
        <div className="card">
          <div className="card-header" style={{ padding: '16px 20px', borderBottom: '1px solid #F1F5F9' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Tasks Due This Week</span>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#3B82F6', padding: 0 }} onClick={() => navigate('/tasks')}>View all tasks</button>
          </div>
          <div className="card-body" style={{ padding: '0' }}>
            {tasksDueThisWeek.map((t, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '12px 20px', borderBottom: i < tasksDueThisWeek.length - 1 ? '1px solid #F8FAFC' : 'none' }}>
                <div style={{ color: '#94A3B8', marginRight: '16px' }}><FileText size={18} /></div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A', marginBottom: '2px' }}>{t.title}</div>
                  <div style={{ fontSize: '11px', color: '#64748B' }}>{t.project}</div>
                </div>
                <div style={{ width: '60px', display: 'flex', justifyContent: 'center' }}>
                  <span style={{ 
                    fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '12px',
                    color: t.priority === 'High' ? '#EF4444' : t.priority === 'Medium' ? '#F59E0B' : '#10B981',
                    background: t.priority === 'High' ? '#FEE2E2' : t.priority === 'Medium' ? '#FEF3C7' : '#D1FAE5'
                  }}>{t.priority}</span>
                </div>
                <div style={{ fontSize: '12px', color: '#475569', width: '60px', textAlign: 'right' }}>{t.due}</div>
              </div>
            ))}
            <div style={{ padding: '12px 20px', textAlign: 'center', borderTop: '1px solid #F1F5F9' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#10B981', cursor: 'pointer' }}>+ 18 more tasks</span>
            </div>
          </div>
        </div>

        {/* Alerts & Attention */}
        <div className="card">
          <div className="card-header" style={{ padding: '16px 20px', borderBottom: '1px solid #F1F5F9' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Alerts & Attention</span>
          </div>
          <div className="card-body" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[
              { icon: <AlertTriangle size={16} />, color: '#EF4444', bg: '#FEE2E2', title: '7 Overdue Tasks', sub: 'Action required' },
              { icon: <AlertTriangle size={16} />, color: '#F59E0B', bg: '#FEF3C7', title: '3 Projects At Risk', sub: 'Need attention' },
              { icon: <ClipboardCheck size={16} />, color: '#8B5CF6', bg: '#EDE9FE', title: '11 Under Review', sub: 'Awaiting your approval', onClick: () => navigate('/reviews?filter=under_review') },
              { icon: <AlertTriangle size={16} />, color: '#EF4444', bg: '#FEE2E2', title: '4 Follow Ups Overdue', sub: 'Need your action', onClick: () => navigate('/follow-ups?filter=overdue') },
            ].map((alert, i) => (
              <div key={i} onClick={(alert as any).onClick} style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#F8FAFC', padding: '12px', borderRadius: '12px', cursor: 'pointer', border: '1px solid transparent' }} onMouseEnter={e => e.currentTarget.style.borderColor = '#E2E8F0'} onMouseLeave={e => e.currentTarget.style.borderColor = 'transparent'}>
                <div style={{ width: 32, height: 32, borderRadius: '8px', background: alert.bg, color: alert.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {alert.icon}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>{alert.title}</div>
                  <div style={{ fontSize: '11px', color: '#64748B' }}>{alert.sub}</div>
                </div>
                <ChevronRight size={16} color="#94A3B8" />
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* 5. Bottom Row (3 cols: 45% 35% 20%) */}
      <div style={{ display: 'grid', gridTemplateColumns: '12fr 10fr 8fr', gap: '16px' }}>
        
        {/* Team Performance */}
        <div className="card">
          <div className="card-header" style={{ padding: '16px 20px' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Team Performance</span>
          </div>
          <div className="card-body" style={{ padding: '12px 20px 20px', display: 'flex', justifyContent: 'space-between' }}>
            {[
              { label: 'Tasks Completed', value: '132', icon: <CheckCircle2 size={24} />, color: '#10B981', trend: '12% vs last week', up: true, onClick: () => navigate('/tasks?filter=completed') },
              { label: 'On-Time Completion', value: '86%', icon: <CheckSquare size={24} />, color: '#10B981', trend: '8% vs last week', up: true, onClick: () => navigate('/tasks?filter=on_time') },
              { label: 'Avg. Task Duration', value: '2.4 days', icon: <Clock size={24} />, color: '#F59E0B', trend: '0.6 days vs last week', up: false, onClick: () => navigate('/tasks') },
              { label: 'Reviews Completed', value: '24', icon: <ClipboardCheck size={24} />, color: '#EF4444', trend: '15% vs last week', up: true, onClick: () => navigate('/reviews?filter=approved') },
            ].map((stat, i) => (
              <div key={i} onClick={stat.onClick} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', cursor: 'pointer' }}>
                <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#F8FAFC', color: stat.color, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px' }}>
                  {stat.icon}
                </div>
                <div style={{ fontSize: '11px', fontWeight: 600, color: '#64748B', marginBottom: '4px' }}>{stat.label}</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', marginBottom: '8px' }}>{stat.value}</div>
                <div style={{ fontSize: '10px', fontWeight: 600, color: stat.up ? '#10B981' : '#64748B', display: 'flex', alignItems: 'center', gap: '2px' }}>
                  {stat.up ? <TrendingUp size={10} /> : <TrendingUp size={10} style={{ transform: 'rotate(180deg)' }} />}
                  {stat.trend}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Deadlines */}
        <div className="card">
          <div className="card-header" style={{ padding: '16px 20px' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Upcoming Deadlines</span>
            <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: '#10B981', padding: 0 }}>View calendar</button>
          </div>
          <div className="card-body" style={{ padding: '12px 20px 20px', display: 'flex', gap: '12px' }}>
            {upcomingDeadlines.map((dl, i) => (
              <div key={i} style={{ flex: 1, background: '#F8FAFC', borderRadius: '12px', padding: '16px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: i === 0 ? '#EF4444' : '#475569', letterSpacing: '1px' }}>{dl.month}</div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#0F172A', lineHeight: 1, margin: '8px 0' }}>{dl.day}</div>
                <div style={{ fontSize: '11px', fontWeight: 600, color: '#0F172A', marginBottom: '4px', lineHeight: 1.3 }}>{dl.title}</div>
                <div style={{ fontSize: '10px', color: '#64748B', marginBottom: '12px' }}>{dl.project}</div>
                <div style={{ fontSize: '10px', fontWeight: 700, color: i === 0 ? '#EF4444' : '#10B981' }}>{dl.left}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card">
          <div className="card-header" style={{ padding: '16px 20px' }}>
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Recent Activity</span>
          </div>
          <div className="card-body" style={{ padding: '12px 20px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {recentActivityMock.map((log, i) => (
              <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <img src={log.avatar} alt="avatar" style={{ width: 24, height: 24, borderRadius: '50%', objectFit: 'cover' }} />
                <div style={{ flex: 1, lineHeight: 1.4 }}>
                  <div style={{ fontSize: '12px', color: '#475569' }}>
                    <span style={{ fontWeight: 700, color: '#0F172A' }}>{log.user}</span> {log.action} <span style={{ fontWeight: 600, color: '#0F172A' }}>{log.target}</span>
                  </div>
                </div>
                <div style={{ fontSize: '10px', color: '#94A3B8', flexShrink: 0, marginTop: '2px' }}>{log.time}</div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
};
