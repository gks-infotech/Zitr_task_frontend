import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink, Plus } from 'lucide-react';
import { buildTenantWorkspaceLoginUrl } from '../lib/portal';
import {
  clearPlatformSession,
  fetchPlatformTenants,
  PlatformTenant,
} from './platformApi';
import './platform.css';

function initial(name: string) {
  return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

const PlatformTenantsPage: React.FC = () => {
  const navigate = useNavigate();
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPlatformTenants();
      setTenants(data.results);
    } catch (err: any) {
      if (err?.response?.status === 401) {
        clearPlatformSession();
        navigate('/platform/login', { replace: true });
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => { void load(); }, [load]);

  return (
    <>
      <div className="pa-page-head">
        <div>
          <h1>Tenants</h1>
          <p>All organizations in the public registry and their schema status.</p>
        </div>
        <Link to="/platform/tenants/create" className="pa-btn-primary">
          <Plus size={16} /> New tenant
        </Link>
      </div>

      <section className="pa-card">
        {loading ? <p className="pa-empty">Loading…</p> : null}
        {!loading && tenants.length === 0 ? (
          <p className="pa-empty">No tenants yet. Create one to provision a company schema.</p>
        ) : null}
        {tenants.length > 0 ? (
          <table className="pa-table">
            <thead>
              <tr>
                <th>TENANT</th>
                <th>SCHEMA</th>
                <th>STATUS</th>
                <th>USERS</th>
                <th>LOGIN</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((t) => {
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
                        <div className="pa-avatar">{initial(t.name || t.subdomain || '')}</div>
                        <div>
                          <strong>{t.name}</strong>
                          <span className="pa-muted-host">
                            {t.domain || t.portal_host || `${t.subdomain}.localhost`}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td><code>{t.schema_name}</code></td>
                    <td>
                      <span className={`pa-badge ${t.is_active ? 'active' : 'inactive'}`}>
                        {t.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>{t.user_count || 0} / {t.seat_limit || 10}</td>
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
    </>
  );
};

export default PlatformTenantsPage;
