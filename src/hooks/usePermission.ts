import { useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  Role,
  Capability,
  hasPermission,
  hasCode,
} from '../lib/permissions';

export type PermissionAction = 'view' | 'create' | 'update' | 'edit' | 'delete';

/**
 * Central RBAC helper — always prefer effective codes from /auth/me/
 * (AuthContext.permissions), which track the Roles & Permissions matrix.
 */
export function usePermission() {
  const { user, permissions, refreshUser } = useAuth();
  const role = (user?.role as Role) || Role.EMPLOYEE;

  const can = useCallback(
    (capability: Capability) =>
      !!user && hasPermission(role, capability, permissions),
    [user, role, permissions],
  );

  const canCode = useCallback(
    (...codes: string[]) => {
      if (!user) return false;
      if (hasCode(permissions, 'zitrflow.config')) return true;
      return hasCode(permissions, ...codes);
    },
    [user, permissions],
  );

  /** Resource + action against zitrflow.{resource}.{view|create|update|delete} */
  const canAction = useCallback(
    (resource: string, action: PermissionAction) => {
      const normalized = action === 'edit' ? 'update' : action;
      return canCode(`zitrflow.${resource}.${normalized}`);
    },
    [canCode],
  );

  const flags = useMemo(
    () => ({
      canCreateTask: can('canCreateTask'),
      canEditTask: can('canEditTask'),
      canDeleteTask: can('canDeleteTask'),
      canCreateProject: can('canCreateProject'),
      canEditProject: can('canEditProject'),
      canDeleteProject: can('canDeleteProject'),
      canCreateStages: can('canCreateStages'),
      canEditStages: can('canEditStages'),
      canDeleteStages: can('canDeleteStages'),
      canCreateFollowUp: can('canCreateFollowUps'),
      canEditFollowUp: can('canEditFollowUps'),
      canDeleteFollowUp: can('canDeleteFollowUps'),
      canCreateComment: can('canCreateComments'),
      canEditComment: can('canEditComments'),
      canDeleteComment: can('canDeleteComments'),
      canCreateSubtask: can('canCreateSubtask'),
      canEditSubtask: can('canEditSubtask'),
      canDeleteSubtask: can('canDeleteSubtask'),
      canCreateDocument: can('canCreateDocument'),
      canEditDocument: can('canEditDocument'),
      canDeleteDocument: can('canDeleteDocument'),
      canCreateReview: can('canCreateReviews'),
      canCreateReviews: can('canCreateReviews'),
      canEditReview: can('canEditReviews'),
      canDeleteReview: can('canDeleteReviews'),
    }),
    [can],
  );

  return {
    user,
    permissions,
    refreshUser,
    can,
    canCode,
    canAction,
    ...flags,
  };
}

export default usePermission;
