import React, { createContext, useContext, useMemo } from 'react';
import { Company } from '../lib/permissions';
import { useAuth } from './AuthContext';

/**
 * Tenant branding / company metadata.
 */
interface TenantContextType {
  company: Company | null;
  projectLabel: string;
  taskLabel: string;
  stageLabel: string;
  clientLabel: string;
  productLabel: string;
  departmentLabel: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  timezone: string;
  currency: string;
  dateFormat: string;
  language: string;
}

const TenantContext = createContext<TenantContextType | null>(null);

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { company } = useAuth();

  const value: TenantContextType = useMemo(() => ({
    company,
    projectLabel: company?.project_label || 'Project',
    taskLabel: company?.task_label || 'Task',
    stageLabel: company?.stage_label || 'Stage',
    clientLabel: company?.client_label || 'Client',
    productLabel: company?.product_label || 'Product',
    departmentLabel: company?.department_label || 'Department',
    tagline: company?.tagline || 'Where Work Flows Into Process.',
    primaryColor: company?.primary_color || '#04A983',
    accentColor: company?.accent_color || '#059669',
    timezone: company?.timezone || 'UTC',
    currency: company?.currency || 'USD',
    dateFormat: company?.date_format || 'YYYY-MM-DD',
    language: company?.language || 'en',
  }), [company]);

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
};

export const useTenant = () => {
  const ctx = useContext(TenantContext);
  if (!ctx) throw new Error('useTenant must be used within TenantProvider');
  return ctx;
};
