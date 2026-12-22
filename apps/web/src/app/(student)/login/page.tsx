'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { apiFetch, setAuthToken } from '@/lib/api';

interface AuthResponse {
  token: string;
  user: {
    id: string;
    email: string | null;
    fullName: string | null;
    roles: string[];
  };
}

export default function LoginPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register';
      const payload = isLogin
        ? { email, password }
        : { email, password, fullName: name };

      const res = await apiFetch<AuthResponse>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setAuthToken(res.token);
      const isAdmin = res.user.roles.includes('ADMIN');
      router.push(isAdmin ? '/admin' : '/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-indigo-100 bg-white/90 p-7 shadow-lg backdrop-blur">
      <div className="mb-4 flex flex-col items-center text-center">
        <img
          src="/abhyasvaari-logo.jpg"
          alt="Abhyasvaari — अभ्यासाची वारी, यशाच्या दारी"
          className="h-32 w-32 rounded-2xl object-contain"
        />
        <h1 className="mt-2 text-xl font-bold text-[#1B2A59]">
          {isLogin ? 'Welcome Back' : 'Create Account'}
        </h1>
        <p className="font-[family-name:var(--font-brand)] text-sm font-semibold text-[#000080]">
          अभ्यासाची वारी, यशाच्या दारी
        </p>
      </div>

      <div className="mt-5 flex rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => {
            setIsLogin(true);
            setError('');
          }}
          className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-all ${
            isLogin ? 'bg-white text-[#4F46E5] shadow-sm' : 'text-slate-600'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setIsLogin(false);
            setError('');
          }}
          className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-all ${
            !isLogin ? 'bg-white text-[#4F46E5] shadow-sm' : 'text-slate-600'
          }`}
        >
          Register
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {!isLogin && (
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Full Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Saad Sayyad"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#4F46E5]"
            />
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Email Address
          </label>
          <input
            type="email"
            required
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#4F46E5]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Password
          </label>
          <input
            type="password"
            required
            minLength={6}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#4F46E5]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[44px] w-full rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
        >
          {loading ? 'Authenticating...' : isLogin ? 'Sign In' : 'Create Account'}
        </button>
      </form>
    </div>
  );
}
