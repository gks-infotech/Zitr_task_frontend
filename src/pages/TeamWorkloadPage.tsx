import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { 
  Users, Clock, Search, Calendar, Filter, CheckCircle2, 
  AlertTriangle, TrendingUp, X, ChevronRight, Briefcase, BarChart2
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useUserTableColumns } from '../hooks/useUserTableColumns';
import { useResizableTableColumns, ResizableTh } from '../hooks/useResizableTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../lib/tableColumns';

interface TeamWorkload {
  user_id: string;
  user_name: string;
  role: string;
  initials: string;
  hours_this_week: number;
  hours_prev_week: number;
  hours_this_month: number;
  hours_prev_month: number;
  hours_all_time: number;
  selected_period_hours: number;
  task_time: number;
  revision_time: number;
  followup_time: number;
  subtask_time: number;
  active_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  capacity_pct: number;
}

interface TeamWorkloadResponse {
  team_workload: TeamWorkload[];
  period: string;
  date_range: {
    start_week: string;
    end_week: string;
    start_prev_week: string;
    end_prev_week: string;
    start_month: string;
    end_month: string;
    start_prev_month: string;
    end_prev_month: string;
  };
}

const TeamWorkloadPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.team_workload, []);
  const { visibleColumns } = useUserTableColumns('team_workload', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'team_workload',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [period, setPeriod] = useState<string>('this_month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedUser, setSelectedUser] = useState<TeamWorkload | null>(null);

  const { data, isLoading, isError } = useQuery<TeamWorkloadResponse>({
    queryKey: ['team-workload-page', period, startDate, endDate],
    queryFn: async () => {
      let url = `/time-logs/v1/time-log-team-workload/?period=${period}`;
      if (period === 'custom' && startDate && endDate) {
        url += `&start_date=${startDate}&end_date=${endDate}`;
      }
      const response = await api.get(url);
      return response.data;
    },
  });

  const workload = data?.team_workload || [];

  const rolesList = Array.from(new Set(workload.map(w => w.role))).filter(Boolean);

  const filteredWorkload = workload.filter(item => {
    const matchesSearch = 
      item.user_name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      item.role.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'all' || item.role.toLowerCase() === roleFilter.toLowerCase();
    return matchesSearch && matchesRole;
  });

  // Calculate high level KPIs
  const totalLoggedHours = filteredWorkload.reduce((sum, item) => sum + (item.selected_period_hours || 0), 0);
  const activeMembersCount = filteredWorkload.filter(item => (item.selected_period_hours || 0) > 0).length;
  const avgCapacity = filteredWorkload.length > 0 
    ? Math.round(filteredWorkload.reduce((sum, item) => sum + (item.capacity_pct || 0), 0) / filteredWorkload.length) 
    : 0;
  const totalOverdueTasks = filteredWorkload.reduce((sum, item) => sum + (item.overdue_tasks || 0), 0);

  const getPeriodLabel = () => {
    switch (period) {
      case 'this_week': return 'This Week';
      case 'previous_week': return 'Previous Week';
      case 'this_month': return 'This Month';
      case 'previous_month': return 'Previous Month';
      case 'all_time': return 'All Time';
      case 'custom': return startDate && endDate ? `${startDate} to ${endDate}` : 'Custom Range';
      default: return 'This Month';
    }
  };

  return (
    <div style={{ minWidth: 0, overflowX: 'hidden', width: '100%', paddingBottom: 40 }}>
      {/* Page Header */}
      <div className="page-header" style={{ marginBottom: 24 }}>
        <h1 className="page-title">Team Workload</h1>
        <p className="page-subtitle">Overview of team capacity, task allocation, and logged hours across time periods.</p>
      </div>

      {/* KPI Cards */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
        gap: 16, 
        marginBottom: 24 
      }}>
        <div className="card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#E6F6F3', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Clock size={24} />
          </div>
          <div>
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>Total Hours ({getPeriodLabel()})</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{totalLoggedHours.toFixed(1)} hrs</div>
          </div>
        </div>

        <div className="card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#eff6ff', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Users size={24} />
          </div>
          <div>
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>Active Loggers</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{activeMembersCount} / {filteredWorkload.length}</div>
          </div>
        </div>

        <div className="card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#f0fdf4', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <TrendingUp size={24} />
          </div>
          <div>
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>Avg Team Capacity</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{avgCapacity}%</div>
          </div>
        </div>

        <div className="card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#fef2f2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <AlertTriangle size={24} />
          </div>
          <div>
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>Team Overdue Tasks</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: totalOverdueTasks > 0 ? '#ef4444' : '#0f172a' }}>{totalOverdueTasks}</div>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="card" style={{ padding: '20px' }}>
        {/* Controls Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 20 }}>
          {/* Top Row Controls: Period Tabs & Search */}
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            {/* Period Quick Tabs */}
            <div style={{ display: 'flex', alignItems: 'center', background: '#f8fafc', padding: 4, borderRadius: 10, border: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
              <button 
                onClick={() => setPeriod('this_week')}
                style={{ 
                  padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                  background: period === 'this_week' ? '#059669' : 'transparent',
                  color: period === 'this_week' ? '#ffffff' : '#64748b'
                }}
              >
                This Week
              </button>
              <button 
                onClick={() => setPeriod('previous_week')}
                style={{ 
                  padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                  background: period === 'previous_week' ? '#059669' : 'transparent',
                  color: period === 'previous_week' ? '#ffffff' : '#64748b'
                }}
              >
                Previous Week
              </button>
              <button 
                onClick={() => setPeriod('this_month')}
                style={{ 
                  padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                  background: period === 'this_month' ? '#059669' : 'transparent',
                  color: period === 'this_month' ? '#ffffff' : '#64748b'
                }}
              >
                This Month
              </button>
              <button 
                onClick={() => setPeriod('previous_month')}
                style={{ 
                  padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                  background: period === 'previous_month' ? '#059669' : 'transparent',
                  color: period === 'previous_month' ? '#ffffff' : '#64748b'
                }}
              >
                Previous Month
              </button>
              <button 
                onClick={() => setPeriod('all_time')}
                style={{ 
                  padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                  background: period === 'all_time' ? '#059669' : 'transparent',
                  color: period === 'all_time' ? '#ffffff' : '#64748b'
                }}
              >
                All Time
              </button>
              <button 
                onClick={() => setPeriod('custom')}
                style={{ 
                  padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                  background: period === 'custom' ? '#059669' : 'transparent',
                  color: period === 'custom' ? '#ffffff' : '#64748b'
                }}
              >
                Custom
              </button>
            </div>

            {/* Search & Role Filter */}
            <div className="list-toolbar" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="search-bar" style={{ width: 240, position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input 
                  type="text" 
                  placeholder="Search by name or role..." 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px 8px 36px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13, outline: 'none' }}
                />
              </div>

              <select 
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13, background: '#fff', color: '#475569', outline: 'none' }}
              >
                <option value="all">All Roles</option>
                {rolesList.map(r => (
                  <option key={r} value={r} style={{ textTransform: 'capitalize' }}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Custom Date Inputs if Custom period is selected */}
          {period === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#f1f5f9', padding: '12px 16px', borderRadius: 8 }}>
              <Calendar size={18} style={{ color: '#059669' }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>Select Custom Range:</span>
              <input 
                type="date" 
                value={startDate} 
                onChange={e => setStartDate(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <span style={{ fontSize: 13, color: '#64748b' }}>to</span>
              <input 
                type="date" 
                value={endDate} 
                onChange={e => setEndDate(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
            </div>
          )}
        </div>

        {/* Workload Table */}
        {isLoading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>Loading team workload data...</div>
        ) : isError ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#ef4444' }}>Failed to load team workload.</div>
        ) : filteredWorkload.length === 0 ? (
          <div className="empty-state" style={{ padding: 60 }}>
            <h3 className="empty-state-title">No team members found</h3>
            <p className="empty-state-desc">There are no active users matching your search filters to display workload for.</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table
              className="tile-table"
              style={{
                marginBottom: 0,
                tableLayout: 'fixed',
                width: 'max-content',
                minWidth: `max(100%, ${totalMinWidth}px)`,
              }}
            >
              <thead>
                <tr>
                  {columns.map((col) => {
                    if (col.id === 'hours') {
                      return (
                        <ResizableTh
                          key={col.id}
                          colKey={col.id}
                          width={colStyle(col.id).width as number}
                          onResizeStart={startResize}
                          style={{ background: '#047857' }}
                        >
                          {col.label.toUpperCase().includes('HOURS')
                            ? `HOURS (${getPeriodLabel().toUpperCase()})`
                            : col.label.toUpperCase()}
                        </ResizableTh>
                      );
                    }
                    if (col.id === 'actions') {
                      return (
                        <ResizableTh
                          key={col.id}
                          colKey={col.id}
                          width={colStyle(col.id).width as number}
                          onResizeStart={startResize}
                          style={{ textAlign: 'center' }}
                        >
                          {col.label.toUpperCase()}
                        </ResizableTh>
                      );
                    }
                    return (
                      <ResizableTh
                        key={col.id}
                        colKey={col.id}
                        width={colStyle(col.id).width as number}
                        onResizeStart={startResize}
                      >
                        {col.label.toUpperCase()}
                      </ResizableTh>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {filteredWorkload.map((item) => (
                  <tr 
                    key={item.user_id} 
                    className="hover-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedUser(item)}
                  >
                    {columns.map((col) => {
                      switch (col.id) {
                        case 'employee_name':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <div className="avatar avatar-md" style={{ background: '#e2e8f0', color: '#334155', fontWeight: 600, fontSize: 14 }}>
                                  {item.initials}
                                </div>
                                <div>
                                  <div style={{ fontWeight: 600, color: '#0f172a' }}>{item.user_name}</div>
                                </div>
                              </div>
                            </td>
                          );
                        case 'role':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', textTransform: 'capitalize', color: '#475569', fontSize: 13, fontWeight: 500, overflow: 'hidden' }}>
                              <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                                {item.role}
                              </span>
                            </td>
                          );
                        case 'tasks':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                                <span style={{ background: '#eff6ff', color: '#2563eb', padding: '2px 8px', borderRadius: 12, fontWeight: 600 }} title="Active Tasks">
                                  {item.active_tasks || 0} act
                                </span>
                                <span style={{ background: '#f0fdf4', color: '#16a34a', padding: '2px 8px', borderRadius: 12, fontWeight: 600 }} title="Completed Tasks">
                                  {item.completed_tasks || 0} cmp
                                </span>
                                {(item.overdue_tasks || 0) > 0 && (
                                  <span style={{ background: '#fef2f2', color: '#dc2626', padding: '2px 8px', borderRadius: 12, fontWeight: 600 }} title="Overdue Tasks">
                                    {item.overdue_tasks} ovd
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        case 'capacity':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600 }}>
                                  <span>{item.capacity_pct || 0}%</span>
                                </div>
                                <div style={{ height: 6, width: '100%', background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                  <div
                                    style={{
                                      height: '100%',
                                      width: `${Math.min(item.capacity_pct || 0, 100)}%`,
                                      background: (item.capacity_pct || 0) >= 80 ? '#10b981' : (item.capacity_pct || 0) >= 40 ? '#3b82f6' : '#f59e0b',
                                      borderRadius: 3
                                    }}
                                  />
                                </div>
                              </div>
                            </td>
                          );
                        case 'hours':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#059669', fontSize: 15 }}>
                                <Clock size={16} />
                                {Number(item.selected_period_hours || 0).toFixed(1)} hrs
                              </div>
                            </td>
                          );
                        case 'this_week':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#475569', fontSize: 13 }}>
                                {Number(item.hours_this_week || 0).toFixed(1)} hrs
                              </div>
                            </td>
                          );
                        case 'this_month':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#3b82f6', fontSize: 13 }}>
                                {Number(item.hours_this_month || 0).toFixed(1)} hrs
                              </div>
                            </td>
                          );
                        case 'prev_month':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#8b5cf6', fontSize: 13 }}>
                                {Number(item.hours_prev_month || 0).toFixed(1)} hrs
                              </div>
                            </td>
                          );
                        case 'actions':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', textAlign: 'center', overflow: 'hidden' }}>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedUser(item);
                                }}
                                className="btn btn-ghost btn-sm"
                                style={{ color: '#059669', fontWeight: 600 }}
                              >
                                Details
                              </button>
                            </td>
                          );
                        default: {
                          const raw = (item as any)[col.id];
                          const display = raw == null || raw === '' ? '—' : String(raw);
                          return <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>{display}</td>;
                        }
                      }
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Employee Detail Modal */}
      {selectedUser && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20
        }}>
          <div className="card" style={{ width: '100%', maxWidth: 540, borderRadius: 16, overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            {/* Modal Header */}
            <div style={{ background: '#059669', padding: '20px 24px', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 44, height: 44, borderRadius: 22, background: 'rgba(255,255,255,0.2)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 16 }}>
                  {selectedUser.initials}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#fff' }}>{selectedUser.user_name}</h3>
                  <div style={{ fontSize: 13, opacity: 0.9, textTransform: 'capitalize' }}>{selectedUser.role}</div>
                </div>
              </div>
              <button onClick={() => setSelectedUser(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            {/* Modal Content */}
            <div style={{ padding: 24 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a', marginBottom: 12 }}>
                Time Utilization Breakdown ({getPeriodLabel()})
              </div>

              {/* Total Hours Badge */}
              <div style={{ background: '#f8fafc', padding: 16, borderRadius: 12, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Total Logged Hours</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#059669' }}>{selectedUser.selected_period_hours.toFixed(1)} hrs</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Capacity Utilized</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>{selectedUser.capacity_pct}%</div>
                </div>
              </div>

              {/* Category Breakdown Progress Bars */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4, color: '#334155', fontWeight: 500 }}>
                    <span>Task Time</span>
                    <span style={{ fontWeight: 600 }}>{selectedUser.task_time.toFixed(1)} hrs</span>
                  </div>
                  <div style={{ height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${selectedUser.selected_period_hours > 0 ? (selectedUser.task_time / selectedUser.selected_period_hours) * 100 : 0}%`, background: '#059669', borderRadius: 4 }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4, color: '#334155', fontWeight: 500 }}>
                    <span>Revision Time</span>
                    <span style={{ fontWeight: 600 }}>{selectedUser.revision_time.toFixed(1)} hrs</span>
                  </div>
                  <div style={{ height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${selectedUser.selected_period_hours > 0 ? (selectedUser.revision_time / selectedUser.selected_period_hours) * 100 : 0}%`, background: '#f59e0b', borderRadius: 4 }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4, color: '#334155', fontWeight: 500 }}>
                    <span>Follow-up Time</span>
                    <span style={{ fontWeight: 600 }}>{selectedUser.followup_time.toFixed(1)} hrs</span>
                  </div>
                  <div style={{ height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${selectedUser.selected_period_hours > 0 ? (selectedUser.followup_time / selectedUser.selected_period_hours) * 100 : 0}%`, background: '#3b82f6', borderRadius: 4 }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4, color: '#334155', fontWeight: 500 }}>
                    <span>Subtask Time</span>
                    <span style={{ fontWeight: 600 }}>{selectedUser.subtask_time.toFixed(1)} hrs</span>
                  </div>
                  <div style={{ height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${selectedUser.selected_period_hours > 0 ? (selectedUser.subtask_time / selectedUser.selected_period_hours) * 100 : 0}%`, background: '#8b5cf6', borderRadius: 4 }} />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button 
                  onClick={() => setSelectedUser(null)}
                  className="btn btn-secondary"
                >
                  Close
                </button>
                <button 
                  onClick={() => navigate(`/time-logs?user=${selectedUser.user_id}&from=team-workload`)}
                  className="btn btn-primary"
                  style={{ background: '#059669', borderColor: '#059669' }}
                >
                  View Full Time Logs
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeamWorkloadPage;
