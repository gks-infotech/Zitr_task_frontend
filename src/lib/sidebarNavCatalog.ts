/**
 * Shared sidebar navigation catalog.
 * Item ids must stay in sync with backend `sidebar_layout_preferences.py`.
 */

export type SidebarSectionId =
  | 'overview'
  | 'execution'
  | 'collaboration'
  | 'intelligence'
  | 'configuration';

export type SidebarItemId =
  | 'dashboard'
  | 'my-tasks'
  | 'projects'
  | 'tasks'
  | 'subtasks'
  | 'time-logs'
  | 'documents'
  | 'followups'
  | 'reviews'
  | 'comments'
  | 'reports'
  | 'team-workload'
  | 'audit-log'
  | 'product-types'
  | 'workflows'
  | 'stages'
  | 'checklists'
  | 'status-reasons'
  | 'users'
  | 'settings';

export type SidebarLayoutItem = {
  id: SidebarItemId;
  visible: boolean;
  required?: boolean;
};

export type SidebarLayoutSection = {
  id: SidebarSectionId;
  items: SidebarLayoutItem[];
};

export type SidebarLayout = {
  sections: SidebarLayoutSection[];
};

export type SidebarCatalogItem = {
  id: SidebarItemId;
  path: string;
  /** Permission / feature module key (omit for always-available items like dashboard). */
  module?: string;
  required?: boolean;
  labelKey: string;
  defaultLabel: string;
};

export type SidebarCatalogSection = {
  id: SidebarSectionId;
  labelKey: string;
  defaultLabel: string;
  items: SidebarCatalogItem[];
};

export const SIDEBAR_NAV_CATALOG: SidebarCatalogSection[] = [
  {
    id: 'overview',
    labelKey: 'nav.overview',
    defaultLabel: 'Overview',
    items: [
      { id: 'dashboard', path: '/dashboard', required: true, labelKey: 'nav.dashboard', defaultLabel: 'Dashboard' },
      { id: 'my-tasks', path: '/my-tasks', module: 'my-tasks', labelKey: 'nav.personal_task', defaultLabel: 'Personal Task' },
    ],
  },
  {
    id: 'execution',
    labelKey: 'nav.execution',
    defaultLabel: 'Execution',
    items: [
      { id: 'projects', path: '/projects', module: 'projects', labelKey: 'nav.projects', defaultLabel: 'Projects' },
      { id: 'tasks', path: '/tasks', module: 'tasks', labelKey: 'nav.tasks', defaultLabel: 'Tasks' },
      { id: 'subtasks', path: '/subtasks', module: 'subtasks', labelKey: 'nav.subtasks', defaultLabel: 'Action' },
      { id: 'time-logs', path: '/time-logs', module: 'time-logs', labelKey: 'nav.time_log', defaultLabel: 'Time Log' },
      { id: 'documents', path: '/documents', module: 'documents', labelKey: 'nav.documents', defaultLabel: 'Documents' },
    ],
  },
  {
    id: 'collaboration',
    labelKey: 'nav.collaboration',
    defaultLabel: 'Collaboration',
    items: [
      { id: 'followups', path: '/follow-ups', module: 'followups', labelKey: 'nav.follow_up', defaultLabel: 'Follow up' },
      { id: 'reviews', path: '/reviews', module: 'reviews', labelKey: 'nav.reviews', defaultLabel: 'Reviews' },
      { id: 'comments', path: '/comments', module: 'comments', labelKey: 'nav.comments', defaultLabel: 'Comments' },
    ],
  },
  {
    id: 'intelligence',
    labelKey: 'nav.intelligence',
    defaultLabel: 'Intelligence',
    items: [
      { id: 'reports', path: '/reports', module: 'reports', labelKey: 'nav.report', defaultLabel: 'Report' },
      { id: 'team-workload', path: '/team-workload', module: 'team-workload', labelKey: 'nav.team_workload', defaultLabel: 'Team Workload' },
      { id: 'audit-log', path: '/activity-log', module: 'audit-log', labelKey: 'nav.activity_log', defaultLabel: 'Activity Log' },
    ],
  },
  {
    id: 'configuration',
    labelKey: 'nav.configuration',
    defaultLabel: 'Configuration',
    items: [
      { id: 'product-types', path: '/configuration/product-types', module: 'product-types', labelKey: 'nav.product_type', defaultLabel: 'Product Type' },
      { id: 'workflows', path: '/configuration/workflows', module: 'workflows', labelKey: 'nav.workflow', defaultLabel: 'Workflow' },
      { id: 'stages', path: '/configuration/stages', module: 'stages', labelKey: 'nav.stage', defaultLabel: 'Stage' },
      { id: 'checklists', path: '/configuration/checklists', module: 'checklists', labelKey: 'nav.checklist', defaultLabel: 'Checklist' },
      { id: 'status-reasons', path: '/configuration/status-reasons', module: 'status-reasons', labelKey: 'nav.status_reasons', defaultLabel: 'Status Reasons' },
      { id: 'users', path: '/users', module: 'users', labelKey: 'nav.users', defaultLabel: 'Users' },
      { id: 'settings', path: '/settings', module: 'settings', required: true, labelKey: 'nav.settings', defaultLabel: 'Settings' },
    ],
  },
];

export function defaultSidebarLayout(): SidebarLayout {
  return {
    sections: SIDEBAR_NAV_CATALOG.map((section) => ({
      id: section.id,
      items: section.items.map((item) => ({
        id: item.id,
        visible: true,
        required: Boolean(item.required),
      })),
    })),
  };
}

export function normalizeSidebarLayout(raw: any): SidebarLayout {
  const fallback = defaultSidebarLayout();
  const sectionsIn = raw?.sections ?? raw?.sidebar_layout?.sections;
  if (!Array.isArray(sectionsIn)) return fallback;

  const bySection = new Map<string, SidebarLayoutItem[]>();
  for (const section of sectionsIn) {
    if (!section || typeof section !== 'object') continue;
    const sectionId = String(section.id || '') as SidebarSectionId;
    const catalog = SIDEBAR_NAV_CATALOG.find((s) => s.id === sectionId);
    if (!catalog) continue;
    const allowed = new Set(catalog.items.map((i) => i.id));
    const required = new Set(catalog.items.filter((i) => i.required).map((i) => i.id));
    const seen = new Set<string>();
    const items: SidebarLayoutItem[] = [];
    if (Array.isArray(section.items)) {
      for (const item of section.items) {
        const id = String(item?.id || '') as SidebarItemId;
        if (!allowed.has(id) || seen.has(id)) continue;
        seen.add(id);
        const isRequired = required.has(id);
        items.push({
          id,
          visible: isRequired ? true : Boolean(item?.visible ?? true),
          required: isRequired,
        });
      }
    }
    for (const catalogItem of catalog.items) {
      if (seen.has(catalogItem.id)) continue;
      items.push({
        id: catalogItem.id,
        visible: true,
        required: Boolean(catalogItem.required),
      });
    }
    bySection.set(sectionId, items);
  }

  return {
    sections: SIDEBAR_NAV_CATALOG.map((section) => ({
      id: section.id,
      items: bySection.get(section.id) || section.items.map((item) => ({
        id: item.id,
        visible: true,
        required: Boolean(item.required),
      })),
    })),
  };
}
