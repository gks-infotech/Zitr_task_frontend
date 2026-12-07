import React, { useEffect, useState } from 'react';
import { Mail, Shield, User } from 'lucide-react';
import { clearPlatformSession, fetchPlatformAuditLogs, PlatformAuditEvent, readPlatformAdmin } from './platformApi';
import './platform.css';

function profileInitials(name?: string | null, email?: string | null) {
  const fromName = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  if (fromName) return fromName;
  const fromEmail = (email || '').trim().charAt(0).toUpperCase();
  return fromEmail || 'PA';
}

function formatWhen(iso: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function actionLabel(action: string) {
  const map: Record<string, string> = {
    'platform.login': 'Platform login',
    'tenant.created': 'Tenant created',
    'tenant.updated': 'Tenant updated',
    'tenant.deleted': 'Tenant deleted',
    'tenant.self_registered': 'Self-registration',
  };
  return map[action] || action;
}

export const PlatformAuditPage: React.FC = () => {
  const [rows, setRows] = useState<PlatformAuditEvent[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchPlatformAuditLogs(150);
        if (!cancelled) {
          setRows(data.results);
          setCount(data.count);
        }
      } catch (err: any) {
        if (err?.response?.status === 401) {
          clearPlatformSession();
          window.location.assign('/platform/login');
          return;
        }
        if (!cancelled) {
          setError(err?.response?.data?.detail || 'Could not load audit logs.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <div className="pa-page-head">
        <div>
          <h1>Audit Logs</h1>
          <p>Platform-level activity across tenants and admin actions.</p>
        </div>
      </div>

      {error ? <div className="pa-error">{error}</div> : null}

      <section className="pa-card">
        {loading ? (
          <p className="pa-empty">Loading audit events…</p>
        ) : rows.length === 0 ? (
          <p className="pa-empty">No audit events yet.</p>
        ) : (
          <>
            <div className="pa-card-head" style={{ marginBottom: 12 }}>
              <div>
                <h2>Recent activity</h2>
                <p>{count} event{count === 1 ? '' : 's'} recorded.</p>
              </div>
            </div>
            <div className="pa-table-wrap">
              <table className="pa-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Subject</th>
                    <th>Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((ev) => (
                    <tr key={ev.id}>
                      <td className="pa-audit-when">{formatWhen(ev.created_at)}</td>
                      <td>
                        <span className="pa-audit-action">{actionLabel(ev.action)}</span>
                      </td>
                      <td>
                        <div className="pa-audit-actor">
                          <strong>{ev.actor_name || '—'}</strong>
                          <span>{ev.actor_email || '—'}</span>
                        </div>
                      </td>
                      <td><code>{ev.subject || '—'}</code></td>
                      <td>{ev.detail || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  );
};

export const PlatformProfilePage: React.FC = () => {
  const admin = readPlatformAdmin();
  const name = admin?.name || 'Platform Admin';
  const email = admin?.email || '—';
  const role = admin?.is_superadmin ? 'Super Admin' : 'Platform Admin';
  const initials = profileInitials(admin?.name, admin?.email);

  return (
    <div className="pa-profile-page">
      <div className="pa-page-head pa-profile-page-head">
        <h1>My Profile</h1>
        <p>View your personal information and account details.</p>
      </div>

      <section className="pa-card pa-profile-info-card">
        <div className="pa-card-head">
          <h2>Personal Information</h2>
        </div>

        <div className="pa-profile-summary">
          <div className="pa-profile-avatar" aria-hidden>{initials}</div>
          <div>
            <h3 className="pa-profile-name">{name}</h3>
            <span className="pa-badge active">{role}</span>
          </div>
        </div>

        <div className="pa-profile-details">
          <div className="pa-profile-field">
            <span className="pa-profile-field-label">
              <User size={14} /> Full Name
            </span>
            <span className="pa-profile-field-value">{name}</span>
          </div>
          <div className="pa-profile-field">
            <span className="pa-profile-field-label">
              <Mail size={14} /> Email Address
            </span>
            <span className="pa-profile-field-value">{email}</span>
          </div>
          <div className="pa-profile-field">
            <span className="pa-profile-field-label">
              <Shield size={14} /> Role
            </span>
            <span className="pa-profile-field-value">{role}</span>
          </div>
        </div>
      </section>
    </div>
  );
};
