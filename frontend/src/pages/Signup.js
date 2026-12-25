import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import authService from '../services/authService';

function Signup() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const update = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setErr('');
    if (form.password !== form.confirm) return setErr('Passwords do not match.');
    if (form.password.length < 8) return setErr('Password must be at least 8 characters.');
    setSubmitting(true);
    try {
      await authService.register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate('/login', { state: { registered: true, email: form.email.trim() } });
    } catch (error) {
      setErr(error.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="dg-auth-page dg-auth-page-signup">
      <section className="dg-auth-shell dg-auth-shell-signup" aria-labelledby="signup-title">
        <aside className="dg-auth-aside dg-auth-aside-signup">
          <Link to="/" className="dg-auth-brand" aria-label="DocGuard home">
            <span className="dg-auth-brand-mark">✓</span><span>Doc<span>Guard</span></span>
          </Link>
          <div className="dg-auth-aside-copy">
            <span className="dg-auth-kicker">A SAFER WAY TO MANAGE FILES</span>
            <h2>Make room for better, safer document workflows.</h2>
            <p>Create your account and bring document access and activity into one organised workspace.</p>
            <div className="dg-auth-visual-card">
              <div className="dg-auth-visual-top"><span>DOCGUARD WORKSPACE</span><span className="dg-auth-live-dot">● SECURE</span></div>
              <div className="dg-auth-visual-icon">▤</div>
              <b>Your documents, organised.</b>
              <small>Access controls · Activity visibility · Secure sharing</small>
              <div className="dg-auth-visual-line"><i /></div>
            </div>
          </div>
          <div className="dg-auth-aside-foot">GET STARTED WITH DOCGUARD</div>
          <div className="dg-auth-decoration dg-auth-decoration-one" />
          <div className="dg-auth-decoration dg-auth-decoration-two" />
        </aside>

        <div className="dg-auth-form-panel">
          <div className="dg-auth-form-wrap dg-auth-form-wrap-signup">
            <div className="dg-auth-mobile-brand"><span className="dg-auth-brand-mark">✓</span> Doc<span>Guard</span></div>
            <span className="dg-auth-eyebrow">CREATE YOUR ACCOUNT</span>
            <h1 id="signup-title">Get started with DocGuard</h1>
            <p className="dg-auth-subtitle">A few details are all you need to set up your workspace.</p>
            {err && <div className="dg-auth-alert error" role="alert">{err}</div>}

            <form onSubmit={submit} className="dg-auth-form">
              <label htmlFor="signup-name">Full name</label>
              <input id="signup-name" autoComplete="name" required value={form.name}
                onChange={e => update('name', e.target.value)} placeholder="Enter your full name" />
              <label htmlFor="signup-email">Email address</label>
              <input id="signup-email" autoComplete="email" required type="email" value={form.email}
                onChange={e => update('email', e.target.value)} placeholder="name@example.com" />
              <label htmlFor="signup-password">Password</label>
              <div className="dg-auth-password">
                <input id="signup-password" autoComplete="new-password" required minLength={8}
                  type={showPassword ? 'text' : 'password'} value={form.password}
                  onChange={e => update('password', e.target.value)} placeholder="At least 8 characters" />
                <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <label htmlFor="signup-confirm">Confirm password</label>
              <div className="dg-auth-password">
                <input id="signup-confirm" autoComplete="new-password" required type={showConfirm ? 'text' : 'password'}
                  value={form.confirm} onChange={e => update('confirm', e.target.value)} placeholder="Re-enter your password" />
                <button type="button" onClick={() => setShowConfirm(v => !v)} aria-label={showConfirm ? 'Hide password' : 'Show password'}>
                  {showConfirm ? 'Hide' : 'Show'}
                </button>
              </div>
              <p className="dg-auth-hint">Use at least 8 characters for your password.</p>
              <button className="dg-auth-submit" type="submit" disabled={submitting}>
                {submitting ? 'Creating account…' : 'Create account'} <span aria-hidden="true">→</span>
              </button>
            </form>
            <p className="dg-auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
            <p className="dg-auth-legal">Your account gives you access to DocGuard's document management workspace.</p>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Signup;
