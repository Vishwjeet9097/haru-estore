# Theme, Brand & UI Design Specification — Haru eStore

> Warm Korean-inspired stationery aesthetic: cream paper surfaces, soft terracotta accents, serif headings, generous spacing, 24px rounded cards, pill buttons, and calm editorial hierarchy.

---

## 1. Color Palette Tokens

| Token | CSS Variable | Hex | Usage |
| --- | --- | --- | --- |
| **Cream** | `--haru-cream` | `#FAF5F1` | Page canvas, subtle input fill, light logo ink on dark brown |
| **Card** | `--haru-card` | `#FFFDFB` | Elevated panels, dashboard cards, modals, table surfaces |
| **Terracotta** | `--haru-terracotta` | `#A9543F` | Primary CTA buttons, active links, highlights, focus outlines |
| **Terracotta Dark** | `--haru-terracotta-dark` | `#8F4432` | Button hover / active press state |
| **Rose** | `--haru-rose` | `#D58873` | Accent charts, secondary warmth, Korean label on dark surfaces |
| **Blush** | `--haru-blush` | `#F3DFD6` | Soft tinted badges, selected pills, hover wash, icon frame |
| **Sage** | `--haru-sage` | `#D9D6C8` | Neutral borders, chart segments, dividers |
| **Olive** | `--haru-olive` | `#5F5C3F` | Positive status (`Paid`, `Published`, `Approved`, `Active`) |
| **Soft Yellow** | `--haru-yellow` | `#F6E3B8` | Pending/draft highlights, warm callouts |
| **Ink** | `--haru-ink` | `#3D3028` | Primary text, dark brown Admin Sidebar surface |
| **Muted** | `--haru-muted` | `#6F625A` | Secondary copy, table headers, hints, metadata |
| **Line** | `--haru-line` | `rgba(61, 48, 40, 0.11)` | Crisp hairline borders |

### Status Badge Mapping
| Status | Background | Text |
| --- | --- | --- |
| `Published` / `Paid` / `Approved` / `Active` | Sage `60%` (`bg-sage/60`) | Olive `#5F5C3F` |
| `Draft` / `Pending` | Soft Yellow `70%` (`bg-softyellow/70`) | Warm Amber `#6F5414` |
| `Scheduled` / `Reported` / `Failed` | Blush `80%` (`bg-blush/80`) | Terracotta `#A9543F` |
| `Archived` / `Refunded` / `Paused` | Warm Stone `#E9E2DC` | Muted `#6F625A` |

---

## 2. Typography

Load from Google Fonts (`index.html` / Blade `<head>`):
```html
<link
  href="https://fonts.googleapis.com/css2?family=Allura&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Poppins:wght@400;500;600;700&display=swap"
  rel="stylesheet"
/>
```

| Role | Font Family | CSS Variable |
| --- | --- | --- |
| Display / Headings | `Playfair Display`, Georgia, serif | `--font-display` |
| Storefront Body | `Plus Jakarta Sans`, system-ui, sans-serif | `--font-sans` |
| Admin Dashboard Body | `Poppins`, `Plus Jakarta Sans`, system-ui, sans-serif | `--font-admin` |
| Script Accent / Tagline | `Allura`, cursive | `--font-script` |
| Prices / Dates / KPIs | Add `tabular-nums` (`font-variant-numeric: tabular-nums`) | — |

---

## 3. Shape, Shadows & Motion

- **Cards:** `rounded-[24px]` (modals & sidebar: `rounded-[28px]`)
- **Buttons / Badges / Filter Controls:** Full pill (`rounded-full`)
- **Inputs:** `rounded-xl` (search bars & pill actions: `rounded-full`)
- **Icons:** Thin line icons (`lucide-react` / Heroicons outline, stroke `1.75–1.9`)
- **Shadows:**
  - `--shadow-soft: 0 10px 30px -12px rgba(61, 48, 40, 0.08), 0 2px 8px -2px rgba(61, 48, 40, 0.04);`
  - `--shadow-hover: 0 18px 36px -14px rgba(61, 48, 40, 0.13), 0 4px 12px -4px rgba(61, 48, 40, 0.06);`
- **Reduced Motion:** Always respect `@media (prefers-reduced-motion: reduce)` (`motion-reduce:transition-none`).

---

## 4. Brand Logo Assets (`/public/assets/brand/`)

All variants are individually extracted and trimmed from the approved Haru eStore brand sheet. **Never** render the raw 4-panel brand sheet directly.

| File | Variant | Background | Where to Use |
| --- | --- | --- | --- |
| `haru-logo-horizontal.png` | Full-color horizontal lockup | Transparent | Storefront Header (`h-10 sm:h-12`), Footer (`h-12`), Invoices (`h-11`), `og:image` |
| `haru-logo-stacked.png` | Full-color vertical lockup | Transparent | Admin Login / First-Run Setup (`AdminGate`, `h-28`), Auth/Info centered cards |
| `haru-logo-light.png` | Cream (`#FAF5F1`) horizontal | Transparent | **Expanded dark-brown Admin Sidebar (`h-12`)** & any dark surface |
| `haru-icon.png` | Full-color smiling sun-calendar on blush rounded square | Transparent corners | **Collapsed Admin Sidebar (`44px`)**, mobile top bar (`36px`), `apple-touch-icon`, Checkout badge |
| `haru-logo-mono.png` | Monochrome espresso brown | Transparent | Single-color print stamps, light preview watermarks, receipts |
| `haru-favicon.png` | 64×64 PNG icon | Transparent corners | `<link rel="icon" type="image/png">` |
| `/favicon.ico` | Multi-size ICO (16/32/48px) | Transparent corners | Legacy browser tab icon |

---

## 5. Layout Guidelines

### Storefront
- **Home sections:** Hero (2 CTAs) → Trust strip → Favourites carousel → Shop by category tiles → Offer banner → 4 Steps (Browse, Choose, Pay, Download) → New arrivals → Parent & planning tips → Verified reviews *(hidden until real approved reviews exist)* → Closing banner → Newsletter & Footer.
- **Product cards:** Uncropped **4:5 portrait cover**, subtle badge, title, page count, price in `₹`, and Add button. Light watermark on previews only.
- **Product detail page:** Gallery (Portrait Banner, Cover, Inside pages, Tablet view), Look Inside preview, What's included, FAQs, Reviews, Related items, sticky mobile buy bar.
- **Portrait Product Banner:** Admin-uploaded 4:5 portrait poster with title, year pill, cover in front, 5 inside pages, 5 feature icons, tagline.

### Admin Dashboard
- **Sidebar (`AdminSidebar.tsx` / Filament custom sidebar):**
  - Dark brown `#3D3028` rounded rail.
  - **Collapsed:** `90px` wide with `haru-icon.png` at top, icons centered, active icon in cream circle.
  - **Expanded (hover / focus / pinned):** `260px` wide with `haru-logo-light.png` + *"ADMIN STUDIO"*, grouped labels (`Main`, `Sales`, `System`, `Tools`), pin button remembered in `localStorage`.
  - Unpinned expansion **overlays** content so the layout never jumps; pinned expansion shifts content beside it.
  - Mobile/touch: sticky rounded header bar with `haru-icon.png` + Menu button opening a slide-in drawer (closes on selection, backdrop tap, or `Escape`).
- **Header:** Page title, welcome subtitle, global search (`⌘K`), notifications bell, terracotta **+ Add product** button.
- **Add / Edit Product:** Full-page 4-section editor (`1. Files`, `2. Details`, `3. Price`, `4. SEO + live preview`) with sticky **Save draft / Preview / Publish** bar and unsaved-changes confirmation.
- **Responsive tables:** Horizontal scroll on tablet; Product list switches to **card view on mobile**.

---

## 6. Tailwind v4 `@theme` Snippet (Copy into Laravel `resources/css/app.css`)

```css
@import "tailwindcss";

:root {
  --haru-cream: #FAF5F1;
  --haru-card: #FFFDFB;
  --haru-rose: #D58873;
  --haru-terracotta: #A9543F;
  --haru-terracotta-dark: #8F4432;
  --haru-blush: #F3DFD6;
  --haru-sage: #D9D6C8;
  --haru-olive: #5F5C3F;
  --haru-yellow: #F6E3B8;
  --haru-ink: #3D3028;
  --haru-muted: #6F625A;
  --haru-line: rgba(61, 48, 40, 0.11);
}

@theme inline {
  --color-cream: var(--haru-cream);
  --color-card: var(--haru-card);
  --color-rose: var(--haru-rose);
  --color-terracotta: var(--haru-terracotta);
  --color-terracotta-dark: var(--haru-terracotta-dark);
  --color-blush: var(--haru-blush);
  --color-sage: var(--haru-sage);
  --color-olive: var(--haru-olive);
  --color-soft-yellow: var(--haru-yellow);
  --color-ink: var(--haru-ink);
  --color-muted: var(--haru-muted);
  --color-line: var(--haru-line);

  --font-display: "Playfair Display", Georgia, serif;
  --font-sans: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;
  --font-admin: "Poppins", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;
  --font-script: "Allura", cursive;
}
```
