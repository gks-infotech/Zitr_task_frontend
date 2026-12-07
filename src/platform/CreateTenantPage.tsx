import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Building2, Check, Copy, ExternalLink, Eye, EyeOff, ImageIcon, Info, KeyRound,
  Loader2, Package, ScrollText, Sparkles,
} from 'lucide-react';
import { isValidEmail, normalizeEmailInput } from '../lib/email';
import { buildTenantWorkspaceLoginUrl } from '../lib/portal';
import { checkSubdomain, completeOnboarding, createPlatformTenant } from './platformApi';
import './platform.css';

type CreatedSuccess = {
  name: string;
  schema_name: string;
  subdomain: string;
  domain: string;
  admin_email: string;
  login_url: string;
};

const COUNTRIES = ['India', 'United States', 'United Arab Emirates', 'United Kingdom', 'Singapore', 'Other'];
const TIMEZONES = [
  { value: 'Asia/Kolkata', label: 'India (IST — Asia/Kolkata)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'Asia/Dubai', label: 'UAE (Asia/Dubai)' },
  { value: 'Asia/Singapore', label: 'Singapore (Asia/Singapore)' },
  { value: 'Europe/London', label: 'United Kingdom (Europe/London)' },
  { value: 'America/New_York', label: 'United States (America/New_York)' },
];
const LICENSE_TYPES = ['Standard', 'Starter', 'Growth', 'Business', 'Enterprise'];

function isoToday() {
  return new Date().toISOString().slice(0, 10);
}

function isoPlusYears(years: number) {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

const STEPS = [
  { key: 'company', title: 'Company', hint: 'Company profile & domain', icon: Building2 },
  { key: 'admin', title: 'Admin login', hint: 'Credentials to sign into the tenant portal', icon: KeyRound },
  { key: 'modules', title: 'Modules & limits', hint: 'Features and resource caps', icon: Package },
  { key: 'license', title: 'License', hint: 'Plan dates and notes', icon: ScrollText },
] as const;

type StepKey = typeof STEPS[number]['key'];

function slugifySchema(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_')
    .slice(0, 63);
}

/** Domain/subdomain: letters and numbers only (no spaces or special chars). */
function sanitizeDomainSlug(raw: string) {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 63);
}

function isAlphanumericDomain(value: string) {
  return /^[a-zA-Z0-9]+$/.test(value.trim());
}

type CreateTenantPageProps = {
  /** Common public self-registration (/onboard) — no invite token. */
  publicRegister?: boolean;
  /** @deprecated optional legacy invite token still accepted by API */
  inviteToken?: string;
  inviteCustomerName?: string;
  inviteEmail?: string;
};

const CreateTenantPage: React.FC<CreateTenantPageProps> = ({
  publicRegister = false,
  inviteToken,
  inviteCustomerName = '',
  inviteEmail = '',
}) => {
  const navigate = useNavigate();
  const isPublic = publicRegister || Boolean(inviteToken);
  const [step, setStep] = useState<StepKey>('company');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [domainStatus, setDomainStatus] = useState('');
  const [schemaStatus, setSchemaStatus] = useState('');

  const [companyName, setCompanyName] = useState(inviteCustomerName || '');
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('India');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [schemaName, setSchemaName] = useState('');
  const [schemaTouched, setSchemaTouched] = useState(false);
  const [domain, setDomain] = useState('');
  const [domainTouched, setDomainTouched] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [primaryContact, setPrimaryContact] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const [adminFirstName, setAdminFirstName] = useState('');
  const [adminLastName, setAdminLastName] = useState('');
  const [adminEmail, setAdminEmail] = useState(
    inviteEmail && !inviteEmail.endsWith('.pending') ? normalizeEmailInput(inviteEmail) : '',
  );
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPassword2, setAdminPassword2] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showPass2, setShowPass2] = useState(false);

  const [maxUsers, setMaxUsers] = useState(10);
  const [maxBranches, setMaxBranches] = useState(5);
  const [maxClients, setMaxClients] = useState(500);
  const [maxProducts, setMaxProducts] = useState(1000);
  const [maxStorageMb, setMaxStorageMb] = useState(1024);

  const [licenseKey, setLicenseKey] = useState('');
  const [licensePlan, setLicensePlan] = useState('Standard');
  const [licenseStart, setLicenseStart] = useState(isoToday);
  const [licenseEnd, setLicenseEnd] = useState(() => isoPlusYears(1));
  const [licenseNotes, setLicenseNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [created, setCreated] = useState<CreatedSuccess | null>(null);
  const [copied, setCopied] = useState(false);

  const flowSteps = useMemo(
    () => (isPublic ? STEPS.filter((s) => s.key === 'company' || s.key === 'admin') : [...STEPS]),
    [isPublic],
  );
  const stepIndex = flowSteps.findIndex((s) => s.key === step);
  const isLastFlowStep = stepIndex >= 0 && stepIndex === flowSteps.length - 1;

  const schemaHintOk = useMemo(() => {
    if (!schemaName) return false;
    return /^[a-z][a-z0-9_]{2,62}$/.test(schemaName);
  }, [schemaName]);

  const passwordRules = useMemo(() => ([
    { key: 'length', label: 'At least 8 characters', ok: adminPassword.length >= 8 },
    { key: 'upper', label: 'One uppercase letter (A–Z)', ok: /[A-Z]/.test(adminPassword) },
    { key: 'lower', label: 'One lowercase letter (a–z)', ok: /[a-z]/.test(adminPassword) },
    { key: 'number', label: 'One number (0–9)', ok: /[0-9]/.test(adminPassword) },
    { key: 'special', label: 'One special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(adminPassword) },
  ]), [adminPassword]);

  const passwordStrong = passwordRules.every((r) => r.ok);
  const passwordsMatch = Boolean(adminPassword) && adminPassword === adminPassword2;

  const syncDomainFromCompany = (name: string) => {
    const next = sanitizeDomainSlug(name).slice(0, 30);
    setDomain(next);
    if (next) setSchemaName(slugifySchema(next));
  };

  const onCompanyNameChange = (value: string) => {
    setCompanyName(value);
    if (isPublic && !domainTouched) {
      syncDomainFromCompany(value);
    }
  };

  const onCompanyNameBlur = () => {
    if (!schemaTouched && companyName.trim()) {
      setSchemaName(slugifySchema(companyName));
    }
    if (!isPublic && !domain.trim() && companyName.trim()) {
      setDomain(sanitizeDomainSlug(companyName).slice(0, 30) || sanitizeDomainSlug(slugifySchema(companyName)));
    }
  };

  // Public register: keep hidden schema in sync with domain.
  useEffect(() => {
    if (!isPublic) return;
    const fromDomain = sanitizeDomainSlug(domain);
    if (!fromDomain) return;
    const next = slugifySchema(fromDomain);
    if (next && next !== schemaName) {
      setSchemaName(next);
      setSchemaTouched(false);
    }
  }, [isPublic, domain]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const raw = domain.trim().toLowerCase();
    if (!raw) {
      setDomainStatus('');
      return undefined;
    }
    if (isPublic && !isAlphanumericDomain(raw)) {
      setDomainStatus('Only letters and numbers are allowed (no spaces or special characters).');
      return undefined;
    }
    if (isPublic && raw.length < 3) {
      setDomainStatus('Domain / subdomain must be at least 3 characters.');
      return undefined;
    }
    const slug = raw.includes('.') ? raw.split('.')[0] : raw.replace(/_/g, '-');
    const id = window.setTimeout(async () => {
      try {
        const data = await checkSubdomain(slug);
        setDomainStatus(data.available ? 'Available' : (data.detail || 'Unavailable'));
      } catch {
        setDomainStatus('Could not validate subdomain');
      }
    }, 400);
    return () => window.clearTimeout(id);
  }, [domain, isPublic]);

  useEffect(() => {
    if (isPublic) {
      setSchemaStatus('');
      return undefined;
    }
    const raw = schemaName.trim().toLowerCase();
    if (!raw || !schemaHintOk) {
      setSchemaStatus('');
      return undefined;
    }
    const id = window.setTimeout(async () => {
      try {
        const data = await checkSubdomain(raw, 'schema');
        setSchemaStatus(data.available ? 'Available' : (data.detail || 'Unavailable'));
      } catch {
        setSchemaStatus('Could not validate schema');
      }
    }, 400);
    return () => window.clearTimeout(id);
  }, [schemaName, schemaHintOk, isPublic]);

  const validateStep = (): string | null => {
    if (step === 'company') {
      if (!companyName.trim()) return 'Company name is required.';
      if (!domain.trim()) return 'Domain / subdomain is required.';
      if (isPublic) {
        if (!isAlphanumericDomain(domain)) {
          return 'Domain / subdomain: only letters and numbers are allowed (no spaces or special characters).';
        }
        if (domain.trim().length < 3) {
          return 'Domain / subdomain must be at least 3 characters.';
        }
      }
      if (!isPublic) {
        if (!schemaName.trim() || !schemaHintOk) {
          return 'Schema name: min 3 chars, lowercase letters, numbers, underscores.';
        }
        if (schemaStatus && schemaStatus !== 'Available') {
          return schemaStatus;
        }
      }
      if (domainStatus && domainStatus !== 'Available') {
        return domainStatus;
      }
      const contact = normalizeEmailInput(contactEmail);
      if (contact && !isValidEmail(contact)) return 'Enter a valid contact email.';
    }
    if (step === 'admin') {
      const loginEmail = normalizeEmailInput(adminEmail);
      if (!loginEmail) return 'Login email is required.';
      if (!isValidEmail(loginEmail)) return 'Enter a valid login email.';
      if (!adminPassword) return 'Login password is required.';
      if (!passwordStrong) {
        const missing = passwordRules.filter((r) => !r.ok).map((r) => r.label.toLowerCase());
        return `Password must include: ${missing.join(', ')}.`;
      }
      if (!adminPassword2) return 'Confirm password is required.';
      if (!passwordsMatch) return 'Passwords do not match.';
    }
    if (step === 'modules') {
      if (!maxUsers || maxUsers < 1) return 'Max users must be at least 1.';
      if (!maxBranches || maxBranches < 1) return 'Max branches must be at least 1.';
      if (!maxClients || maxClients < 1) return 'Max clients must be at least 1.';
      if (!maxProducts || maxProducts < 1) return 'Max products must be at least 1.';
      if (!maxStorageMb || maxStorageMb < 1) return 'Max storage must be at least 1 MB.';
    }
    if (step === 'license') {
      if (!licenseEnd.trim()) return 'Expires at is required.';
      if (licenseStart && licenseEnd && licenseEnd < licenseStart) {
        return 'Expires at must be on or after Starts at.';
      }
    }
    return null;
  };

  const goNext = () => {
    const err = validateStep();
    if (err) {
      setError(err);
      return;
    }
    setError('');
    if (stepIndex < flowSteps.length - 1) setStep(flowSteps[stepIndex + 1].key);
  };

  const goBack = () => {
    setError('');
    if (stepIndex === 0) {
      if (!isPublic) navigate('/platform/tenants');
      return;
    }
    setStep(flowSteps[stepIndex - 1].key);
  };

  const adminFullName = [adminFirstName, adminLastName].map((s) => s.trim()).filter(Boolean).join(' ');
  const reviewLabel = (companyName.trim() || schemaName.trim() || domain.trim() || '—');

  const requestCreate = () => {
    const err = validateStep();
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setConfirmOpen(true);
  };

  const submit = async () => {
    setConfirmOpen(false);
    setSaving(true);
    setError('');
    const loginEmail = normalizeEmailInput(adminEmail);
    const contact = normalizeEmailInput(contactEmail) || loginEmail;
    const payload = {
      name: companyName.trim(),
      organization_name: companyName.trim(),
      address: address.trim(),
      country,
      timezone,
      schema_name: schemaName.trim(),
      domain: domain.trim(),
      subdomain: domain.trim(),
      primary_contact: primaryContact.trim() || adminFullName,
      contact_email: contact,
      contact_phone: contactPhone.trim() || adminPhone.trim(),
      admin_email: loginEmail,
      admin_password: adminPassword,
      admin_name: adminFullName || primaryContact.trim() || companyName.trim(),
      seat_limit: maxUsers,
      max_users: maxUsers,
      max_branches: maxBranches,
      max_clients: maxClients,
      max_products: maxProducts,
      max_storage_mb: maxStorageMb,
      license_key: licenseKey.trim(),
      license_plan: licensePlan,
      license_type: licensePlan,
      license_starts_at: licenseStart || undefined,
      license_ends_at: licenseEnd || undefined,
      license_notes: licenseNotes.trim(),
      is_active: isActive,
    };
    try {
      if (isPublic) {
        const result = await completeOnboarding({
          ...(inviteToken ? { token: inviteToken } : {}),
          ...payload,
        });
        const sub = String(result.tenant.subdomain || domain.trim() || schemaName.trim());
        const schema = String(result.tenant.schema_name || schemaName.trim());
        const host = String(result.tenant.domain || result.tenant.portal_host || `${sub}.localhost`);
        const loginUrl = buildTenantWorkspaceLoginUrl({
          subdomain: sub,
          domain: host,
          schema_name: schema,
          portal_url: result.tenant.portal_url,
          login_url: result.login_url || result.tenant.login_url,
        });
        setCreated({
          name: String(result.tenant.name || companyName.trim()),
          schema_name: schema,
          subdomain: sub,
          domain: host,
          admin_email: loginEmail,
          login_url: loginUrl,
        });
        return;
      }

      const result = await createPlatformTenant({
        ...payload,
        logo: logo || undefined,
      });
      const sub = String(result.tenant.subdomain || domain.trim() || schemaName.trim());
      const schema = String(result.tenant.schema_name || schemaName.trim());
      const host = String(result.tenant.domain || result.tenant.portal_host || `${sub}.localhost`);
      const loginUrl = buildTenantWorkspaceLoginUrl({
        subdomain: sub,
        domain: host,
        schema_name: schema,
        portal_url: result.tenant.portal_url,
        login_url: result.tenant.login_url,
      });
      setCreated({
        name: String(result.tenant.name || companyName.trim()),
        schema_name: schema,
        subdomain: sub,
        domain: host,
        admin_email: loginEmail,
        login_url: loginUrl,
      });
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Failed to create tenant.');
    } finally {
      setSaving(false);
    }
  };

  const copyLoginUrl = async () => {
    if (!created?.login_url) return;
    try {
      await navigator.clipboard.writeText(created.login_url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('Could not copy link. Select and copy it manually.');
    }
  };

  const generateStrongPassword = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const nums = '23456789';
    const special = '!@#$%&*';
    const all = upper + lower + nums + special;
    const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
    const required = [pick(upper), pick(lower), pick(nums), pick(special)];
    const rest = Array.from({ length: 12 }, () => pick(all));
    const chars = [...required, ...rest];
    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    const pwd = chars.join('');
    setAdminPassword(pwd);
    setAdminPassword2(pwd);
    setShowPass(true);
    setShowPass2(true);
    setError('');
  };

  const portalHostHint = (() => {
    const raw = (domain || schemaName || 'tenant').trim().toLowerCase();
    const slug = raw.includes('.') ? raw.split('.')[0] : raw.replace(/_/g, '-');
    return `${slug || 'tenant'}.localhost:3012`;
  })();

  if (created) {
    return (
      <>
        <div className="pa-page-head">
          <div>
            <h1>Organization created</h1>
            <p>
              <strong>{created.name}</strong> is ready. Use the company workspace link below to sign in
              with the admin credentials you just set.
            </p>
          </div>
        </div>

        <section className="pa-card pa-portal-card">
          <div className="pa-success-banner" role="status">
            <Check size={18} />
            Tenant provisioned successfully
            {created.schema_name ? <> · schema <code>{created.schema_name}</code></> : null}
          </div>

          <div className="pa-card-head" style={{ marginTop: 14 }}>
            <div>
              <h2>Company workspace link</h2>
              <p>
                Sign in as <strong>{created.admin_email || 'your admin email'}</strong> using the
                password you created. Do not use a bookmarked :3001 link — use this URL.
              </p>
            </div>
          </div>

          <div className="pa-portal-link-row">
            <a
              className="pa-portal-link"
              href={created.login_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {created.login_url}
            </a>
            <div className="pa-portal-actions">
              <button type="button" className="pa-btn-outline" onClick={copyLoginUrl}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <a
                className="pa-btn-primary"
                href={created.login_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={16} /> Open company login
              </a>
            </div>
          </div>

          <dl className="pa-dl" style={{ marginTop: 18 }}>
            <div><dt>Subdomain</dt><dd><code>{created.subdomain}</code></dd></div>
            <div><dt>Domain</dt><dd>{created.domain}</dd></div>
            <div><dt>Admin email</dt><dd>{created.admin_email || '—'}</dd></div>
          </dl>

          <div className="pa-form-footer" style={{ borderTop: '1px solid var(--pa-line)', marginTop: 8 }}>
            {!isPublic ? (
              <button
                type="button"
                className="pa-btn-outline"
                onClick={() => navigate(`/platform/tenants/${created.schema_name}`, { replace: true })}
              >
                View tenant details
              </button>
            ) : (
              <span className="pa-empty" style={{ padding: 0 }}>Keep this link for your team.</span>
            )}
            <a className="pa-btn-primary" href={created.login_url}>
              Continue to login
            </a>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <div className="pa-page-head">
        <div>
          <h1>{isPublic ? 'Register your company' : 'Create tenant'}</h1>
          <p>
            {isPublic
              ? 'Enter company details and admin login. Schema and subdomain are created from your company name.'
              : 'Provision a new organization with portal login, modules, and license.'}
          </p>
        </div>
        {!isPublic ? (
          <Link to="/platform/tenants" className="pa-btn-outline">
            <ArrowLeft size={16} /> Back to tenants
          </Link>
        ) : null}
      </div>

      <div className={`pa-stepper ${isPublic ? 'pa-stepper-2' : ''}`}>
        {flowSteps.map((s, i) => {
          const Icon = s.icon;
          const active = s.key === step;
          const done = i < stepIndex;
          return (
            <button
              key={s.key}
              type="button"
              className={`pa-step ${active ? 'active' : ''} ${done ? 'done' : ''}`}
              onClick={() => {
                if (i <= stepIndex) setStep(s.key);
              }}
            >
              <span className="pa-step-icon">
                {done ? <Check size={16} /> : <Icon size={16} />}
              </span>
              <span className="pa-step-text">
                <strong>{s.title}</strong>
                <small>{s.hint}</small>
              </span>
            </button>
          );
        })}
      </div>

      {error ? <div className="pa-error" style={{ marginBottom: 14 }}>{error}</div> : null}

      <section className="pa-card pa-form-card">
        {step === 'company' && (
          <>
            <div className="pa-card-head">
              <div>
                <h2>Company profile</h2>
                <p>Basic identity used across the ERP portal and modules.</p>
              </div>
            </div>

            <div className="pa-form-grid">
              <div className="pa-form-main">
                <label className="pa-field pa-field-full">
                  <span>Company Name <em>*</em></span>
                  <input
                    value={companyName}
                    onChange={(e) => onCompanyNameChange(e.target.value)}
                    onBlur={onCompanyNameBlur}
                    placeholder="Acme Technologies"
                  />
                </label>
                <label className="pa-field pa-field-full">
                  <span>Address</span>
                  <textarea
                    rows={3}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, city, state, postal code"
                  />
                </label>
                <label className="pa-field">
                  <span>Country</span>
                  <select value={country} onChange={(e) => setCountry(e.target.value)}>
                    {COUNTRIES.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </label>
                <label className="pa-field">
                  <span>Timezone</span>
                  <select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                    {TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>{tz.label}</option>
                    ))}
                  </select>
                </label>
                {isPublic ? (
                  <>
                    <div className="pa-field-pair">
                      <label className="pa-field">
                        <span>Domain / Subdomain <em>*</em></span>
                        <input
                          value={domain}
                          onChange={(e) => {
                            setDomainTouched(true);
                            setDomain(sanitizeDomainSlug(e.target.value));
                          }}
                          placeholder="acme or kls"
                          inputMode="text"
                          autoComplete="off"
                        />
                        <small>
                          Auto-filled from company name · letters &amp; numbers only.
                          {domainStatus ? ` · ${domainStatus}` : ''}
                        </small>
                      </label>
                      <label className="pa-field">
                        <span>Primary Contact</span>
                        <input value={primaryContact} onChange={(e) => setPrimaryContact(e.target.value)} />
                      </label>
                    </div>
                    <div className="pa-field-pair">
                      <label className="pa-field">
                        <span>Contact Email</span>
                        <input
                          type="email"
                          autoCapitalize="none"
                          spellCheck={false}
                          value={contactEmail}
                          onChange={(e) => setContactEmail(normalizeEmailInput(e.target.value))}
                        />
                      </label>
                      <label className="pa-field">
                        <span>Contact Phone</span>
                        <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
                      </label>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="pa-field-pair">
                      <label className="pa-field">
                        <span>Schema Name <em>*</em></span>
                        <input
                          value={schemaName}
                          onChange={(e) => {
                            setSchemaTouched(true);
                            setSchemaName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                          }}
                          placeholder="acme_technologies"
                        />
                        <small>
                          Min 3 chars, lowercase letters, numbers, underscores.
                          {schemaStatus ? ` · ${schemaStatus}` : ''}
                        </small>
                      </label>
                      <label className="pa-field">
                        <span>Domain / Subdomain <em>*</em></span>
                        <input
                          value={domain}
                          onChange={(e) => setDomain(e.target.value.toLowerCase())}
                          placeholder="mach10 or mach10.erp.zitrapps.com"
                        />
                        <small>
                          Short names become {'{name}'}.localhost locally.
                          {domainStatus ? ` · ${domainStatus}` : ''}
                        </small>
                      </label>
                    </div>
                    <label className="pa-field pa-field-full">
                      <span>Primary Contact</span>
                      <input value={primaryContact} onChange={(e) => setPrimaryContact(e.target.value)} />
                    </label>
                    <div className="pa-field-pair">
                      <label className="pa-field">
                        <span>Contact Email</span>
                        <input
                          type="email"
                          autoCapitalize="none"
                          spellCheck={false}
                          value={contactEmail}
                          onChange={(e) => setContactEmail(normalizeEmailInput(e.target.value))}
                        />
                      </label>
                      <label className="pa-field">
                        <span>Contact Phone</span>
                        <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
                      </label>
                    </div>
                  </>
                )}
              </div>

              <div className="pa-logo-box">
                <span className="pa-field-label">Company Logo</span>
                <div className="pa-logo-drop">
                  <ImageIcon size={28} />
                  <p>PNG, JPG up to 2 MB</p>
                  <label className="pa-btn-outline pa-file-btn">
                    Choose File
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        if (file && file.size > 2 * 1024 * 1024) {
                          setError('Logo must be 2 MB or smaller.');
                          return;
                        }
                        setLogo(file);
                        setError('');
                      }}
                    />
                  </label>
                  {logo ? <small>{logo.name}</small> : null}
                </div>
              </div>
            </div>
          </>
        )}

        {step === 'admin' && (
          <>
            <div className="pa-card-head">
              <div>
                <h2>Tenant admin login</h2>
                <p>
                  These credentials sign in to the tenant portal (e.g.{' '}
                  <code>{portalHostHint}</code>). Share them securely with the customer admin.
                </p>
              </div>
            </div>

            <div className="pa-info-callout">
              <Info size={18} />
              <p>
                Portal login account. Email + password below become the first admin user.
                They can invite other users after signing in.
              </p>
            </div>

            <div className="pa-form-main pa-admin-fields">
              <label className="pa-field">
                <span>First Name</span>
                <input
                  value={adminFirstName}
                  onChange={(e) => setAdminFirstName(e.target.value)}
                  autoComplete="given-name"
                />
              </label>
              <label className="pa-field">
                <span>Last Name</span>
                <input
                  value={adminLastName}
                  onChange={(e) => setAdminLastName(e.target.value)}
                  autoComplete="family-name"
                />
              </label>
              <label className="pa-field">
                <span>Login Email <em>*</em></span>
                <input
                  type="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(normalizeEmailInput(e.target.value))}
                  placeholder="Enter login email"
                  autoComplete="username"
                />
              </label>
              <label className="pa-field">
                <span>Phone</span>
                <input
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  autoComplete="tel"
                />
              </label>
              <div className="pa-field-pair">
                <label className="pa-field">
                  <span>Login Password <em>*</em></span>
                  <div className={`pa-pass-field ${adminPassword && passwordStrong ? 'is-valid' : ''}`}>
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      minLength={8}
                      autoComplete="new-password"
                    />
                    <button type="button" onClick={() => setShowPass((v) => !v)} aria-label="Toggle password">
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <small>Used only for the tenant portal sign-in.</small>
                  <ul className="pa-pass-rules" aria-live="polite">
                    {passwordRules.map((rule) => (
                      <li key={rule.key} className={rule.ok ? 'ok' : ''}>
                        <span className="pa-pass-dot" aria-hidden />
                        {rule.label}
                      </li>
                    ))}
                  </ul>
                </label>
                <label className="pa-field">
                  <span>Confirm Password <em>*</em></span>
                  <div className={`pa-pass-field ${passwordsMatch ? 'is-valid' : ''}`}>
                    <input
                      type={showPass2 ? 'text' : 'password'}
                      value={adminPassword2}
                      onChange={(e) => setAdminPassword2(e.target.value)}
                      minLength={8}
                      autoComplete="new-password"
                    />
                    <button type="button" onClick={() => setShowPass2((v) => !v)} aria-label="Toggle confirm password">
                      {showPass2 ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {adminPassword2 ? (
                    <small className={passwordsMatch ? 'pa-pass-match' : 'pa-pass-mismatch'}>
                      {passwordsMatch ? 'Passwords match.' : 'Passwords do not match.'}
                    </small>
                  ) : null}
                </label>
              </div>
              <div className="pa-field pa-field-full">
                <button type="button" className="pa-btn-outline" onClick={generateStrongPassword}>
                  <Sparkles size={16} /> Generate strong password
                </button>
              </div>
            </div>
          </>
        )}

        {step === 'modules' && (
          <>
            <div className="pa-card-head">
              <div>
                <h2>Limits</h2>
                <p>Soft caps enforced by the identity service.</p>
              </div>
            </div>

            <div className="pa-limits-block">
              <div className="pa-card-head" style={{ marginBottom: 12 }}>
                <div>
                  <h2 style={{ fontSize: '1rem' }}>Resource limits</h2>
                  <p>Soft caps enforced by the identity service.</p>
                </div>
              </div>
              <div className="pa-limits-grid">
                <label className="pa-field">
                  <span>Max Users</span>
                  <input
                    type="number"
                    min={1}
                    value={maxUsers}
                    onChange={(e) => setMaxUsers(Number(e.target.value) || 1)}
                  />
                </label>
                <label className="pa-field">
                  <span>Max Branches</span>
                  <input
                    type="number"
                    min={1}
                    value={maxBranches}
                    onChange={(e) => setMaxBranches(Number(e.target.value) || 1)}
                  />
                </label>
                <label className="pa-field">
                  <span>Max Clients</span>
                  <input
                    type="number"
                    min={1}
                    value={maxClients}
                    onChange={(e) => setMaxClients(Number(e.target.value) || 1)}
                  />
                </label>
                <label className="pa-field">
                  <span>Max Products</span>
                  <input
                    type="number"
                    min={1}
                    value={maxProducts}
                    onChange={(e) => setMaxProducts(Number(e.target.value) || 1)}
                  />
                </label>
                <label className="pa-field">
                  <span>Max Storage (MB)</span>
                  <input
                    type="number"
                    min={1}
                    value={maxStorageMb}
                    onChange={(e) => setMaxStorageMb(Number(e.target.value) || 1)}
                  />
                </label>
              </div>
            </div>
          </>
        )}

        {step === 'license' && (
          <>
            <div className="pa-card-head">
              <div>
                <h2>License</h2>
                <p>Plan type and validity for this tenant.</p>
              </div>
            </div>
            <div className="pa-form-grid pa-form-grid-single">
              <label className="pa-field">
                <span>License Key</span>
                <input
                  value={licenseKey}
                  onChange={(e) => setLicenseKey(e.target.value)}
                  placeholder="Optional license key"
                />
              </label>
              <label className="pa-field">
                <span>License Type</span>
                <select value={licensePlan} onChange={(e) => setLicensePlan(e.target.value)}>
                  {LICENSE_TYPES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <label className="pa-field">
                <span>Starts At</span>
                <input type="date" value={licenseStart} onChange={(e) => setLicenseStart(e.target.value)} />
              </label>
              <label className="pa-field">
                <span>Expires At <em>*</em></span>
                <input type="date" value={licenseEnd} onChange={(e) => setLicenseEnd(e.target.value)} required />
              </label>
              <label className="pa-field pa-field-full">
                <span>Notes</span>
                <textarea
                  rows={3}
                  value={licenseNotes}
                  onChange={(e) => setLicenseNotes(e.target.value)}
                  placeholder="Optional commercial or onboarding notes"
                />
              </label>
              <label className="pa-switch pa-field-full">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                <span>Active status</span>
              </label>
            </div>

            <div className="pa-ready-box">
              <h3>Ready to provision</h3>
              <ul>
                <li>
                  {reviewLabel}
                  {' · '}{country || '—'}
                  {' · '}{timezone || '—'}
                </li>
                <li>
                  Schema <code>{schemaName || '—'}</code>
                  {' · '}domain <code>{domain || '—'}</code>
                </li>
                <li>
                  Workspace:{' '}
                  <code>
                    {(() => {
                      const raw = (domain || schemaName || '').trim().toLowerCase();
                      const slug = raw.includes('.') ? raw.split('.')[0] : raw.replace(/_/g, '-');
                      return `http://${slug || 'tenant'}.localhost:${window.location.port || '3012'}/login?org=${encodeURIComponent(schemaName || slug)}`;
                    })()}
                  </code>
                </li>
                <li>Admin login: <code>{adminEmail || '—'}</code></li>
                <li>
                  Limits: {maxUsers} users · {maxBranches} branches · {maxClients} clients ·{' '}
                  {maxProducts} products · {maxStorageMb} MB
                </li>
                <li>
                  License: {(licensePlan || 'standard').toLowerCase()}
                  {licenseEnd ? ` until ${licenseEnd}` : ''}
                  {licenseKey.trim() ? ` · key ${licenseKey.trim()}` : ''}
                  {!isActive ? ' · inactive' : ''}
                </li>
              </ul>
            </div>
          </>
        )}

        <div className="pa-form-footer">
          <button type="button" className="pa-btn-ghost" onClick={goBack} disabled={saving}>
            <ArrowLeft size={16} /> Back
          </button>
          {!isLastFlowStep ? (
            <button type="button" className="pa-btn-primary" onClick={goNext}>
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <button type="button" className="pa-btn-primary" onClick={requestCreate} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 size={16} className="pa-spin" /> Creating &amp; provisioning...
                </>
              ) : (
                isPublic ? 'Create organization' : 'Create tenant'
              )}
            </button>
          )}
        </div>
      </section>

      {confirmOpen ? (
        <div className="pa-modal-backdrop" role="presentation" onClick={() => !saving && setConfirmOpen(false)}>
          <div
            className="pa-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pa-confirm-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="pa-confirm-title">Are you sure?</h3>
            <p>
              Do you want to confirm and create this tenant? This will write the organization to the
              public registry and provision its isolated schema.
            </p>
            <div className="pa-modal-actions">
              <button type="button" className="pa-btn-ghost" onClick={() => setConfirmOpen(false)} disabled={saving}>
                Cancel
              </button>
              <button type="button" className="pa-btn-primary" onClick={submit} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 size={16} className="pa-spin" /> Creating...
                  </>
                ) : (
                  'Confirm & create'
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};

export default CreateTenantPage;
