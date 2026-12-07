import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Check, CheckCircle2, Copy, ExternalLink, Plus, Users } from 'lucide-react';
import { buildTenantWorkspaceLoginUrl } from '../lib/portal';
import {
  clearPlatformSession,
  fetchPlatformTenants,
  PlatformSummary,
  PlatformTenant,
} from './platformApi';
import './platform.css';

function initial(name: string) {
  return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

const PlatformDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [summary, setSummary] = useState<PlatformSummary>({
    total_tenants: 0,
    active_tenants: 0,
    total_users: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedReg, setCopiedReg] = useState(false);
  const registrationUrl = useMemo(
    () => `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3012'}/onboard`,
    [],
  );
  const copyRegistrationUrl = async () => {
    try {
      await navigator.clipboard.writeText(registrationUrl);
      setCopiedReg(true);
      window.setTimeout(() => setCopiedReg(false), 1600);
    } catch {
      setError('Could not copy registration link.');
    }
  };
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPlatformTenants();
      setTenants(data.results);
      setSummary(data.summary);
    } catch (err: any) {
      const status = err?.response?.status;
      const detail = String(err?.response?.data?.detail || '');
      if (
        status === 401
        || (status === 403 && /invalid platform token|platform admin not found/i.test(detail))
      ) {
        clearPlatformSession();
        navigate('/platform/login', { replace: true });
        return;
      }
      setError(detail || 'Could not load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  const topByUsers = useMemo(
    () => [...tenants].sort((a, b) => (b.user_count || 0) - (a.user_count || 0)).slice(0, 5),
    [tenants],
  );

  return (
    <>
      <div className="pa-page-head">
        <div>
          <h1>Platform Dashboard</h1>
          <p>Monitor tenants, user adoption, and account health at a glance.</p>
        </div>
        <Link to="/platform/tenants/create" className="pa-btn-primary">
          <Plus size={16} /> New tenant
        </Link>
      </div>

      {error ? <div className="pa-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <section className="pa-card pa-portal-card">
        <div className="pa-card-head">
          <div>
            <h2>Company self-registration</h2>
            <p>
              Share this common link. Customers register their company, admin login, schema, and
              subdomain — no invite tokens or expiry.
            </p>
          </div>
        </div>
        <div className="pa-portal-link-row">
          <a className="pa-portal-link" href={registrationUrl} target="_blank" rel="noopener noreferrer">
            {registrationUrl}
          </a>
          <div className="pa-portal-actions">
            <button type="button" className="pa-btn-outline" onClick={copyRegistrationUrl}>
              {copiedReg ? <Check size={16} /> : <Copy size={16} />}
              {copiedReg ? 'Copied' : 'Copy'}
            </button>
            <a className="pa-btn-primary" href={registrationUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} /> Open
            </a>
          </div>
        </div>
      </section>

      <div className="pa-metrics">
        <div className="pa-metric">
          <div className="pa-metric-icon teal"><Building2 size={20} /></div>
          <div>
            <p className="pa-metric-label">Total tenants</p>
            <p className="pa-metric-value">{summary.total_tenants}</p>
          </div>
        </div>
        <div className="pa-metric">
          <div className="pa-metric-icon green"><CheckCircle2 size={20} /></div>
          <div>
            <p className="pa-metric-label">Active tenants</p>
            <p className="pa-metric-value">{summary.active_tenants}</p>
          </div>
        </div>
        <div className="pa-metric">
          <div className="pa-metric-icon blue"><Users size={20} /></div>
          <div>
            <p className="pa-metric-label">Total users</p>
            <p className="pa-metric-value">{summary.total_users}</p>
          </div>
        </div>
      </div>

      <div className="pa-grid-2">
        <section className="pa-card">
          <div className="pa-card-head">
            <div>
              <h2>Tenants & users</h2>
              <p>User count per organization.</p>
            </div>
            <Link to="/platform/tenants" className="pa-btn-outline">View all</Link>
          </div>

          {loading ? <p className="pa-empty">Loading…</p> : null}
          {!loading && tenants.length === 0 ? (
            <p className="pa-empty">No tenants yet. Create one with “+ New tenant”.</p>
          ) : null}

          {tenants.length > 0 ? (
            <table className="pa-table">
              <thead>
                <tr>
                  <th>TENANT</th>
                  <th>STATUS</th>
                  <th>USERS</th>
                  <th>LOGIN</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((t) => {
                  const seats = t.seat_limit || 10;
                  const pct = Math.min(100, Math.round(((t.user_count || 0) / seats) * 100));
                  const host = t.domain || (t.subdomain ? `${t.subdomain}.localhost` : t.schema_name);
                  const loginUrl = buildTenantWorkspaceLoginUrl({
                    subdomain: t.subdomain,
                    domain: t.domain || t.portal_host,
                    schema_name: t.schema_name,
                    portal_url: t.portal_url,
                    login_url: t.login_url,
                  });
                  return (
                    <tr
                      key={t.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/platform/tenants/${t.schema_name}`)}
                    >
                      <td>
                        <div className="pa-tenant-cell">
                          <div className="pa-avatar">{initial(t.name || t.subdomain || t.schema_name)}</div>
                          <div>
                            <strong>{t.subdomain || t.schema_name || t.name}</strong>
                            <span>{host}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`pa-badge ${t.is_active ? 'active' : 'inactive'}`}>
                          {t.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="pa-users-cell">
                          <div className="pa-users-meta">
                            <span>{t.user_count || 0} / {seats} users</span>
                          </div>
                          <div className="pa-bar"><i style={{ width: `${pct}%` }} /></div>
                        </div>
                      </td>
                      <td>
                        <a
                          className="pa-btn-outline pa-btn-sm"
                          href={loginUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ExternalLink size={14} /> Open login
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : null}
        </section>

        <section className="pa-card">
          <div className="pa-card-head">
            <div>
              <h2>Top by users</h2>
              <p>Highest adoption across tenants.</p>
            </div>
          </div>
          {topByUsers.length === 0 ? (
            <p className="pa-empty">No tenant usage yet.</p>
          ) : (
            <div className="pa-rank">
              {topByUsers.map((t, idx) => (
                <div className="pa-rank-row" key={t.id}>
                  <span style={{ width: 18, color: '#9ca3af', fontSize: 13 }}>{idx + 1}</span>
                  <div className="pa-avatar">{initial(t.name || t.subdomain || t.schema_name)}</div>
                  <strong>{t.subdomain || t.schema_name || t.name}</strong>
                  <span>{t.user_count || 0} users</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

    </>
  );
};

export default PlatformDashboardPage;
