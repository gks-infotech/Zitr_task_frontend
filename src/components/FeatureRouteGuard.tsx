import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  FEATURE_CODES,
  PATH_PERMISSION_MODULES,
  Role,
  canUserSeeModule,
  isFeatureEnabled,
} from '../lib/permissions';

/** Map path prefixes to feature keys (optional modules). */
const PATH_FEATURES: { prefix: string; feature: string }[] = [
  { prefix: '/configuration/workflows', feature: 'workflows' },
  { prefix: '/configuration/stages', feature: 'stages' },
  { prefix: '/follow-ups', feature: 'followups' },
  { prefix: '/reviews', feature: 'reviews' },
  { prefix: '/configuration/checklists', feature: 'checklists' },
  { prefix: '/documents', feature: 'documents' },
  { prefix: '/attachments', feature: 'attachments' },
];

/**
 * Redirects to dashboard when the current path requires a disabled optional module
 * or the user lacks the corresponding view permission.
 */
export function FeatureRouteGuard({ children }: { children: React.ReactNode }) {
  const { enabledModules, isLoading, permissions, user } = useAuth();
  const location = useLocation();

  if (isLoading) return <>{children}</>;

  const featureMatch = PATH_FEATURES.find((p) => location.pathname.startsWith(p.prefix));
  if (featureMatch && !isFeatureEnabled(featureMatch.feature, enabledModules)) {
    return <Navigate to="/dashboard" replace />;
  }

  const role = (user?.role as Role) || Role.EMPLOYEE;
  const permMatch = PATH_PERMISSION_MODULES.find((p) =>
    location.pathname.startsWith(p.prefix),
  );
  if (permMatch && !canUserSeeModule(role, permMatch.module, permissions)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

export { FEATURE_CODES };
