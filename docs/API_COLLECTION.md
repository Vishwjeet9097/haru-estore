# Haru eStore — Laravel API & Browser Testing Collection (`/api/v1`)

Base URL (local): `http://127.0.0.1:8000`  
Start server: `cd backend && php artisan serve`

> **How to test in Browser:**
> - **GET endpoints** can be opened directly in your browser address bar (e.g. `http://127.0.0.1:8000/api/v1/catalog`).
> - **POST / PATCH / DELETE endpoints** use Laravel Sanctum session cookies + CSRF (`X-XSRF-TOKEN`). Open `http://127.0.0.1:8000` in your browser, open **DevTools → Console**, paste the helper below once, and then run any snippet!

---

## 0. Browser Console Helper (Paste Once)

```js
window.haruApi = async (url, method = 'GET', body = null) => {
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method.toUpperCase())) {
    await fetch('/sanctum/csrf-cookie', { credentials: 'include' });
  }
  const xsrf = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1];
  const headers = { Accept: 'application/json' };
  if (xsrf) headers['X-XSRF-TOKEN'] = decodeURIComponent(xsrf);
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';

  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json().catch(() => ({ status: res.status }));
  console.log(method, url, res.status, data);
  return data;
};
```

---

## 1. SEO, Pages & Health (Browser Address Bar)

| Endpoint | Method | Purpose | Browser Test URL |
| --- | --- | --- | --- |
| `/` | `GET` | Home page with server-injected SEO meta | `http://127.0.0.1:8000/` |
| `/shop` | `GET` | Shop page | `http://127.0.0.1:8000/shop` |
| `/product/{slug}` | `GET` | Product page + JSON-LD Product schema | `http://127.0.0.1:8000/product/2027-pastel-friends-calendar` |
| `/journal/{slug}` | `GET` | Article page + JSON-LD Article schema | `http://127.0.0.1:8000/journal/notes-on-slow-paper-living` |
| `/sitemap.xml` | `GET` | Dynamic XML sitemap | `http://127.0.0.1:8000/sitemap.xml` |
| `/robots.txt` | `GET` | Dynamic robots.txt | `http://127.0.0.1:8000/robots.txt` |
| `/up` | `GET` | Laravel health check | `http://127.0.0.1:8000/up` |

---

## 2. Public Catalog, Previews & Interactions

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/catalog` | Public | All published products, categories, posts, FAQs, legal pages, coupons, settings |
| `GET` | `/api/v1/products/{slug}` | Public | Single published product details & approved reviews |
| `GET` | `/api/v1/previews/{slug}/{page}` | Public | Watermarked preview JPG page |
| `POST` | `/api/v1/freebies/{slug}/unlock` | Public | Unlock freebie with 18+ email → returns signed download URL |
| `GET` | `/api/v1/freebies/{slug}/download` | Signed | Download freebie PDF (requires valid signature from unlock) |
| `POST` | `/api/v1/leads` | Public | Submit newsletter or freebie lead (18+) |
| `POST` | `/api/v1/tickets` | Public | Submit support ticket |
| `POST` | `/api/v1/products/{productId}/reviews` | Public / User | Submit review for admin moderation |
| `POST` | `/api/v1/products/{productId}/reviews/{reviewId}/report` | Public | Flag a review for moderation |

### Console Test Snippets:
```js
// 1. Fetch full catalog
await haruApi('/api/v1/catalog');

// 2. Fetch single product
await haruApi('/api/v1/products/2027-pastel-friends-calendar');

// 3. Submit newsletter lead
await haruApi('/api/v1/leads', 'POST', {
  name: 'Ananya',
  email: 'ananya@example.com',
  source: 'Footer Newsletter',
  consent18Plus: true
});

// 4. Submit support ticket
await haruApi('/api/v1/tickets', 'POST', {
  name: 'Ananya',
  email: 'ananya@example.com',
  subject: 'Need A4 print help',
  message: 'How do I print borderless on A4?'
});

// 5. Unlock freebie & get signed download URL
await haruApi('/api/v1/freebies/free-2027-gentle-start-sampler/unlock', 'POST', {
  name: 'Ananya',
  email: 'ananya@example.com',
  consent18Plus: true
});

// 6. Submit product review
await haruApi('/api/v1/products/prod-cal-pastel-friends-2027/reviews', 'POST', {
  author: 'Ananya',
  rating: 5,
  comment: 'Crisp A4 print quality!'
});
```

---

## 3. Authentication & Customer Account

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/auth/status` | Public | Check `adminConfigured`, `demoMode`, `googleConfigured` |
| `GET` | `/api/v1/auth/me` | Session | Get currently logged-in user (or `null`) |
| `POST` | `/api/v1/auth/register` | Public | Register 18+ customer account |
| `POST` | `/api/v1/auth/login` | Public | Email/password login |
| `POST` | `/api/v1/auth/logout` | Session | Logout & invalidate session |
| `POST` | `/api/v1/auth/forgot-password` | Public | Log password reset request |
| `POST` | `/api/v1/auth/demo-login` | Public (Demo) | Quick demo buyer login (`APP_DEMO_MODE=true` only) |
| `POST` | `/api/v1/auth/demo-google` | Public (Demo) | Demo Google login (`APP_DEMO_MODE=true` only) |
| `GET` | `/api/v1/auth/google/url` | Public | Real Google OAuth URL (`501` until OAuth keys set) |
| `PATCH` | `/api/v1/account/profile` | Customer | Update name, phone, city, state |
| `POST` | `/api/v1/account/password` | Customer | Change password (verifies current password) |
| `POST` | `/api/v1/account/deletion-request` | Customer | Submit account deletion request |

### Console Test Snippets:
```js
// 1. Check auth status
await haruApi('/api/v1/auth/status');

// 2. Register customer
await haruApi('/api/v1/auth/register', 'POST', {
  name: 'Meera Nair',
  email: 'meera@example.com',
  password: 'Password123!',
  ageConfirmed18Plus: true
});

// 3. Check current user
await haruApi('/api/v1/auth/me');

// 4. Update profile
await haruApi('/api/v1/account/profile', 'PATCH', {
  city: 'Bengaluru',
  state: 'Karnataka'
});

// 5. Request account deletion
await haruApi('/api/v1/account/deletion-request', 'POST', {
  reason: 'Testing privacy workflow'
});

// 6. Logout
await haruApi('/api/v1/auth/logout', 'POST');
```

---

## 4. Checkout, Coupons, Payments & Signed Downloads

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/payments/config` | Public | Payment mode (`razorpay` or `demo_bypass`) & public key |
| `POST` | `/api/v1/coupons/validate` | Public | Validate coupon code & preview discount |
| `POST` | `/api/v1/orders/checkout` | Customer | Create order (server computes prices, coupon & 18% GST) |
| `POST` | `/api/v1/orders/{orderId}/verify-payment` | Customer | Verify payment & issue 30-day signed download grants |
| `GET` | `/api/v1/orders/mine` | Customer | List logged-in user's orders & download grants |
| `GET` | `/api/v1/downloads/{token}` | Customer | Download paid PDF (checks ownership, expiry & limit) |
| `POST` | `/api/v1/webhooks/razorpay` | Webhook | Razorpay webhook receiver (signature + idempotency) |

### Console Test Snippets:
```js
// 1. Login as demo buyer first
await haruApi('/api/v1/auth/demo-login', 'POST');

// 2. Validate coupon HARU10
await haruApi('/api/v1/coupons/validate', 'POST', {
  code: 'HARU10',
  subtotal: 299
});

// 3. Create order on server
const checkout = await haruApi('/api/v1/orders/checkout', 'POST', {
  items: [{ productId: 'prod-cal-pastel-friends-2027' }],
  couponCode: 'HARU10',
  wantGst: true,
  gstin: '29AABCH1234F1Z5',
  companyName: 'Haru Test Studio',
  billingState: 'Karnataka',
  customerName: 'Ananya Menon',
  ageConfirmed18Plus: true,
  paymentMethod: 'upi'
});

// 4. Verify demo payment
const orderId = checkout.order.id;
const paid = await haruApi(`/api/v1/orders/${orderId}/verify-payment`, 'POST', {
  outcome: 'success'
});

// 5. View my orders
await haruApi('/api/v1/orders/mine');

// 6. Test protected download (opens PDF in new tab)
const token = paid.order.downloads[0].token;
window.open(`/api/v1/downloads/${token}`, '_blank');
```

---

## 5. Admin Authentication & Protected Admin APIs

> All `/api/v1/admin/*` endpoints require an authenticated user with `role === 'admin'` (`401` if logged out, `403` if customer).

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/auth/admin/setup` | First-run admin password setup (locks with `409` after first admin) |
| `POST` | `/api/v1/auth/admin/login` | Admin login |
| `GET` | `/api/v1/admin/overview` | Full admin state (products, orders, coupons, CRM, leads, tickets, logs, SEO, settings) |
| `GET` | `/api/v1/admin/analytics?period=month` | Revenue, orders, category breakdown, top products, daily trend (`week` / `month` / `quarter`) |

### Admin Products & Uploads
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/admin/products` | Create product (publish gate enforced) |
| `PATCH` | `/api/v1/admin/products/{id}` | Update product |
| `POST` | `/api/v1/admin/products/{id}/duplicate` | Duplicate product as draft |
| `POST` | `/api/v1/admin/products/bulk` | Bulk `publish`, `draft`, `archive`, or `delete` |
| `DELETE` | `/api/v1/admin/products/{id}` | Delete product |
| `POST` | `/api/v1/admin/uploads` | Multipart upload (`kind=pdf|image`, `slot`, `file`) with magic-byte check |
| `GET` | `/api/v1/admin/uploads/private/{filename}` | Admin preview of private PDF |
| `DELETE` | `/api/v1/admin/uploads` | Delete uploaded file (`{ kind, filename }`) |

### Admin AI Suggest & Assistant
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/admin/ai/suggest-from-pdf` | Extract PDF pages/text & return Gemini or demo suggestions |
| `POST` | `/api/v1/admin/ai/generate` | Generate `product_copy`, `seo_pack`, `support_reply`, or `store_insights` |

### Admin CRM, Coupons, Orders, Reviews, Settings & SEO
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/admin/coupons` | Create coupon |
| `PATCH` | `/api/v1/admin/coupons/{code}` | Toggle coupon `active` |
| `DELETE` | `/api/v1/admin/coupons/{code}` | Delete coupon |
| `POST` | `/api/v1/admin/customers` | Create CRM customer |
| `PATCH` | `/api/v1/admin/customers/{id}` | Update segment, tags, notes |
| `DELETE` | `/api/v1/admin/customers/{id}` | Delete CRM customer |
| `DELETE` | `/api/v1/admin/leads/{id}` | Delete newsletter/freebie lead |
| `PATCH` | `/api/v1/admin/tickets/{id}` | Reply, update status, set follow-up date |
| `DELETE` | `/api/v1/admin/tickets/{id}` | Delete support ticket |
| `PATCH` | `/api/v1/admin/products/{id}/reviews/{reviewId}` | Approve/hide or clear report flag |
| `DELETE` | `/api/v1/admin/products/{id}/reviews/{reviewId}` | Delete review |
| `POST` | `/api/v1/admin/orders/{id}/refund` | Mark order refunded & lock downloads |
| `POST` | `/api/v1/admin/orders/{id}/reset-downloads` | Reset download count & extend expiry 30 days |
| `PATCH` | `/api/v1/admin/settings` | Update store settings & theme tokens |
| `PATCH` | `/api/v1/admin/seo/{id}` | Update page SEO meta |
| `POST` | `/api/v1/admin/redirects` | Add 301/302 redirect rule |
| `DELETE` | `/api/v1/admin/redirects/{id}` | Remove redirect rule |
| `POST` | `/api/v1/admin/maintenance/purge-demo` | Remove all `isDemo` records |

### Console Test Snippets (Admin):
```js
// 1. First-run admin setup (or use /api/v1/auth/admin/login if already configured)
await haruApi('/api/v1/auth/admin/setup', 'POST', {
  email: 'admin@vishuestore.in',
  password: 'StrongPassword123!'
});

// 2. Fetch admin overview & analytics
await haruApi('/api/v1/admin/overview');
await haruApi('/api/v1/admin/analytics?period=month');

// 3. Create coupon
await haruApi('/api/v1/admin/coupons', 'POST', {
  code: 'FESTIVE15',
  discountPercent: 15,
  minOrder: 250,
  description: '15% off orders above ₹250'
});

// 4. AI Assistant insights
await haruApi('/api/v1/admin/ai/generate', 'POST', {
  task: 'store_insights'
});
```
