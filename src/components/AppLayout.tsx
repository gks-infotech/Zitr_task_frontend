import React, { useState, useEffect } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { FeatureRouteGuard } from './FeatureRouteGuard';
import { AIChatPanel } from './AIChatPanel';
import { CocoAssistant } from './coco/CocoAssistant';
import { CocoProvider } from '../contexts/CocoContext';

import { useAuth } from '../contexts/AuthContext';
import AuthStatusScreen from './AuthStatusScreen';
import { clearCentralLogout, isCentralLogoutInProgress } from '../lib/centralLogout';
import { isErpIntegrated, tenantPortalLoginUrl } from '../lib/portal';
import { useUserSidebarTheme } from '../hooks/useUserSidebarTheme';
import { useUserAccentTheme } from '../hooks/useUserAccentTheme';
import { applyUiZoom, readUiZoom } from '../lib/uiZoom';
import brandIcon from '../assets/zitr_brand_mark.png';

const AppLayout: React.FC = () => {
  const { isAuthenticated, isLoading, user, isLoggingOut } = useAuth();
  const location = useLocation();
  // Desktop: collapsed rail by default; arrow pins open. Hover-peek is handled inside Sidebar.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  // Apply this user's sidebar + accent colors (or project defaults) for the session
  useUserSidebarTheme();
  useUserAccentTheme();

  // Keep global UI zoom applied after auth shell mounts.
  useEffect(() => {
    applyUiZoom(readUiZoom());
  }, []);

  // Determine if we're on a tablet/mobile breakpoint
  const [isTabletOrMobile, setIsTabletOrMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  const isManager = user?.role === 'admin' || user?.role === 'ceo' || user?.role === 'manager';
  const isEmployee = !isManager;
  const isEmployeeDashboard = (location.pathname === '/' || location.pathname === '/dashboard') && isEmployee;

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsTabletOrMobile(mobile);
      // Close mobile sidebar when resizing to desktop
      if (!mobile) setMobileSidebarOpen(false);
    };

    window.addEventListener('resize', handleResize);
    handleResize(); // run on mount
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [ssoTimedOut, setSsoTimedOut] = useState(false);
  const pendingSso = !ssoTimedOut && typeof sessionStorage !== 'undefined' && (
    sessionStorage.getItem('pending_erp_sso') === '1'
    || Boolean(sessionStorage.getItem('pending_sso_code'))
    || sessionStorage.getItem('pending_hash_session') === '1'
  );

  // Safety net: never leave "Opening Zitr Task..." up forever if SSO stalls.
  useEffect(() => {
    if (!pendingSso) return undefined;
    const id = window.setTimeout(() => {
      try {
        sessionStorage.removeItem('pending_erp_sso');
        sessionStorage.removeItem('pending_sso_code');
        sessionStorage.removeItem('pending_hash_session');
      } catch {
        /* ignore */
      }
      setSsoTimedOut(true);
    }, 20000);
    return () => window.clearTimeout(id);
  }, [pendingSso]);

  const handleOverlayClick = () => {
    setMobileSidebarOpen(false);
  };

  // Fresh portal SSO / active session must never bounce back due to a sticky logout flag.
  // Standalone logout goes straight to /login — never park on the pendulum "Logging out..." screen.
  const hasSession = typeof localStorage !== 'undefined' && Boolean(localStorage.getItem('access_token'));
  if (pendingSso || hasSession) {
    clearCentralLogout();
  } else if (isErpIntegrated && (isLoggingOut || isCentralLogoutInProgress())) {
    window.location.replace(tenantPortalLoginUrl());
    return <AuthStatusScreen message="Logging out..." />;
  } else if (!isErpIntegrated && (isLoggingOut || isCentralLogoutInProgress())) {
    clearCentralLogout();
  }

  if (isLoading || pendingSso) {
    return (
      <div style={{
        height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--color-bg)'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: 52, height: 52,
            background: 'transparent',
            margin: '0 auto 16px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            animation: 'pulse 1.5s infinite',
          }}>
            <img
              src={brandIcon}
              alt=""
              style={{
                width: 36,
                height: 36,
                objectFit: 'contain',
                background: 'transparent',
                border: 'none',
                borderRadius: 0,
                boxShadow: 'none',
              }}
            />
          </div>
          <div style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>Opening Zitr Task...</div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    if (isErpIntegrated && (isLoggingOut || isCentralLogoutInProgress())) {
      return <AuthStatusScreen message="Logging out..." />;
    }
    if (!isErpIntegrated && isCentralLogoutInProgress()) {
      clearCentralLogout();
    }
    return <Navigate to="/login" replace />;
  }

  return (
    <CocoProvider preferWidgetTop={isEmployee}>
      <div className="app-shell">
        {/* Mobile/Tablet overlay backdrop */}
        {isTabletOrMobile && mobileSidebarOpen && (
          <div
            className="sidebar-mobile-overlay"
            onClick={handleOverlayClick}
          />
        )}

        <Sidebar
          collapsed={isTabletOrMobile ? false : sidebarCollapsed}
          onToggle={() => {
            if (isTabletOrMobile) {
              setMobileSidebarOpen(!mobileSidebarOpen);
            } else {
              setSidebarCollapsed(!sidebarCollapsed);
            }
          }}
          mobileOpen={mobileSidebarOpen}
          isTabletOrMobile={isTabletOrMobile}
        />
        <main className={`main-content ${!isTabletOrMobile && sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
          <Topbar
            sidebarCollapsed={!isTabletOrMobile && sidebarCollapsed}
            onMobileMenuToggle={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            isTabletOrMobile={isTabletOrMobile}
          />
          <div className="page-container" style={isEmployeeDashboard && !isTabletOrMobile ? { paddingTop: '104px' } : undefined}>
            <FeatureRouteGuard>
              <Outlet />
            </FeatureRouteGuard>
          </div>
        </main>
        {/* Global AI Assistant — persists across routes; Close on mascot X only */}
        <AIChatPanel />
        <CocoAssistant />
      </div>
    </CocoProvider>
  );
};

export default AppLayout;
