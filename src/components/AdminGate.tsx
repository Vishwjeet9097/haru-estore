import { FormEvent, useEffect, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { adminLogin, adminSetup, ApiUser, fetchAuthStatus } from '../utils/api';
import { SiteSettings } from '../types';
import { BrandLogo } from './BrandLogo';

interface AdminGateProps {
  settings: SiteSettings;
  onAuthenticated: (user: ApiUser) => void;
  onBackToStore: () => void;
}

export function AdminGate({ settings, onAuthenticated, onBackToStore }: AdminGateProps) {
  const [loading, setLoading] = useState(true);
  const [adminConfigured, setAdminConfigured] = useState(false);
  const [email, setEmail] = useState('admin@harupaper.in');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchAuthStatus()
      .then((res) => setAdminConfigured(res.adminConfigured))
      .catch(() => setError('Unable to reach server.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!adminConfigured && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const user = adminConfigured
        ? await adminLogin(email.trim(), password)
        : await adminSetup(email.trim(), password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[28px] bg-card border border-line p-8 space-y-6 shadow-[var(--shadow-soft)]">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogo settings={settings} mode="stacked" heightClass="h-28" />
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-terracotta pt-1">
            {adminConfigured ? <Lock className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            <span>{adminConfigured ? 'Protected Admin Area' : 'First-Run Admin Setup'}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink">
            {adminConfigured ? 'Admin Sign In' : 'Create Admin Password'}
          </h1>
          <p className="text-xs text-muted leading-relaxed">
            {adminConfigured
              ? 'Sign in with your store owner credentials. Access is verified on the server.'
              : 'Set the first store owner password (stored hashed on the server). This setup locks automatically once claimed.'}
          </p>
        </div>

        {loading ? (
          <p className="text-center text-xs text-muted py-6">Checking server status…</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Admin email"
              className="w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
            />
            <input
              type="password"
              required
              minLength={adminConfigured ? 1 : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={adminConfigured ? 'Admin password' : 'Choose strong password (8+ chars)'}
              className="w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
            />
            {!adminConfigured && (
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                className="w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
              />
            )}

            {error && (
              <div className="rounded-xl bg-[#FDF2F0] border border-terracotta/40 px-3.5 py-2.5 text-xs text-terracotta">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? 'Verifying…'
                : adminConfigured
                ? 'Sign in to Admin'
                : 'Save Password & Enter Admin'}
            </button>
          </form>
        )}

        <div className="text-center pt-2 border-t border-line">
          <button
            type="button"
            onClick={onBackToStore}
            className="text-xs text-muted hover:text-terracotta cursor-pointer"
          >
            Return to storefront
          </button>
        </div>
      </div>
    </div>
  );
}
