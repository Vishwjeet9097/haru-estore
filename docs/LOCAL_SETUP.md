# Local Setup Guide — Haru eStore

This guide covers **both** local environments:
1. **Option A — Production PHP / Laravel / Filament / MySQL stack** (target for PHP shared hosting)
2. **Option B — Interactive Preview App in this repo** (React + Vite + Express + TypeScript)

---

## Option A: Local PHP / Laravel / Filament / MySQL Setup

### 1. System Requirements

| Component | Recommended Version | Notes |
| --- | --- | --- |
| **PHP** | `8.3` or `8.4` (min `8.2`) | 64-bit NTS build recommended |
| **Composer** | `2.7+` | PHP package manager |
| **MySQL** | `8.0+` (or MariaDB `10.11+`) | Use `utf8mb4` / `utf8mb4_unicode_ci` |
| **Node.js** | `20 LTS` or `22 LTS` | **Local build machine only** (not needed on shared hosting) |
| **npm** | `10+` | Compiles Tailwind/Alpine assets once into `public/build/` |
| **Laravel** | `11.x` (current stable) | Blade + Alpine.js + Tailwind |
| **Filament** | `3.x` | Custom Haru admin panel theme |

#### Recommended Local Bundles
- **Windows:** [Laragon](https://laragon.org/) (recommended — includes PHP 8.3, MySQL 8, Composer, Apache/Nginx) or XAMPP 8.2/8.3.
- **macOS:** [Laravel Herd](https://herd.laravel.com/) + DBngin (or Homebrew `php@8.3`, `mysql@8.0`, `composer`).
- **Linux (Ubuntu/Debian):**
  ```bash
  sudo apt update
  sudo apt install -y php8.3 php8.3-cli php8.3-fpm php8.3-mysql php8.3-mbstring \
    php8.3-xml php8.3-curl php8.3-zip php8.3-gd php8.3-intl php8.3-bcmath \
    php8.3-sqlite3 mysql-server composer unzip git
  ```

### 2. Required PHP Extensions

Verify all required extensions are enabled:
```bash
php -v
php -m | grep -iE 'pdo_mysql|mbstring|openssl|tokenizer|xml|ctype|json|bcmath|fileinfo|gd|imagick|zip|intl|curl'
```
If any are missing, uncomment `extension=<name>` in your `php.ini` (find it via `php --ini`).

### 3. Raise PHP Upload & Memory Limits (`php.ini`)

Haru eStore supports **up to 50 MB PDFs** and **15 MB images**. Update your active `php.ini`:
```ini
upload_max_filesize = 64M
post_max_size = 72M
memory_limit = 256M
max_execution_time = 120
max_input_time = 120
max_file_uploads = 20
file_uploads = On
```
Restart Apache/Nginx/PHP-FPM (or Laragon/Herd) after editing `php.ini`, then confirm:
```bash
php -r "echo ini_get('upload_max_filesize').' / '.ini_get('post_max_size').PHP_EOL;"
# Expected: 64M / 72M
```

### 4. Create the MySQL Database

Log in to MySQL (`mysql -u root -p`) and run:
```sql
CREATE DATABASE haru_estore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'haru_user'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON haru_estore.* TO 'haru_user'@'localhost';
FLUSH PRIVILEGES;
```
> On Laragon/XAMPP local development, `root` with an empty password is common; use a strong password everywhere else.

### 5. Install Laravel, Filament & Packages

Copy the blueprint files from **Admin → Tools → Laravel Files** (or `src/data/laravelBlueprint.ts`) into a fresh Laravel project:
```bash
composer create-project laravel/laravel haru-estore
cd haru-estore

# Admin panel, Google OAuth, PDF parsing & Excel/CSV helpers
composer require filament/filament:"^3.2" laravel/socialite:"^5.16" smalot/pdfparser:"^2.11"

# Install Filament panel
php artisan filament:install --panels

# Frontend build deps (compiled locally ONLY — no Node needed on shared hosting)
npm install
```

### 6. Configure `.env`

```bash
cp .env.example .env
php artisan key:generate
```
Key local settings in `.env` (full reference in [ENV_AND_INTEGRATIONS.md](./ENV_AND_INTEGRATIONS.md)):
```env
APP_NAME="Haru eStore"
APP_ENV=local
APP_DEBUG=true
APP_URL=http://localhost:8000
APP_TIMEZONE=Asia/Kolkata
APP_CURRENCY=INR

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=haru_estore
DB_USERNAME=haru_user
DB_PASSWORD=CHANGE_ME_STRONG_PASSWORD

FILESYSTEM_DISK=public
QUEUE_CONNECTION=database
CACHE_STORE=file
SESSION_DRIVER=database

# Optional integrations (leave empty to keep safe Demo mode active)
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI="${APP_URL}/auth/google/callback"
GEMINI_API_KEY=
```

### 7. Storage Folders & Symlink (Critical for Uploads)

```bash
# Public images folder (covers, portrait banners, gallery images)
mkdir -p storage/app/public/products
# Private paid PDFs folder (NEVER publicly accessible)
mkdir -p storage/app/private/pdfs

# Symlink public/storage -> storage/app/public
php artisan storage:link

# Set writable permissions (Linux / macOS)
chmod -R 775 storage bootstrap/cache
```

### 8. Run Migrations, Seed Demo Data & Create Admin User

```bash
php artisan migrate --seed
php artisan make:filament-user
```
*(In demo mode, seeders populate sample products, orders, and coupons clearly labelled `"Demo"`.)*

### 9. Copy Brand Logo Assets

Copy all files from this repository's `public/assets/brand/` into your Laravel project's `public/assets/brand/`:
- `haru-logo-horizontal.png`
- `haru-logo-stacked.png`
- `haru-logo-mono.png`
- `haru-logo-light.png`
- `haru-icon.png`
- `haru-favicon.png`
- And `favicon.ico` → Laravel `public/favicon.ico`

### 10. Build Assets & Start Local Server

```bash
# Compile Tailwind + Alpine + Filament theme CSS/JS once
npm run build

# Start Laravel dev server
php artisan serve
# Visit: http://127.0.0.1:8000 and http://127.0.0.1:8000/admin
```
For live CSS reloads during local Laravel development, run `npm run dev` in a second terminal (remember to run `npm run build` before uploading to shared hosting!).

### 11. Common Local Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| PDF upload fails silently or returns 413/422 | `php.ini` limit too low | Set `upload_max_filesize=64M` and `post_max_size=72M`, restart PHP |
| Uploaded cover image returns 404 | Missing symlink | Run `php artisan storage:link` |
| `SQLSTATE[HY000] [1045]` | Wrong DB user/password | Check `DB_USERNAME`, `DB_PASSWORD`, `DB_HOST=127.0.0.1` in `.env` |
| `Class "finfo" not found` | `fileinfo` extension off | Enable `extension=fileinfo` in `php.ini` |
| `Vite manifest not found` | Assets not built yet | Run `npm run build` |
| Dates appear in UTC | Timezone not set | Confirm `'timezone' => env('APP_TIMEZONE', 'Asia/Kolkata')` in `config/app.php` and run `php artisan config:clear` |

---

## Option B: Run the React + Express Preview Repo Locally

```bash
# Requires Node.js 20+
npm install
cp .env.example .env
npm run dev
```
- Preview runs at **`http://localhost:3000`**
- Admin dashboard: **`http://localhost:3000/admin`** (first run prompts to create an admin password, or set `ADMIN_PASSCODE` in `.env`)
- Type check: `npm run lint`
- Production build: `npm run build && npm start`
- Upload directories created automatically:
  - Private PDFs: `server/private/uploads/pdfs/` (override with `PRIVATE_UPLOADS_DIR`)
  - Public images: `public/uploads/products/` (override with `PUBLIC_UPLOADS_DIR`)
