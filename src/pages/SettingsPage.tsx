import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Building, Shield, FolderKanban, 
  CheckSquare, Bell, Clock, Save, KeyRound, Layers, Database, PanelLeft
} from 'lucide-react';
import { useTenant } from '../contexts/TenantContext';
import { useAuth } from '../contexts/AuthContext';
import { useOrganizationSettings } from '../contexts/OrganizationSettingsContext';
import { useUserProjectDefaults } from '../hooks/useUserProjectDefaults';
import { useUserTaskDefaults } from '../hooks/useUserTaskDefaults';
import { Role, hasPermission } from '../lib/permissions';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { OrganizationSettings } from '../components/settings/OrganizationSettings';
import { ProjectDefaultsSettings } from '../components/settings/ProjectDefaultsSettings';
import { TaskPreferencesSettings } from '../components/settings/TaskPreferencesSettings';
import { NotificationSettings } from '../components/settings/NotificationSettings';
import { ReminderScheduleSettings } from '../components/settings/ReminderScheduleSettings';
import { RolesPermissionsSettings } from '../components/settings/RolesPermissionsSettings';
import { CustomFieldsSettings } from '../components/settings/CustomFieldsSettings';
import { MasterDataSettings } from '../components/settings/MasterDataSettings';
import { SidebarLayoutSettings } from '../components/settings/SidebarLayoutSettings';
import { saveUserLocale } from '../lib/userLocaleApi';

/** Company fields that remain organization-scoped (not per-user locale / project defaults). */
const COMPANY_SETTINGS_PAYLOAD_KEYS = [
  'primary_color',
  // accent_color is per-user (see useUserAccentTheme) — never PATCH company with it
  'tagline',
  'project_label',
  'task_label',
  'stage_label',
  'client_label',
  'product_label',
  'department_label',
  'preferences',
] as const;

/** Keys inside company.preferences that are now per-user and must not PATCH the company. */
const PER_USER_PREFERENCE_KEYS = new Set(['project_defaults', 'task_defaults']);

const USER_LOCALE_KEYS = ['timezone', 'currency', 'date_format', 'language'] as const;

function buildCompanySettingsPayload(tenantData: Record<string, any>) {
  const payload: Record<string, any> = {};
  for (const key of COMPANY_SETTINGS_PAYLOAD_KEYS) {
    if (tenantData[key] === undefined) continue;
    if (key === 'preferences' && tenantData.preferences && typeof tenantData.preferences === 'object') {
      const prefs: Record<string, any> = {};
      for (const [prefKey, prefVal] of Object.entries(tenantData.preferences)) {
        if (PER_USER_PREFERENCE_KEYS.has(prefKey)) continue;
        prefs[prefKey] = prefVal;
      }
      payload.preferences = prefs;
      continue;
    }
    payload[key] = tenantData[key];
  }
  return payload;
}

function buildUserLocalePayload(tenantData: Record<string, any>) {
  const payload: Record<string, any> = {};
  for (const key of USER_LOCALE_KEYS) {
    if (tenantData[key] !== undefined && tenantData[key] !== null) {
      payload[key] = tenantData[key];
    }
  }
  return payload;
}

/** Company PATCH returns either a flat company or `{ data: company, status }`. */
function unwrapCompanyResponse(body: any): Record<string, any> | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (body.data && typeof body.data === 'object' && !Array.isArray(body.data) && body.data.id) {
    return body.data;
  }
  if (body.id) return body;
  return null;
}

function errorMessage(err: any, fallback: string): string {
  const msg = err?.response?.data?.message || err?.response?.data?.detail || fallback;
  return typeof msg === 'string' ? msg : fallback;
}

const SETTINGS_TABS = [
  { id: 'organization', path: 'organization', label: 'Organization', icon: <Building size={16} /> },
  { id: 'roles_permissions', path: 'roles-permissions', label: 'Roles & Permissions', icon: <KeyRound size={16} /> },
  { id: 'custom_fields', path: 'custom-fields', label: 'Custom Fields', icon: <Layers size={16} /> },
  { id: 'master_data', path: 'master-data', label: 'Master Data', icon: <Database size={16} /> },
  { id: 'sidebar_layout', path: 'sidebar-layout', label: 'Sidebar Layout', icon: <PanelLeft size={16} /> },
  { id: 'project_defaults', path: 'project-defaults', label: 'Project Defaults', icon: <FolderKanban size={16} /> },
  { id: 'task_preferences', path: 'task-preferences', label: 'Task Preferences', icon: <CheckSquare size={16} /> },
  { id: 'notifications', path: 'notifications', label: 'Notifications', icon: <Bell size={16} /> },
  { id: 'reminders', path: 'reminders', label: 'Reminder Schedule', icon: <Clock size={16} /> },
];

function tabIdFromPathname(pathname: string): string {
  const segment = pathname.replace(/^\/settings\/?/, '').split('/')[0] || 'organization';
  const byPath = SETTINGS_TABS.find((t) => t.path === segment);
  if (byPath) return byPath.id;
  const byId = SETTINGS_TABS.find((t) => t.id === segment);
  return byId?.id || 'organization';
}

const SettingsPage: React.FC = () => {
  const { company: currentCompany } = useTenant();
  const { user, permissions, refreshUser, patchCompany } = useAuth();
  const { applySettings, refreshSettings, settings, t } = useOrganizationSettings();
  const {
    projectDefaults,
    saveProjectDefaults,
    isLoading: projectDefaultsLoading,
  } = useUserProjectDefaults();
  const {
    taskDefaults,
    saveTaskDefaults,
    isLoading: taskDefaultsLoading,
  } = useUserTaskDefaults();
  const navigate = useNavigate();
  const location = useLocation();
  const canAccessSettings = hasPermission(
    (user?.role as Role) || Role.EMPLOYEE,
    'canAccessSettings',
    permissions,
  );
  
  const activeTab = useMemo(() => tabIdFromPathname(location.pathname), [location.pathname]);
  const [tenantData, setTenantData] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  /** Prevent company/user refresh from wiping in-progress edits after the first save. */
  const isDirtyRef = useRef(false);

  useEffect(() => {
    if (!currentCompany) return;
    // Seed / re-sync: company branding + this user's locale / project / task defaults
    if (!tenantData || !isDirtyRef.current) {
      setTenantData({
        ...currentCompany,
        timezone: settings.timezone,
        currency: settings.currency,
        date_format: settings.date_format,
        language: settings.language,
        preferences: {
          ...(currentCompany.preferences || {}),
          project_defaults: projectDefaults,
          task_defaults: taskDefaults,
        },
      });
    }
  }, [currentCompany, settings, projectDefaults, taskDefaults]); // eslint-disable-line react-hooks/exhaustive-deps

  // Normalize bare /settings and removed tabs so deep links stay consistent.
  useEffect(() => {
    if (location.pathname === '/settings' || location.pathname === '/settings/') {
      navigate('/settings/organization', { replace: true });
      return;
    }
    if (location.pathname.includes('/settings/working-days')) {
      navigate('/settings/organization', { replace: true });
    }
  }, [location.pathname, navigate]);

  if (!canAccessSettings) {
    return (
      <div className="empty-state" style={{ marginTop: 100 }}>
        <Shield size={48} color="var(--color-text-tertiary)" style={{ marginBottom: 16 }} />
        <h3 className="empty-state-title">Access Denied</h3>
        <p className="empty-state-desc">You do not have permission to view settings. Contact your Company Admin.</p>
      </div>
    );
  }

  const handleFieldChange = (field: string, value: any) => {
    isDirtyRef.current = true;
    setTenantData((prev: any) => ({
      ...prev,
      [field]: value
    }));
  };

  const handlePreferenceChange = (field: string, value: any) => {
    isDirtyRef.current = true;
    setTenantData((prev: any) => ({
      ...prev,
      preferences: {
        ...(prev.preferences || {}),
        [field]: value
      }
    }));
  };

  const handleSave = async () => {
    if (!tenantData?.id) {
      toast.error('Company settings are not loaded yet');
      return;
    }
    setIsSaving(true);
    try {
      const localePayload = buildUserLocalePayload(tenantData);
      const companyPayload = buildCompanySettingsPayload(tenantData);
      const isOrganizationTab = activeTab === 'organization';
      const isProjectDefaultsTab = activeTab === 'project_defaults';

      let nextLocale = {
        timezone: tenantData.timezone,
        currency: tenantData.currency,
        date_format: tenantData.date_format,
        language: tenantData.language,
      };

      // Per-user Project Defaults (Default Priority, etc.)
      if (isProjectDefaultsTab) {
        const pd = tenantData.preferences?.project_defaults || {};
        try {
          const savedPd = await saveProjectDefaults(pd);
          const nextPd = savedPd?.project_defaults || pd;
          setTenantData((prev: any) => ({
            ...prev,
            ...nextLocale,
            preferences: {
              ...(prev.preferences || {}),
              project_defaults: nextPd,
              task_defaults: prev.preferences?.task_defaults || taskDefaults,
            },
          }));
          isDirtyRef.current = false;
          toast.success('Settings saved successfully');
        } catch (pdErr: any) {
          const status = pdErr?.response?.status;
          const detail =
            pdErr?.response?.data?.message
            || pdErr?.response?.data?.detail
            || (status === 404
              ? 'Project defaults API is unavailable. Restart the Zitr Task backend and try again.'
              : 'Failed to save project defaults');
          toast.error(typeof detail === 'string' ? detail : 'Failed to save project defaults');
        }
        return;
      }

      // Per-user Task Preferences (Default Priority, etc.)
      const isTaskPreferencesTab = activeTab === 'task_preferences';
      if (isTaskPreferencesTab) {
        const td = tenantData.preferences?.task_defaults || {};
        try {
          const savedTd = await saveTaskDefaults(td);
          const nextTd = savedTd?.task_defaults || td;
          setTenantData((prev: any) => ({
            ...prev,
            ...nextLocale,
            preferences: {
              ...(prev.preferences || {}),
              project_defaults: prev.preferences?.project_defaults || projectDefaults,
              task_defaults: nextTd,
            },
          }));
          isDirtyRef.current = false;
          toast.success('Settings saved successfully');
        } catch (tdErr: any) {
          const status = tdErr?.response?.status;
          const detail =
            tdErr?.response?.data?.message
            || tdErr?.response?.data?.detail
            || (status === 404
              ? 'Task preferences API is unavailable. Restart the Zitr Task backend and try again.'
              : 'Failed to save task preferences');
          toast.error(typeof detail === 'string' ? detail : 'Failed to save task preferences');
        }
        return;
      }

      // Organization branding FIRST — never blocked by per-user locale API failures.
      // Never include locale / project_defaults / task_defaults on the company row.
      const companyPatch = isOrganizationTab
        ? Object.fromEntries(
            Object.entries(companyPayload).filter(([k]) =>
              ['primary_color', 'tagline'].includes(k),
            ),
          )
        : companyPayload;

      let brandingSaved = false;
      if (Object.keys(companyPatch).length > 0) {
        const res = await api.patch(
          `/tenancy/v1/companys-retrieve-update-destroy/${tenantData.id}/`,
          companyPatch,
        );
        if (res?.data?.status === 'failed') {
          toast.error(res.data.message || 'Failed to save settings');
          return;
        }
        const saved = unwrapCompanyResponse(res?.data) || companyPatch;
        brandingSaved = true;
        patchCompany(saved);
        setTenantData((prev: any) => ({
          ...prev,
          ...saved,
          preferences: {
            ...((saved as any).preferences || prev.preferences || {}),
            project_defaults: prev.preferences?.project_defaults || projectDefaults,
            task_defaults: prev.preferences?.task_defaults || taskDefaults,
          },
        }));
      }

      // Locale (timezone / currency / date format / language).
      // Tries user prefs API, then bootstrap, then company PATCH (legacy servers).
      if (isOrganizationTab && Object.keys(localePayload).length > 0) {
        try {
          const { saved: savedLocale, source } = await saveUserLocale(localePayload, {
            companyId: tenantData.id,
          });
          nextLocale = {
            timezone: savedLocale.timezone ?? localePayload.timezone ?? tenantData.timezone,
            currency: savedLocale.currency ?? localePayload.currency ?? tenantData.currency,
            date_format: savedLocale.date_format ?? localePayload.date_format ?? tenantData.date_format,
            language: savedLocale.language ?? localePayload.language ?? tenantData.language,
          };
          applySettings(nextLocale);
          if (source === 'company') {
            patchCompany(nextLocale);
          }
        } catch (localeErr: any) {
          if (brandingSaved) {
            console.warn('[Settings] Locale save failed; branding was saved.', localeErr);
            toast.error(errorMessage(localeErr, 'Branding saved, but locale preferences failed'));
            setIsSaving(false);
            return;
          }
          throw localeErr;
        }
      }

      setTenantData((prev: any) => ({ ...prev, ...nextLocale }));
      isDirtyRef.current = false;
      toast.success('Settings saved successfully');
      try {
        await refreshSettings();
      } catch {
        /* locale refresh optional */
      }
      await refreshUser();
      isDirtyRef.current = false;
    } catch (error: any) {
      toast.error(errorMessage(error, 'Failed to save settings'));
    } finally {
      setIsSaving(false);
    }
  };

  const goToTab = (tabId: string) => {
    const tab = SETTINGS_TABS.find((t) => t.id === tabId);
    navigate(`/settings/${tab?.path || tabId}`);
  };

  if (
    !tenantData
    || (activeTab === 'project_defaults' && projectDefaultsLoading && !tenantData.preferences?.project_defaults)
    || (activeTab === 'task_preferences' && taskDefaultsLoading && !tenantData.preferences?.task_defaults)
  ) {
    return <div style={{ padding: 24 }}>Loading...</div>;
  }

  const hideGlobalSave =
    activeTab === 'roles_permissions'
    || activeTab === 'custom_fields'
    || activeTab === 'master_data'
    || activeTab === 'sidebar_layout';

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 24 }}>
        <div>
          <h1 className="page-title">{t('settings.title', 'Settings & Configuration')}</h1>
          <p className="page-subtitle">{t('settings.subtitle', 'Configure organization preferences and defaults.')}</p>
        </div>
        {!hideGlobalSave && (
          <button className="btn btn-primary" onClick={handleSave} disabled={isSaving}>
            <Save size={16} /> {isSaving ? 'Saving...' : t('settings.save', 'Save Settings')}
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start' }}>
        <div style={{ width: 240, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {SETTINGS_TABS.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => goToTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px',
                borderRadius: 8, border: 'none', background: activeTab === tab.id ? 'var(--color-primary-50)' : 'transparent',
                color: activeTab === tab.id ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                fontWeight: activeTab === tab.id ? 600 : 500,
                textAlign: 'left', cursor: 'pointer', transition: 'all 0.2s', width: '100%'
              }}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          {activeTab === 'organization' && (
            <OrganizationSettings tenant={tenantData} onChange={handleFieldChange} />
          )}

          {activeTab === 'roles_permissions' && (
            <RolesPermissionsSettings />
          )}

          {activeTab === 'custom_fields' && (
            <CustomFieldsSettings />
          )}

          {activeTab === 'master_data' && (
            <MasterDataSettings />
          )}

          {activeTab === 'sidebar_layout' && (
            <SidebarLayoutSettings />
          )}

          {activeTab === 'project_defaults' && (
            <ProjectDefaultsSettings preferences={tenantData.preferences} tenant={tenantData} onChange={handlePreferenceChange} />
          )}

          {activeTab === 'task_preferences' && (
            <TaskPreferencesSettings preferences={tenantData.preferences} tenant={tenantData} onChange={handlePreferenceChange} />
          )}

          {activeTab === 'notifications' && (
            <NotificationSettings preferences={tenantData.preferences} tenant={tenantData} onChange={handlePreferenceChange} />
          )}

          {activeTab === 'reminders' && (
            <ReminderScheduleSettings preferences={tenantData.preferences} onChange={handlePreferenceChange} />
          )}
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
