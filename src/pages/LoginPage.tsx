import React, { useEffect, useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, AlertCircle } from 'lucide-react';
import { tenantSlugFromHost } from '../lib/portal';
import { useAuth } from '../contexts/AuthContext';
import brandIcon from '../assets/zitr_brand_mark.png';
import toast from 'react-hot-toast';
import { bindTenantContextFromLocation, PORTAL_URL, tenantPortalLoginUrl } from '../lib/portal';
import AuthStatusScreen from '../components/AuthStatusScreen';
import PendulumHero from '../components/PendulumHero';
import { clearCentralLogout, isCentralLogoutInProgress } from '../lib/centralLogout';
import { api } from '../lib/api';
import { isValidEmail, normalizeEmailInput } from '../lib/email';
import './LoginPage.css';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

const LoginPage: React.FC = () => {
  const {
    login,
    loginWithOrganisation,
    register,
    isAuthenticated,
    isLoading,
    isErpIntegrated,
    isLoggingOut,
  } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState<AuthMode>('login');
  const [organisationCode, setOrganisationCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [resetUid, setResetUid] = useState('');
  const [resetToken, setResetToken] = useState('');
  const progressTimer = useRef<number | null>(null);
  const consumedResetLink = useRef(false);

  useEffect(() => () => {
    if (progressTimer.current) window.clearInterval(progressTimer.current);
  }, []);

  // Resolve tenant schema from subdomain / ?org= (no UI org-code field).
  useEffect(() => {
    if (isErpIntegrated) return;
    const bound = bindTenantContextFromLocation(searchParams.get('org') || searchParams.get('schema'));
    if (bound?.schema) {
      setOrganisationCode(bound.schema);
    } else {
      const slug = tenantSlugFromHost(window.location.hostname);
      if (slug) setOrganisationCode(slug.replace(/-/g, '_'));
    }
  }, [searchParams, isErpIntegrated]);

  // Deep-link from reset email: /login?mode=reset&uid=…&token=…
  useEffect(() => {
    if (consumedResetLink.current || isErpIntegrated) return;
    const qMode = (searchParams.get('mode') || '').toLowerCase();
    const uid = searchParams.get('uid') || '';
    const token = searchParams.get('token') || '';
    if (qMode === 'forgot') {
      setMode('forgot');
      return;
    }
    if ((qMode === 'reset' || uid || token) && uid && token) {
      consumedResetLink.current = true;
      setResetUid(uid);
      setResetToken(token);
      setMode('reset');
      setFormSuccess('Choose a new password to finish resetting your account.');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, isErpIntegrated]);

  const pendingSso = typeof sessionStorage !== 'undefined' && (
    sessionStorage.getItem('pending_erp_sso') === '1'
    || Boolean(sessionStorage.getItem('pending_sso_code'))
    || sessionStorage.getItem('pending_hash_session') === '1'
  );
  const hasPortalToken = typeof localStorage !== 'undefined'
    && Boolean(localStorage.getItem('access_token'));

  // Drop stale tokens that would hide the standalone login form after a failed /me.
  useEffect(() => {
    if (isErpIntegrated || isLoading || isAuthenticated || submitting) return;
    if (!localStorage.getItem('access_token')) return;
    try {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('auth_source');
      sessionStorage.removeItem('sso_dashboard_retry');
    } catch {
      /* ignore */
    }
  }, [isErpIntegrated, isLoading, isAuthenticated, submitting]);

  // Portal Open handoff — never flash the login form while tokens are being accepted.
  // Standalone Club login must always show the form (no ERP SSO handoff gate).
  if (isErpIntegrated && (pendingSso || (isLoading && hasPortalToken))) {
    clearCentralLogout();
    return <AuthStatusScreen message="Opening Zitr Task..." />;
  }

  if (isLoggingOut || isCentralLogoutInProgress()) {
    // ERP: finish on the organisation portal. Standalone: stay on this login page.
    if (isErpIntegrated) {
      window.location.replace(tenantPortalLoginUrl());
      return <AuthStatusScreen message="Logging out..." />;
    }
    clearCentralLogout();
  }

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  // ERP only: token present but profile load failed — one dashboard retry.
  if (isErpIntegrated && !isLoading && hasPortalToken && !isAuthenticated) {
    try {
      if (sessionStorage.getItem('sso_dashboard_retry') !== '1') {
        sessionStorage.setItem('sso_dashboard_retry', '1');
        window.location.replace('/dashboard');
        return <AuthStatusScreen message="Opening Zitr Task..." />;
      }
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('auth_source');
      sessionStorage.removeItem('sso_dashboard_retry');
    } catch {
      /* ignore */
    }
  }

  const bumpProgress = (target: number, label: string) => {
    setProgressLabel(label);
    setProgress((prev) => Math.max(prev, target));
  };

  const clearProgress = () => {
    if (progressTimer.current) window.clearInterval(progressTimer.current);
    setProgress(0);
    setProgressLabel('');
  };

  const goMode = (next: AuthMode) => {
    setMode(next);
    setFormError('');
    setFormSuccess('');
    setPassword('');
    setConfirmPassword('');
    if (next !== 'reset') {
      setResetUid('');
      setResetToken('');
    }
  };

  const handleForgotRequest = async () => {
    setFormError('');
    setFormSuccess('');
    const normalized = normalizeEmailInput(email);
    if (!normalized) {
      setFormError('Enter the email address for your account.');
      return;
    }
    if (!isValidEmail(normalized)) {
      setFormError('Enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/auth/password-reset/', { email: normalized });
      const data = res.data || {};
      if (data.uid && data.token) {
        // Dev fallback when SMTP is not configured — continue on-page.
        setResetUid(String(data.uid));
        setResetToken(String(data.token));
        setFormSuccess(
          typeof data.detail === 'string' && data.detail.trim()
            ? data.detail
            : 'Choose a new password to finish resetting.',
        );
        setMode('reset');
        toast.success('Continue with a new password');
      } else {
        setFormSuccess(
          typeof data.detail === 'string' && data.detail.trim()
            ? data.detail
            : 'If an account exists for that email, reset instructions were sent. Check your inbox and spam folder.',
        );
        toast.success('Check your email for a reset link');
      }
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setFormError(
        (typeof detail === 'string' && detail.trim())
        || 'Unable to start password reset. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async () => {
    setFormError('');
    setFormSuccess('');
    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/auth/password-reset/confirm/', {
        uid: resetUid,
        token: resetToken,
        new_password: password,
        confirm_password: confirmPassword,
      });
      toast.success(res.data?.detail || 'Password updated');
      setPassword('');
      setConfirmPassword('');
      setResetUid('');
      setResetToken('');
      setMode('login');
      setFormSuccess('Password updated. Sign in with your new password.');
    } catch (err: any) {
      const data = err?.response?.data;
      const detail = data?.detail
        || data?.new_password?.[0]
        || data?.confirm_password?.[0]
        || data?.token?.[0];
      setFormError(
        (typeof detail === 'string' && detail.trim())
        || 'Unable to reset password. Request a new link and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (mode === 'forgot') {
      await handleForgotRequest();
      return;
    }
    if (mode === 'reset') {
      await handleResetConfirm();
      return;
    }

    const normalizedEmail = normalizeEmailInput(email);
    if (!normalizedEmail) {
      setFormError('Enter the email address for your account.');
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      setFormError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    setProgress(5);
    setProgressLabel('Starting sign-in...');

    if (progressTimer.current) window.clearInterval(progressTimer.current);
    progressTimer.current = window.setInterval(() => {
      setProgress((p) => (p < 88 ? Math.min(88, p + 1) : p));
    }, 120);

    try {
      bumpProgress(40, 'Signing in...');
      if (mode === 'login') {
        const hostBound = bindTenantContextFromLocation(searchParams.get('org') || searchParams.get('schema'));
        const slug = tenantSlugFromHost(window.location.hostname);
        const orgCode = (
          organisationCode.trim()
          || hostBound?.schema
          || (slug ? slug.replace(/-/g, '_') : '')
        );
        if (!orgCode) {
          throw new Error(
            'Open your company login from your subdomain link (e.g. yourcompany.localhost:3012/login).',
          );
        }
        await loginWithOrganisation(
          orgCode,
          normalizedEmail,
          password,
          (percent, label) => bumpProgress(percent, label),
        );
      } else {
        await register({ email: normalizedEmail, password, full_name: fullName, company_name: companyName });
        toast.success('Account created successfully!');
      }
      clearProgress();
      setProgress(100);
      setProgressLabel('Opening dashboard...');
      toast.success('Welcome to Zitr Task');
    } catch (err: any) {
      clearProgress();
      const detail = err?.response?.data?.detail;
      const status = err?.response?.status;
      let message =
        (typeof detail === 'string' && detail.trim())
        || (typeof err?.message === 'string' && err.message.trim())
        || 'An error occurred while signing in.';
      if (
        status === 401
        || /no active account|invalid credentials|unable to log in/i.test(String(detail || message))
      ) {
        message = 'Invalid email or password. Please try again.';
      } else if (status === 403) {
        message = typeof detail === 'string' && detail.trim()
          ? detail
          : 'Sign-in is not available in this mode. Check your auth configuration.';
      } else if (/status code 401/i.test(message)) {
        message = 'Invalid email or password. Please try again.';
      }
      setFormError(message);
      setSubmitting(false);
    }
  };

  const title = isErpIntegrated
    ? 'Sign in to Zitr Task'
    : mode === 'register'
      ? 'Create Account'
      : mode === 'forgot'
        ? 'Forgot password'
        : mode === 'reset'
          ? 'Set new password'
          : 'Welcome back';

  const subtitle = isErpIntegrated
    ? 'Use your company code and User Service credentials. Access is limited to your assigned branches and roles.'
    : mode === 'register'
      ? 'Enter your details below to sign up'
      : mode === 'forgot'
        ? 'Enter your account email. We will send a reset link if it matches an account.'
        : mode === 'reset'
          ? 'Choose a new password for your Zitr Task account.'
          : 'Sign in to your Zitr Task account';

  const submitLabel = (() => {
    if (submitting) {
      if (mode === 'forgot') return 'Sending reset email...';
      if (mode === 'reset') return 'Updating password...';
      return `Signing in... ${Math.round(progress)}%`;
    }
    if (mode === 'forgot') return 'Send reset link';
    if (mode === 'reset') return 'Update password';
    if (mode === 'register') return 'Create account';
    return 'Sign In';
  })();

  const portalBase = (PORTAL_URL || 'http://localhost:8000').replace(/\/$/, '');
  const showPasswordFields = mode === 'login' || mode === 'register' || mode === 'reset';
  const showForgotLink = !isErpIntegrated && mode === 'login';

  return (
    <div className="zs-login">
      <div className="zs-login-hero">
        <PendulumHero className="zs-login-field" />
      </div>

      <div className="zs-login-panel">
        {submitting && (mode === 'login' || mode === 'register') && (
          <div className="zs-login-overlay" role="status" aria-live="polite">
            <div className="zs-login-spinner">
              <img src={brandIcon} alt="" style={{ width: 28, height: 28, objectFit: 'contain' }} />
            </div>
            <div className="zs-login-progress-meta">{Math.round(progress)}%</div>
            <div className="zs-login-progress-track">
              <div className="zs-login-progress-fill" style={{ width: `${progress}%` }} />
            </div>
            <div className="zs-login-progress-label">{progressLabel || 'Signing in...'}</div>
          </div>
        )}

        {submitting && (mode === 'forgot' || mode === 'reset') && (
          <div className="zs-login-overlay" role="status" aria-live="polite">
            <div className="zs-login-spinner">
              <img src={brandIcon} alt="" style={{ width: 28, height: 28, objectFit: 'contain' }} />
            </div>
            <div className="zs-login-progress-label">
              {mode === 'forgot' ? 'Sending reset email...' : 'Updating password...'}
            </div>
          </div>
        )}

        <div className="zs-login-panel-inner">
          <h1 className="zs-login-title">{title}</h1>
          <p className="zs-login-sub">{subtitle}</p>

          {formError && (
            <div className="zs-login-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="zs-login-success" role="status">
              <span>{formSuccess}</span>
            </div>
          )}

          <form className="zs-login-form" onSubmit={handleSubmit} autoComplete="off">
            {!isErpIntegrated && mode === 'register' && (
              <>
                <div>
                  <label className="zs-login-label" htmlFor="zs-name">Full Name</label>
                  <div className="zs-login-input-wrap">
                    <input
                      id="zs-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="John Doe"
                      required
                      disabled={submitting}
                    />
                  </div>
                </div>
                <div>
                  <label className="zs-login-label" htmlFor="zs-co">Company Name</label>
                  <div className="zs-login-input-wrap">
                    <input
                      id="zs-co"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Optional"
                      disabled={submitting}
                    />
                  </div>
                </div>
              </>
            )}

            {mode !== 'reset' && (
              <div>
                <label className="zs-login-label" htmlFor="zs-email">Email</label>
                <div className="zs-login-input-wrap">
                  <Mail size={16} />
                  <input
                    id="zs-email"
                    type="email"
                    value={email}
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(e) => setEmail(normalizeEmailInput(e.target.value))}
                    placeholder="you@company.com"
                    required
                    autoComplete="username"
                    disabled={submitting}
                  />
                </div>
              </div>
            )}

            {showPasswordFields && (
              <div>
                <div className="zs-login-label-row">
                  <label className="zs-login-label" htmlFor="zs-pass">
                    {mode === 'reset' ? 'New password' : 'Password'}
                  </label>
                  {showForgotLink && (
                    <button
                      type="button"
                      className="zs-login-forgot"
                      onClick={() => goMode('forgot')}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="zs-login-input-wrap">
                  <Lock size={16} />
                  <input
                    id="zs-pass"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    autoComplete={mode === 'reset' ? 'new-password' : 'current-password'}
                    disabled={submitting}
                    minLength={mode === 'reset' ? 8 : undefined}
                  />
                  <button
                    type="button"
                    className="zs-login-eye"
                    onClick={() => setShowPass(!showPass)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label className="zs-login-label" htmlFor="zs-pass-confirm">Confirm password</label>
                <div className="zs-login-input-wrap">
                  <Lock size={16} />
                  <input
                    id="zs-pass-confirm"
                    type={showConfirmPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    autoComplete="new-password"
                    disabled={submitting}
                    minLength={8}
                  />
                  <button
                    type="button"
                    className="zs-login-eye"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    aria-label={showConfirmPass ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p className="zs-login-hint">
                  Use at least 8 characters with uppercase, lowercase, and a number.
                </p>
              </div>
            )}

            {isErpIntegrated && mode === 'forgot' && (
              <p className="zs-login-hint">
                Passwords for organisation accounts are managed in User Service.
                Open the portal to reset your credentials.
              </p>
            )}

            {!(isErpIntegrated && mode === 'forgot') && (
              <button
                type="submit"
                className="zs-login-submit"
                disabled={submitting || isLoading}
              >
                {submitLabel}
              </button>
            )}

            {isErpIntegrated && mode === 'forgot' && (
              <a className="zs-login-submit zs-login-submit-link" href={`${portalBase}/login`}>
                Open User Service
              </a>
            )}
          </form>

          {isErpIntegrated ? (
            <div className="zs-login-footer-link">
              {mode === 'forgot' ? (
                <a href="#" onClick={(e) => { e.preventDefault(); goMode('login'); }}>
                  Back to login
                </a>
              ) : (
                <>
                  Prefer the organisation portal?{' '}
                  <a href={`${portalBase}/login`}>Open User Service</a>
                  {' · '}
                  <a href="#" onClick={(e) => { e.preventDefault(); goMode('forgot'); }}>
                    Forgot password?
                  </a>
                </>
              )}
            </div>
          ) : mode !== 'login' ? (
            <div className="zs-login-footer-link">
              <a href="#" onClick={(e) => { e.preventDefault(); goMode('login'); }}>Back to login</a>
            </div>
          ) : null}

          <div className="zs-login-copy">
            {new Date().getFullYear()} Zitr Task. Execution and action management.
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
