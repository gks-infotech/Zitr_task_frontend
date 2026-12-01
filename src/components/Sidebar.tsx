import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, FolderKanban, CheckSquare, Star, ClipboardCheck,
  MessageSquare, Clock, Settings,
  Bell, ChevronLeft, ChevronRight, Users,
  FileText, Activity, Box, GitBranch, Layers, ListChecks, Tags
} from 'lucide-react';
import { ZitrLogo } from './ZitrLogo';
import { useAuth } from '../contexts/AuthContext';
import { useOrganizationSettings } from '../contexts/OrganizationSettingsContext';
import { Role, canUserSeeModule } from '../lib/permissions';
import { useUserSidebarLayout } from '../hooks/useUserSidebarLayout';
import {
  SIDEBAR_NAV_CATALOG,
  type SidebarItemId,
} from '../lib/sidebarNavCatalog';

const ITEM_ICONS: Record<SidebarItemId, React.ReactNode> = {
  dashboard: <LayoutDashboard size={18} />,
  'my-tasks': <Star size={18} />,
  projects: <FolderKanban size={18} />,
  tasks: <CheckSquare size={18} />,
  subtasks: <ListChecks size={18} />,
  'time-logs': <Clock size={18} />,
  documents: <FileText size={18} />,
  followups: <Bell size={18} />,
  reviews: <ClipboardCheck size={18} />,
  comments: <MessageSquare size={18} />,
  reports: <FileText size={18} />,
  'team-workload': <Users size={18} />,
  'audit-log': <Activity size={18} />,
  'product-types': <Box size={18} />,
  workflows: <GitBranch size={18} />,
  stages: <Layers size={18} />,
  checklists: <ListChecks size={18} />,
  'status-reasons': <Tags size={18} />,
  users: <Users size={18} />,
  settings: <Settings size={18} />,
};

const OPTIONAL_FEATURE_MODULES = new Set([
  'workflows',
  'stages',
  'followups',
  'reviews',
  'checklists',
  'documents',
]);

/** Delay before closing hover-peek — avoids flicker near the pin toggle. */
const PEEK_LEAVE_MS = 160;

interface NavItem {
  id: SidebarItemId;
  label: string;
  icon: React.ReactNode;
  path: string;
  module?: string;
}

export const Sidebar: React.FC<{
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen?: boolean;
  isTabletOrMobile?: boolean;
}> = ({
  collapsed, onToggle, mobileOpen = false, isTabletOrMobile = false
}) => {
  const { user, permissions, hasFeature } = useAuth();
  const { t } = useOrganizationSettings();
  const { sidebarLayout } = useUserSidebarLayout();
  const location = useLocation();
  const [peeking, setPeeking] = useState(false);
  const leaveTimerRef = useRef<number | null>(null);

  const role = (user?.role as Role) || Role.EMPLOYEE;

  const clearLeaveTimer = () => {
    if (leaveTimerRef.current != null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  };

  useEffect(() => () => clearLeaveTimer(), []);

  // Pinned open — hover peek is irrelevant.
  useEffect(() => {
    if (!collapsed) {
      clearLeaveTimer();
      setPeeking(false);
    }
  }, [collapsed]);

  const navGroups = useMemo(() => {
    const visibilityById = new Map<string, boolean>();
    const orderBySection = new Map<string, string[]>();
    for (const section of sidebarLayout.sections) {
      orderBySection.set(section.id, section.items.map((i) => i.id));
      for (const item of section.items) {
        visibilityById.set(item.id, item.required ? true : Boolean(item.visible));
      }
    }

    return SIDEBAR_NAV_CATALOG.map((catalogSection) => {
      const orderedIds = orderBySection.get(catalogSection.id) || catalogSection.items.map((i) => i.id);
      const byId = new Map(catalogSection.items.map((item) => [item.id, item]));
      const orderedItems: NavItem[] = [];
      for (const id of orderedIds) {
        const catalogItem = byId.get(id as SidebarItemId);
        if (!catalogItem) continue;
        if (visibilityById.get(catalogItem.id) === false) continue;
        orderedItems.push({
          id: catalogItem.id,
          label: t(catalogItem.labelKey, catalogItem.defaultLabel),
          icon: ITEM_ICONS[catalogItem.id],
          path: catalogItem.path,
          module: catalogItem.module,
        });
      }
      for (const catalogItem of catalogSection.items) {
        if (orderedItems.some((i) => i.id === catalogItem.id)) continue;
        if (visibilityById.get(catalogItem.id) === false) continue;
        orderedItems.push({
          id: catalogItem.id,
          label: t(catalogItem.labelKey, catalogItem.defaultLabel),
          icon: ITEM_ICONS[catalogItem.id],
          path: catalogItem.path,
          module: catalogItem.module,
        });
      }
      return {
        label: t(catalogSection.labelKey, catalogSection.defaultLabel),
        items: orderedItems,
      };
    });
  }, [sidebarLayout, t]);

  const isActive = (path: string) => location.pathname.startsWith(path);

  const canHoverPeek = !isTabletOrMobile && collapsed;
  const visuallyExpanded = isTabletOrMobile || !collapsed || peeking;
  const showPeekOverlay = canHoverPeek && peeking;

  const handleMouseEnter = () => {
    if (!canHoverPeek) return;
    clearLeaveTimer();
    setPeeking(true);
  };

  const handleMouseLeave = () => {
    if (!canHoverPeek) return;
    clearLeaveTimer();
    leaveTimerRef.current = window.setTimeout(() => {
      setPeeking(false);
      leaveTimerRef.current = null;
    }, PEEK_LEAVE_MS);
  };

  const handleToggleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearLeaveTimer();
    // Closing pin: drop peek immediately so it doesn't flash open again.
    if (!collapsed) setPeeking(false);
    onToggle();
  };

  return (
    <aside
      className={[
        'sidebar',
        // Keep `collapsed` while unpinned so layout margin stays compact; peek overrides width in CSS.
        collapsed && !isTabletOrMobile ? 'collapsed' : '',
        showPeekOverlay ? 'sidebar--peek' : '',
        isTabletOrMobile && mobileOpen ? 'mobile-open' : '',
      ].filter(Boolean).join(' ')}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Decorative chess backdrop — lower sidebar only; never intercepts clicks */}
      <div className="sidebar-decor" aria-hidden="true">
        <div className="sidebar-decor__glow" />
        <div className="sidebar-decor__board" />
        <img
          className="sidebar-decor__piece"
          src="/assets/sidebar-chess-king.jpg"
          alt=""
          draggable={false}
        />
      </div>

      <div className="sidebar-logo" style={{
        justifyContent: isTabletOrMobile ? 'space-between' : (visuallyExpanded ? 'flex-start' : 'center'),
        height: 'var(--topbar-height)',
        padding: !visuallyExpanded && !isTabletOrMobile ? '0 10px' : '0 12px',
        background: 'transparent',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
        width: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}>
        <div style={{
          flex: 1,
          width: '100%',
          minWidth: 0,
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: !visuallyExpanded && !isTabletOrMobile ? 'center' : 'flex-start',
        }}>
          <ZitrLogo
            showText={visuallyExpanded}
            darkBg
            height={!visuallyExpanded && !isTabletOrMobile ? 32 : 38}
          />
        </div>
        {isTabletOrMobile && (
          <button
            onClick={handleToggleClick}
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              backgroundColor: 'rgba(255,255,255,0.12)',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#E8FFF6',
              flexShrink: 0,
            }}
            title="Close sidebar"
            aria-label="Close sidebar"
          >
            <ChevronLeft size={16} />
          </button>
        )}
      </div>

      {!isTabletOrMobile && (
        <button
          type="button"
          className="sidebar-collapse-toggle"
          onClick={handleToggleClick}
          onMouseEnter={() => {
            // Keep peek open while interacting with the pin control.
            if (canHoverPeek) {
              clearLeaveTimer();
              setPeeking(true);
            }
          }}
          style={{
            position: 'absolute',
            top: 24,
            right: -12,
            width: 24,
            height: 24,
            borderRadius: '50%',
            backgroundColor: '#E6F6F3',
            border: '1px solid rgba(0,0,0,0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: '#3D5A52',
            zIndex: 110,
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            outline: 'none',
          }}
          title={collapsed ? 'Pin sidebar open' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Pin sidebar open' : 'Collapse sidebar'}
          aria-pressed={!collapsed}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      )}

      <nav className="sidebar-nav">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((item) => {
            if (item.module && OPTIONAL_FEATURE_MODULES.has(item.module) && !hasFeature(item.module)) {
              return false;
            }
            if (item.module && !canUserSeeModule(role, item.module, permissions)) return false;
            return true;
          });
          if (!visibleItems.length) return null;
          return (
            <div key={group.label} style={{ marginBottom: 'var(--space-2)' }}>
              {visibleItems.map((item) => {
                const showLabel = visuallyExpanded;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={`sidebar-item${isActive(item.path) ? ' active' : ''}${item.path === '/settings' ? ' sidebar-item--settings' : ''}`}
                    title={!visuallyExpanded ? item.label : undefined}
                    onClick={() => {
                      if (isTabletOrMobile && mobileOpen) onToggle();
                    }}
                  >
                    <span className="sidebar-item-icon">{item.icon}</span>
                    {showLabel && (
                      <span className="sidebar-item-label">{item.label}</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>
    </aside>
  );
};
