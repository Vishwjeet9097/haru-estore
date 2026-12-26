# Testing & Security Checklist — Haru eStore

---

## 1. Security Invariants

- [ ] **No secrets in client code:** `GEMINI_API_KEY`, `RAZORPAY_KEY_SECRET`, `GOOGLE_CLIENT_SECRET`, DB credentials live strictly in server `.env`.
- [ ] **Admin authentication on every admin route:** Unauthenticated calls to `/api/admin/*`, uploads, private PDF previews, AI Suggest, bulk actions, and duplicate return `401`.
- [ ] **Role permissions (RBAC) in Laravel:** Every Filament resource, page, and action checks policy permissions (`admin`, `staff`, `customer`). `Laravel Files` is admin-only and hidden in production.
- [ ] **Private PDF isolation:** Direct HTTP access to `/server/private/uploads/pdfs/...` or `/storage/app/private/pdfs/...` returns `404` / `403`.
- [ ] **Upload hardening:** MIME + extension + binary magic-byte validation (`%PDF-`, PNG, JPEG, WebP), UUID filenames, path-traversal confinement on delete/preview, `X-Content-Type-Options: nosniff` on public image route.
- [ ] **CSRF & SQL injection:** All Laravel state-changing forms carry `@csrf`; all DB queries use Eloquent / parameterized bindings.
- [ ] **Refund safety:** Refunding an order immediately revokes its `download_grants`.
- [ ] **XSS safety:** Escape untrusted user text (`{{ }}` in Blade, standard JSX in React); no raw HTML injection.
- [ ] **No accidental price edits:** Every price/number input disables mouse-wheel scrolling (`onWheel={(e) => e.currentTarget.blur()}`).

---

## 2. Quick Automated Checks

### React + Express Preview
```bash
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Vite frontend + esbuild server bundle
```

Smoke-test running server (`http://127.0.0.1:3000`):
```bash
# Public endpoints -> 200
curl -s -o /dev/null -w "catalog: %{http_code}\n" http://127.0.0.1:3000/api/catalog
curl -s -w "\n" http://127.0.0.1:3000/api/auth/status

# Protected admin endpoints without token -> 401
curl -s -o /dev/null -w "upload: %{http_code}\n" -X POST http://127.0.0.1:3000/api/admin/uploads
curl -s -o /dev/null -w "private pdf: %{http_code}\n" http://127.0.0.1:3000/api/admin/uploads/private/test.pdf
curl -s -o /dev/null -w "ai suggest: %{http_code}\n" -X POST http://127.0.0.1:3000/api/admin/ai/suggest-from-pdf
curl -s -o /dev/null -w "bulk: %{http_code}\n" -X POST http://127.0.0.1:3000/api/admin/products/bulk

# Private disk isolation -> 404
curl -s -o /dev/null -w "direct private: %{http_code}\n" http://127.0.0.1:3000/server/private/uploads/pdfs/test.pdf
```

### Laravel Production App
```bash
php artisan route:list
php artisan test
composer audit
```

---

## 3. Manual QA Checklist

### Storefront & Branding
- [ ] New Haru eStore smiling sun-calendar logo renders cleanly in Header, Footer, Invoices, Admin Login (`stacked`), Admin Sidebar collapsed (`haru-icon.png`), Admin Sidebar expanded (`haru-logo-light.png`), mobile admin bar, and browser favicon.
- [ ] Product cards show full, uncropped 4:5 covers (no clipping).
- [ ] Verified reviews section stays hidden when zero approved reviews exist.
- [ ] Cart drawer, coupon calculation, GST invoice toggle, and 18+ confirmation work smoothly.
- [ ] Google Sign-In shows clear Demo label until keys exist and requires 18+ checkbox.

### Admin Dashboard (All 11 Pages)
- [ ] **Sidebar:** Hover/focus expands `90px → 260px` with short leave delay; Pin keeps it open across reload; Mobile opens slide-in drawer and closes on outside tap / `Escape`.
- [ ] **Analytics:** KPI cards, Revenue chart, category donut, quick actions (`upload-pdf` opens full editor, `create-coupon` opens Coupons).
- [ ] **Products:** Full-page 4-section Add/Edit editor; drag-and-drop PDF/banner/cover/gallery upload with progress bar, preview, replace, remove; files persist after page refresh; **AI Suggest** returns suggestions without overwriting typed text or auto-setting price; **Publish** blocked without PDF, cover, and price > ₹0; unsaved-changes prompt works; list has `10/25/50` pagination, search, filter, sort, bulk publish/archive/delete, duplicate, delete confirm, mobile cards, zero `"(Real PDF)"`.
- [ ] **Coupons:** Validation for code / `%` (1–90) / min ₹ (≥ 0), toggle active/pause, delete confirm, `10/25/50` pagination, no scroll-wheel changes.
- [ ] **Orders & Refunds:** Search, status filter, invoice modal, refund locks downloads, reset downloads, `10/25/50` pagination.
- [ ] **Reviews:** Filter (all/pending/approved/reported), approve/delete, `10/25/50` pagination.
- [ ] **Customers CRM:** Add customer, edit notes/tags, segment filter, delete, `10/25/50` pagination.
- [ ] **Leads & Tickets:** Search, status filter, reply + follow-up date, delete, `10/25/50` pagination on both lists.
- [ ] **Email Log:** Renders sent logs with `10/25/50` pagination.
- [ ] **SEO & Redirects:** Edit SEO metadata, add/remove redirect, sitemap preview, `10/25/50` pagination.
- [ ] **Staff & Deletions:** Audit trail, deletion requests with `10/25/50` pagination, demo purge/reset confirmation.
- [ ] **Settings & Theme:** Logo style switcher, footer Admin link toggle, brand text fields show inline saved confirmation.
