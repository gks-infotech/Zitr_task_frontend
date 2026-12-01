// Role and permission definitions matching Django backend RBAC

export enum Role {
  ADMIN = 'admin',
  CEO = 'ceo',
  MANAGER = 'manager',
  COORDINATOR = 'coordinator',
  EMPLOYEE = 'employee',
  REVIEWER = 'reviewer',
}

/** Leadership roles with company-wide dashboard / revenue visibility */
export const MANAGER_LIKE_ROLES: Role[] = [Role.ADMIN, Role.CEO, Role.MANAGER];

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  central_role_id?: string | null;
  role_slug?: string;
  role_name?: string;
  designation: string | null;
  department: string | null;
  team: string | null;
  avatar_url: string;
  phone: string;
  is_active: boolean;
  initials: string;
  is_admin: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  logo_url: string;
  primary_color: string;
  accent_color: string;
  project_label: string;
  task_label: string;
  stage_label: string;
  client_label: string;
  product_label?: string;
  department_label?: string;
  is_active: boolean;
  timezone: string;
  currency?: string;
  date_format?: string;
  language?: string;
  tagline: string;
  enabled_modules?: string[];
  preferences?: any;
}

/** Capability keys used by PermissionGate — mapped to zitrflow.* codes */
export type Capability =
  | 'canCreateProject'
  | 'canEditProject'
  | 'canDeleteProject'
  | 'canCreateTask'
  | 'canEditTask'
  | 'canDeleteTask'
  | 'canCancelTask'
  | 'canCreateProductTypes'
  | 'canEditProductTypes'
  | 'canDeleteProductTypes'
  | 'canCreateWorkflows'
  | 'canEditWorkflows'
  | 'canDeleteWorkflows'
  | 'canCreateStages'
  | 'canEditStages'
  | 'canDeleteStages'
  | 'canManageProductTypes'
  | 'canManageWorkflows'
  | 'canManageStages'
  | 'canCreateFollowUps'
  | 'canEditFollowUps'
  | 'canManageFollowUps'
  | 'canDeleteFollowUps'
  | 'canCreateComments'
  | 'canEditComments'
  | 'canDeleteComments'
  | 'canCreateSubtask'
  | 'canEditSubtask'
  | 'canDeleteSubtask'
  | 'canCreateDocument'
  | 'canEditDocument'
  | 'canDeleteDocument'
  | 'canCreateReviews'
  | 'canEditReviews'
  | 'canManageReviews'
  | 'canDeleteReviews'
  | 'canCreateChecklists'
  | 'canEditChecklists'
  | 'canDeleteChecklists'
  | 'canManageChecklists'
  | 'canInviteUsers'
  | 'canEditUsers'
  | 'canDeleteUsers'
  | 'canCreateStatusReasons'
  | 'canEditStatusReasons'
  | 'canDeleteStatusReasons'
  | 'canManageStatusReasons'
  | 'canViewRevenue'
  | 'canAccessSettings'
  | 'canViewAuditLog';

/** Maps UI capabilities → required permission codes (any match grants). */
export const CAPABILITY_CODES: Record<Capability, string[]> = {
  canCreateProject: ['zitrflow.projects.create'],
  canEditProject: ['zitrflow.projects.update'],
  canDeleteProject: ['zitrflow.projects.delete'],
  canCreateTask: ['zitrflow.tasks.create'],
  canEditTask: ['zitrflow.tasks.update'],
  canDeleteTask: ['zitrflow.tasks.delete'],
  canCancelTask: ['zitrflow.tasks.delete', 'zitrflow.tasks.update'],
  canCreateProductTypes: ['zitrflow.product_types.create'],
  canEditProductTypes: ['zitrflow.product_types.update'],
  canDeleteProductTypes: ['zitrflow.product_types.delete'],
  canCreateWorkflows: ['zitrflow.workflows.create'],
  canEditWorkflows: ['zitrflow.workflows.update'],
  canDeleteWorkflows: ['zitrflow.workflows.delete'],
  canCreateStages: ['zitrflow.stages.create'],
  canEditStages: ['zitrflow.stages.update'],
  canDeleteStages: ['zitrflow.stages.delete'],
  canManageProductTypes: ['zitrflow.product_types.create'],
  canManageWorkflows: ['zitrflow.workflows.create'],
  canManageStages: ['zitrflow.stages.create'],
  canCreateFollowUps: ['zitrflow.followups.create'],
  canEditFollowUps: ['zitrflow.followups.update'],
  canManageFollowUps: ['zitrflow.followups.create'],
  canDeleteFollowUps: ['zitrflow.followups.delete'],
  canCreateComments: ['zitrflow.comments.create'],
  canEditComments: ['zitrflow.comments.update'],
  canDeleteComments: ['zitrflow.comments.delete'],
  canCreateSubtask: ['zitrflow.subtasks.create'],
  canEditSubtask: ['zitrflow.subtasks.update'],
  canDeleteSubtask: ['zitrflow.subtasks.delete'],
  canCreateDocument: ['zitrflow.documents.create'],
  canEditDocument: ['zitrflow.documents.update'],
  canDeleteDocument: ['zitrflow.documents.delete'],
  canCreateReviews: ['zitrflow.reviews.create'],
  canEditReviews: ['zitrflow.reviews.update'],
  canManageReviews: ['zitrflow.reviews.create'],
  canDeleteReviews: ['zitrflow.reviews.delete'],
  canCreateChecklists: ['zitrflow.checklists.create'],
  canEditChecklists: ['zitrflow.checklists.update'],
  canDeleteChecklists: ['zitrflow.checklists.delete'],
  canManageChecklists: ['zitrflow.checklists.create'],
  canInviteUsers: ['zitrflow.org_users.create'],
  canEditUsers: ['zitrflow.org_users.update'],
  canDeleteUsers: ['zitrflow.org_users.delete'],
  canCreateStatusReasons: ['zitrflow.status_reasons.create'],
  canEditStatusReasons: ['zitrflow.status_reasons.update'],
  canDeleteStatusReasons: ['zitrflow.status_reasons.delete'],
  canManageStatusReasons: [
    'zitrflow.status_reasons.create',
    'zitrflow.status_reasons.update',
  ],
  canViewRevenue: ['zitrflow.reports.view', 'zitrflow.manage'],
  canAccessSettings: [
    'zitrflow.settings.view',
    'zitrflow.settings.update',
    'zitrflow.config',
  ],
  canViewAuditLog: ['zitrflow.activity_log.view'],
};

/** @deprecated Role matrix kept only as offline fallback when permissions[] is empty */
export const ROLE_PERMISSIONS: Record<Capability, Role[]> = {
  canCreateProject: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR],
  canEditProject: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR],
  canDeleteProject: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canCreateTask: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canEditTask: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canDeleteTask: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canCancelTask: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canCreateProductTypes: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canEditProductTypes: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canDeleteProductTypes: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canCreateWorkflows: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canEditWorkflows: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canDeleteWorkflows: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canCreateStages: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR],
  canEditStages: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR],
  canDeleteStages: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canManageProductTypes: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canManageWorkflows: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canManageStages: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR],
  canCreateFollowUps: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canEditFollowUps: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canManageFollowUps: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canDeleteFollowUps: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canCreateComments: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE, Role.REVIEWER],
  canEditComments: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canDeleteComments: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canCreateSubtask: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canEditSubtask: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canDeleteSubtask: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canCreateDocument: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canEditDocument: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canDeleteDocument: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canCreateReviews: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canEditReviews: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canManageReviews: [Role.ADMIN, Role.CEO, Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE],
  canDeleteReviews: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canCreateChecklists: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canEditChecklists: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canDeleteChecklists: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canManageChecklists: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canInviteUsers: [Role.ADMIN, Role.CEO],
  canEditUsers: [Role.ADMIN, Role.CEO],
  canDeleteUsers: [Role.ADMIN, Role.CEO],
  canCreateStatusReasons: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canEditStatusReasons: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canDeleteStatusReasons: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canManageStatusReasons: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canViewRevenue: [Role.ADMIN, Role.CEO, Role.MANAGER],
  canAccessSettings: [Role.ADMIN, Role.CEO],
  canViewAuditLog: [Role.ADMIN, Role.CEO, Role.MANAGER],
};

/** Nav / route keys → any of these view codes grants visibility */
const MODULE_CODES: Record<string, string[]> = {
  dashboard: ['zitrflow.projects.view', 'zitrflow.tasks.view', 'zitrflow.reports.view'],
  projects: ['zitrflow.projects.view'],
  tasks: ['zitrflow.tasks.view'],
  'my-tasks': ['zitrflow.tasks.view'],
  subtasks: ['zitrflow.subtasks.view', 'zitrflow.tasks.view'],
  'time-logs': ['zitrflow.time_logs.view'],
  comments: ['zitrflow.comments.view'],
  settings: ['zitrflow.settings.view', 'zitrflow.settings.update', 'zitrflow.config'],
  'audit-log': ['zitrflow.activity_log.view'],
  'activity-log': ['zitrflow.activity_log.view'],
  'product-types': ['zitrflow.product_types.view'],
  'status-reasons': ['zitrflow.status_reasons.view'],
  'temp-users': ['zitrflow.org_users.view', 'zitrflow.settings.view'],
  users: ['zitrflow.org_users.view', 'zitrflow.settings.view'],
  'user-permissions': [
    'zitrflow.user_permissions.view',
    'zitrflow.user_permissions.update',
  ],
  workflows: ['zitrflow.workflows.view'],
  stages: ['zitrflow.stages.view'],
  checklists: ['zitrflow.checklists.view'],
  followups: ['zitrflow.followups.view'],
  organization: ['zitrflow.org_users.view', 'zitrflow.settings.view'],
  reports: ['zitrflow.reports.view'],
  analytics: ['zitrflow.reports.view'],
  'team-workload': ['zitrflow.team_workload.view'],
  reviews: ['zitrflow.reviews.view'],
  documents: ['zitrflow.documents.view'],
  attachments: ['zitrflow.documents.view'],
};

/** Path prefix → MODULE_CODES key (for route guards) */
export const PATH_PERMISSION_MODULES: { prefix: string; module: string }[] = [
  { prefix: '/configuration/product-types', module: 'product-types' },
  { prefix: '/configuration/workflows', module: 'workflows' },
  { prefix: '/configuration/stages', module: 'stages' },
  { prefix: '/configuration/checklists', module: 'checklists' },
  { prefix: '/configuration/status-reasons', module: 'status-reasons' },
  { prefix: '/comments', module: 'comments' },
  { prefix: '/follow-ups', module: 'followups' },
  { prefix: '/reviews', module: 'reviews' },
  { prefix: '/documents', module: 'documents' },
  { prefix: '/attachments', module: 'attachments' },
  { prefix: '/activity-log', module: 'activity-log' },
  { prefix: '/reports', module: 'reports' },
  { prefix: '/analytics', module: 'analytics' },
  { prefix: '/team-workload', module: 'team-workload' },
  { prefix: '/settings', module: 'settings' },
  { prefix: '/organization', module: 'organization' },
  { prefix: '/users/', module: 'user-permissions' },
  { prefix: '/users', module: 'users' },
  { prefix: '/temp-users', module: 'users' },
  { prefix: '/projects', module: 'projects' },
  { prefix: '/tasks', module: 'tasks' },
  { prefix: '/subtasks', module: 'subtasks' },
  { prefix: '/time-logs', module: 'time-logs' },
  { prefix: '/my-tasks', module: 'my-tasks' },
];

/** Nav / route feature keys → product entitlement codes */
export const FEATURE_CODES: Record<string, string> = {
  workflows: 'zitrflow.opt.workflows',
  stages: 'zitrflow.opt.stages',
  followups: 'zitrflow.opt.followups',
  reviews: 'zitrflow.opt.reviews',
  checklists: 'zitrflow.opt.checklists',
  documents: 'zitrflow.opt.documents',
  attachments: 'zitrflow.opt.documents',
};

export function isFeatureEnabled(
  featureKey: string | undefined,
  enabledModules?: string[] | null,
): boolean {
  if (!featureKey) return true;
  const code = FEATURE_CODES[featureKey] || featureKey;
  // Core features are always allowed
  if (code.startsWith('zitrflow.core.')) return true;
  // Optional / unknown feature keys: require explicit entitlement.
  // Empty list must NOT mean "allow all" (that broke production when sync failed).
  if (!enabledModules || enabledModules.length === 0) {
    return false;
  }
  return enabledModules.includes(code);
}

export function hasCode(permissions: string[] | Set<string> | null | undefined, ...codes: string[]): boolean {
  if (!permissions) return false;
  const set = permissions instanceof Set ? permissions : new Set(permissions);
  return codes.some((c) => set.has(c));
}

/**
 * Check a UI capability against effective permission codes.
 * When the server returned a permission list (including empty), honour it —
 * do not fall back to the legacy role matrix (that over-granted Create after
 * matrix changes). Legacy ROLE_PERMISSIONS is only used when permissions is
 * null/undefined (session not hydrated yet).
 */
export function hasPermission(
  userRole: Role,
  permission: Capability,
  permissions?: string[] | Set<string> | null,
): boolean {
  // null/undefined → not hydrated; empty array → hydrated with no codes
  if (permissions != null) {
    const permSize = Array.isArray(permissions)
      ? permissions.length
      : (permissions as Set<string>).size;
    if (permSize > 0) {
      if (hasCode(permissions, 'zitrflow.config')) return true;
      return hasCode(permissions, ...CAPABILITY_CODES[permission]);
    }
    // Explicit empty effective set: admins/CEOs still pass; everyone else denied
    return userRole === Role.ADMIN || userRole === Role.CEO;
  }

  // No permissions loaded — legacy bootstrap only
  if (userRole === Role.ADMIN || userRole === Role.CEO) return true;
  return ROLE_PERMISSIONS[permission].includes(userRole);
}

export function canUserSeeModule(
  role: Role,
  module: string,
  permissions?: string[] | Set<string> | null,
): boolean {
  const codes = MODULE_CODES[module];
  const permSize = permissions
    ? (Array.isArray(permissions) ? permissions.length : (permissions as Set<string>).size)
    : 0;
  // When fine-grained permissions exist, require an explicit view code.
  if (codes && permSize > 0) {
    if (hasCode(permissions, 'zitrflow.config')) return true;
    return hasCode(permissions, ...codes);
  }
  // No matrix loaded yet — legacy role-based hiding
  if (role === Role.ADMIN || role === Role.CEO) return true;
  const hiddenModules: Record<string, Role[]> = {
    settings: [Role.MANAGER, Role.COORDINATOR, Role.EMPLOYEE, Role.REVIEWER],
    'audit-log': [Role.COORDINATOR, Role.EMPLOYEE, Role.REVIEWER],
    'activity-log': [Role.COORDINATOR, Role.EMPLOYEE, Role.REVIEWER],
    'product-types': [Role.EMPLOYEE, Role.REVIEWER],
    workflows: [Role.EMPLOYEE, Role.REVIEWER],
    stages: [Role.EMPLOYEE, Role.REVIEWER],
    organization: [Role.EMPLOYEE, Role.REVIEWER],
    reports: [Role.EMPLOYEE, Role.REVIEWER],
    comments: [],
    'status-reasons': [Role.EMPLOYEE, Role.REVIEWER],
    'temp-users': [Role.EMPLOYEE, Role.REVIEWER, Role.COORDINATOR],
    users: [Role.EMPLOYEE, Role.REVIEWER, Role.COORDINATOR],
    'user-permissions': [Role.EMPLOYEE, Role.MANAGER, Role.COORDINATOR, Role.REVIEWER],
  };
  return !hiddenModules[module]?.includes(role);
}
