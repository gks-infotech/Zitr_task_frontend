import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { buildTenantWorkspaceLoginUrl } from '../lib/portal';
import { clearPlatformSession, fetchTenantDetail, PlatformTenant } from './platformApi';
import './platform.css';

const TenantDetailPage: React.FC = () => {
  const { schemaName = '' } = useParams();
  const navigate = useNavigate();
  const [tenant, setTenant] = useState<PlatformTenant | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchTenantDetail(schemaName);
        if (!cancelled) setTenant(data);
      } catch (err: any) {
        if (err?.response?.status === 401) {
          clearPlatformSession();
          navigate('/platform/login', { replace: true });
          return;
        }
        if (!cancelled) setError(err?.response?.data?.detail || 'Tenant not found.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [schemaName, navigate]);

  const portalLoginUrl = useMemo(() => {
    if (!tenant) return '';
    return buildTenantWorkspaceLoginUrl({
      subdomain: tenant.subdomain,
      domain: tenant.domain || tenant.portal_host,
      schema_name: tenant.schema_name,
      portal_url: tenant.portal_url,
      login_url: tenant.login_url,
    });
  }, [tenant]);

  const copyPortalLink = async () => {
    if (!portalLoginUrl) return;
    try {
      await navigator.clipboard.writeText(portalLoginUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy link. Select and copy manually.');
    }
  };

  if (loading) return <p className="pa-empty">Loading tenant…</p>;
  if (error || !tenant) {
    return (
      <>
        <div className="pa-error">{error || 'Not found'}</div>
        <Link to="/platform/tenants" className="pa-btn-outline" style={{ marginTop: 12 }}>Back to tenants</Link>
      </>
    );
  }

  return (
    <>
      <div className="pa-page-head">
        <div>
          <h1>{tenant.name}</h1>
          <p>
            {tenant.domain || tenant.portal_host || tenant.subdomain}
            {' · '}schema <code>{tenant.schema_name}</code>
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className={`pa-badge ${tenant.is_active ? 'active' : 'inactive'}`}>
            {tenant.is_active ? 'Active' : 'Inactive'}
          </span>
          <Link to="/platform/tenants" className="pa-btn-outline">Back</Link>
        </div>
      </div>

      <section className="pa-card pa-portal-card">
        <div className="pa-card-head">
          <div>
            <h2>Company workspace link</h2>
            <p>
              Open this subdomain to sign in as the company admin
              {tenant.admin_email ? ` (${tenant.admin_email})` : ''} and manage users in this schema.
            </p>
          </div>
        </div>
        <div className="pa-portal-link-row">
          <a
            className="pa-portal-link"
            href={portalLoginUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {portalLoginUrl}
          </a>
          <div className="pa-portal-actions">
            <button type="button" className="pa-btn-outline" onClick={copyPortalLink}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a
              className="pa-btn-primary"
              href={portalLoginUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={16} /> Open login
            </a>
          </div>
        </div>
      </section>

      <div className="pa-grid-2">
        <section className="pa-card">
          <div className="pa-card-head">
            <div>
              <h2>Company profile</h2>
              <p>Registry details stored in the public schema.</p>
            </div>
          </div>
          <dl className="pa-dl">
            <div><dt>Company name</dt><dd>{tenant.name}</dd></div>
            <div><dt>Legal name</dt><dd>{tenant.legal_name || '—'}</dd></div>
            <div><dt>Industry</dt><dd>{tenant.industry_type || '—'}</dd></div>
            <div><dt>Address</dt><dd>{tenant.address || '—'}</dd></div>
            <div><dt>Country</dt><dd>{tenant.country || '—'}</dd></div>
            <div><dt>Timezone</dt><dd>{tenant.timezone || '—'}</dd></div>
            <div><dt>Schema</dt><dd><code>{tenant.schema_name}</code></dd></div>
            <div><dt>Subdomain</dt><dd><code>{tenant.subdomain || '—'}</code></dd></div>
            <div>
              <dt>Domain</dt>
              <dd>
                {portalLoginUrl ? (
                  <a href={portalLoginUrl} target="_blank" rel="noopener noreferrer" className="pa-inline-link">
                    {tenant.domain || tenant.portal_host || '—'}
                  </a>
                ) : (tenant.domain || '—')}
              </dd>
            </div>
            <div><dt>Primary contact</dt><dd>{tenant.primary_contact || '—'}</dd></div>
            <div><dt>Contact email</dt><dd>{tenant.contact_email || '—'}</dd></div>
            <div><dt>Contact phone</dt><dd>{tenant.contact_phone || '—'}</dd></div>
            <div><dt>Admin email</dt><dd>{tenant.admin_email || '—'}</dd></div>
          </dl>
        </section>

        <section className="pa-card">
          <div className="pa-card-head">
            <div>
              <h2>Limits & license</h2>
              <p>Seats, modules, and plan metadata.</p>
            </div>
          </div>
          <dl className="pa-dl">
            <div><dt>Users</dt><dd>{tenant.user_count} / {tenant.max_users || tenant.seat_limit}</dd></div>
            <div><dt>Max branches</dt><dd>{tenant.max_branches ?? '—'}</dd></div>
            <div><dt>Max clients</dt><dd>{tenant.max_clients ?? '—'}</dd></div>
            <div><dt>Max products</dt><dd>{tenant.max_products ?? '—'}</dd></div>
            <div><dt>Max storage</dt><dd>{tenant.max_storage_mb != null ? `${tenant.max_storage_mb} MB` : '—'}</dd></div>
            <div><dt>License key</dt><dd>{tenant.license_key || '—'}</dd></div>
            <div><dt>Plan</dt><dd>{tenant.license_plan || '—'}</dd></div>
            <div><dt>Starts</dt><dd>{tenant.license_starts_at || '—'}</dd></div>
            <div><dt>Ends</dt><dd>{tenant.license_ends_at || '—'}</dd></div>
            <div><dt>Notes</dt><dd>{tenant.license_notes || '—'}</dd></div>
            <div className="pa-dl-modules">
              <dt>Modules</dt>
              <dd>
                {(tenant.enabled_modules || []).length ? (
                  <ul className="pa-module-chips">
                    {(tenant.enabled_modules || []).map((mod) => (
                      <li key={mod} title={mod}>
                        {mod.replace(/^zitrflow\./, '').replace(/^core\./, '')}
                      </li>
                    ))}
                  </ul>
                ) : (
                  'Core only'
                )}
              </dd>
            </div>
          </dl>
          {tenant.logo_url ? (
            <img src={tenant.logo_url} alt="" style={{ maxWidth: 160, marginTop: 12, borderRadius: 8 }} />
          ) : null}
        </section>
      </div>
    </>
  );
};

export default TenantDetailPage;
