import { useOrganizationSettings } from '../contexts/OrganizationSettingsContext';

/**
 * Convenience hook for presentation-layer date/currency formatting
 * driven by Settings → Organization.
 */
export function useOrgFormatters() {
  const { formatDate, formatDateTime, formatCurrency, settings, t } = useOrganizationSettings();
  return { formatDate, formatDateTime, formatCurrency, settings, t };
}
