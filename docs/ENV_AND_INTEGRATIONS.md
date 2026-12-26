# Environment Variables & Integrations — Haru eStore

> **Security rule:** Never commit `.env` files, API secrets, or webhook keys to Git. Never expose server secrets in frontend `VITE_*` variables or Blade inline `<script>` tags. Document every variable name (with blank/placeholder values) in `.env.example`.

---

## 1. Environment Variables Reference

| Variable | Side | Purpose | Default / When Empty |
| --- | --- | --- | --- |
| `APP_URL` | Server | Canonical site URL used for OAuth callbacks, sitemap, emails | Required in prod |
| `VITE_API_BASE_URL` | Client | Separate backend API origin (`http://127.0.0.1:8000` locally, or `https://api.yourdomain.com` in prod) | Same-origin relative paths when empty |
| `APP_TIMEZONE` | Server | Display timezone | `Asia/Kolkata` |
| `APP_DEMO_MODE` | Server | Enables demo checkout bypass & demo seed indicators | `true` in dev, `false` in prod |
| `ADMIN_PASSCODE` | Server | First-run/owner passcode (Express preview only) | Prompts one-time setup on `/admin` |
| `PRIVATE_UPLOADS_DIR` | Server | Absolute path to private PDFs folder (Express) | `server/private/uploads/pdfs` |
| `PUBLIC_UPLOADS_DIR` | Server | Absolute path to public product images folder (Express) | `public/uploads/products` |
| `GEMINI_API_KEY` | Server | Server-side AI Suggest (reads uploaded PDF text/pages) | Uses clearly labelled demo suggestions from PDF text |
| `RAZORPAY_KEY_ID` | Server/Checkout | Razorpay public key ID (`rzp_test_...` / `rzp_live_...`) | Demo bypass checkout while dummy/empty |
| `RAZORPAY_KEY_SECRET` | Server only | Verifies Razorpay order & payment signatures | Required for live payments |
| `RAZORPAY_WEBHOOK_SECRET` | Server only | Verifies Razorpay webhook HMAC-SHA256 | Recommended in prod |
| `GOOGLE_CLIENT_ID` | Server | Google OAuth 2.0 Client ID | Shows clearly labelled Demo Google login |
| `GOOGLE_CLIENT_SECRET` | Server only | Google OAuth 2.0 Client Secret | Never expose to browser |
| `GOOGLE_REDIRECT_URI` | Server | Exact callback registered in Google Cloud Console | `${APP_URL}/auth/google/callback` |
| `DB_*` (Laravel) | Server only | MySQL host, port, database, username, password | Required in Laravel |
| `MAIL_*` (Laravel) | Server only | SMTP credentials for order receipts & download links | `log` mailer in local dev |

---

## 2. Razorpay Checkout & Webhook

1. Server creates a Razorpay order from **database prices** (never trust client-submitted totals!).
2. After payment, server verifies HMAC-SHA256 signature (`razorpay_order_id + "|" + razorpay_payment_id` signed with `RAZORPAY_KEY_SECRET`) using constant-time comparison (`hash_equals` / `crypto.timingSafeEqual`).
3. Only after verification does the order flip to `paid` and issue `download_grants` + send receipt email.
4. Keep `APP_DEMO_MODE=false` once live keys are installed.

---

## 3. Google Sign-In (Laravel Socialite + 18+ Gate)

- Add `"Continue with Google"` on both Login and Register pages while **keeping email + password login**.
- Register exact Authorized Redirect URI in Google Cloud Console:
  - Local Laravel: `http://127.0.0.1:8000/api/v1/auth/google/callback`
  - Production: `https://yourdomain.in/api/v1/auth/google/callback`
- **Safe account linking:** Only link a Google account to an existing local email account if Google reports `email_verified === true`.
- **18+ Confirmation:** Require explicit 18+ checkbox confirmation before completing signup/Google Demo login.
- Until `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are added, show a clearly labelled **Demo Google Sign-In** option.

---

## 4. AI Suggest from Uploaded PDF (`GEMINI_API_KEY`)

- Triggered by the single **AI Suggest** button inside the full-page Add/Edit Product editor.
- Backend extracts page count, PDF metadata, and readable text from the **saved private PDF**.
- When `GEMINI_API_KEY` is configured, backend calls the Gemini Interactions API (`@google/genai`, `ai.interactions.create`) with strict JSON schema output and `store: false`.
- When `GEMINI_API_KEY` is absent, backend generates **clearly labelled demo suggestions** directly from the actual PDF text and page count.
- **UX Safeguards:**
  - Displays suggestions for one-by-one **Accept** / **Keep mine** clicks.
  - **Never** overwrites already-typed fields or sets the product price without explicit user approval.

---

## 5. Email & Queue (Shared Hosting)

- On PHP shared hosting without Supervisor, set `QUEUE_CONNECTION=database` (or `sync` for very low volume) and run Laravel's scheduler cron every minute.
- Log every sent order confirmation, download link, refund notice, and ticket reply in `email_logs` so admins can inspect delivery status under **Admin → System → Email Log**.
