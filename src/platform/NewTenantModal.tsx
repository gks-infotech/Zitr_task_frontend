import React, { useEffect, useState } from 'react';
import { checkSubdomain, createPlatformTenant } from './platformApi';

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
};

const NewTenantModal: React.FC<Props> = ({ open, onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [subHint, setSubHint] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setSubdomain('');
    setAdminEmail('');
    setAdminPassword('');
    setSubHint('');
    setError('');
  }, [open]);

  useEffect(() => {
    if (!subdomain.trim()) {
      setSubHint('');
      return undefined;
    }
    const id = window.setTimeout(async () => {
      try {
        const data = await checkSubdomain(subdomain.trim());
        setSubHint(data.available ? 'Available' : (data.detail || 'Unavailable'));
      } catch {
        setSubHint('Could not check subdomain');
      }
    }, 300);
    return () => window.clearTimeout(id);
  }, [subdomain]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await createPlatformTenant({
        name: name.trim(),
        subdomain: subdomain.trim(),
        admin_email: adminEmail.trim() || undefined,
        admin_password: adminPassword || undefined,
        admin_name: name.trim(),
      });
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to create tenant.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pa-modal-backdrop" onClick={onClose} role="presentation">
      <div className="pa-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h3>New tenant</h3>
        <p>Creates the organization in public and provisions an isolated company schema.</p>
        <form className="pa-form" onSubmit={submit}>
          {error ? <div className="pa-error">{error}</div> : null}
          <label>
            Organization name
            <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Acme Corp" />
          </label>
          <label>
            Subdomain
            <input
              value={subdomain}
              onChange={(e) => setSubdomain(e.target.value.toLowerCase())}
              required
              placeholder="acme"
            />
            {subHint ? <small style={{ color: '#6b7280' }}>{subHint}</small> : null}
          </label>
          <label>
            Admin email (optional)
            <input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
          </label>
          <label>
            Admin password (optional)
            <input type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} minLength={8} />
          </label>
          <div className="pa-modal-actions">
            <button type="button" className="pa-btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="pa-btn-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create tenant'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NewTenantModal;
