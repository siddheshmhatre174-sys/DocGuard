import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import authService from '../services/authService';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <main className="min-h-[calc(100vh-80px)] flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-purple-100 px-4 py-10">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl ring-1 ring-slate-200">
        <div className="mb-7 text-center">
          <p className="text-sm font-semibold tracking-widest text-blue-600">DOCGUARD</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-500">Log in to continue to your secure workspace.</p>
        </div>
        {location.state?.registered && <p className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">Your account was created. Please log in.</p>}
        {err && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <form onSubmit={handle} className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">Email address
            <input autoComplete="email" type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" required />
          </label>
          <label className="block text-sm font-medium text-slate-700">Password
            <input autoComplete="current-password" type="password" placeholder="Your password" value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" required />
          </label>
          <button disabled={submitting} className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? 'Logging in…' : 'Log in'}</button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600">New to DocGuard? <Link className="font-semibold text-blue-700 hover:underline" to="/signup">Create an account</Link></p>
      </section>
    </main>
  );
}

export default Login;
