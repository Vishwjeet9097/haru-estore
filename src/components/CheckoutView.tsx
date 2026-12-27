import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Landmark,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { AppState, DownloadGrant, Order, PaymentMethod } from '../types';
import { createServerOrder, fetchPaymentConfig, resendVerificationEmail, validateCouponCode, verifyServerPayment } from '../utils/api';
import { formatINR, formatShortDate } from '../utils/storage';
import { showAppToast } from '../utils/toast';
import { ButtonSpinner } from './Skeletons';
import { BrandLogo } from './BrandLogo';
import { CuteSticker } from './CuteStickers';

type PendingOrder = Order & { paymentMode?: 'demo_bypass' | 'razorpay' };

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (response: { error?: { description?: string } }) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface CheckoutViewProps {
  state: AppState;
  onOrderPaid: (order: Order) => void;
  onPaymentFailed: () => void;
  onBackToShop: () => void;
  onGoAccount: () => void;
}

export function CheckoutView({
  state,
  onOrderPaid,
  onPaymentFailed,
  onBackToShop,
  onGoAccount,
}: CheckoutViewProps) {
  const lines = state.cart
    .map((ci) => {
      const product = state.products.find((p) => p.id === ci.productId);
      return product ? { ...ci, product } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const [customerName, setCustomerName] = useState(state.account?.name || '');
  const [ageConfirmed, setAgeConfirmed] = useState(Boolean(state.account?.ageConfirmed18Plus));
  const [wantGst, setWantGst] = useState(false);
  const [gstin, setGstin] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [billingState, setBillingState] = useState(state.account?.state || 'Karnataka');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);
  const [couponMessage, setCouponMessage] = useState('');
  const [couponIsError, setCouponIsError] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<PendingOrder | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [processingMode, setProcessingMode] = useState<'verifying' | 'cancelling' | 'failing'>('verifying');
  const [paymentError, setPaymentError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendingVerify, setResendingVerify] = useState(false);
  const needsEmailVerification = Boolean(state.account && state.account.emailVerified === false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleResendVerification = async () => {
    if (resendCooldown > 0 || resendingVerify) return;
    setResendingVerify(true);
    try {
      const res = await resendVerificationEmail();
      setResendCooldown(90);
      showAppToast(res.message || 'Verification email sent! Check your inbox.', {
        sticker: 'fox',
        title: 'Verification email sent',
      });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not resend verification email.', {
        tone: 'error',
        title: 'Resend failed',
      });
    } finally {
      setResendingVerify(false);
    }
  };

  // Display estimate synced directly with server-validated coupon discount
  const subtotal = lines.reduce((sum, l) => sum + l.product.price, 0);
  const discount = appliedCoupon ? Math.min(appliedDiscount, subtotal) : 0;
  const taxable = Math.max(0, subtotal - discount);
  const gstAmount = wantGst ? Math.round(taxable * 0.18) : 0;
  const total = taxable + gstAmount;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) {
      setAppliedCoupon(null);
      setAppliedDiscount(0);
      setCouponIsError(true);
      setCouponMessage('Please enter a coupon code.');
      return;
    }
    try {
      const productIds = lines.map((l) => l.product.id);
      const res = await validateCouponCode(code, subtotal, productIds);
      setAppliedCoupon(res.coupon.code);
      setAppliedDiscount(res.discount);
      setCouponIsError(false);
      setCouponMessage(`Applied ${res.coupon.code}: ${res.coupon.discountPercent}% off (−${formatINR(res.discount)}) · verified by server.`);
      showAppToast(`Applied ${res.coupon.code}: ${res.coupon.discountPercent}% off!`, {
        sticker: 'butterfly',
        title: 'Coupon applied',
      });
    } catch (err) {
      setAppliedCoupon(null);
      setAppliedDiscount(0);
      setCouponIsError(true);
      setCouponMessage(err instanceof Error ? err.message : 'Coupon code not found.');
    }
  };

  const handleProceedPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!state.account || !customerName.trim() || !ageConfirmed || lines.length === 0) return;
    setPaymentError('');
    setCreatingOrder(true);
    try {
      const [{ order }, paymentConfig] = await Promise.all([
        createServerOrder({
          items: lines.map((l) => ({ productId: l.product.id })),
          couponCode: appliedCoupon || undefined,
          wantGst,
          gstin: wantGst ? gstin.trim() : undefined,
          companyName: wantGst ? companyName.trim() : undefined,
          billingState: wantGst ? billingState.trim() : undefined,
          customerName: customerName.trim(),
          ageConfirmed18Plus: ageConfirmed,
          paymentMethod,
        }),
        fetchPaymentConfig(),
      ]);

      const pending = order as PendingOrder;

      // Live Razorpay flow (automatically activates once real keys + APP_DEMO_MODE=false are in .env)
      if (paymentConfig.mode === 'razorpay' && pending.paymentMode === 'razorpay') {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          setPaymentError('Could not load Razorpay checkout. Please try again.');
          return;
        }
        let outcomeHandled = false;
        const rzp = new window.Razorpay({
          key: paymentConfig.keyId,
          amount: pending.total * 100,
          currency: 'INR',
          name: state.settings.brandName,
          description: `Order ${pending.orderNumber}`,
          order_id: pending.razorpayOrderId,
          prefill: { name: customerName.trim(), email: state.account.email },
          theme: { color: state.settings.theme.terracotta },
          handler: async (response: { razorpay_payment_id: string; razorpay_signature: string }) => {
            outcomeHandled = true;
            setProcessingMode('verifying');
            setPaymentProcessing(true);
            try {
              const { order: paid } = await verifyServerPayment(pending.id, 'success', {
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });
              onOrderPaid(paid);
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'We could not confirm that payment just yet.';
              setPaymentError(msg);
              showAppToast('Oops, we could not confirm that payment yet — your bag is safe, let us give it another try!', {
                tone: 'error',
                title: 'Almost there — retry payment',
              });
              onPaymentFailed();
            } finally {
              setPaymentProcessing(false);
            }
          },
          modal: {
            ondismiss: async () => {
              if (outcomeHandled) return;
              outcomeHandled = true;
              setProcessingMode('cancelling');
              setPaymentProcessing(true);
              try {
                await verifyServerPayment(pending.id, 'cancel', {
                  reason: 'Payment window closed before completion.',
                }).catch(() => {});
              } finally {
                setPaymentProcessing(false);
                showAppToast('Take your time! Your lovely picks are still saved in your bag whenever you are ready.', {
                  tone: 'warning',
                  title: 'No rush — bag saved',
                  sticker: 'cat',
                });
                onPaymentFailed();
              }
            },
          },
        });
        rzp.on('payment.failed', async (response) => {
          if (outcomeHandled) return;
          outcomeHandled = true;
          const reason = response?.error?.description || 'Payment failed or was declined by your bank/UPI.';
          setProcessingMode('failing');
          setPaymentProcessing(true);
          try {
            await verifyServerPayment(pending.id, 'fail', { reason }).catch(() => {});
          } finally {
            setPaymentProcessing(false);
            setPaymentError(reason);
            showAppToast(`${reason} Your cart is safe — let us try once more!`, {
              tone: 'error',
              title: 'Tiny hiccup — retry anytime',
              sticker: 'fox',
            });
            onPaymentFailed();
          }
        });
        rzp.open();
        return;
      }

      // Demo / dummy-key bypass flow
      setPendingOrder(pending);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Could not start checkout.');
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleConfirmPayment = async (outcome: 'success' | 'fail' | 'cancel') => {
    if (!pendingOrder) return;
    if (outcome === 'cancel') {
      setPendingOrder(null);
      setPaymentError('');
      return;
    }
    setPaymentProcessing(true);
    setPaymentError('');
    try {
      const { order } = await verifyServerPayment(pendingOrder.id, outcome);
      setPendingOrder(null);
      onOrderPaid(order);
    } catch (err) {
      if (outcome === 'fail') {
        setPendingOrder(null);
        onPaymentFailed();
      } else {
        setPaymentError(err instanceof Error ? err.message : 'Payment verification failed.');
      }
    } finally {
      setPaymentProcessing(false);
    }
  };

  if (lines.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-ink">Your checkout bag is empty</h1>
        <p className="text-sm text-muted">Browse our 2027 calendars, planners, and e-books to add items.</p>
        <button
          type="button"
          onClick={onBackToShop}
          className="px-6 py-3 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer"
        >
          Back to shop
        </button>
      </div>
    );
  }

  if (!state.account) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20">
        <div className="rounded-[26px] bg-card border border-line p-8 text-center space-y-4 shadow-[var(--shadow-soft)]">
          <Lock className="w-10 h-10 text-terracotta mx-auto" />
          <h1 className="font-display text-3xl font-semibold text-ink">Sign in to protect your downloads</h1>
          <p className="text-sm text-muted leading-relaxed">
            Paid digital files are locked to your verified adult (18+) account so expiring links and order-numbered PDFs stay private to you.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGoAccount}
              className="px-7 py-3 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer hover:bg-terracotta-dark"
            >
              Sign in or create account
            </button>
            <button
              type="button"
              onClick={onBackToShop}
              className="px-5 py-3 rounded-full bg-cream border border-line text-sm text-ink cursor-pointer"
            >
              Back to shop
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 space-y-8 animate-fade-soft">
      <div className="space-y-1">
        <p className="text-xs text-terracotta font-medium">Secure digital checkout</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">Checkout</h1>
      </div>

      <form onSubmit={handleProceedPayment} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Buyer Details */}
          <div className="rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-[var(--shadow-soft)]">
            <h2 className="font-display text-xl font-semibold text-ink">Buyer details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-muted mb-1">Full name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ananya Menon"
                  className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Verified account email</label>
                <input
                  type="email"
                  readOnly
                  value={state.account.email}
                  className="w-full rounded-xl bg-cream/60 border border-line px-3.5 py-2.5 text-sm text-muted"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-ink/85 bg-cream rounded-xl p-3.5 border border-line cursor-pointer">
              <input
                type="checkbox"
                required
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 accent-terracotta"
              />
              <span>
                I confirm I am 18 years or older. Prices, discounts, and order status are calculated exclusively by the server, and paid links expire after 30 days / 5 downloads.
              </span>
            </label>
          </div>

          {/* Optional GST Fields */}
          <div className="rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-[var(--shadow-soft)]">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">Optional GST invoice details</h2>
                <p className="text-xs text-muted">Add your GSTIN if purchasing for a school, studio, or business.</p>
              </div>
              <input
                type="checkbox"
                checked={wantGst}
                onChange={(e) => setWantGst(e.target.checked)}
                className="w-4 h-4 accent-terracotta"
              />
            </label>

            {wantGst && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Business / School name"
                  className="rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                />
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="GSTIN (e.g. 29ABCDE1234F1Z5)"
                  className="rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                />
                <input
                  type="text"
                  value={billingState}
                  onChange={(e) => setBillingState(e.target.value)}
                  placeholder="State"
                  className="rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                />
              </div>
            )}
          </div>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5 rounded-[24px] bg-card border border-line p-6 space-y-5 shadow-[var(--shadow-soft)] lg:sticky lg:top-28">
          <h2 className="font-display text-xl font-semibold text-ink">Order summary</h2>
          <div className="space-y-3 border-b border-line pb-4">
            {lines.map(({ product }) => (
              <div key={product.id} className="flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="text-ink font-medium truncate">{product.title}</div>
                  <div className="text-xs text-muted">Digital copy · {product.format}</div>
                </div>
                <span className="tabular-nums font-medium text-ink shrink-0">
                  {formatINR(product.price)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Coupon code (HARU10)"
                className="flex-1 min-w-0 rounded-full bg-cream border border-line px-4 py-2 text-xs text-ink focus:outline-none focus:border-terracotta"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-4 py-2 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:border-terracotta cursor-pointer"
              >
                Apply
              </button>
            </div>
            {couponMessage && (
              <p className={`text-xs font-medium ${couponIsError ? 'text-terracotta' : 'text-olive'}`}>
                {couponMessage}
              </p>
            )}
          </div>

          <div className="space-y-2 text-sm border-t border-line pt-4">
            <div className="flex justify-between text-muted">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-olive">
                <span>Discount ({appliedCoupon})</span>
                <span className="tabular-nums">−{formatINR(discount)}</span>
              </div>
            )}
            {wantGst && (
              <div className="flex justify-between text-muted">
                <span>GST (18% tax invoice)</span>
                <span className="tabular-nums">{formatINR(gstAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-semibold text-ink pt-2 border-t border-line">
              <span>Total payable</span>
              <span className="tabular-nums">{formatINR(total)}</span>
            </div>
          </div>

          {needsEmailVerification && (
            <div className="rounded-2xl bg-[#FFF8F1] border border-terracotta/40 p-4 space-y-2.5 text-xs">
              <div className="font-semibold text-terracotta">Please verify your email to complete payment</div>
              <p className="text-muted leading-relaxed">
                We require a verified genuine email address (no temporary emails) so your invoice and signed PDF downloads stay protected. Check your inbox (and spam folder) for <strong>{state.account?.email}</strong>.
              </p>
              <button
                type="button"
                disabled={resendCooldown > 0 || resendingVerify}
                onClick={() => void handleResendVerification()}
                className="px-4 py-1.5 rounded-full bg-terracotta text-white font-medium hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
              >
                {resendingVerify ? (
                  <span className="inline-flex items-center gap-1.5">
                    <ButtonSpinner className="w-3.5 h-3.5" />
                    Sending…
                  </span>
                ) : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : 'Resend verification email'}
              </button>
            </div>
          )}

          {paymentError && !pendingOrder && (
            <div className="rounded-xl bg-[#FDF2F0] border border-terracotta/40 p-3 text-xs text-terracotta">
              {paymentError}
            </div>
          )}

          <button
            type="submit"
            disabled={creatingOrder || needsEmailVerification}
            className="w-full py-3.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-sm cursor-pointer disabled:opacity-60"
          >
            {creatingOrder ? (
              <span className="inline-flex items-center justify-center gap-2">
                <ButtonSpinner className="w-4 h-4" />
                Creating secure order…
              </span>
            ) : `Continue to pay ${formatINR(total)}`}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="w-4 h-4 text-olive" />
            <span>
              {state.settings.demoMode
                ? 'Test mode · No real card charged'
                : 'Server-verified Razorpay checkout'}
            </span>
          </div>
        </aside>
      </form>

      {/* Server-Verified Payment Modal */}
      {paymentProcessing && !pendingOrder && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[110] bg-ink/45 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-[28px] bg-card border border-line p-8 text-center space-y-4 shadow-2xl animate-fade-soft">
            <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full border-4 border-blush border-t-terracotta animate-spin motion-reduce:animate-none" />
              <CuteSticker kind={processingMode === 'verifying' ? 'bear' : 'cat'} size={50} />
            </div>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-terracotta">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {processingMode === 'verifying'
                    ? 'Confirming with Razorpay'
                    : processingMode === 'cancelling'
                    ? 'Updating order status'
                    : 'Recording payment update'}
                </span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-ink">
                {processingMode === 'verifying'
                  ? 'Verifying your payment…'
                  : processingMode === 'cancelling'
                  ? 'Cancelling checkout…'
                  : 'Handling payment failure…'}
              </h2>
              <p className="text-xs text-muted leading-relaxed">
                {processingMode === 'verifying'
                  ? 'Please keep this tab open for a moment while we verify your payment and unlock your instant PDF downloads.'
                  : 'Please hold on for a second — your cart items remain safely saved so you can retry anytime.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {pendingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Payment verification">
          <div className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]" onClick={() => !paymentProcessing && setPendingOrder(null)} />
          <div className="relative z-10 w-full max-w-md rounded-[26px] bg-card border border-line overflow-hidden shadow-2xl animate-fade-soft">
            <div className="bg-ink text-card px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <BrandLogo settings={state.settings} mode="icon" heightClass="h-9" />
                <div>
                  <div className="font-display text-base font-semibold leading-tight">{state.settings.brandName} Checkout</div>
                  <div className="text-xs opacity-80 tabular-nums">
                    Order {pendingOrder.orderNumber} · {formatINR(pendingOrder.total)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={paymentProcessing}
                onClick={() => setPendingOrder(null)}
                aria-label="Cancel payment"
                className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'upi', label: 'UPI / QR', icon: Smartphone },
                  { id: 'card', label: 'Card', icon: CreditCard },
                  { id: 'netbanking', label: 'Net Banking', icon: Landmark },
                  { id: 'wallet', label: 'Wallets', icon: Wallet },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id as PaymentMethod)}
                      className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                        paymentMethod === m.id
                          ? 'bg-blush/50 border-terracotta text-ink'
                          : 'bg-cream border-line text-muted hover:text-ink'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl bg-cream border border-line p-4 text-xs text-muted space-y-1">
                <div className="font-medium text-ink">
                  Server-priced total: {formatINR(pendingOrder.total)}
                </div>
                <p>
                  Confirm below to complete your order and unlock your private download links.
                </p>
              </div>

              {paymentError && (
                <div className="rounded-xl bg-[#FDF2F0] border border-terracotta/40 p-3 text-xs text-terracotta">
                  {paymentError}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={paymentProcessing}
                  onClick={() => handleConfirmPayment('success')}
                  className="w-full py-3 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {paymentProcessing ? 'Verifying on server…' : `Bypass & Complete Order (${formatINR(pendingOrder.total)})`}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={paymentProcessing}
                    onClick={() => handleConfirmPayment('fail')}
                    className="py-2 rounded-full bg-cream border border-line text-xs text-terracotta hover:border-terracotta cursor-pointer"
                  >
                    Simulate Failure
                  </button>
                  <button
                    type="button"
                    disabled={paymentProcessing}
                    onClick={() => handleConfirmPayment('cancel')}
                    className="py-2 rounded-full bg-cream border border-line text-xs text-muted hover:text-ink cursor-pointer"
                  >
                    Cancel Payment
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function OrderFailedView({ onRetry, onBackShop }: { onRetry: () => void; onBackShop: () => void }) {
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5 animate-fade-soft">
      <div className="rounded-[28px] bg-card border border-line p-8 sm:p-10 space-y-5 shadow-[var(--shadow-soft)]">
        <div className="flex justify-center">
          <CuteSticker kind="cat" size={68} />
        </div>
        <div className="space-y-1.5">
          <p className="font-script text-3xl text-rose">tiny paper hiccup, no worries</p>
          <h1 className="font-display text-3xl font-semibold text-ink">Let’s try that once more!</h1>
        </div>
        <p className="text-sm text-muted leading-relaxed">
          That payment didn’t go through this time — nothing was lost and no download links were issued. If any amount was debited, Razorpay automatically refunds it within 5–7 business days. Your lovely picks are waiting safely in your bag!
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onRetry}
            className="px-7 py-3 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-sm cursor-pointer"
          >
            Try payment again
          </button>
          <button
            type="button"
            onClick={onBackShop}
            className="px-6 py-3 rounded-full bg-cream border border-line text-sm text-ink hover:border-terracotta transition-colors cursor-pointer"
          >
            Keep browsing shop
          </button>
        </div>
      </div>
    </div>
  );
}

export function OrderSuccessView({
  order,
  onDownload,
  onViewInvoice,
  onGoAccount,
}: {
  order: Order;
  onDownload: (orderId: string, grant: DownloadGrant) => void;
  onViewInvoice: (order: Order) => void;
  onGoAccount: () => void;
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 space-y-8 animate-fade-soft">
      <div className="rounded-[28px] bg-card border border-line p-8 sm:p-10 text-center space-y-4 shadow-[var(--shadow-soft)]">
        <div className="flex justify-center items-center gap-2">
          <CuteSticker kind="bear" size={62} />
          <CheckCircle2 className="w-8 h-8 text-olive" />
        </div>
        <p className="font-script text-3xl text-rose">yay, thank you for inviting Haru in!</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
          Order {order.orderNumber} is all yours
        </h1>
        <p className="text-sm text-muted max-w-xl mx-auto leading-relaxed">
          Payment confirmed (<span className="font-mono text-xs text-ink">{order.razorpayPaymentId}</span>). Your print-ready PDFs are freshly unlocked and a cozy receipt is on its way to{' '}
          <span className="text-ink font-medium">{order.customerEmail}</span>.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onViewInvoice(order)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-cream border border-line text-sm font-medium text-ink hover:border-terracotta cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>View GST Invoice</span>
          </button>
          <button
            type="button"
            onClick={onGoAccount}
            className="px-5 py-2.5 rounded-full text-sm font-medium text-terracotta hover:underline cursor-pointer"
          >
            Open downloads vault
          </button>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-ink">Your secure expiring downloads</h2>
        <div className="space-y-3">
          {order.downloads.map((grant) => {
            const remaining = Math.max(0, grant.maxDownloads - grant.downloadsUsed);
            return (
              <div
                key={grant.token}
                className="rounded-2xl bg-card border border-line p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[var(--shadow-soft)]"
              >
                <div className="space-y-1">
                  <div className="font-display text-lg font-semibold text-ink">{grant.productTitle}</div>
                  <div className="text-xs text-muted flex flex-wrap items-center gap-2 tabular-nums">
                    <span>{grant.format}</span>
                    <span aria-hidden="true">·</span>
                    <span>{grant.fileSize}</span>
                    <span aria-hidden="true">·</span>
                    <span>Expires {formatShortDate(grant.expiresAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-olive font-medium">{remaining} of {grant.maxDownloads} downloads left</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={remaining === 0}
                  onClick={() => onDownload(order.id, grant)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>{remaining === 0 ? 'Limit reached' : 'Download PDF'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
