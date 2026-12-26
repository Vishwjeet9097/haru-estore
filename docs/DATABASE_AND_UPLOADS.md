# Database Schema & File Upload Architecture — Haru eStore

---

## 1. MySQL 8 Schema Reference

Use `InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`, and store timestamps in **UTC** (displayed in **`Asia/Kolkata`**). Store money as **unsigned integers** (whole `₹` or paise — pick one convention consistently per table and never use floats for prices!).

| Table | Purpose & Key Columns |
| --- | --- |
| `users` | Customer & admin accounts (`id`, `name`, `email` unique, `email_verified_at`, `password` nullable for Google-only, `google_id` unique nullable, `role` enum `customer`/`staff`/`admin`, `age_confirmed_18_plus_at`) |
| `products` | Digital products (`id`, `title`, `slug` unique, `category`, `short_description`, `description`, `whats_included` JSON, `pages`, `format`, `language`, `age_group`, `tags` JSON, `price`, `sale_price` nullable, `status` enum `draft`/`published`/`scheduled`/`archived`, `pdf_filename`, `pdf_storage_path`, `pdf_size_bytes`, `pdf_mime_type`, `cover_url`, `portrait_banner_url`, `gallery_urls` JSON, `meta_title`, `meta_description`, `image_alt`, `updated_at`) |
| `orders` | Purchases (`id`, `order_number` unique, `user_id` nullable, `customer_name`, `customer_email`, `subtotal`, `discount`, `gst_amount`, `total`, `coupon_code`, `status` enum `pending`/`paid`/`failed`/`refunded`, `razorpay_order_id`, `razorpay_payment_id`, `gstin`, `company_name`, `billing_state`, `created_at`) |
| `order_items` | Line items snapshot (`id`, `order_id`, `product_id`, `title`, `price`, `quantity`) |
| `download_grants` | Protected download tokens (`id`, `order_id`, `product_id`, `user_id`, `token` unique random 64-char, `download_count`, `max_downloads`, `expires_at`, `revoked_at` nullable — set on refund!) |
| `coupons` | Discount codes (`code` unique uppercase, `discount_percent` 1–90, `min_order`, `description`, `active`, `starts_at`, `expires_at`) |
| `reviews` | Customer reviews (`id`, `product_id`, `user_id`, `author`, `rating` 1–5, `body`, `approved`, `reported`, `admin_reply`, `created_at`) |
| `crm_customers` | CRM profiles (`id`, `name`, `email`, `segment`, `tags` JSON, `notes`, `newsletter_consent`) |
| `newsletter_leads` | Freebie/newsletter signups (`id`, `name`, `email`, `source`, `created_at`) |
| `support_tickets` | Customer support (`id`, `name`, `email`, `subject`, `message`, `status` enum `open`/`replied`/`closed`, `admin_reply`, `follow_up_date`) |
| `email_logs` | Transactional mail log (`id`, `to_email`, `subject`, `template`, `status`, `sent_at`) |
| `seo_entries` | Per-page SEO (`id`, `page_key`, `slug` unique, `meta_title`, `meta_description`, `canonical_url`, `og_image`, `noindex`) |
| `redirect_rules` | 301/302 redirects (`id`, `from_path` unique, `to_path`, `status_code`) |
| `deletion_requests` | GDPR/DPDP account deletion requests (`id`, `user_email`, `reason`, `status`, `resolved_at`) |
| `activity_logs` | Admin audit trail (`id`, `actor`, `action`, `created_at`) |
| `settings` | Key-value storefront & theme config (`key` primary, `value` JSON) |

### Recommended Indexes
- `products`: `(status, category)`, `slug` unique, `updated_at`
- `orders`: `(status, created_at)`, `customer_email`, `razorpay_order_id`
- `download_grants`: `token` unique, `(order_id, product_id)`
- `reviews`: `(product_id, approved)`

---

## 2. File Upload Storage Architecture

Never store uploaded files in browser memory, `localStorage`, or base64 JSON inside a database column.

| File Type | Express Preview Path | Laravel Shared Hosting Path | Access Rule | Max Size |
| --- | --- | --- | --- | --- |
| **Paid PDFs** | `server/private/uploads/pdfs/` (`PRIVATE_UPLOADS_DIR`) | `storage/app/private/pdfs/` | **Private** — Admin preview or valid paid download grant only | **50 MB** |
| **Images** (portrait banner, cover, gallery) | `public/uploads/products/` (`PUBLIC_UPLOADS_DIR`) | `storage/app/public/products/` (symlinked to `public/storage/products/`) | **Public** — safe read-only static serving (`X-Content-Type-Options: nosniff`) | **15 MB** |

### Validation Pipeline (Server-Side)
1. **Auth check:** Require verified admin session (`401` if unauthenticated).
2. **File size check:** Reject > 50 MB PDF or > 15 MB image with clear message (`413`).
3. **MIME + extension + binary magic bytes check:**
   - PDF: starts with `%PDF-` (`25 50 44 46 2D`)
   - PNG: `89 50 4E 47 0D 0A 1A 0A`
   - JPEG: `FF D8 FF`
   - WebP: `RIFF....WEBP`
4. **Safe filename generation:** Replace user filename with UUID/timestamp + verified extension (never trust raw user paths — prevents path traversal `../`).
5. **Metadata extraction (PDF):** Count pages & extract text excerpt server-side (`server/pdfExtract.ts` using `pdf-lib` + hex/FlateDecode decoding; `smalot/pdfparser` in Laravel).
6. **Clean deletion:** Removing a file checks basename confinement (`path.basename`) and verifies the resolved path sits inside the intended upload folder.

---

## 3. Protected Download Delivery

When a customer clicks **Download**:
1. Route checks order `status === 'paid'`, grant `revoked_at === null`, `expires_at > now()`, and `download_count < max_downloads`.
2. Increments `download_count`.
3. Streams PDF from **private disk** using `Content-Disposition: attachment; filename="..."` and `Cache-Control: private, no-store`.
4. Refunding an order sets `revoked_at` on all its grants immediately so download links stop working.

---

## 4. Redeploy Persistence

- **Express / Cloud Run / VPS:** Point `PRIVATE_UPLOADS_DIR` and `PUBLIC_UPLOADS_DIR` in `.env` to a persistent mounted volume outside the ephemeral build directory.
- **Laravel shared hosting:** Keep `storage/app/private/pdfs/` and `storage/app/public/products/` outside your deploy zip overwrites and back them up alongside MySQL dumps.
