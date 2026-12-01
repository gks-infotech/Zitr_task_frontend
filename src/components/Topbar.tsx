import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, Calendar, FileText, Menu, CalendarDays, ChevronDown, CheckCircle2, CheckCheck, Download, X, User, Settings, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BranchSwitcher } from './BranchSwitcher';
import SkyBanner from './animations/SkyBanner';
import mountainImg from '../assets/Mountain.png.png';
import toast from 'react-hot-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { exportToCSV } from '../utils/exportToExcel';
import { formatLocalDateRangeLabel, parseLocalDate, todayLocalStr } from '../utils/localDate';
import { getNotificationLinkPath } from '../utils/notificationLinks';
import { PORTAL_API_URL } from '../lib/portal';
import UiZoomControl from './ui/UiZoomControl';
import FullscreenToggle from './ui/FullscreenToggle';

function resolveAvatarUrl(raw?: string | null): string {
  const value = (raw || '').trim();
  if (!value) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) {
    try {
      const parsed = new URL(value);
      const host = parsed.hostname.toLowerCase();
      if (host === 'localhost' || host === '127.0.0.1') {
        const base = (PORTAL_API_URL || 'https://user-module-erp.zitrapps.com').replace(/\/$/, '');
        return `${base}${parsed.pathname}${parsed.search}`;
      }
    } catch {
      return value;
    }
    return value;
  }
  const base = (PORTAL_API_URL || 'https://user-module-erp.zitrapps.com').replace(/\/$/, '');
  const path = value.startsWith('/') ? value : `/${value}`;
  return `${base}${path}`;
}

function shortDayLabel(ymd: string): string {
  return parseLocalDate(ymd).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

interface TopbarProps {
  sidebarCollapsed: boolean;
  onMobileMenuToggle?: () => void;
  isTabletOrMobile?: boolean;
}

export const Topbar: React.FC<TopbarProps> = ({ sidebarCollapsed, onMobileMenuToggle, isTabletOrMobile }) => {
  const { user, logout, isLoggingOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notifCount] = useState(5);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [notifLimit, setNotifLimit] = useState(50);
  const [notifTab, setNotifTab] = useState<'all' | 'unread'>('all');
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const dateRangeRef = useRef<HTMLDivElement>(null);
  const avatarSrc = resolveAvatarUrl(user?.avatar_url);
  const [searchParams, setSearchParams] = useSearchParams();
  const [isDateRangeOpen, setIsDateRangeOpen] = useState(false);
  const [draftDateFrom, setDraftDateFrom] = useState('');
  const [draftDateTo, setDraftDateTo] = useState('');
  const [dateRangeError, setDateRangeError] = useState('');

  // On hard reload, clear sticky range params so dashboard opens live.
  useEffect(() => {
    try {
      const navEntries = performance.getEntriesByType('navigation');
      const isReload =
        (navEntries[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'
        || (performance as any)?.navigation?.type === 1;
      if (isReload && (searchParams.has('date_from') || searchParams.has('date_to') || searchParams.has('date'))) {
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('date_from');
        newParams.delete('date_to');
        newParams.delete('date');
        setSearchParams(newParams, { replace: true });
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount for reload cleanup
  }, []);

  const urlDateFrom = searchParams.get('date_from') || '';
  const urlDateTo = searchParams.get('date_to') || '';
  const hasDateRange = Boolean(urlDateFrom && urlDateTo);
  const dateRangeLabel = hasDateRange
    ? formatLocalDateRangeLabel(urlDateFrom, urlDateTo)
    : shortDayLabel(todayLocalStr());

  useEffect(() => {
    if (!isDateRangeOpen) return;
    setDraftDateFrom(urlDateFrom);
    setDraftDateTo(urlDateTo);
    setDateRangeError('');
  }, [isDateRangeOpen, urlDateFrom, urlDateTo]);

  useEffect(() => {
    if (!isDateRangeOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (dateRangeRef.current && !dateRangeRef.current.contains(e.target as Node)) {
        setIsDateRangeOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [isDateRangeOpen]);

  useEffect(() => {
    const isDark = localStorage.getItem('theme') === 'dark' || document.documentElement.classList.contains('dark');
    setIsDarkMode(isDark);
    if (isDark) document.documentElement.classList.add('dark');
  }, []);

  useEffect(() => {
    if (!isUserMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [isUserMenuOpen]);

  const toggleDarkMode = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    if (next) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const applyDateRange = () => {
    if (!draftDateFrom || !draftDateTo) {
      setDateRangeError('Select both From and To dates');
      return;
    }
    if (draftDateFrom > draftDateTo) {
      setDateRangeError('From date must be on or before To date');
      return;
    }
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('date');
    newParams.set('date_from', draftDateFrom);
    newParams.set('date_to', draftDateTo);
    setSearchParams(newParams);
    setDateRangeError('');
    setIsDateRangeOpen(false);
  };

  const clearDateRange = () => {
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('date_from');
    newParams.delete('date_to');
    newParams.delete('date');
    setSearchParams(newParams);
    setDraftDateFrom('');
    setDraftDateTo('');
    setDateRangeError('');
    setIsDateRangeOpen(false);
  };

  const [isHovering, setIsHovering] = useState(false);

  const isManager = user?.role === 'admin' || user?.role === 'ceo' || user?.role === 'manager';
  const isDashboard = (location.pathname === '/' || location.pathname === '/dashboard');

  const { data: notificationsData, isFetching: isNotifFetching } = useQuery<any>({
    queryKey: ['notifications', notifLimit],
    queryFn: async () => {
      const res = await api.get(`/notifications/v1/notifications-list/?page_size=${notifLimit}`);
      return res.data;
    },
    refetchInterval: 30000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/notifications/v1/notification-mark-read/${id}/`);
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['notifications'] });
      const previous = queryClient.getQueriesData({ queryKey: ['notifications'] });
      queryClient.setQueriesData({ queryKey: ['notifications'] }, (old: any) => {
        if (!old) return old;
        const list = old.results || (Array.isArray(old) ? old : null);
        if (!list) return old;
        const nextList = list.map((n: any) => (n.id === id ? { ...n, is_read: true } : n));
        if (Array.isArray(old)) return nextList;
        const wasUnread = list.some((n: any) => n.id === id && !n.is_read);
        return {
          ...old,
          results: nextList,
          unread_count: wasUnread
            ? Math.max(0, (typeof old.unread_count === 'number' ? old.unread_count : nextList.filter((n: any) => !n.is_read).length + 1) - 1)
            : old.unread_count,
        };
      });
      return { previous };
    },
    onError: (_err, _id, context) => {
      context?.previous?.forEach(([key, data]: [any, any]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.post('/notifications/v1/notification-mark-all-read/');
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['notifications'] });
      const previous = queryClient.getQueriesData({ queryKey: ['notifications'] });
      queryClient.setQueriesData({ queryKey: ['notifications'] }, (old: any) => {
        if (!old) return old;
        const list = old.results || (Array.isArray(old) ? old : null);
        if (!list) return old;
        const nextList = list.map((n: any) => ({ ...n, is_read: true }));
        if (Array.isArray(old)) return nextList;
        return { ...old, results: nextList, unread_count: 0 };
      });
      return { previous };
    },
    onError: (_err, _vars, context) => {
      context?.previous?.forEach(([key, data]: [any, any]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const notifications = notificationsData?.results || (Array.isArray(notificationsData) ? notificationsData : []);
  const totalNotifCount = notificationsData?.count ?? notifications.length;
  const unreadCount = typeof notificationsData?.unread_count === 'number'
    ? notificationsData.unread_count
    : notifications.filter((n: any) => !n.is_read).length;
  const filteredNotifications = notifTab === 'unread'
    ? notifications.filter((n: any) => !n.is_read)
    : notifications;

  const getNotifCategory = (notif: any): { label: string; bg: string; color: string } => {
    const raw = `${notif.object_type || ''} ${notif.notif_type || ''}`.toLowerCase();
    if (raw.includes('lead')) return { label: 'Lead Event', bg: '#FEE2E2', color: '#DC2626' };
    if (raw.includes('follow')) return { label: 'Follow-up Event', bg: '#FEF3C7', color: '#D97706' };
    if (raw.includes('review') || raw.includes('comment')) return { label: 'Review Event', bg: '#EDE9FE', color: '#7C3AED' };
    if (raw.includes('stage')) return { label: 'Stage Event', bg: '#E0E7FF', color: '#4F46E5' };
    if (raw.includes('project')) return { label: 'Project Event', bg: '#DBEAFE', color: '#2563EB' };
    if (raw.includes('subtask')) return { label: 'Action Event', bg: '#D1FAE5', color: '#059669' };
    return { label: 'Task Event', bg: '#D1FAE5', color: '#059669' };
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Good Morning' : currentHour < 17 ? 'Good Afternoon' : 'Good Evening';

  const handleExport = async () => {
    let endpoint = '';
    let filename = '';
    let tableKey = '';

    if (location.pathname.includes('/subtasks')) {
      endpoint = '/tasks/v1/subtasks-list/?page_size=1000&include_recurrence=true';
      filename = 'subtasks_export';
      tableKey = 'subtasks';
    } else if (location.pathname.includes('/tasks')) {
      endpoint = '/tasks/v1/tasks-list/?page_size=1000';
      filename = 'tasks_export';
      tableKey = 'tasks';
    } else if (location.pathname.includes('/projects')) {
      endpoint = '/projects/v1/projects-list/?page_size=1000&include_team=true';
      filename = 'projects_export';
      tableKey = 'projects';
    } else if (location.pathname.includes('/product-types')) {
      endpoint = '/product_types/product_types/?page_size=1000';
      filename = 'product_types_export';
      tableKey = 'product_types';
    } else {
      toast.error("Export not supported on this page yet");
      return;
    }

    try {
      toast.loading('Exporting data...', { id: 'export' });
      // Load the same column prefs the list table uses (order, visibility, custom fields)
      let columns: any[] | null = null;
      try {
        const prefsRes = await api.get(`/users/v1/table-preferences/${tableKey}/`);
        columns = prefsRes.data?.columns || null;
      } catch {
        columns = null; // fall back to module defaults inside exportToCSV
      }
      const res = await api.get(endpoint);
      const data = res.data?.results || res.data || [];
      exportToCSV(data, filename, { columns, tableKey });
      toast.success(`Export completed — ${data.length} record(s) exported!`, { id: 'export' });
    } catch (error) {
      toast.error('Failed to export data', { id: 'export' });
    }
  };

  const renderExportButton = () => {
    const supportedPages = ['/projects', '/tasks', '/subtasks'];
    const isSupported = supportedPages.some(page => location.pathname.includes(page));

    if (!isSupported) return null;

    return (
      <button
        className="btn btn-primary"
        onClick={handleExport}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '0 12px',
          height: '34px',
          fontSize: '12px',
          marginRight: '8px'
        }}
      >
        <Download size={14} />
        <span className="btn-label">Export to Excel</span>
      </button>
    );
  };

  const renderUserMenu = () => (
    <div ref={userMenuRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => {
          setIsUserMenuOpen((open) => !open);
          setIsNotifOpen(false);
        }}
        title="Account menu"
        aria-haspopup="menu"
        aria-expanded={isUserMenuOpen}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          height: 34,
          padding: '0 6px 0 4px',
          borderRadius: 999,
          border: '1px solid #E2E8F0',
          background: 'var(--color-surface)',
          boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
          cursor: 'pointer',
        }}
      >
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #0D9E7E, #0B8A6E)',
            color: '#fff',
            fontSize: 10,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.parentElement!.textContent = user?.initials || 'U';
              }}
            />
          ) : (
            user?.initials || 'U'
          )}
        </div>
        <ChevronDown size={14} color="#64748B" style={{ transform: isUserMenuOpen ? 'rotate(180deg)' : undefined, transition: 'transform 0.15s' }} />
      </button>

      {isUserMenuOpen && (
        <div
          role="menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: 260,
            background: '#fff',
            borderRadius: 12,
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.12)',
            border: '1px solid #E2E8F0',
            zIndex: 100,
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '14px 16px', borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#0F172A' }}>{user?.full_name}</div>
            <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{user?.email}</div>
            <div
              style={{
                marginTop: 6,
                display: 'inline-block',
                background: '#E6F6F3',
                color: '#0D9E7E',
                fontSize: 11,
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 999,
                textTransform: 'capitalize',
              }}
            >
              {user?.role_name || user?.role_slug || user?.role}
            </div>
          </div>
          <div style={{ padding: 8 }}>
            <button
              type="button"
              className="dropdown-item"
              onClick={() => { setIsUserMenuOpen(false); navigate('/profile'); }}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, border: 'none', background: 'none', cursor: 'pointer', padding: '8px 10px', borderRadius: 8, fontSize: 13, color: '#0F172A' }}
            >
              <User size={15} /> My Profile
            </button>
            <button
              type="button"
              className="dropdown-item"
              onClick={() => { setIsUserMenuOpen(false); navigate('/settings'); }}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, border: 'none', background: 'none', cursor: 'pointer', padding: '8px 10px', borderRadius: 8, fontSize: 13, color: '#0F172A' }}
            >
              <Settings size={15} /> Account Settings
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: 'none', background: 'none', cursor: 'pointer', padding: '8px 10px', borderRadius: 8, fontSize: 13, color: '#0F172A' }}
            >
              <span>Dark Mode</span>
              <div style={{
                width: 32,
                height: 18,
                borderRadius: 16,
                background: isDarkMode ? '#0D9E7E' : '#CBD5E1',
                position: 'relative',
              }}>
                <div style={{
                  position: 'absolute',
                  top: 2,
                  left: isDarkMode ? 16 : 2,
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: '#fff',
                  transition: 'left 0.15s',
                }} />
              </div>
            </button>
            <div style={{ height: 1, background: '#E2E8F0', margin: '4px 0' }} />
            <button
              type="button"
              disabled={isLoggingOut}
              onClick={() => { setIsUserMenuOpen(false); logout(); }}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, border: 'none', background: 'none', cursor: 'pointer', padding: '8px 10px', borderRadius: 8, fontSize: 13, color: '#DC2626' }}
            >
              <LogOut size={15} /> {isLoggingOut ? 'Logging out...' : 'Sign Out'}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const renderNotificationBell = () => (
    <div ref={notifRef} style={{ position: 'relative' }}>
      <div onClick={() => { setIsNotifOpen(!isNotifOpen); setIsUserMenuOpen(false); }} style={{ position: 'relative', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '34px', height: '34px', borderRadius: '6px', background: 'var(--color-surface)', border: '1px solid #E2E8F0', boxShadow: '0 1px 2px rgba(0,0,0,0.02)', transition: 'background 0.2s' }}
        onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = '#F8FAFC'; }}
        onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = '#fff'; }}
      >
        <Bell size={16} color="#475569" />
        {unreadCount > 0 && (
          <span style={{ position: 'absolute', top: '-6px', right: '-6px', background: '#EF4444', color: '#fff', fontSize: '10px', fontWeight: 700, minWidth: '18px', height: '18px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px', border: '2px solid #fff', zIndex: 10 }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </div>

      {/* Notification Dropdown — same size as before (320 × max 400) */}
      {isNotifOpen && (
        <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: '8px', width: '320px', background: '#fff', borderRadius: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', border: '1px solid #E2E8F0', zIndex: 100, overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '400px' }}>
          {/* Header */}
          <div style={{ padding: '14px 16px 10px', flexShrink: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>Notifications</h3>
                {unreadCount > 0 && (
                  <span style={{ fontSize: '11px', fontWeight: 600, color: '#04A983', background: '#E6F6F3', borderRadius: 999, padding: '2px 8px' }}>
                    {unreadCount} new
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); markAllReadMutation.mutate(); }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: 0, fontSize: '12px', fontWeight: 600, color: '#04A983', cursor: 'pointer' }}
                >
                  <CheckCheck size={14} />
                  Mark all read
                </button>
              )}
            </div>

            {/* All / Unread tabs */}
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setNotifTab('all')}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: notifTab === 'all' ? '#04A983' : '#F1F5F9',
                  color: notifTab === 'all' ? '#fff' : '#475569',
                }}
              >
                All ({totalNotifCount})
              </button>
              <button
                type="button"
                onClick={() => setNotifTab('unread')}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: notifTab === 'unread' ? '#04A983' : '#F1F5F9',
                  color: notifTab === 'unread' ? '#fff' : '#475569',
                }}
              >
                Unread ({unreadCount})
              </button>
            </div>
          </div>

          <div style={{ overflowY: 'auto', flex: 1, padding: 0, borderTop: '1px solid #F1F5F9' }}>
            {filteredNotifications.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#94A3B8', fontSize: '13px' }}>
                <Bell size={24} style={{ margin: '0 auto 8px auto', opacity: 0.5 }} />
                {notifTab === 'unread' ? 'No unread notifications' : 'No notifications yet'}
              </div>
            ) : (
              filteredNotifications.map((notif: any) => {
                const category = getNotifCategory(notif);
                return (
                  <div
                    key={notif.id}
                    onClick={() => {
                      if (!notif.is_read) markReadMutation.mutate(notif.id);
                      const path = getNotificationLinkPath(notif);
                      if (path) {
                        navigate(path);
                        setIsNotifOpen(false);
                      }
                    }}
                    style={{
                      padding: '12px 16px',
                      borderBottom: '1px solid #F1F5F9',
                      cursor: 'pointer',
                      background: notif.is_read ? '#fff' : '#E6F6F3',
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.filter = 'brightness(0.98)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.filter = 'brightness(1)'; }}
                  >
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A', marginBottom: 4, lineHeight: 1.35 }}>
                      {notif.title}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748B', lineHeight: 1.45, marginBottom: 8 }}>
                      {notif.body}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ fontSize: '11px', color: '#04A983', fontWeight: 500 }}>
                        {new Date(notif.created_at).toLocaleDateString()} at {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span style={{
                        fontSize: 10,
                        fontWeight: 600,
                        color: category.color,
                        background: category.bg,
                        borderRadius: 999,
                        padding: '2px 8px',
                        whiteSpace: 'nowrap',
                      }}>
                        {category.label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
            {notifTab === 'all' && totalNotifCount > notifications.length && (
              <div style={{ padding: '8px 16px', textAlign: 'center', borderTop: '1px solid #F1F5F9', background: '#F8FAFC' }}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setNotifLimit(prev => prev + 50);
                  }}
                  disabled={isNotifFetching}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#04A983',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: isNotifFetching ? 'wait' : 'pointer',
                    padding: '4px 8px'
                  }}
                >
                  {isNotifFetching ? 'Loading...' : `Load more (${notifications.length} of ${totalNotifCount})`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  // 1. Custom Topbar for Dashboard (Matches Mockup)
  if (isDashboard && !isTabletOrMobile) {
    return (
      <header className={`topbar ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`} style={{
        height: 'var(--topbar-height)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: '#F8FAFC', // slightly off-white to match mockup
        padding: '0 24px',
        position: 'fixed',
        top: 0,
        right: 0,
        borderBottom: '1px solid #E2E8F0',
        transition: 'left 0.3s ease',
        zIndex: 90
      }}>
        {/* Left Content (Greeting) */}
        <div style={{ zIndex: 10, display: 'flex', flexDirection: 'column', flexShrink: 0, paddingRight: '12px' }}>
            <style>{`
            @keyframes topbarWave {
              0%  { transform: rotate(0deg);    }
              15% { transform: rotate(20deg);   }
              30% { transform: rotate(-10deg);  }
              45% { transform: rotate(18deg);   }
              60% { transform: rotate(-8deg);   }
              75% { transform: rotate(14deg);   }
              100%{ transform: rotate(0deg);    }
            }
          `}</style>
          <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}>
            {greeting}, {(user as any)?.first_name || (user as any)?.full_name?.split(' ')[0] || (user as any)?.username || 'User'}!
            <span
              onMouseEnter={() => setIsHovering(true)}
              onMouseLeave={() => setIsHovering(false)}
              style={{
                display: 'inline-block',
                fontSize: '22px',
                transformOrigin: '70% 80%',
                animation: isHovering ? 'topbarWave 0.8s ease-in-out infinite' : 'none',
                transition: 'transform 0.1s',
                userSelect: 'none',
              }}
            >
              👋
            </span>
          </h1>
          <p style={{ fontSize: '11px', color: '#64748B', margin: '2px 0 0 0', fontWeight: 500, whiteSpace: 'nowrap' }}>Here's the overview of your projects, team and performance.</p>
        </div>

        {/* Spacer between greeting and actions */}
        <div style={{ flex: 1, minWidth: 0 }} />

        {/* Right Content (Actions) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', zIndex: 10, flexShrink: 0 }}>
          {renderExportButton()}
          <BranchSwitcher compact />



          {/* Custom From–To date range (dashboard only) */}
          <div
            ref={dateRangeRef}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              background: 'var(--color-surface)',
              border: `1px solid ${hasDateRange ? '#10B981' : '#E2E8F0'}`,
              padding: '0 8px',
              height: '34px',
              borderRadius: '6px',
              boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
              position: 'relative',
            }}
          >
            <button
              type="button"
              onClick={() => setIsDateRangeOpen((open) => !open)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
              }}
              title="Filter dashboard by custom date range"
            >
              <CalendarDays size={14} color="#10B981" />
              <span style={{ color: '#334155', fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                {dateRangeLabel}
              </span>
              <ChevronDown size={14} color="#64748B" />
            </button>
            {hasDateRange && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  clearDateRange();
                }}
                title="Clear date range"
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '2px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  color: '#94A3B8',
                  marginLeft: '2px',
                  borderRadius: '4px',
                }}
                onMouseEnter={e => (e.currentTarget.style.color = '#EF4444')}
                onMouseLeave={e => (e.currentTarget.style.color = '#94A3B8')}
              >
                <X size={13} />
              </button>
            )}
            {isDateRangeOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  zIndex: 80,
                  width: '260px',
                  background: '#fff',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                  boxShadow: '0 12px 28px rgba(15, 23, 42, 0.12)',
                  padding: '12px',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A', marginBottom: '10px' }}>
                  Custom date range
                </div>
                <label style={{ display: 'block', fontSize: '11px', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>
                  From
                </label>
                <input
                  type="date"
                  value={draftDateFrom}
                  onChange={(e) => {
                    setDraftDateFrom(e.target.value);
                    setDateRangeError('');
                  }}
                  style={{
                    width: '100%',
                    height: '34px',
                    border: '1px solid #E2E8F0',
                    borderRadius: '6px',
                    padding: '0 8px',
                    marginBottom: '8px',
                    fontSize: '12px',
                    color: '#334155',
                    boxSizing: 'border-box',
                  }}
                />
                <label style={{ display: 'block', fontSize: '11px', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>
                  To
                </label>
                <input
                  type="date"
                  value={draftDateTo}
                  onChange={(e) => {
                    setDraftDateTo(e.target.value);
                    setDateRangeError('');
                  }}
                  style={{
                    width: '100%',
                    height: '34px',
                    border: '1px solid #E2E8F0',
                    borderRadius: '6px',
                    padding: '0 8px',
                    marginBottom: '8px',
                    fontSize: '12px',
                    color: '#334155',
                    boxSizing: 'border-box',
                  }}
                />
                {dateRangeError && (
                  <div style={{ fontSize: '11px', color: '#EF4444', marginBottom: '8px' }}>{dateRangeError}</div>
                )}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setIsDateRangeOpen(false)}
                    style={{
                      height: '30px',
                      padding: '0 10px',
                      borderRadius: '6px',
                      border: '1px solid #E2E8F0',
                      background: '#fff',
                      color: '#64748B',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={applyDateRange}
                    style={{
                      height: '30px',
                      padding: '0 12px',
                      borderRadius: '6px',
                      border: 'none',
                      background: '#10B981',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>

          {renderNotificationBell()}
          <UiZoomControl />
          <FullscreenToggle />
          {renderUserMenu()}

        </div>
      </header>
    );
  }

  // 2. Standard Topbar
  return (
    <header className={`topbar ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {isTabletOrMobile && (
        <button className="topbar-hamburger" onClick={onMobileMenuToggle} title="Toggle menu">
          <Menu size={20} />
        </button>
      )}


      <div className="topbar-actions">
        {renderExportButton()}
        <BranchSwitcher compact />
        {renderNotificationBell()}
        <UiZoomControl />
        <FullscreenToggle />
        {renderUserMenu()}
      </div>
    </header>
  );
};
