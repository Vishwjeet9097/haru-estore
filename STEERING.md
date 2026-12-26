# Haru eStore — Project Steering Guide

> **Brand:** Haru eStore (하루) — *"Little things for lovely days."*
> **Market / Locale:** India · Currency: **₹ (INR)** · Timezone: **Asia/Kolkata (IST)**
> **Purpose:** Digital stationery storefront & admin CRM selling printable PDFs (2027 calendars, planners, kids' learning kits, e-books, printables, bundles).

This is the master steering document for developers, designers, and coding assistants working on **Haru eStore**. Read this file first before making architecture, UI, upload, auth, or database changes.

---

## 1. Documentation Map

| File | What It Covers |
| --- | --- |
| [README.md](./README.md) | Project overview & fast start |
| [docs/LOCAL_SETUP.md](./docs/LOCAL_SETUP.md) | Full local setup: PHP 8.3+, Composer, MySQL 8, `php.ini` limits, Laravel/Filament + Node preview |
| [docs/SHARED_HOSTING_DEPLOY.md](./docs/SHARED_HOSTING_DEPLOY.md) | cPanel / PHP shared hosting deployment (no Node server on hosting), cron, `.htaccess`, redeploy persistence |
| [docs/THEME_AND_UI.md](./docs/THEME_AND_UI.md) | Colors, fonts, shadows, logo assets matrix, storefront sections, admin sidebar & editor UI rules |
| [docs/DATABASE_AND_UPLOADS.md](./docs/DATABASE_AND_UPLOADS.md) | MySQL schema, private PDF vs public image storage, upload limits, magic-byte validation, signed downloads |
| [docs/ENV_AND_INTEGRATIONS.md](./docs/ENV_AND_INTEGRATIONS.md) | `.env` variables, Razorpay, Google Sign-In (Socialite + 18+ gate), Gemini AI Suggest, Mail |
| [docs/TESTING_AND_SECURITY.md](./docs/TESTING_AND_SECURITY.md) | Security invariants, RBAC, upload/AI safeguards, QA checklist for Storefront + all 11 Admin pages |

---

## 2. Two-Track Architecture (Know Which One You Are Editing)

1. **Interactive App Preview (this repository):**
   - React 19 + Vite 8 + Tailwind CSS v4 + TypeScript frontend (`src/`)
   - Express + Multer + `pdf-lib` + `@google/genai` backend (`server.ts`, `server/pdfExtract.ts`)
   - Stores uploaded PDFs privately under `server/private/uploads/pdfs/` and images publicly under `public/uploads/products/`.
2. **Production PHP Shared-Hosting Target (Blueprint in Admin → Tools → Laravel Files):**
   - **Laravel 11+**, **Filament 3+**, **Blade**, **Tailwind CSS**, **Alpine.js**, **MySQL 8**
   - Built to run on **PHP shared hosting with zero Node.js runtime** (frontend assets compiled once locally via `npm run build` and uploaded under `public/build/`).
   - Blueprint files live inside `src/data/laravelBlueprint.ts` (Phases 1–5).

---

## 3. Non-Negotiable Brand & Product Rules

- **Logo assets:** Always use the individual trimmed assets in `/public/assets/brand/` — **never** embed the raw 4-panel sheet `/assets/aistudio/image_c133ed62.png`.
  - Light backgrounds: `haru-logo-horizontal.png` or `haru-logo-stacked.png`
  - Dark brown admin sidebar (expanded): `haru-logo-light.png`
  - Collapsed sidebar / mobile header / Apple touch icon: `haru-icon.png`
  - Favicon: `haru-favicon.png` & root `favicon.ico`
  - Monochrome print/watermark: `haru-logo-mono.png`
- **No fabricated claims or fake reviews:** Hide verified review sections until real approved reviews exist. Never invent customer counts or fake testimonials.
- **No `"(Real PDF)"` label** in the product list or storefront UI.
- **Image framing:** Storefront product cards use full, **uncropped 4:5 covers** (`object-contain` or exact 4:5 aspect container). Light watermark on previews only — never on purchased PDF downloads.
- **Numeric input safety:** Disable mouse-wheel changes on every price, sale price, coupon `%`, minimum order, and page-count `<input type="number">` (`onWheel={(e) => e.currentTarget.blur()}`).
- **Admin sidebar:** Dark brown (`#3D3028`) rounded rail, `90px` collapsed → `260px` expanded on hover/keyboard focus with delay, pinnable (`localStorage` preference), overlay when unpinned, pushes content when pinned, mobile slide-in drawer with Escape/backdrop close, honors `prefers-reduced-motion`.
- **Laravel Files menu:** Admin-only and hidden in production.

---

## 4. Non-Negotiable Upload, AI & Security Rules

1. **Server storage only:** Never store uploaded PDFs, banners, or gallery images in browser memory, `localStorage`, or base64 JSON payloads.
2. **Private vs Public separation:**
   - **Paid PDFs** → Private storage (`server/private/uploads/pdfs/` in Express; `storage/app/private/pdfs/` in Laravel). Never web-accessible directly; served strictly via authenticated/signed download route with admin or valid paid grant checks.
   - **Images (banners, covers, gallery)** → Public storage (`public/uploads/products/` in Express; `storage/app/public/products/` symlinked via `php artisan storage:link` in Laravel).
3. **Upload validation & limits:**
   - Verify **both** MIME/extension **and** binary magic bytes (`%PDF-`, PNG, JPEG, WebP).
   - Limits: **50 MB PDF**, **15 MB image** (Express); configure `php.ini` to `upload_max_filesize=64M` / `post_max_size=72M` (Laravel).
   - Persist upload directories across redeploys using environment paths / persistent volume mounts.
4. **Publish gate (enforced client AND server):** Block publishing any product unless it has:
   - Uploaded PDF file
   - Cover image
   - Price greater than `₹0`
5. **AI Suggest safeguards:**
   - API keys (`GEMINI_API_KEY`) live **only** in server `.env`, never in frontend code.
   - AI Suggest reads the uploaded PDF's page count, metadata, and extracted text, then presents per-field **Accept** suggestions.
   - **Never** overwrite already typed text or set the product price without explicit admin click.
   - When `GEMINI_API_KEY` is absent, return clearly labelled **demo suggestions** built from the actual PDF text & page count.
6. **Admin authorization:** Every admin endpoint, upload route, private PDF preview, bulk action, and AI endpoint requires verified server-side authentication (`401` when unauthenticated).
7. **Google Sign-In:** Safe email linking only on verified emails, mandatory **18+ confirmation**, keys in `.env`, clearly labelled **Demo login** until OAuth keys are configured.
8. **100% honest pagination:** Every long admin list (Products, Coupons, Orders, Reviews, Customers, Leads, Tickets, Email Log, SEO, Deletions) uses `10 / 25 / 50` pagination.

---

## 5. Development Workflow Checklist

Before finishing any change:
- Confirm all new env vars are listed in `.env.example` (no secrets).
- Run `npm run lint` (`tsc --noEmit`) and `npm run build`.
- Smoke-test unauthenticated admin routes return `401` and private PDF paths cannot be read directly (`404`).
- Update the matching doc in `/docs/` if schema, env vars, theme tokens, or upload limits change.
