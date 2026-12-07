import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Shield } from 'lucide-react';
import brandMark from '../assets/zitr_brand_mark.png';
import loginMascot from '../assets/platform_login_mascot.png';
import {
  clearPlatformSession,
  hasPlatformSession,
  platformLogin,
  platformPasswordResetConfirm,
  platformPasswordResetRequest,
  readPlatformAdmin,
} from './platformApi';
import { isValidEmail, normalizeEmailInput } from '../lib/email';
import './platform.css';

type AuthMode = 'login' | 'forgot' | 'reset';

const PlatformLoginPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [resetUid, setResetUid] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fallbackResetUrl, setFallbackResetUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const qMode = (searchParams.get('mode') || '').trim().toLowerCase();
    const qUid = (searchParams.get('uid') || '').trim();
    const qToken = (searchParams.get('token') || '').trim();
    if (qMode === 'reset' && qUid && qToken) {
      setMode('reset');
      setResetUid(qUid);
      setResetToken(qToken);
      setSuccess('Choose a new password to finish resetting your account.');
      setSearchParams({}, { replace: true });
    } else if (qMode === 'forgot') {
      setMode('forgot');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Reset form is locked unless opened from the emailed uid+token link.
  const canReset = mode === 'reset' && Boolean(resetUid && resetToken);
  const viewMode: AuthMode = mode === 'reset' && !canReset ? 'forgot' : mode;

  useEffect(() => {
    if (mode === 'reset' && !(resetUid && resetToken)) {
      setMode('forgot');
      setError('Open the reset link from your email to choose a new password.');
    }
  }, [mode, resetUid, resetToken]);

  const title = useMemo(() => {
    if (viewMode === 'forgot') return 'Forgot password';
    if (viewMode === 'reset') return 'Set new password';
    return 'Login to your account';
  }, [viewMode]);

  const subtitle = useMemo(() => {
    if (viewMode === 'forgot') {
      return 'Enter your Platform Admin email. We will send a reset link if it matches an account.';
    }
    if (viewMode === 'reset') return 'Choose a new password for your Platform Admin account.';
    return 'Enter your credentials to continue';
  }, [viewMode]);

  const goMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setSuccess('');
    setFallbackResetUrl('');
    setPassword('');
    setConfirmPassword('');
    if (next !== 'reset') {
      setResetUid('');
      setResetToken('');
    }
  };

  if (hasPlatformSession() && readPlatformAdmin()) {
    return <Navigate to="/platform/dashboard" replace />;
  }

  const submitLabel = (() => {
    if (submitting) {
      if (viewMode === 'forgot') return 'Sending reset email…';
      if (viewMode === 'reset') return 'Updating password…';
      return 'Signing in…';
    }
    if (viewMode === 'forgot') return 'Send reset link';
    if (viewMode === 'reset') return 'Update password';
    return 'Login';
  })();

  const handleForgotRequest = async () => {
    const normalized = normalizeEmailInput(email);
    if (!normalized) {
      setError('Enter the email address for your account.');
      return;
    }
    if (!isValidEmail(normalized)) {
      setError('Enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await platformPasswordResetRequest(normalized);
      // Never unlock the reset form here — only a tokenized link may open it.
      setResetUid('');
      setResetToken('');
      setFallbackResetUrl('');
      if (data.email_sent) {
        setSuccess(
          (typeof data.detail === 'string' && data.detail.trim())
          || (
            'A password reset link has been sent to your email. '
            + 'Please check your inbox and follow the link to reset your password.'
          ),
        );
      } else if (data.reset_url) {
        // DEBUG / SMTP outage: show the same link that would have been emailed.
        setSuccess(
          (typeof data.detail === 'string' && data.detail.trim())
          || 'Email could not be delivered. Open the reset link below to continue.',
        );
        setFallbackResetUrl(String(data.reset_url));
      } else {
        setSuccess(
          (typeof data.detail === 'string' && data.detail.trim())
          || (
            'A password reset link has been sent to your email. '
            + 'Please check your inbox and follow the link to reset your password.'
          ),
        );
      }
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setFallbackResetUrl('');
      setError(
        (typeof detail === 'string' && detail.trim())
        || 'Unable to start password reset. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async () => {
    if (!resetUid || !resetToken) {
      setError('Open the reset link from your email to choose a new password.');
      setMode('forgot');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await platformPasswordResetConfirm({
        uid: resetUid,
        token: resetToken,
        new_password: password,
        confirm_password: confirmPassword,
      });
      setPassword('');
      setConfirmPassword('');
      setResetUid('');
      setResetToken('');
      setMode('login');
      setSuccess(data.detail || 'Password updated. Sign in with your new password.');
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(
        (typeof detail === 'string' && detail.trim())
        || 'Unable to reset password. Request a new link and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (viewMode === 'forgot') {
      await handleForgotRequest();
      return;
    }
    if (viewMode === 'reset') {
      await handleResetConfirm();
      return;
    }

    const normalized = normalizeEmailInput(email);
    if (!normalized) {
      setError('Enter the email address for your account.');
      return;
    }
    if (!isValidEmail(normalized)) {
      setError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await platformLogin(normalized, password);
      window.location.assign('/platform/dashboard');
    } catch (err: any) {
      clearPlatformSession();
      setError(err?.response?.data?.detail || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pa-login">
      <div className="pa-login-stage" aria-label="Platform Admin sign in">
        <section className="pa-login-visual">
          <div className="pa-login-visual-glow" aria-hidden />
          <img
            className="pa-login-mascot"
            src={loginMascot}
            alt="Platform mascot"
          />
          <div className="pa-login-visual-copy">
            <p className="pa-login-visual-eyebrow">Super Admin Portal</p>
            <h2>Run every tenant from one calm console.</h2>
            <p>Monitor organizations, open company logins, and provision schemas without leaving this desk.</p>
          </div>
        </section>

        <section className="pa-login-panel">
          <div className="pa-login-brand">
            <div className="pa-login-brand-mark-wrap">
              <img src={brandMark} alt="" className="pa-login-brand-mark" />
            </div>
            <div className="pa-login-brand-copy">
              <p className="pa-login-brand-kicker">Platform Admin</p>
              <h1>{title}</h1>
              <p className="pa-login-brand-sub">{subtitle}</p>
            </div>
          </div>

          <form className="pa-form pa-login-form" onSubmit={onSubmit}>
            {error ? <div className="pa-error">{error}</div> : null}
            {success ? <div className="pa-success">{success}</div> : null}
            {viewMode === 'forgot' && fallbackResetUrl ? (
              <a
                className="pa-btn-outline pa-login-reset-link"
                href={fallbackResetUrl}
              >
                Open reset link
              </a>
            ) : null}

            {(viewMode === 'login' || viewMode === 'forgot') && (
              <label>
                Email
                <input
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(normalizeEmailInput(e.target.value))}
                  required
                  placeholder="yourname@mail.com"
                />
              </label>
            )}

            {(viewMode === 'login' || canReset) && (
              <label>
                <span className="pa-login-label-row">
                  <span>{canReset ? 'New password' : 'Password'}</span>
                  {viewMode === 'login' ? (
                    <button
                      type="button"
                      className="pa-login-forgot"
                      onClick={() => goMode('forgot')}
                    >
                      Forgot password?
                    </button>
                  ) : null}
                </span>
                <div className="pa-pass">
                  <input
                    type={showPass ? 'text' : 'password'}
                    autoComplete={canReset ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={canReset ? 8 : undefined}
                    placeholder="********"
                  />
                  <button type="button" onClick={() => setShowPass((v) => !v)} aria-label="Toggle password">
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
            )}

            {canReset ? (
              <label>
                Confirm password
                <div className="pa-pass">
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    placeholder="********"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass((v) => !v)}
                    aria-label="Toggle confirm password"
                  >
                    {showConfirmPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <span className="pa-login-hint">
                  Use at least 8 characters with uppercase, lowercase, and a number.
                </span>
              </label>
            ) : null}

            {viewMode === 'login' ? (
              <label className="pa-login-remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span>Remember me</span>
              </label>
            ) : null}

            <button type="submit" className="pa-btn-primary pa-login-submit" disabled={submitting}>
              {submitLabel}
            </button>
          </form>

          {viewMode !== 'login' ? (
            <button type="button" className="pa-login-back" onClick={() => goMode('login')}>
              Back to login
            </button>
          ) : (
            <div className="pa-login-secure">
              <Shield size={14} />
              <span>Secured Platform Admin workspace</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default PlatformLoginPage;
