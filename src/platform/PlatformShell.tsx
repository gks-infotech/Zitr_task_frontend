import React, { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LogOut,
  UserRound,
} from 'lucide-react';
import brandMark from '../assets/zitr_brand_mark.png';
import {
  clearPlatformSession,
  hasPlatformSession,
} from './platformApi';
import './platform.css';

const SIDEBAR_COLLAPSED_KEY = 'platform_sidebar_collapsed';

const PlatformShell: React.FC = () => {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isNarrow, setIsNarrow] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 980 : false,
  );

  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth <= 980);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  if (!hasPlatformSession()) {
    return <Navigate to="/platform/login" replace />;
  }

  const logout = () => {
    clearPlatformSession();
    navigate('/platform/login', { replace: true });
  };

  const toggleCollapsed = () => setCollapsed((prev) => !prev);
  const showCollapsed = collapsed && !isNarrow;

  return (
    <div className={`pa-shell${showCollapsed ? ' pa-shell--collapsed' : ''}`}>
      <aside className={`pa-sidebar${showCollapsed ? ' pa-sidebar--collapsed' : ''}`}>
        <div className="pa-side-brand">
          <img src={brandMark} alt="" className="pa-side-brand-mark" />
          <div className="pa-side-brand-text">
            <strong>Platform Admin</strong>
            <span>Super Admin Portal</span>
          </div>
        </div>

        {!isNarrow ? (
          <button
            type="button"
            className="pa-sidebar-collapse-toggle"
            onClick={toggleCollapsed}
            title={showCollapsed ? 'Pin sidebar open' : 'Collapse sidebar'}
            aria-label={showCollapsed ? 'Pin sidebar open' : 'Collapse sidebar'}
            aria-pressed={!showCollapsed}
          >
            {showCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        ) : null}

        <nav className="pa-nav" aria-label="Platform">
          <NavLink
            to="/platform/dashboard"
            className={({ isActive }) => (isActive ? 'active' : '')}
            title="Dashboard"
          >
            <LayoutDashboard size={18} />
            <span className="pa-nav-label">Dashboard</span>
          </NavLink>
          <NavLink
            to="/platform/tenants"
            className={({ isActive }) => (isActive ? 'active' : '')}
            title="Tenants"
          >
            <Building2 size={18} />
            <span className="pa-nav-label">Tenants</span>
          </NavLink>
          <NavLink
            to="/platform/audit"
            className={({ isActive }) => (isActive ? 'active' : '')}
            title="Audit Logs"
          >
            <FileText size={18} />
            <span className="pa-nav-label">Audit Logs</span>
          </NavLink>
          <NavLink
            to="/platform/profile"
            className={({ isActive }) => (isActive ? 'active' : '')}
            title="My Profile"
          >
            <UserRound size={18} />
            <span className="pa-nav-label">My Profile</span>
          </NavLink>
        </nav>

        <div className="pa-side-actions">
          <button
            type="button"
            className="pa-side-signout"
            onClick={logout}
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut size={16} />
            <span className="pa-nav-label">Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="pa-main">
        <Outlet />
      </main>
    </div>
  );
};

export default PlatformShell;
