# PHP Shared Hosting Deployment Guide (No Node Server)

Haru eStore is designed to run on standard **cPanel / LiteSpeed / Apache PHP shared hosting** with **zero Node.js runtime** on the server. All CSS/JS is compiled once locally with `npm run build` and uploaded as static files inside `public/build/`.

---

## 1. Pre-Upload Checklist (On Your Local Machine)

1. Confirm PHP target matches hosting (`8.2+`, `8.3` recommended).
2. Install production PHP dependencies without dev tools:
   ```bash
   composer install --no-dev --optimize-autoloader
   ```
3. Compile frontend assets locally (produces `public/build/`):
   ```bash
   npm ci && npm run build
   ```
4. Ensure `public/assets/brand/` contains all 6 Haru logo PNGs and `public/favicon.ico`.
5. **Do not** upload `node_modules/`, `.env` (create `.env` directly on hosting), or local demo PDFs/backups.

---

## 2. Recommended Shared Hosting Directory Structure

Keep Laravel core **outside** `public_html` whenever your host allows it:

```text
/home/<cpanel-user>/
├── haru-app/                  ← Full Laravel project (NOT web-accessible!)
│   ├── app/
│   ├── bootstrap/
│   ├── config/
│   ├── database/
│   ├── resources/
│   ├── routes/
│   ├── storage/
│   │   ├── app/private/pdfs/  ← Paid PDFs (NEVER directly accessible!)
│   │   └── app/public/products/
│   ├── vendor/
│   └── .env                   ← Production secrets (chmod 600)
└── public_html/               ← Contents of Laravel's /public folder only
    ├── assets/brand/
    ├── build/                 ← Compiled CSS & JS from local npm run build
    ├── storage -> ../haru-app/storage/app/public
    ├── favicon.ico
    ├── .htaccess
    ├── .user.ini
    └── index.php              ← Update autoload/app paths to ../haru-app/...
```

### Updated `public_html/index.php` Paths
```php
if (file_exists($maintenance = __DIR__.'/../haru-app/storage/framework/maintenance.php')) {
    require $maintenance;
}
require __DIR__.'/../haru-app/vendor/autoload.php';
(require_once __DIR__.'/../haru-app/bootstrap/app.php')
    ->handleRequest(Request::capture());
```

---

## 3. Raise Upload Limits on Shared Hosting

Create/edit `public_html/.user.ini` (works on PHP-FPM / cPanel MultiPHP):
```ini
upload_max_filesize = 64M
post_max_size = 72M
memory_limit = 256M
max_execution_time = 120
max_input_time = 120
file_uploads = On
```
*(Or set the exact same values in **cPanel → Select PHP Version → Options** / **MultiPHP INI Editor**.)*

For Apache `mod_php` hosts, also check `public_html/.htaccess`:
```apache
# Block dotfiles (.env, .git, etc.)
<FilesMatch "^\.">
    Require all denied
</FilesMatch>

# Disable directory listing
Options -Indexes

<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteRule ^ index.php [L]
</IfModule>
```

---

## 4. Storage Symlink & Permissions (Without SSH)

- **With SSH:**
  ```bash
  ln -s ~/haru-app/storage/app/public ~/public_html/storage
  chmod -R 775 ~/haru-app/storage ~/haru-app/bootstrap/cache
  chmod 600 ~/haru-app/.env
  ```
- **Without SSH:** Use cPanel File Manager or a one-time setup route (delete it immediately after!) that calls `Artisan::call('storage:link')`.
- Set `chmod 750` on `haru-app/storage/app/private/pdfs`. Also place a deny-all `.htaccess` inside `storage/app/private/`:
  ```apache
  Require all denied
  ```

---

## 5. Production `.env` Settings

```env
APP_NAME="Haru eStore"
APP_ENV=production
APP_DEBUG=false
APP_URL=https://yourdomain.in
APP_TIMEZONE=Asia/Kolkata
APP_CURRENCY=INR

# Hide Laravel Files tool in production
APP_DEMO_MODE=false

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=cpaneluser_haru
DB_USERNAME=cpaneluser_haruuser
DB_PASSWORD=STRONG_DB_PASSWORD

CACHE_STORE=file
SESSION_DRIVER=database
SESSION_SECURE_COOKIE=true
QUEUE_CONNECTION=database

# Secrets (never put in client JS)
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=https://yourdomain.in/auth/google/callback
GEMINI_API_KEY=
```

---

## 6. Migrate, Cache & Cron Job

Run once on initial deploy (via SSH or Terminal in cPanel):
```bash
cd ~/haru-app
php artisan migrate --force
php artisan make:filament-user
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan filament:cache-components
```

Add one **cPanel Cron Job** (every minute) for scheduled publishing & database queue emails:
```text
* * * * * /usr/local/bin/php /home/<cpanel-user>/haru-app/artisan schedule:run >> /dev/null 2>&1
```

---

## 7. Safe Redeploy Checklist (Never Lose Uploaded Files!)

When updating the site later:
1. **Back up** MySQL (`mysqldump`), `haru-app/storage/app/private/pdfs/`, and `haru-app/storage/app/public/products/`.
2. **Never overwrite** `haru-app/.env` or `haru-app/storage/app/` during FTP/Zip extraction.
3. Upload updated code + rebuilt `public_html/build/` + updated `public_html/assets/brand/` if logos changed.
4. Run `php artisan migrate --force && php artisan optimize:clear && php artisan config:cache && php artisan route:cache && php artisan view:cache`.
5. Verify a previously uploaded PDF still downloads for a paid order and an existing product cover loads with HTTP `200`.
