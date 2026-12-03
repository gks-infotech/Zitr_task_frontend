import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { hasCode } from '../lib/permissions';
import { 
  Users, Mail, Shield, Plus, X, KeyRound, Search, Filter, 
  CheckCircle2, UserX, ShieldCheck, UserPlus, Phone, Briefcase, 
  Building2, Edit3, Power, ExternalLink, Info, Check, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { usePersistentState } from '../hooks/usePersistentState';
import { ActiveFiltersBar } from '../components/filters/filterHelpers';
import { useUserTableColumns } from '../hooks/useUserTableColumns';
import { useResizableTableColumns, ResizableTh } from '../hooks/useResizableTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../lib/tableColumns';
import CreateEmployeeModal from '../components/CreateEmployeeModal';
import {
  normalizeListResponse,
  isSoftListFailure,
  emptyListPage,
  clearStaleBranchSelection,
} from '../lib/listQuery';

interface UserItem {
  id: string;
  user_code?: string;
  full_name: string;
  email: string;
  role: string;
  role_name?: string;
  department?: string;
  department_name?: string;
  designation?: string;
  designation_name?: string;
  team?: string;
  team_name?: string;
  phone?: string;
  is_active: boolean;
  initials: string;
  is_admin: boolean;
  created_at?: string;
  last_login_at?: string;
}

export const TempUsersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, permissions, activeBranchId } = useAuth();
  
  const canManageUserPermissions = hasCode(
    permissions,
    'zitrflow.user_permissions.view',
    'zitrflow.user_permissions.update',
    'zitrflow.config',
  );
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.users, []);
  const { visibleColumns } = useUserTableColumns('users', defaultColumns);
  const columns = useMemo(
    () => visibleColumns.filter((col) => col.id !== 'permissions' || canManageUserPermissions),
    [visibleColumns, canManageUserPermissions],
  );
  const columnIds = React.useMemo(() => columns.map((c) => c.id), [columns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'users',
    userId: user?.id,
    columnIds,
  });

  const [searchQuery, setSearchQuery] = usePersistentState('users:search', '');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [roleFilter, setRoleFilter] = usePersistentState('users:role', 'all');
  const [statusFilter, setStatusFilter] = usePersistentState('users:accountStatus', 'active');
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedSearch(searchQuery.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const isAdmin = user?.role === 'admin';

  // Modals
  const [isCreateEmployeeOpen, setIsCreateEmployeeOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);
  const [detailUser, setDetailUser] = useState<UserItem | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editFormData, setEditFormData] = useState({
    full_name: '',
    role: 'employee',
    phone: '',
    is_active: true,
  });

  const { data: summary } = useQuery({
    queryKey: ['users-summary', activeBranchId ?? 'all'],
    queryFn: async () => (await api.get('/users/summary/')).data as {
      total: number;
      active: number;
      inactive: number;
      admins_managers: number;
    },
  });

  const {
    data: usersPages,
    isLoading,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    // Include activeBranchId so multi-branch servers refetch after unit switch / create.
    queryKey: ['users', activeBranchId ?? 'all', appliedSearch, roleFilter, statusFilter],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const params: Record<string, string> = { page: String(pageParam) };
      if (appliedSearch) params.search = appliedSearch;
      if (roleFilter !== 'all') params.role = roleFilter;
      if (statusFilter === 'active') params.is_active = 'true';
      if (statusFilter === 'inactive') params.is_active = 'false';
      try {
        const res = await api.get('/users/', { params });
        return normalizeListResponse<UserItem>(res.data);
      } catch (err) {
        if (isSoftListFailure(err)) {
          clearStaleBranchSelection(err);
          return emptyListPage<UserItem>();
        }
        throw err;
      }
    },
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage?.next) return undefined;
      const loaded = allPages.reduce((count, page) => count + (page.results?.length || 0), 0);
      if (typeof lastPage.count === 'number' && loaded >= lastPage.count) return undefined;
      try {
        const page = new URL(lastPage.next, window.location.origin).searchParams.get('page');
        if (page) return Number(page);
      } catch {
        /* next link had no readable page number */
      }
      return allPages.length + 1;
    },
  });

  const users: UserItem[] = (usersPages?.pages || []).flatMap((page) => page.results || []);
  const matchCount = usersPages?.pages?.[0]?.count ?? users.length;

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    }, { rootMargin: '240px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, users.length]);

  const totalUsers = summary?.total ?? matchCount;
  const activeUsers = summary?.active ?? 0;
  const adminManagerUsers = summary?.admins_managers ?? 0;
  const inactiveUsers = summary?.inactive ?? 0;

  // Edit Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setIsSubmitting(true);
    try {
      await api.patch(`/users/${selectedUser.id}/`, editFormData);
      toast.success('User updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['users-summary'] });
      setIsEditModalOpen(false);
      setSelectedUser(null);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update user');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle Activate / Deactivate
  const handleToggleStatus = async (user: UserItem) => {
    const action = user.is_active ? 'deactivate' : 'activate';
    try {
      await api.post(`/users/${user.id}/${action}/`);
      toast.success(`User ${action}d successfully`);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['users-summary'] });
      if (detailUser?.id === user.id) {
        setDetailUser({ ...detailUser, is_active: !user.is_active });
      }
    } catch (error: any) {
      toast.error(error.response?.data?.detail || `Failed to ${action} user`);
    }
  };

  // Open Edit Modal
  const openEditModal = (user: UserItem) => {
    setSelectedUser(user);
    setEditFormData({
      full_name: user.full_name || '',
      role: user.role || 'employee',
      phone: user.phone || '',
      is_active: user.is_active,
    });
    setIsEditModalOpen(true);
  };

  return (
    <div style={{ minWidth: 0, overflowX: 'hidden', width: '100%', paddingBottom: 40 }}>
      {/* Page Header */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title">Users &amp; Permissions</h1>
          <p className="page-subtitle">
            Manage company users, designations, departments, status, and per-module permission overrides.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsCreateEmployeeOpen(true)}
            style={{
              background: '#04A983',
              borderColor: '#04A983',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              whiteSpace: 'nowrap',
            }}
          >
            <UserPlus size={16} />
            Create Employee
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
        gap: 16, 
        marginBottom: 24 
      }}>
        <div className="card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#E6F6F3', color: '#04A983', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Users size={24} />
          </div>
          <div>
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>Total Users</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{totalUsers}</div>
          </div>
        </div>

        <div className="card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#f0fdf4', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>Active Users</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{activeUsers}</div>
          </div>
        </div>

        <div className="card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ShieldCheck size={24} />
          </div>
          <div>
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>Admins & Managers</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{adminManagerUsers}</div>
          </div>
        </div>

        <div className="card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: '#fef2f2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <UserX size={24} />
          </div>
          <div>
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>Inactive Accounts</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: inactiveUsers > 0 ? '#ef4444' : '#0f172a' }}>{inactiveUsers}</div>
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="card" style={{ padding: '20px' }}>
        {/* Controls Bar */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className="search-bar" style={{ width: 280, position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input 
                type="text" 
                placeholder="Search by name, email or role..." 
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
              <option value="admin">Admin</option>
              <option value="ceo">CEO</option>
              <option value="manager">Manager</option>
              <option value="coordinator">Coordinator</option>
              <option value="employee">Employee</option>
              <option value="reviewer">Reviewer</option>
            </select>

            <select 
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13, background: '#fff', color: '#475569', outline: 'none' }}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="all">All Status</option>
            </select>
          </div>

          <div style={{ fontSize: 13, color: '#64748b' }}>
            Showing <strong>{users.length}</strong> of {matchCount} users
          </div>
        </div>
        <ActiveFiltersBar
          active={!!searchQuery || roleFilter !== 'all' || statusFilter !== 'active'}
          resultCount={isLoading ? null : matchCount}
          onClear={() => { setSearchQuery(''); setRoleFilter('all'); setStatusFilter('active'); }}
        />

        {/* Users Table */}
        {isLoading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>Loading users...</div>
        ) : isError && users.length === 0 ? (
          <div className="empty-state" style={{ padding: 60 }}>
            <h3 className="empty-state-title">No User Found</h3>
            <p className="empty-state-desc">Unable to load users. Check your connection and try again.</p>
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 12 }}
              onClick={() => queryClient.refetchQueries({ queryKey: ['users'] })}
            >
              Retry
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="empty-state" style={{ padding: 60 }}>
            <h3 className="empty-state-title">No User Found</h3>
            <p className="empty-state-desc">
              {appliedSearch || roleFilter !== 'all' || statusFilter !== 'active'
                ? 'No users match the current filters.'
                : 'There are no users yet.'}
            </p>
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
                  {columns.map((col) => (
                    <ResizableTh
                      key={col.id}
                      colKey={col.id}
                      width={colStyle(col.id).width as number}
                      onResizeStart={startResize}
                      style={{
                        background: '#04A983',
                        ...(col.id === 'permissions' ? { textAlign: 'center' as const } : {}),
                      }}
                    >
                      {col.label.toUpperCase()}
                    </ResizableTh>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr 
                    key={u.id}
                    className="hover-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setDetailUser(u)}
                  >
                    {columns.map((col) => {
                      switch (col.id) {
                        case 'full_name':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <div className="avatar avatar-md" style={{ background: '#e2e8f0', color: '#0f172a', fontWeight: 600, fontSize: 14 }}>
                                  {u.initials}
                                </div>
                                <div>
                                  <div style={{ fontWeight: 600, color: '#0f172a' }}>{u.full_name}</div>
                                  {u.phone && <div style={{ fontSize: 12, color: '#64748b' }}>{u.phone}</div>}
                                </div>
                              </div>
                            </td>
                          );
                        case 'email':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#334155', fontSize: 13 }}>
                                <Mail size={15} style={{ color: '#64748b' }} />
                                {u.email}
                              </div>
                            </td>
                          );
                        case 'role':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <span className={`badge ${u.role === 'admin' ? 'badge-primary' : u.role === 'manager' ? 'badge-info' : 'badge-neutral'}`} style={{ textTransform: 'capitalize' }}>
                                {(u.role_name || u.role || '').replace('_', ' ')}
                              </span>
                            </td>
                          );
                        case 'status':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', overflow: 'hidden' }}>
                              <span className={`badge ${u.is_active ? 'badge-success' : 'badge-warning'}`}>
                                {u.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                          );
                        case 'permissions':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), padding: '12px 16px', textAlign: 'center', overflow: 'hidden' }}>
                              <Link
                                to={`/users/${u.id}/permissions`}
                                onClick={e => e.stopPropagation()}
                                className="btn btn-ghost btn-sm"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  color: '#04A983',
                                  fontWeight: 600,
                                  fontSize: 12,
                                }}
                              >
                                <KeyRound size={14} />
                                Manage Overrides
                              </Link>
                            </td>
                          );
                        default: {
                          const raw = (u as any)[col.id] ?? (u as any).custom_fields?.[col.id];
                          const display = raw == null || raw === ''
                            ? '—'
                            : (typeof raw === 'object'
                              ? (raw.full_name || raw.name || raw.title || JSON.stringify(raw))
                              : String(raw));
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
        <div ref={loadMoreRef} style={{ height: 1 }} aria-hidden />
        {isFetchingNextPage && (
          <div style={{ textAlign: 'center', color: '#64748b', fontSize: 13, padding: '14px 0 4px' }}>
            Loading more users...
          </div>
        )}
      </div>

      <CreateEmployeeModal
        open={isCreateEmployeeOpen}
        onClose={() => setIsCreateEmployeeOpen(false)}
        onCreated={async () => {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['users'] }),
            queryClient.invalidateQueries({ queryKey: ['users-summary'] }),
          ]);
          await queryClient.refetchQueries({ queryKey: ['users'] });
        }}
      />

      {/* Edit User Modal */}
      {isEditModalOpen && selectedUser && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20
        }}>
          <div className="card" style={{ width: '100%', maxWidth: 480, borderRadius: 16, overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div style={{ background: '#04A983', padding: '20px 24px', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Edit3 size={20} />
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#fff' }}>Edit User Account</h3>
              </div>
              <button onClick={() => setIsEditModalOpen(false)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit}>
              <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: 13 }}>Full Name</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={editFormData.full_name}
                    onChange={(e) => setEditFormData({ ...editFormData, full_name: e.target.value })}
                  />
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: 13 }}>Role</label>
                  <select
                    className="form-control"
                    value={editFormData.role}
                    onChange={(e) => setEditFormData({ ...editFormData, role: e.target.value })}
                  >
                    <option value="admin">Admin</option>
                    <option value="ceo">CEO</option>
                    <option value="manager">Manager / Department Head</option>
                    <option value="coordinator">Project Coordinator</option>
                    <option value="employee">Employee</option>
                    <option value="reviewer">Reviewer / Approver</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: 13 }}>Phone Number</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editFormData.phone}
                    onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ padding: '16px 24px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsEditModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ background: '#04A983', borderColor: '#04A983' }} disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Detail Drawer / Modal */}
      {detailUser && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20
        }}>
          <div className="card" style={{ width: '100%', maxWidth: 500, borderRadius: 16, overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div style={{ background: '#04A983', padding: '24px', color: '#fff', position: 'relative' }}>
              <button 
                onClick={() => setDetailUser(null)} 
                style={{ position: 'absolute', right: 20, top: 20, background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 56, height: 56, borderRadius: 28, background: 'rgba(255,255,255,0.2)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 20 }}>
                  {detailUser.initials}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#fff' }}>{detailUser.full_name}</h3>
                  <div style={{ fontSize: 13, opacity: 0.9 }}>{detailUser.email}</div>
                  <div style={{ marginTop: 6 }}>
                    <span style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', padding: '2px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600, textTransform: 'capitalize' }}>
                      {(detailUser.role_name || detailUser.role || '').replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, background: '#f8fafc', padding: 16, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Account Status</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: detailUser.is_active ? '#16a34a' : '#dc2626' }}>
                    {detailUser.is_active ? 'Active' : 'Inactive'}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Phone</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>
                    {detailUser.phone || 'Not provided'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ color: '#64748b', fontWeight: 500 }}>User ID</span>
                  <span style={{ 
                    background: '#f1f5f9', 
                    color: '#0f172a', 
                    padding: '4px 10px', 
                    borderRadius: 6, 
                    fontWeight: 700, 
                    fontFamily: 'monospace', 
                    fontSize: 13,
                    border: '1px solid #e2e8f0'
                  }}>
                    {detailUser.user_code || `USR-${detailUser.id.replace(/-/g, '').substring(0, 8).toUpperCase()}`}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ color: '#64748b' }}>Permission Scope</span>
                  <span style={{ fontWeight: 600, color: '#334155' }}>Company Wide</span>
                </div>

                {detailUser.created_at && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
                    <span style={{ color: '#64748b' }}>Created Date</span>
                    <span style={{ fontWeight: 600, color: '#334155' }}>
                      {new Date(detailUser.created_at).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>


                {canManageUserPermissions && (
                  <button 
                    onClick={() => navigate(`/users/${detailUser.id}/permissions`)}
                    className="btn btn-primary"
                    style={{ background: '#04A983', borderColor: '#04A983' }}
                  >
                    <KeyRound size={14} style={{ marginRight: 6 }} />
                    Manage Permissions
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TempUsersPage;
