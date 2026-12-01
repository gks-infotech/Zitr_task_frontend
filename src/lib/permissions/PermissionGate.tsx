import React from 'react';
import { Role, Capability } from './index';
import { usePermission, PermissionAction } from '../../hooks/usePermission';

interface PermissionGateProps {
  roles?: Role[];
  permission?: Capability;
  /** Raw zitrflow.* codes — any match grants */
  codes?: string[];
  /** Convenience: zitrflow.{module}.{view|create|update|delete} */
  module?: string;
  action?: PermissionAction;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Renders children only when the signed-in user has the required permission.
 *
 *   <PermissionGate permission="canCreateTask">…</PermissionGate>
 *   <PermissionGate module="tasks" action="create">…</PermissionGate>
 *   <PermissionGate codes={['zitrflow.documents.create']}>…</PermissionGate>
 */
export const PermissionGate: React.FC<PermissionGateProps> = ({
  roles,
  permission,
  codes,
  module,
  action,
  children,
  fallback = null,
}) => {
  const { user, can, canAction, canCode } = usePermission();

  if (!user) return <>{fallback}</>;

  if (roles && !roles.includes(user.role as Role)) {
    return <>{fallback}</>;
  }

  if (module && action && !canAction(module, action)) {
    return <>{fallback}</>;
  }

  if (codes?.length && !canCode(...codes)) {
    return <>{fallback}</>;
  }

  if (permission && !can(permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

export default PermissionGate;
