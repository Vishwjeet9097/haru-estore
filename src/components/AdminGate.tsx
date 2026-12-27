import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { adminLogin, ApiUser } from '../utils/api';
import { SiteSettings } from '../types';
import { BrandLogo } from './BrandLogo';
import { ButtonSpinner } from './Skeletons';

interface AdminGateProps {
  settings: SiteSettings;
  onAuthenticated: (user: ApiUser) => void;
  onBackToStore: () => void;
}

/**
 * Strictly Login-only Admin Gate.
 * First-run admin setup has been permanently disabled for security so nobody
 * can claim admin access from the browser.
 */
export function AdminGate({ settings, onAuthenticated, onBackToStore }: AdminGateProps) {
  const [email, setEmail] = useState('support@vishuestore.com');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const user = await adminLogin(email.trim(), password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid admin credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream paper-dots flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[28px] bg-card border border-line shadow-[var(--shadow-soft)] p-7 sm:p-9 space-y-6 animate-fade-soft">
        <div className="text-center space-y-2">
          <BrandLogo settings={settings} mode="stacked" heightClass="h-24 mx-auto" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage/45 text-olive text-xs font-medium mt-2">
            <Lock className="w-3.5 h-3.5" />
            <span>Protected Admin Area</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink">
            Admin Sign In
          </h1>
          <p className="text-xs text-muted leading-relaxed">
            Sign in with your store owner credentials. Access is verified strictly on the server.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Admin email"
            autoComplete="username"
            className="w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
          />
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              autoComplete="current-password"
              className="w-full rounded-xl bg-cream border border-line pl-4 pr-11 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted hover:text-ink hover:bg-blush/50 transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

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
            {submitting ? (
              <span className="inline-flex items-center justify-center gap-2">
                <ButtonSpinner className="w-4 h-4" />
                Verifying…
              </span>
            ) : (
              'Sign in to Admin'
            )}
          </button>
        </form>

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
