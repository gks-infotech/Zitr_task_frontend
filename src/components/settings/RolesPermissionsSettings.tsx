import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import toast from 'react-hot-toast';
import { Save, RefreshCw } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface RbacPermission {
  id: number;
  code: string;
  resource: string;
  action: string;
  label: string;
  description: string;
}

interface CentralRole {
  id: string;
  slug: string;
  name: string;
  is_system?: boolean;
  is_active?: boolean;
  hardcoded_role?: string;
  hardcoded_role_label?: string;
}

interface HardcodedChoice {
  value: string;
  label: string;
}

const ACTIONS = ['view', 'create', 'update', 'delete'] as const;

const DEFAULT_HARDCODED: HardcodedChoice[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'ceo', label: 'CEO' },
  { value: 'manager', label: 'Manager' },
  { value: 'coordinator', label: 'Coordinator' },
  { value: 'employee', label: 'Employee' },
  { value: 'reviewer', label: 'Reviewer' },
];

export const RolesPermissionsSettings: React.FC = () => {
  const { refreshUser } = useAuth();
  const [roles, setRoles] = useState<CentralRole[]>([]);
  const [catalog, setCatalog] = useState<RbacPermission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(new Set());
  const [hardcodedRole, setHardcodedRole] = useState<string>('');
  const [hardcodedChoices, setHardcodedChoices] = useState<HardcodedChoice[]>(DEFAULT_HARDCODED);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mappingBusy, setMappingBusy] = useState(false);

  const catalogCodes = useMemo(() => new Set(catalog.map((p) => p.code)), [catalog]);

  const resources = useMemo(() => {
    const map = new Map<string, RbacPermission[]>();
    for (const p of catalog) {
      if (!ACTIONS.includes(p.action as typeof ACTIONS[number])) continue;
      const list = map.get(p.resource) || [];
      list.push(p);
      map.set(p.resource, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [catalog]);

  const extras = useMemo(
    () => catalog.filter((p) => !ACTIONS.includes(p.action as typeof ACTIONS[number])),
    [catalog],
  );

  const loadRolesAndCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, catalogRes] = await Promise.all([
        api.get('/rbac/roles/'),
        api.get('/rbac/permissions/'),
      ]);
      const roleList: CentralRole[] = rolesRes.data || [];
      setRoles(roleList);
      setCatalog(catalogRes.data || []);
      if (roleList.length && !selectedRoleId) {
        setSelectedRoleId(roleList[0].id);
      }
    } catch {
      toast.error('Failed to load roles / permissions');
    } finally {
      setLoading(false);
    }
  }, [selectedRoleId]);

  const loadRolePermissions = useCallback(async (roleId: string) => {
    if (!roleId) return;
    try {
      const res = await api.get(`/rbac/roles/${roleId}/permissions/`);
      setSelectedCodes(new Set(res.data.permission_codes || []));
      setHardcodedRole(res.data.hardcoded_role || '');
      if (res.data.hardcoded_role_choices?.length) {
        setHardcodedChoices(res.data.hardcoded_role_choices);
      }
    } catch {
      toast.error('Failed to load role permissions');
    }
  }, []);

  useEffect(() => {
    loadRolesAndCatalog();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (selectedRoleId) loadRolePermissions(selectedRoleId);
  }, [selectedRoleId, loadRolePermissions]);

  const toggleCode = (code: string) => {
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const toggleResourceAll = (resourcePerms: RbacPermission[], enable: boolean) => {
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      for (const p of resourcePerms) {
        if (enable) next.add(p.code);
        else next.delete(p.code);
      }
      return next;
    });
  };

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  const handleMapChange = async (nextHardcoded: string) => {
    if (!selectedRoleId || !nextHardcoded) return;
    setHardcodedRole(nextHardcoded);
    setMappingBusy(true);
    try {
      const res = await api.put(`/rbac/roles/${selectedRoleId}/mapping/`, {
        hardcoded_role: nextHardcoded,
        role_slug: selectedRole?.slug || '',
        role_name: selectedRole?.name || '',
        reseed_permissions: true,
      });
      setSelectedCodes(new Set(res.data.permission_codes || []));
      setRoles((prev) =>
        prev.map((r) =>
          r.id === selectedRoleId
            ? {
                ...r,
                hardcoded_role: nextHardcoded,
                hardcoded_role_label:
                  hardcodedChoices.find((c) => c.value === nextHardcoded)?.label || nextHardcoded,
              }
            : r,
        ),
      );
      toast.success(
        `Mapped to ${hardcodedChoices.find((c) => c.value === nextHardcoded)?.label || nextHardcoded} and loaded default permissions`,
      );
    } catch (err: any) {
      const data = err?.response?.data;
      const fieldErr = data?.hardcoded_role;
      const detail =
        (typeof data?.detail === 'string' && data.detail)
        || (Array.isArray(fieldErr) ? fieldErr.join(' ') : null)
        || (typeof fieldErr === 'string' ? fieldErr : null)
        || 'Failed to save role mapping';
      toast.error(detail);
    } finally {
      setMappingBusy(false);
    }
  };

  const handleSave = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    try {
      // Drop codes for modules not in the entitled catalog
      const codesToSave = Array.from(selectedCodes).filter(
        (c) =>
          catalogCodes.has(c) ||
          ['zitrflow.config', 'zitrflow.manage', 'zitrflow.view'].includes(c),
      );
      await api.put(`/rbac/roles/${selectedRoleId}/permissions/`, {
        permission_codes: codesToSave,
        role_slug: selectedRole?.slug || '',
        role_name: selectedRole?.name || '',
      });
      toast.success('Role permissions saved');
      // Reload effective codes so UI gates match the matrix immediately for this session
      await refreshUser();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save permissions');
    } finally {
      setSaving(false);
    }
  };

  const handleReseed = async () => {
    try {
      await api.post('/rbac/reseed/');
      toast.success('Default permissions applied for empty roles');
      await loadRolesAndCatalog();
      if (selectedRoleId) await loadRolePermissions(selectedRoleId);
    } catch {
      toast.error('Reseed failed');
    }
  };

  if (loading) return <div style={{ padding: 24 }}>Loading roles & permissions…</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20, gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Roles & Permissions</h2>
          <p style={{ margin: '6px 0 0', color: 'var(--color-text-secondary)', fontSize: 14 }}>
            Map each User-service role to a Zitrflow role type (Admin / CEO / Manager / Employee…), then adjust permissions.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={handleReseed}>
            <RefreshCw size={14} /> Seed empties
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving || !selectedRoleId}>
            <Save size={14} /> {saving ? 'Saving…' : 'Save permissions'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
        <div style={{ width: 220, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-tertiary)', marginBottom: 4, textTransform: 'uppercase' }}>
            User-service roles
          </div>
          {roles.map((role) => (
            <button
              key={role.id}
              type="button"
              onClick={() => setSelectedRoleId(role.id)}
              style={{
                textAlign: 'left',
                padding: '10px 12px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
                background: selectedRoleId === role.id ? 'var(--color-primary-50)' : 'transparent',
                color: selectedRoleId === role.id ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                fontWeight: selectedRoleId === role.id ? 600 : 500,
              }}
            >
              <div>{role.name || role.slug}</div>
              <div style={{ fontSize: 11, opacity: 0.7 }}>
                {role.hardcoded_role_label || role.hardcoded_role
                  ? `→ ${role.hardcoded_role_label || role.hardcoded_role}`
                  : 'Not mapped'}
              </div>
            </button>
          ))}
          {!roles.length && (
            <p style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No roles found from User service.</p>
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0, overflowX: 'auto' }}>
          {selectedRoleId ? (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  marginBottom: 16,
                  padding: '12px 14px',
                  background: 'var(--color-bg-secondary, #f8fafc)',
                  borderRadius: 8,
                  flexWrap: 'wrap',
                }}
              >
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Map “{selectedRole?.name || selectedRole?.slug}” to Zitrflow type
                </label>
                <select
                  value={hardcodedRole}
                  disabled={mappingBusy}
                  onChange={(e) => handleMapChange(e.target.value)}
                  style={{
                    minWidth: 180,
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: '1px solid var(--color-border, #e5e7eb)',
                    background: 'var(--color-surface)',
                  }}
                >
                  <option value="">Select type…</option>
                  {hardcodedChoices.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                {mappingBusy && <span style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>Applying defaults…</span>}
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border, #e5e7eb)', textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px' }}>Resource</th>
                    {ACTIONS.map((a) => (
                      <th key={a} style={{ padding: '8px 10px', textTransform: 'capitalize' }}>{a}</th>
                    ))}
                    <th style={{ padding: '8px 10px' }}>All</th>
                  </tr>
                </thead>
                <tbody>
                  {resources.map(([resource, perms]) => {
                    const byAction = Object.fromEntries(perms.map((p) => [p.action, p]));
                    const allOn = ACTIONS.every((a) => byAction[a] && selectedCodes.has(byAction[a].code));
                    return (
                      <tr key={resource} style={{ borderBottom: '1px solid var(--color-border, #f0f0f0)' }}>
                        <td style={{ padding: '8px 10px', fontWeight: 500, textTransform: 'capitalize' }}>
                          {resource.replace(/_/g, ' ')}
                        </td>
                        {ACTIONS.map((a) => {
                          const p = byAction[a];
                          if (!p) return <td key={a} style={{ padding: '8px 10px' }}>—</td>;
                          return (
                            <td key={a} style={{ padding: '8px 10px' }}>
                              <input
                                type="checkbox"
                                checked={selectedCodes.has(p.code)}
                                onChange={() => toggleCode(p.code)}
                              />
                            </td>
                          );
                        })}
                        <td style={{ padding: '8px 10px' }}>
                          <input
                            type="checkbox"
                            checked={allOn}
                            onChange={(e) => toggleResourceAll(perms, e.target.checked)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {extras.length > 0 && (
                <div style={{ marginTop: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, textTransform: 'uppercase', color: 'var(--color-text-tertiary)' }}>
                    Aggregate
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {extras.map((p) => (
                      <label key={p.code} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                        <input
                          type="checkbox"
                          checked={selectedCodes.has(p.code)}
                          onChange={() => toggleCode(p.code)}
                        />
                        <span>
                          <strong>{p.label}</strong>
                          <span style={{ color: 'var(--color-text-tertiary)', marginLeft: 8 }}>{p.code}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p style={{ color: 'var(--color-text-tertiary)' }}>Select a role to map and edit permissions.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default RolesPermissionsSettings;
