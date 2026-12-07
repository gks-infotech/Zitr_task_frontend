import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, UserPlus, X, Check } from 'lucide-react';
import { api } from '../lib/api';
import { isValidEmail, normalizeEmailInput } from '../lib/email';
import toast from 'react-hot-toast';

export interface CreateEmployeePayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  confirm_password: string;
  role: string;
}

interface CreateEmployeeModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

const ROLE_OPTIONS = [
  { value: 'employee', label: 'Employee' },
  { value: 'coordinator', label: 'Project Coordinator' },
  { value: 'manager', label: 'Manager / Department Head' },
  { value: 'reviewer', label: 'Reviewer / Approver' },
  { value: 'ceo', label: 'CEO' },
  { value: 'admin', label: 'Admin' },
];

const EMPTY: CreateEmployeePayload = {
  first_name: '',
  last_name: '',
  email: '',
  password: '',
  confirm_password: '',
  role: 'employee',
};

function getPasswordChecks(password: string, confirm: string) {
  return {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
    match: password.length > 0 && password === confirm,
  };
}

function getStrength(checks: ReturnType<typeof getPasswordChecks>) {
  const keys = ['length', 'upper', 'lower', 'digit', 'special', 'match'] as const;
  const passed = keys.filter((k) => checks[k]).length;
  const percent = Math.round((passed / keys.length) * 100);
  let label = 'Weak';
  let color = '#EF4444';
  if (percent >= 100) {
    label = 'Strong';
    color = '#16A34A';
  } else if (percent >= 67) {
    label = 'Good';
    color = '#04A983';
  } else if (percent >= 34) {
    label = 'Fair';
    color = '#F59E0B';
  }
  return { percent, label, color };
}

const fieldStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 8,
  border: '1.5px solid #E2E8F0',
  fontSize: 13,
  outline: 'none',
  background: '#fff',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontWeight: 600,
  fontSize: 13,
  color: '#334155',
  marginBottom: 6,
};

const CreateEmployeeModal: React.FC<CreateEmployeeModalProps> = ({ open, onClose, onCreated }) => {
  const [form, setForm] = useState<CreateEmployeePayload>(EMPTY);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const checks = useMemo(
    () => getPasswordChecks(form.password, form.confirm_password),
    [form.password, form.confirm_password],
  );
  const strength = useMemo(() => getStrength(checks), [checks]);

  if (!open) return null;

  const set = (key: keyof CreateEmployeePayload, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const handleClose = () => {
    if (submitting) return;
    setForm(EMPTY);
    setShowPass(false);
    setShowConfirm(false);
    setError('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError('First Name and Last Name are required.');
      return;
    }
    const email = normalizeEmailInput(form.email);
    if (!email) {
      setError('Email is required.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!Object.values(checks).every(Boolean)) {
      setError('Please meet all password requirements before creating the employee.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/users/create-employee/', {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email,
        password: form.password,
        confirm_password: form.confirm_password,
        role: form.role,
      });
      toast.success('Employee created successfully');
      setForm(EMPTY);
      onCreated?.();
      onClose();
    } catch (err: any) {
      const data = err?.response?.data;
      const message =
        data?.detail
        || data?.email?.[0]
        || data?.password?.[0]
        || data?.confirm_password?.[0]
        || data?.first_name?.[0]
        || data?.last_name?.[0]
        || 'Failed to create employee';
      setError(typeof message === 'string' ? message : 'Failed to create employee');
    } finally {
      setSubmitting(false);
    }
  };

  const requirements: { key: keyof ReturnType<typeof getPasswordChecks>; label: string }[] = [
    { key: 'length', label: 'At least 8 characters' },
    { key: 'upper', label: 'One uppercase letter (A–Z)' },
    { key: 'lower', label: 'One lowercase letter (a–z)' },
    { key: 'digit', label: 'One number (0–9)' },
    { key: 'special', label: 'One special character (!@#$...)' },
    { key: 'match', label: 'Passwords match' },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.5)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 999,
        padding: 20,
      }}
      onClick={handleClose}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '92vh',
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            background: '#04A983',
            padding: '18px 22px',
            color: '#fff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <UserPlus size={22} />
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#fff' }}>Create Employee</h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={labelStyle}>First Name *</label>
                <input
                  type="text"
                  required
                  placeholder="First name"
                  value={form.first_name}
                  onChange={(e) => set('first_name', e.target.value)}
                  style={fieldStyle}
                  disabled={submitting}
                />
              </div>
              <div>
                <label style={labelStyle}>Last Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Last name"
                  value={form.last_name}
                  onChange={(e) => set('last_name', e.target.value)}
                  style={fieldStyle}
                  disabled={submitting}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Email *</label>
              <input
                type="email"
                required
                autoCapitalize="none"
                spellCheck={false}
                placeholder="name@company.com"
                value={form.email}
                onChange={(e) => set('email', normalizeEmailInput(e.target.value))}
                style={fieldStyle}
                disabled={submitting}
                autoComplete="off"
              />
            </div>

            <div>
              <label style={labelStyle}>Role *</label>
              <select
                value={form.role}
                onChange={(e) => set('role', e.target.value)}
                style={{ ...fieldStyle, cursor: 'pointer' }}
                disabled={submitting}
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 10 }}>Set Password</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={labelStyle}>Password *</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      placeholder="••••••••"
                      value={form.password}
                      onChange={(e) => set('password', e.target.value)}
                      style={{ ...fieldStyle, paddingRight: 40 }}
                      disabled={submitting}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      style={{
                        position: 'absolute',
                        right: 10,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        border: 'none',
                        background: 'none',
                        color: '#94A3B8',
                        cursor: 'pointer',
                        padding: 0,
                        display: 'inline-flex',
                      }}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Confirm Password *</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      required
                      placeholder="••••••••"
                      value={form.confirm_password}
                      onChange={(e) => set('confirm_password', e.target.value)}
                      style={{ ...fieldStyle, paddingRight: 40 }}
                      disabled={submitting}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      style={{
                        position: 'absolute',
                        right: 10,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        border: 'none',
                        background: 'none',
                        color: '#94A3B8',
                        cursor: 'pointer',
                        padding: 0,
                        display: 'inline-flex',
                      }}
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    >
                      {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#64748B' }}>
                    Password strength: <span style={{ color: strength.color }}>{strength.label}</span>
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: strength.color }}>{strength.percent}%</span>
                </div>
                <div style={{ height: 8, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${strength.percent}%`,
                      background: strength.color,
                      borderRadius: 999,
                      transition: 'width 0.2s ease, background 0.2s ease',
                    }}
                  />
                </div>
              </div>

              <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {requirements.map((req) => {
                  const ok = checks[req.key];
                  return (
                    <li key={req.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: ok ? '#166534' : '#64748B' }}>
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          border: ok ? 'none' : '1.5px solid #CBD5E1',
                          background: ok ? '#16A34A' : '#fff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {ok ? <Check size={12} color="#fff" strokeWidth={3} /> : null}
                      </span>
                      {req.label}
                    </li>
                  );
                })}
              </ul>
            </div>

            {error && (
              <div
                role="alert"
                style={{
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#991B1B',
                  borderRadius: 10,
                  padding: '10px 12px',
                  fontSize: 13,
                }}
              >
                {error}
              </div>
            )}
          </div>

          <div
            style={{
              padding: '14px 22px',
              background: '#F8FAFC',
              borderTop: '1px solid #E2E8F0',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 12,
              flexShrink: 0,
            }}
          >
            <button type="button" className="btn btn-secondary" onClick={handleClose} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ background: '#04A983', borderColor: '#04A983' }}
              disabled={submitting}
            >
              {submitting ? 'Creating...' : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateEmployeeModal;
