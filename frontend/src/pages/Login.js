import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import authService from '../services/authService';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handle = async (event) => {
    event.preventDefault();
    setErr('');
    setSubmitting(true);
    try {
      const res = await authService.login(email.trim(), password);
      localStorage.setItem('token', res.token);
      localStorage.setItem('role', res.role);
      localStorage.setItem('userEmail', res.email);
      if (res.name) localStorage.setItem('userName', res.name);
      navigate(res.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (error) {
      setErr(error.response?.data?.error || 'Login failed. Check your email and password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="dg-auth-page">
      <section className="dg-auth-shell" aria-labelledby="login-title">
        <aside className="dg-auth-aside">
          <Link to="/" className="dg-auth-brand" aria-label="DocGuard home">
            <span className="dg-auth-brand-mark">✓</span><span>Doc<span>Guard</span></span>
          </Link>
          <div className="dg-auth-aside-copy">
            <span className="dg-auth-kicker">YOUR DOCUMENTS. YOUR CONTROL.</span>
            <h2>Security that moves at the speed of your work.</h2>
            <p>Return to your secure workspace and keep every important document organised and protected.</p>
            <div className="dg-auth-points">
              <div><span>✓</span><p><b>Controlled access</b><small>Manage who can view your files.</small></p></div>
              <div><span>✓</span><p><b>Activity visibility</b><small>Keep track of document activity.</small></p></div>
              <div><span>✓</span><p><b>One secure workspace</b><small>Keep your documents in one place.</small></p></div>
            </div>
          </div>
          <div className="dg-auth-aside-foot">DOCGUARD · DOCUMENT SECURITY</div>
          <div className="dg-auth-decoration dg-auth-decoration-one" />
          <div className="dg-auth-decoration dg-auth-decoration-two" />
        </aside>

        <div className="dg-auth-form-panel">
          <div className="dg-auth-form-wrap">
            <div className="dg-auth-mobile-brand"><span className="dg-auth-brand-mark">✓</span> Doc<span>Guard</span></div>
            <span className="dg-auth-eyebrow">WELCOME BACK</span>
            <h1 id="login-title">Sign in to DocGuard</h1>
            <p className="dg-auth-subtitle">Enter your details to access your secure workspace.</p>

            {location.state?.registered && (
              <div className="dg-auth-alert success" role="status">Your account was created successfully. Please sign in.</div>
            )}
            {err && <div className="dg-auth-alert error" role="alert">{err}</div>}

            <form onSubmit={handle} className="dg-auth-form">
              <label htmlFor="login-email">Email address</label>
              <input id="login-email" autoComplete="email" type="email" placeholder="name@example.com"
                value={email} onChange={e => setEmail(e.target.value)} required />
              <div className="dg-auth-label-row">
                <label htmlFor="login-password">Password</label>
              </div>
              <div className="dg-auth-password">
                <input id="login-password" autoComplete="current-password" type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)} required />
                <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <button className="dg-auth-submit" type="submit" disabled={submitting}>
                {submitting ? 'Signing in…' : 'Sign in'} <span aria-hidden="true">→</span>
              </button>
            </form>
            <p className="dg-auth-switch">New to DocGuard? <Link to="/signup">Create an account</Link></p>
            <p className="dg-auth-legal">By continuing, you agree to use DocGuard responsibly and keep your account credentials secure.</p>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Login;
