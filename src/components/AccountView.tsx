import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eye, EyeOff, FileText, Heart, KeyRound, LogOut, MessageSquare, ShieldCheck, Star, Trash2, User } from 'lucide-react';
import { AppState, CustomerAccount, DownloadGrant, Order, RouteView } from '../types';
import { formatINR, formatShortDate } from '../utils/storage';
import {
  customerLogin,
  customerRegister,
  demoGoogleLogin,
  exchangeGoogleOAuthCode,
  fetchAuthStatus,
  fetchGoogleAuthUrl,
  forgotPassword,
  resetPasswordWithToken,
  syncGoogleOAuthSession,
  updateAccountPassword,
} from '../utils/api';
import { API_BASE_URL } from '../utils/apiBase';
import { showAppToast } from '../utils/toast';
import { StationeryArt } from './StationeryArt';
import { ProductCard } from './ProductCard';
import { CuteSticker, CuteStickerKind, WashiTapeStrip } from './CuteStickers';
import { ButtonSpinner } from './Skeletons';

interface AccountViewProps {
  state: AppState;
  onLogin: (account: CustomerAccount) => void;
  onLogout: () => void;
  onUpdateProfile: (updates: Partial<CustomerAccount>) => void;
  onDownload: (orderId: string, grant: DownloadGrant) => void;
  onViewInvoice: (order: Order) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (slug: string) => void;
  onAddToCart: (productId: string) => void;
  onSubmitTicket: (name: string, email: string, subject: string, message: string, orderRef?: string) => void;
  onRequestDeletion: (reason: string) => void;
  onNavigate: (view: RouteView) => void;
}

export function AccountView({
  state,
  onLogin,
  onLogout,
  onUpdateProfile,
  onDownload,
  onViewInvoice,
  onToggleWishlist,
  onOpenProduct,
  onAddToCart,
  onSubmitTicket,
  onRequestDeletion,
  onNavigate,
}: AccountViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset' | 'set-new-password'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [authName, setAuthName] = useState('');
  const [authAge18, setAuthAge18] = useState(false);
  const [ageWarning, setAgeWarning] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const ageCheckboxRef = useRef<HTMLInputElement | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [serverDemoMode, setServerDemoMode] = useState(Boolean(state.settings.demoMode));
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const callbackOriginRef = useRef<string | null>(null);
  const oauthHandledRef = useRef(false);

  const stopOAuthPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const applyOAuthUser = useCallback(
    (user: Awaited<ReturnType<typeof syncGoogleOAuthSession>>) => {
      onLogin({
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        city: user.city || '',
        state: user.state || 'Karnataka',
        ageConfirmed18Plus: Boolean(user.ageConfirmed18Plus),
        emailVerified: user.emailVerified !== false,
        joinedAt: user.joinedAt || new Date().toISOString().slice(0, 10),
        authProvider: user.authProvider || 'google',
      });
      setAuthError('');
    },
    [onLogin]
  );

  const hydrateOAuthSession = useCallback(async () => {
    try {
      const user = await syncGoogleOAuthSession();
      applyOAuthUser(user);
      return true;
    } catch {
      return false;
    }
  }, [applyOAuthUser]);

  useEffect(() => {
    let active = true;
    fetchAuthStatus()
      .then((status) => {
        if (!active) return;
        setGoogleConfigured(Boolean(status.googleConfigured));
        setServerDemoMode(Boolean(status.demoMode));
      })
      .catch(() => {
        // Keep safe defaults
      });

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const oauthCode = params.get('oauth_code');
      const oauthError = params.get('oauth_error');
      const isPopupFallback = params.get('oauth_popup') === '1';
      if (oauthCode || oauthError || isPopupFallback) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      if (isPopupFallback && typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('haru_google_oauth');
        if (oauthError) {
          channel.postMessage({ type: 'OAUTH_AUTH_ERROR', error: oauthError });
          channel.close();
          window.close();
          return;
        }
        if (oauthCode) {
          channel.postMessage({ type: 'OAUTH_AUTH_SUCCESS', code: oauthCode });
          channel.close();
          window.close();
        }
      }
      if (oauthError) {
        setAuthError(oauthError);
      } else if (oauthCode) {
        setAuthBusy(true);
        void exchangeGoogleOAuthCode(oauthCode)
          .then((user) => {
            if (active) applyOAuthUser(user);
          })
          .catch((err) => {
            if (active) {
              setAuthError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
            }
          })
          .finally(() => {
            if (active) setAuthBusy(false);
          });
      }
    }

    return () => {
      active = false;
    };
  }, [applyOAuthUser]);

  useEffect(() => {
    const allowedOrigins = new Set<string>([window.location.origin]);
    if (API_BASE_URL) {
      try {
        allowedOrigins.add(new URL(API_BASE_URL).origin);
      } catch {
        // Ignore invalid API_BASE_URL
      }
    }

    const completeWithPayload = (data: { type?: string; code?: unknown; error?: unknown }) => {
      if (oauthHandledRef.current) return;
      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        oauthHandledRef.current = true;
        stopOAuthPolling();
        popupRef.current = null;
        setAuthBusy(true);
        const code = typeof data.code === 'string' ? data.code : '';
        const action = code
          ? exchangeGoogleOAuthCode(code).then((user) => applyOAuthUser(user))
          : hydrateOAuthSession();
        void action
          .catch((err) => {
            setAuthError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
          })
          .finally(() => setAuthBusy(false));
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        oauthHandledRef.current = true;
        stopOAuthPolling();
        popupRef.current = null;
        setAuthBusy(false);
        setAuthError(
          typeof data.error === 'string' && data.error
            ? data.error
            : 'Google sign-in could not be completed.'
        );
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (callbackOriginRef.current) {
        allowedOrigins.add(callbackOriginRef.current);
      }
      if (!allowedOrigins.has(event.origin)) return;
      if (popupRef.current && event.source && event.source !== popupRef.current) return;
      completeWithPayload((event.data || {}) as { type?: string; code?: unknown; error?: unknown });
    };

    window.addEventListener('message', handleMessage);
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('haru_google_oauth') : null;
    if (channel) {
      channel.onmessage = (event) => {
        completeWithPayload((event.data || {}) as { type?: string; code?: unknown; error?: unknown });
      };
    }

    return () => {
      window.removeEventListener('message', handleMessage);
      channel?.close();
      stopOAuthPolling();
    };
  }, [applyOAuthUser, hydrateOAuthSession, stopOAuthPolling]);

  const [tab, setTab] = useState<'downloads' | 'orders' | 'wishlist' | 'reviews' | 'profile' | 'security' | 'support'>('downloads');
  const [ticketSubj, setTicketSubj] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');
  const [delReason, setDelReason] = useState('');
  const [delSent, setDelSent] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwError, setPwError] = useState('');
  const [focusedField, setFocusedField] = useState<'none' | 'email' | 'password'>('none');
  const [loginPopKey, setLoginPopKey] = useState(0);

  // Detect ?reset_token=...&email=... from password reset email links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset_token');
    const email = params.get('email');
    if (token && email) {
      setResetToken(token);
      setAuthEmail(email);
      setAuthMode('set-new-password');
      setAuthError('');
    }
  }, []);

  // 90-second live resend countdown for Forgot Password
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const authMascot: CuteStickerKind =
    authMode === 'register' ? 'panda' : authMode === 'reset' || authMode === 'set-new-password' ? 'fox' : 'bear';

  if (!state.account) {
    const handleAuth = async (e: FormEvent) => {
      e.preventDefault();
      setAuthError('');
      if (authMode === 'set-new-password') {
        if (authPassword.length < 6) {
          setAuthError('Password must be at least 6 characters.');
          return;
        }
        if (authPassword !== confirmNewPassword) {
          setAuthError('Passwords do not match.');
          return;
        }
        setAuthBusy(true);
        try {
          const res = await resetPasswordWithToken({
            email: authEmail.trim(),
            token: resetToken,
            password: authPassword,
            passwordConfirmation: confirmNewPassword,
          });
          showAppToast(res.message || 'Password updated! Please sign in.', {
            sticker: 'bear',
            title: 'Password reset',
          });
          setAuthPassword('');
          setConfirmNewPassword('');
          setResetToken('');
          setAuthMode('login');
          if (typeof window !== 'undefined') {
            window.history.replaceState({}, '', '/account');
          }
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Could not reset password.');
        } finally {
          setAuthBusy(false);
        }
        return;
      }
      if (authMode === 'reset') {
        if (resendCooldown > 0) {
          setAuthError(`Please wait ${resendCooldown}s before requesting another reset link.`);
          return;
        }
        setAuthBusy(true);
        try {
          const res = await forgotPassword(authEmail.trim());
          setResetSent(true);
          setResetMessage(res.message || `If an account matches ${authEmail}, we sent a password reset link.`);
          setResendCooldown(res.cooldownSeconds || 90);
          showAppToast('Password reset link sent — check your inbox!', { sticker: 'fox', title: 'Reset link sent' });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not send reset request.';
          setAuthError(msg);
          const match = msg.match(/wait\s+(\d+)s/i);
          if (match) {
            setResendCooldown(Number(match[1]));
          }
        } finally {
          setAuthBusy(false);
        }
        return;
      }
      if (authMode === 'register' && !authAge18) {
        setAgeWarning(true);
        setAuthError('Please confirm you are 18 years or older to create an account.');
        ageCheckboxRef.current?.focus();
        return;
      }
      setAuthBusy(true);
      try {
        const user =
          authMode === 'register'
            ? await customerRegister({
                name: authName.trim(),
                email: authEmail.trim(),
                password: authPassword,
                ageConfirmed18Plus: authAge18,
              })
            : await customerLogin(authEmail.trim(), authPassword);
        onLogin({
          name: user.name,
          email: user.email,
          phone: '',
          city: user.city || '',
          state: user.state || 'Karnataka',
          ageConfirmed18Plus: Boolean(user.ageConfirmed18Plus),
          emailVerified: user.emailVerified !== false,
          joinedAt: user.joinedAt || new Date().toISOString().slice(0, 10),
        });
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
      } finally {
        setAuthBusy(false);
      }
    };

    return (
      <div className="max-w-md mx-auto px-4 pt-16 sm:pt-20 pb-10 animate-fade-soft">
        <div className="relative rounded-[26px] bg-card border border-line p-8 pt-10 space-y-6 shadow-[var(--shadow-soft)]">
          {/* Translucent washi tape strip centred at top */}
          <WashiTapeStrip
            pattern="striped"
            tone="soft-3"
            className="w-24 absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-[1.5deg] z-20"
          />

          {/* Interactive peeking buddy on top-left (switches with Login / Register / Reset) */}
          <button
            type="button"
            onClick={() => setLoginPopKey((k) => k + 1)}
            aria-label="Say hi to our stationery buddy"
            className="absolute -top-9 left-6 z-20 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-primary transition-transform duration-200 hover:-translate-y-1"
          >
            <div
              key={`auth-left-${authMascot}-${loginPopKey}`}
              className={`transition-transform duration-200 ${
                focusedField === 'email' ? '-translate-y-1 rotate-6' : ''
              } ${loginPopKey > 0 ? 'animate-sticker-pop' : ''}`}
            >
              <CuteSticker kind={authMascot} size={56} />
            </div>
          </button>

          {/* Playful peeking cat on top-right reacting when password field is focused */}
          <div
            className="pointer-events-none absolute -top-8 right-6 z-20 transition-transform duration-200"
            style={{
              transform:
                focusedField === 'password'
                  ? 'translateY(3px) rotate(-10deg) scale(1.04)'
                  : 'translateY(0) rotate(6deg)',
            }}
            aria-hidden="true"
          >
            <CuteSticker kind="cat" size={48} />
          </div>

          {/* Tiny fluttering butterfly hovering gently near upper-right edge */}
          <div className="pointer-events-none absolute -top-12 -right-2 z-20" aria-hidden="true">
            <CuteSticker
              key={`auth-bfly-${authMode}-${loginPopKey}`}
              kind="butterfly"
              size={34}
              fluttering={focusedField !== 'none' || loginPopKey > 0}
            />
          </div>

          <div className="text-center space-y-1">
            <p className="font-script text-3xl text-rose leading-none">
              {focusedField === 'password'
                ? 'your secret is safe'
                : authMode === 'register'
                ? 'hello, new friend'
                : authMode === 'reset'
                ? 'no worries at all'
                : 'welcome back'}
            </p>
            <h1 className="font-display text-3xl font-semibold text-ink">
              {authMode === 'login' && 'Sign in'}
              {authMode === 'register' && 'Create account'}
              {authMode === 'reset' && 'Forgot password'}
              {authMode === 'set-new-password' && 'Set new password'}
            </h1>
            <p className="text-xs text-muted">
              {authMode === 'set-new-password'
                ? `Choose a fresh password for ${authEmail}.`
                : 'Manage your purchased printable downloads, order history, and invoices.'}
            </p>
          </div>

          {authMode !== 'reset' && authMode !== 'set-new-password' && (googleConfigured || serverDemoMode || state.settings.demoMode) && (
            <div className="space-y-3">
              {/* Highlighted 18+ confirmation placed ABOVE Google & Email actions so users see it first */}
              <label
                className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs transition-all cursor-pointer ${
                  authAge18
                    ? 'bg-sage/35 border-olive/45 text-ink'
                    : ageWarning
                    ? 'bg-[#FDF2F0] border-terracotta ring-2 ring-terracotta/25 text-ink'
                    : 'bg-blush/35 border-terracotta/35 text-ink hover:border-terracotta/60'
                }`}
              >
                <input
                  ref={ageCheckboxRef}
                  type="checkbox"
                  checked={authAge18}
                  onChange={(e) => {
                    setAuthAge18(e.target.checked);
                    if (e.target.checked) {
                      setAgeWarning(false);
                      setAuthError('');
                    }
                  }}
                  className="mt-0.5 w-4 h-4 shrink-0 accent-terracotta cursor-pointer"
                />
                <span className="flex-1 leading-relaxed">
                  <span className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="font-semibold text-ink inline-flex items-center gap-1">
                      <ShieldCheck className={`w-3.5 h-3.5 ${authAge18 ? 'text-olive' : 'text-terracotta'}`} />
                      <span>18+ Confirmation</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                        authAge18
                          ? 'bg-olive/15 text-olive'
                          : ageWarning
                          ? 'bg-terracotta text-white'
                          : 'bg-terracotta/15 text-terracotta'
                      }`}
                    >
                      {authAge18 ? 'Confirmed' : 'Required'}
                    </span>
                  </span>
                  <span className="text-muted">
                    I confirm I am 18 years or older (required for Google Sign-In and new accounts).
                  </span>
                </span>
              </label>

              <button
                type="button"
                disabled={authBusy}
                onClick={async () => {
                  setAuthError('');
                  if (!authAge18) {
                    setAgeWarning(true);
                    setAuthError('Please tick the 18+ confirmation box above before continuing with Google.');
                    ageCheckboxRef.current?.focus();
                    return;
                  }
                  setAuthBusy(true);
                  if (googleConfigured) {
                    try {
                      oauthHandledRef.current = false;
                      const { url } = await fetchGoogleAuthUrl(true);
                      try {
                        const redirectUri = new URL(url).searchParams.get('redirect_uri');
                        if (redirectUri) {
                          callbackOriginRef.current = new URL(redirectUri).origin;
                        }
                      } catch {
                        // Ignore URL parse issues
                      }
                      const popup = window.open(url, 'haru_google_oauth', 'width=560,height=680');
                      if (!popup) {
                        setAuthBusy(false);
                        setAuthError('Please allow popups for this site to continue with Google Sign-In.');
                        return;
                      }
                      popupRef.current = popup;
                      stopOAuthPolling();
                      pollTimerRef.current = window.setInterval(() => {
                        if (!popup.closed) return;
                        stopOAuthPolling();
                        popupRef.current = null;
                        window.setTimeout(() => {
                          if (oauthHandledRef.current) return;
                          void hydrateOAuthSession().finally(() => setAuthBusy(false));
                        }, 150);
                      }, 500);
                    } catch (err) {
                      setAuthBusy(false);
                      setAuthError(err instanceof Error ? err.message : 'Google sign-in is currently unavailable.');
                    }
                    return;
                  }
                  try {
                    const user = await demoGoogleLogin(authAge18);
                    onLogin({
                      name: user.name,
                      email: user.email,
                      phone: '',
                      city: user.city || 'Bengaluru',
                      state: user.state || 'Karnataka',
                      ageConfirmed18Plus: true,
                      joinedAt: user.joinedAt || new Date().toISOString().slice(0, 10),
                      authProvider: user.authProvider || 'google_demo',
                    });
                  } catch (err) {
                    setAuthError(err instanceof Error ? err.message : 'Google sign-in is currently unavailable.');
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                className="w-full py-2.5 px-4 rounded-full bg-card border border-line hover:border-terracotta/50 hover:bg-blush/30 text-ink text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                  <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
                  <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                <span>Continue with Google</span>
              </button>
              <div className="flex items-center gap-3 pt-1">
                <span className="h-px flex-1 bg-line" />
                <span className="text-[11px] uppercase tracking-wider text-muted">or use email</span>
                <span className="h-px flex-1 bg-line" />
              </div>
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-3.5">
            {authMode === 'register' && (
              <input
                type="text"
                required
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField('none')}
                placeholder="Full name"
                className="w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-sm focus:outline-none focus:border-primary"
              />
            )}
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField('none')}
              placeholder="Email address"
              className="w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-sm focus:outline-none focus:border-primary"
            />
            {authMode !== 'reset' && (
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField('none')}
                  placeholder="Password (6+ characters)"
                  className="w-full rounded-xl bg-cream border border-line pl-4 pr-11 py-2.5 text-sm focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted hover:text-ink hover:bg-blush/50 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}
            {authMode === 'set-new-password' && (
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full rounded-xl bg-cream border border-line pl-4 pr-11 py-2.5 text-sm focus:outline-none focus:border-primary"
                />
              </div>
            )}
            {authMode === 'register' && !(googleConfigured || serverDemoMode || state.settings.demoMode) && (
              <label
                className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs transition-all cursor-pointer ${
                  authAge18
                    ? 'bg-sage/35 border-olive/45 text-ink'
                    : ageWarning
                    ? 'bg-[#FDF2F0] border-terracotta ring-2 ring-terracotta/25 text-ink'
                    : 'bg-blush/35 border-terracotta/35 text-ink hover:border-terracotta/60'
                }`}
              >
                <input
                  ref={ageCheckboxRef}
                  type="checkbox"
                  required
                  checked={authAge18}
                  onChange={(e) => {
                    setAuthAge18(e.target.checked);
                    if (e.target.checked) {
                      setAgeWarning(false);
                      setAuthError('');
                    }
                  }}
                  className="mt-0.5 w-4 h-4 shrink-0 accent-terracotta cursor-pointer"
                />
                <span className="flex-1 leading-relaxed">
                  <span className="font-semibold text-ink">I confirm I am 18 years or older.</span>
                </span>
              </label>
            )}
            {authError && (
              <p role="alert" className="text-xs text-terracotta bg-[#FDF2F0] border border-terracotta/30 rounded-xl px-3 py-2">
                {authError}
              </p>
            )}
            {resetSent && authMode === 'reset' && (
              <p className="text-xs text-olive bg-sage/30 border border-olive/30 rounded-xl px-3 py-2">
                {resetMessage || `If an account matches ${authEmail}, we sent a password reset link.`}
              </p>
            )}
            <button
              type="submit"
              disabled={authBusy || (authMode === 'reset' && resendCooldown > 0)}
              className="w-full py-3 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {authBusy ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <ButtonSpinner className="w-4 h-4" />
                  Please wait…
                </span>
              ) : authMode === 'login'
                ? 'Sign in'
                : authMode === 'register'
                ? 'Create account'
                : authMode === 'set-new-password'
                ? 'Update password'
                : resendCooldown > 0
                ? `Resend link in ${resendCooldown}s`
                : resetSent
                ? 'Resend reset link'
                : 'Send reset link'}
            </button>
          </form>

          <div className="text-center text-xs text-muted space-x-3 pt-2 border-t border-line">
            {authMode !== 'login' && (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthMode('login');
                  setLoginPopKey((k) => k + 1);
                }}
                className="hover:text-terracotta cursor-pointer"
              >
                Sign in
              </button>
            )}
            {authMode !== 'register' && (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthMode('register');
                  setLoginPopKey((k) => k + 1);
                }}
                className="hover:text-terracotta cursor-pointer"
              >
                Register
              </button>
            )}
            {authMode !== 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setResetSent(false);
                  setAuthMode('reset');
                  setLoginPopKey((k) => k + 1);
                }}
                className="hover:text-terracotta cursor-pointer"
              >
                Forgot password
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const wishProducts = state.products.filter((p) => state.wishlist.includes(p.id));
  const myTickets = state.tickets.filter((t) => t.email.toLowerCase() === state.account!.email.toLowerCase());
  const myReviews = state.products.flatMap((p) =>
    p.reviews
      .filter(
        (r) =>
          (r.authorEmail && r.authorEmail.toLowerCase() === state.account!.email.toLowerCase()) ||
          r.author.toLowerCase().includes(state.account!.name.split(' ')[0].toLowerCase())
      )
      .map((r) => ({ product: p, review: r }))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 space-y-8 animate-fade-soft">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-6">
        <div className="flex items-center gap-3.5">
          <div className="hidden sm:block shrink-0" aria-hidden="true">
            <CuteSticker kind="dog" size={50} />
          </div>
          <div>
            <p className="text-xs text-terracotta font-medium">
              Customer dashboard (18+ verified{state.account.authProvider === 'google_demo' || state.account.authProvider === 'google' ? ' · Google' : ''})
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">Hello, {state.account.name}</h1>
            <p className="text-sm text-muted">{state.account.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onLogout} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cream border border-line text-xs font-medium text-muted hover:text-terracotta cursor-pointer">
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 p-1 bg-[#EFE7E0] rounded-full w-fit">
        {[
          { id: 'downloads', label: 'Downloads', icon: Download },
          { id: 'orders', label: 'Orders & Invoices', icon: FileText },
          { id: 'wishlist', label: `Wishlist (${wishProducts.length})`, icon: Heart },
          { id: 'reviews', label: `My Reviews (${myReviews.length})`, icon: Star },
          { id: 'profile', label: 'Profile', icon: User },
          { id: 'security', label: 'Password & Delete', icon: KeyRound },
          { id: 'support', label: 'Tickets', icon: MessageSquare },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                tab === t.id ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'downloads' && (
        <div className="space-y-4">
          {state.orders.filter((o) => o.status === 'paid').flatMap((o) => o.downloads.map((g) => ({ order: o, grant: g }))).map(({ order, grant }) => {
            const remaining = Math.max(0, grant.maxDownloads - grant.downloadsUsed);
            return (
              <div key={grant.token} className="rounded-2xl bg-card border border-line p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[var(--shadow-soft)]">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-14 rounded-xl bg-cream shrink-0 overflow-hidden">
                    <StationeryArt variant={grant.art} compact />
                  </div>
                  <div>
                    <div className="font-display text-lg font-semibold text-ink">{grant.productTitle}</div>
                    <div className="text-xs text-muted tabular-nums">
                      Order {order.orderNumber} · {grant.format} · Expires {formatShortDate(grant.expiresAt)} · {remaining} left
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={remaining === 0}
                  onClick={() => onDownload(order.id, grant)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>{remaining === 0 ? 'Limit reached' : 'Download'}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'orders' && (
        <div className="rounded-[24px] bg-card border border-line overflow-x-auto shadow-[var(--shadow-soft)]">
          <table className="w-full text-sm min-w-[600px]">
            <thead className="border-b border-line text-xs text-muted text-left bg-cream/60">
              <tr>
                <th className="px-5 py-3.5 font-medium">Order #</th>
                <th className="px-5 py-3.5 font-medium">Date</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium text-right">Total</th>
                <th className="px-5 py-3.5 font-medium text-right">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {state.orders.map((order) => (
                <tr key={order.id}>
                  <td className="px-5 py-4 font-medium text-ink tabular-nums">{order.orderNumber}</td>
                  <td className="px-5 py-4 text-muted tabular-nums">{formatShortDate(order.createdAt)}</td>
                  <td className="px-5 py-4 capitalize text-xs font-medium text-olive">{order.status}</td>
                  <td className="px-5 py-4 text-right font-semibold tabular-nums">{formatINR(order.total)}</td>
                  <td className="px-5 py-4 text-right">
                    <button type="button" onClick={() => onViewInvoice(order)} className="text-xs font-medium text-terracotta hover:underline cursor-pointer">View PDF</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {wishProducts.length === 0 ? (
            <p className="text-sm text-muted col-span-full">Nothing saved yet.</p>
          ) : (
            wishProducts.map((p, idx) => (
              <ProductCard
                key={p.id}
                product={p}
                colorIndex={idx}
                isWishlisted={state.wishlist.includes(p.id)}
                inCart={state.cart.some((c) => c.productId === p.id)}
                onOpenProduct={onOpenProduct}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
              />
            ))
          )}
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-3">
          {myReviews.length === 0 ? (
            <p className="text-sm text-muted">You haven’t written any verified buyer reviews yet.</p>
          ) : (
            myReviews.map(({ product, review }) => (
              <div key={review.id} className="rounded-2xl bg-card border border-line p-5 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <button type="button" onClick={() => onOpenProduct(product.slug)} className="font-semibold text-ink hover:text-terracotta cursor-pointer">{product.title}</button>
                  <span className={review.approved ? 'text-olive' : 'text-terracotta'}>
                    {review.approved ? 'Published' : 'Pending approval'}
                  </span>
                </div>
                <p className="text-sm text-muted">{review.comment}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="max-w-lg rounded-[24px] bg-card border border-line p-6 space-y-3 shadow-[var(--shadow-soft)]">
          <h2 className="font-display text-xl font-semibold text-ink">Profile details</h2>
          <input type="text" value={state.account.name} onChange={(e) => onUpdateProfile({ name: e.target.value })} className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
          <input type="text" value={state.account.city} onChange={(e) => onUpdateProfile({ city: e.target.value })} className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
          <input type="text" value={state.account.state} onChange={(e) => onUpdateProfile({ state: e.target.value })} className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
          <p className="text-xs text-olive">Saved automatically.</p>
        </div>
      )}

      {tab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPwError('');
              setPwMsg('');
              try {
                const res = await updateAccountPassword(currentPw, newPw);
                const msg = res.message || 'Password updated.';
                setPwMsg(msg);
                showAppToast(msg, { sticker: 'bear', title: 'Password updated' });
                setCurrentPw('');
                setNewPw('');
              } catch (err) {
                setPwError(err instanceof Error ? err.message : 'Could not update password.');
              }
            }}
            className="rounded-[24px] bg-card border border-line p-6 space-y-3"
          >
            <h2 className="font-display text-xl font-semibold text-ink">Change password</h2>
            <input type="password" required value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} placeholder="Current password" className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
            <input type="password" required minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="New password (min 8 chars)" className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
            <button type="submit" className="px-5 py-2.5 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer">Update password</button>
            {pwError && <p className="text-xs text-terracotta">{pwError}</p>}
            {pwMsg && <p className="text-xs text-olive">{pwMsg}</p>}
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRequestDeletion(delReason.trim() || 'No longer needed');
              setDelSent(true);
              setDelReason('');
            }}
            className="rounded-[24px] bg-card border border-line p-6 space-y-3"
          >
            <div className="flex items-center gap-2 text-terracotta">
              <Trash2 className="w-4 h-4" />
              <h2 className="font-display text-xl font-semibold">Request account deletion</h2>
            </div>
            <p className="text-xs text-muted">Under India privacy norms, submit a deletion request and our team will remove personal profile data while keeping statutory tax invoice records as required by law.</p>
            <textarea rows={2} value={delReason} onChange={(e) => setDelReason(e.target.value)} placeholder="Optional reason…" className="w-full rounded-xl bg-cream border border-line px-3.5 py-2 text-sm" />
            <button type="submit" className="px-5 py-2.5 rounded-full bg-cream border border-terracotta/50 text-terracotta text-xs font-medium cursor-pointer">Submit deletion request</button>
            {delSent && <p className="text-xs text-olive">Request logged inside Admin → Deletion Requests.</p>}
          </form>
        </div>
      )}

      {tab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!ticketSubj.trim() || !ticketMsg.trim()) return;
              onSubmitTicket(state.account!.name, state.account!.email, ticketSubj.trim(), ticketMsg.trim());
              setTicketSubj('');
              setTicketMsg('');
            }}
            className="lg:col-span-5 rounded-[24px] bg-card border border-line p-6 space-y-3 h-fit"
          >
            <h2 className="font-display text-xl font-semibold text-ink">New support ticket</h2>
            <input type="text" required value={ticketSubj} onChange={(e) => setTicketSubj(e.target.value)} placeholder="Subject" className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
            <textarea rows={4} required value={ticketMsg} onChange={(e) => setTicketMsg(e.target.value)} placeholder="How can we help?" className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
            <button type="submit" className="px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer">Submit ticket</button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-xl font-semibold text-ink">Your tickets ({myTickets.length})</h2>
            {myTickets.length === 0 ? (
              <p className="text-sm text-muted">No tickets submitted under {state.account.email}.</p>
            ) : (
              myTickets.map((t) => (
                <div key={t.id} className="rounded-2xl bg-card border border-line p-5 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-ink">{t.subject}</span>
                    <span className="capitalize text-terracotta">{t.status}</span>
                  </div>
                  <p className="text-sm text-muted">{t.message}</p>
                  {t.reply && <div className="pt-2 border-t border-line text-xs text-olive"><strong>Reply:</strong> {t.reply}</div>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
