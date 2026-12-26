# Haru eStore (하루)

*Little things for lovely days.* — A warm, Korean-inspired digital stationery store and admin CRM for India (₹ INR · Asia/Kolkata), selling printable 2027 calendars, planners, kids' learning packs, e-books, printables, and bundles.

## Quick Start

### 1. Run the Interactive Preview Locally (Node 20+)
```bash
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:3000` (storefront) or `http://localhost:3000/admin` (admin dashboard).

### 2. Set Up the Production Stack (PHP 8.3+ · Laravel 11 · Filament 3 · MySQL 8)
Complete, step-by-step instructions for Windows (Laragon/XAMPP), macOS (Herd/Homebrew), Linux, PHP extensions, `php.ini` upload limits, MySQL creation, and shared hosting deployment are in:

- **[STEERING.md](./STEERING.md)** — Master project steering & rules
- **[docs/LOCAL_SETUP.md](./docs/LOCAL_SETUP.md)** — PHP, MySQL, Composer, Laravel, Filament & Node local setup
- **[docs/SHARED_HOSTING_DEPLOY.md](./docs/SHARED_HOSTING_DEPLOY.md)** — cPanel / PHP shared hosting deployment (no Node server required)
- **[docs/THEME_AND_UI.md](./docs/THEME_AND_UI.md)** — Brand palette, fonts, logo asset usage, storefront & admin UI spec
- **[docs/DATABASE_AND_UPLOADS.md](./docs/DATABASE_AND_UPLOADS.md)** — MySQL schema & private PDF vs public image storage
- **[docs/ENV_AND_INTEGRATIONS.md](./docs/ENV_AND_INTEGRATIONS.md)** — `.env` keys, Razorpay, Google Sign-In, Gemini AI Suggest, mail
- **[docs/TESTING_AND_SECURITY.md](./docs/TESTING_AND_SECURITY.md)** — Security invariants & QA verification checklist

## Key Features
- Storefront with uncropped 4:5 product cards, Portrait Product Banners, Look Inside gallery, freebies, cart drawer, GST-ready checkout, and protected digital downloads.
- Branded dark-brown expandable/pinnable Admin Sidebar (`90px` collapsed icon rail → `260px` expanded).
- Full-page Add / Edit Product editor (Files, Details, Price, SEO preview) with sticky **Save draft / Preview / Publish**, unsaved-changes guard, and server-side publish validation.
- Real multipart server uploads (50 MB private PDFs, 15 MB public images) with magic-byte validation, drag-and-drop progress, preview, replace, and remove.
- Server-side **AI Suggest from PDF** (Gemini API when configured, clearly labelled demo text-based fallback otherwise) with one-by-one field acceptance.
- `10 / 25 / 50` pagination across every admin list, bulk actions, duplicate, delete confirm, and mouse-scroll disabled on numeric inputs.
