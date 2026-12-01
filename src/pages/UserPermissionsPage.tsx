import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Shield, User as UserIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { hasCode } from '../lib/permissions';
import ConfirmModal from '../components/ConfirmModal';

interface RbacPermission {
  id: number;
  code: string;
  resource: string;
  action: string;
  label: string;
}

interface UserPermissionBreakdown {
  user: {
    id: string;
    email: string;
    full_name: string;
    role: string;
    role_slug: string;
    role_name: string;
  };
  role_permission_codes: string[];
  granted_codes: string[];
  denied_codes: string[];
  effective_permission_codes: string[];
}

const ACTIONS = ['view', 'create', 'update', 'delete'] as const;

function computeEffective(
  roleCodes: Set<string>,
  granted: Set<string>,
  denied: Set<string>,
): Set<string> {
  const effective = new Set(roleCodes);
  granted.forEach((c) => effective.add(c));
  denied.forEach((c) => effective.delete(c));
  return effective;
}

function togglePermission(
  code: string,
  roleCodes: Set<string>,
  granted: Set<string>,
  denied: Set<string>,
): { granted: Set<string>; denied: Set<string> } {
  const effective = computeEffective(roleCodes, granted, denied);
  const isOn = effective.has(code);
  const newGranted = new Set(granted);
  const newDenied = new Set(denied);

  if (isOn) {
    if (roleCodes.has(code)) {
      newDenied.add(code);
    }
    newGranted.delete(code);
  } else if (roleCodes.has(code)) {
    newDenied.delete(code);
  } else {
    newGranted.add(code);
  }

  return { granted: newGranted, denied: newDenied };
}

export const UserPermissionsPage: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user: authUser, permissions, refreshUser } = useAuth();

  const canView = hasCode(
    permissions,
    'zitrflow.user_permissions.view',
    'zitrflow.user_permissions.update',
    'zitrflow.config',
  );
  const canEdit = hasCode(
    permissions,
    'zitrflow.user_permissions.update',
    'zitrflow.config',
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [catalog, setCatalog] = useState<RbacPermission[]>([]);
  const [breakdown, setBreakdown] = useState<UserPermissionBreakdown | null>(null);
  const [granted, setGranted] = useState<Set<string>>(new Set());
  const [denied, setDenied] = useState<Set<string>>(new Set());

  const roleCodes = useMemo(
    () => new Set(breakdown?.role_permission_codes || []),
    [breakdown],
  );

  const effective = useMemo(
    () => computeEffective(roleCodes, granted, denied),
    [roleCodes, granted, denied],
  );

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

  const loadData = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [catalogRes, permRes] = await Promise.all([
        api.get('/rbac/permissions/'),
        api.get(`/rbac/users/${userId}/permissions/`),
      ]);
      setCatalog(catalogRes.data || []);
      const data: UserPermissionBreakdown = permRes.data;
      setBreakdown(data);
      setGranted(new Set(data.granted_codes || []));
      setDenied(new Set(data.denied_codes || []));
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to load user permissions');
      navigate('/users');
    } finally {
      setLoading(false);
    }
  }, [userId, navigate]);

  useEffect(() => {
    if (!canView) {
      toast.error('You do not have permission to view individual user permissions.');
      navigate('/users');
      return;
    }
    loadData();
  }, [canView, loadData, navigate]);

  const handleToggle = (code: string) => {
    if (!canEdit) return;
    const next = togglePermission(code, roleCodes, granted, denied);
    setGranted(next.granted);
    setDenied(next.denied);
  };

  const toggleResourceAll = (resourcePerms: RbacPermission[], enable: boolean) => {
    if (!canEdit) return;
    let nextGranted = new Set(granted);
    let nextDenied = new Set(denied);
    for (const p of resourcePerms) {
      const isOn = computeEffective(roleCodes, nextGranted, nextDenied).has(p.code);
      if (enable && !isOn) {
        const next = togglePermission(p.code, roleCodes, nextGranted, nextDenied);
        nextGranted = next.granted;
        nextDenied = next.denied;
      } else if (!enable && isOn) {
        const next = togglePermission(p.code, roleCodes, nextGranted, nextDenied);
        nextGranted = next.granted;
        nextDenied = next.denied;
      }
    }
    setGranted(nextGranted);
    setDenied(nextDenied);
  };

  const handleSave = async () => {
    if (!userId || !canEdit) return;
    setSaving(true);
    try {
      const res = await api.put(`/rbac/users/${userId}/permissions/`, {
        granted_codes: Array.from(granted),
        denied_codes: Array.from(denied),
      });
      setBreakdown((prev) =>
        prev
          ? {
              ...prev,
              granted_codes: res.data.granted_codes,
              denied_codes: res.data.denied_codes,
              effective_permission_codes: res.data.effective_permission_codes,
            }
          : prev,
      );
      setGranted(new Set(res.data.granted_codes || []));
      setDenied(new Set(res.data.denied_codes || []));
      toast.success('Individual permissions saved');
      setConfirmOpen(false);
      // If editing the signed-in user, refresh session codes so gates update now
      if (authUser?.id && String(authUser.id) === String(userId)) {
        await refreshUser();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save permissions');
    } finally {
      setSaving(false);
    }
  };

  const overrideHint = (code: string) => {
    if (granted.has(code) && !roleCodes.has(code)) return 'Individually added';
    if (denied.has(code)) return 'Individually removed from role';
    if (roleCodes.has(code)) return 'From role';
    return '';
  };

  if (loading || !breakdown) {
    return <div style={{ padding: 40, textAlign: 'center' }}>Loading permissions…</div>;
  }

  const user = breakdown.user;
  const grantedOnly = Array.from(granted).filter((c) => !roleCodes.has(c));
  const deniedFromRole = Array.from(denied).filter((c) => roleCodes.has(c));

  return (
    <div>
      <div className="page-header">
        <div>
          <Link
            to="/users"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              color: 'var(--color-text-tertiary)',
              marginBottom: 8,
              textDecoration: 'none',
            }}
          >
            <ArrowLeft size={14} /> Back to Users
          </Link>
          <h1 className="page-title">Individual Permissions</h1>
          <p className="page-subtitle">
            Permissions from the user&apos;s role are pre-selected. Check or uncheck to add or
            remove permissions for this user only.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setConfirmOpen(true)}
          >
            <Save size={16} /> Save changes
          </button>
        )}
      </div>

      <div className="card" style={{ marginBottom: 20, padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: 'var(--color-primary-50)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary)',
            }}
          >
            <UserIcon size={24} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 16 }}>{user.full_name}</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{user.email}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, fontSize: 13 }}>
              <Shield size={14} color="var(--color-text-tertiary)" />
              <span style={{ textTransform: 'capitalize' }}>
                {user.role_name || user.role.replace('_', ' ')}
              </span>
              <span style={{ color: 'var(--color-text-tertiary)' }}>
                · {effective.size} permission{effective.size === 1 ? '' : 's'} selected
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 20 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--color-border, #e5e7eb)', textAlign: 'left' }}>
              <th style={{ padding: '8px 10px' }}>Resource</th>
              {ACTIONS.map((a) => (
                <th key={a} style={{ padding: '8px 10px', textTransform: 'capitalize' }}>
                  {a}
                </th>
              ))}
              <th style={{ padding: '8px 10px' }}>All</th>
            </tr>
          </thead>
          <tbody>
            {resources.map(([resource, perms]) => {
              const byAction = Object.fromEntries(perms.map((p) => [p.action, p]));
              const allOn = perms.every((p) => effective.has(p.code));
              return (
                <tr key={resource} style={{ borderBottom: '1px solid var(--color-border, #f0f0f0)' }}>
                  <td style={{ padding: '8px 10px', fontWeight: 500, textTransform: 'capitalize' }}>
                    {resource.replace(/_/g, ' ')}
                  </td>
                  {ACTIONS.map((a) => {
                    const p = byAction[a];
                    if (!p) return <td key={a} style={{ padding: '8px 10px' }}>—</td>;
                    const checked = effective.has(p.code);
                    const hint = overrideHint(p.code);
                    return (
                      <td key={a} style={{ padding: '8px 10px' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!canEdit}
                          onChange={() => handleToggle(p.code)}
                          title={hint || p.label}
                          style={
                            granted.has(p.code) && !roleCodes.has(p.code)
                              ? { accentColor: '#059669' }
                              : denied.has(p.code)
                                ? { accentColor: '#dc2626' }
                                : undefined
                          }
                        />
                      </td>
                    );
                  })}
                  <td style={{ padding: '8px 10px' }}>
                    <input
                      type="checkbox"
                      checked={allOn}
                      disabled={!canEdit}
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
              Aggregate permissions
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {extras.map((p) => (
                <label key={p.code} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={effective.has(p.code)}
                    disabled={!canEdit}
                    onChange={() => handleToggle(p.code)}
                    title={overrideHint(p.code) || p.label}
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
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Save individual permissions?"
        message={
          <>
            <p style={{ margin: '0 0 12px' }}>
              You are about to update individual permissions for <strong>{user.full_name}</strong>.
              This will not change permissions for other users with the same role.
            </p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>{grantedOnly.length} individually added permission(s)</li>
              <li>{deniedFromRole.length} individually removed permission(s)</li>
              <li>{effective.size} effective permission(s) after save</li>
            </ul>
          </>
        }
        confirmLabel="Save permissions"
        busy={saving}
        onConfirm={handleSave}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};

export default UserPermissionsPage;
