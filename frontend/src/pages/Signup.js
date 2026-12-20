import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import authService from '../services/authService';

function Signup() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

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
    <main className="min-h-[calc(100vh-80px)] flex items-center justify-center bg-gradient-to-br from-slate-50 via-purple-50 to-blue-100 px-4 py-10">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl ring-1 ring-slate-200">
        <div className="mb-7 text-center">
          <p className="text-sm font-semibold tracking-widest text-purple-600">DOCGUARD</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Create your account</h1>
          <p className="mt-2 text-sm text-slate-500">Register to securely manage your documents.</p>
        </div>
        {err && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">Full name
            <input autoComplete="name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100" placeholder="Your name" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Email address
            <input autoComplete="email" required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100" placeholder="you@example.com" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Password
            <input autoComplete="new-password" required minLength={8} type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100" placeholder="At least 8 characters" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Confirm password
            <input autoComplete="new-password" required type="password" value={form.confirm} onChange={e => setForm({ ...form, confirm: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100" placeholder="Re-enter your password" />
          </label>
          <button disabled={submitting} className="w-full rounded-lg bg-purple-600 px-4 py-3 font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? 'Creating account…' : 'Create account'}</button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600">Already registered? <Link className="font-semibold text-purple-700 hover:underline" to="/login">Log in</Link></p>
      </section>
    </main>
  );
}

export default Signup;
