import express, { Request, Response, Router } from 'express';
import fs from 'fs';
import path from 'path';
import { compile } from '@tailwindcss/node';
import { CATEGORIES, INITIAL_STATE } from '../src/data/seed';
import { Product } from '../src/types';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inr(amount: number): string {
  return '₹' + Number(amount || 0).toLocaleString('en-IN');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

const THEME_PRESETS: Record<
  string,
  { name: string; description: string; tokens: Record<string, string> }
> = {
  'haru-default': {
    name: 'Haru Default',
    description: 'Warm cream, terracotta, blush, sage & espresso ink (original store colours).',
    tokens: {
      background: '#FAF5F1',
      surface: '#FFFDFB',
      primary: '#A9543F',
      primary_text: '#FFFFFF',
      accent: '#D58873',
      soft_1: '#F3DFD6',
      soft_2: '#D9D6C8',
      soft_3: '#F6E3B8',
      soft_4: '#EFE7E0',
      text: '#3D3028',
      muted: '#6F625A',
      border: '#E5DDD6',
      sidebar: '#3D3028',
      sidebar_text: '#FAF5F1',
    },
  },
  'lavender-dream': {
    name: 'Lavender Dream',
    description: 'Soft lilac paper, plum buttons, pastel lavender, blush & sage tints.',
    tokens: {
      background: '#FBF5FD',
      surface: '#FFFFFF',
      primary: '#6F55A8',
      primary_text: '#FFFFFF',
      accent: '#B79BE0',
      soft_1: '#EBDDF7',
      soft_2: '#FBDDE8',
      soft_3: '#DDEBCB',
      soft_4: '#E7E4F8',
      text: '#3F3266',
      muted: '#5E5180',
      border: '#E3D7EE',
      sidebar: '#3F3266',
      sidebar_text: '#FBF5FD',
    },
  },
  'cute-neutrals': {
    name: 'Cute Neutrals',
    description: 'Honey oat cream, warm cocoa buttons, butter, latte, blush & peach.',
    tokens: {
      background: '#FFFBF6',
      surface: '#FFFFFF',
      primary: '#8F5A3C',
      primary_text: '#FFFFFF',
      accent: '#DDBEA9',
      soft_1: '#FFF3D6',
      soft_2: '#EDE0D4',
      soft_3: '#FFE5EC',
      soft_4: '#FCD5CE',
      text: '#4A3228',
      muted: '#6B5247',
      border: '#E8DDD2',
      sidebar: '#4A3228',
      sidebar_text: '#FFFBF6',
    },
  },
};

function softBgForIndex(idx: number): string {
  const vars = ['var(--theme-soft-1)', 'var(--theme-soft-2)', 'var(--theme-soft-3)', 'var(--theme-soft-4)'];
  return vars[((idx % 4) + 4) % 4];
}

function effectivePrice(p: Product): number {
  if (p.isFree) return 0;
  if (p.salePrice && p.salePrice > 0 && p.salePrice < p.price) return p.salePrice;
  return p.price;
}

// Parse exact cute SVG stickers directly from haru-laravel-app/resources/views/components/cute-sticker.blade.php
function loadBladeStickers(laravelRoot: string): Record<string, string> {
  const file = path.join(laravelRoot, 'resources/views/components/cute-sticker.blade.php');
  const map: Record<string, string> = {};
  if (!fs.existsSync(file)) return map;
  const raw = fs.readFileSync(file, 'utf8');
  const kinds = ['bear', 'panda', 'fox', 'cat', 'dog', 'butterfly'];
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i];
    const startToken = `'${kind}'`;
    const startIdx = raw.indexOf(startToken);
    if (startIdx === -1) continue;
    const gStart = raw.indexOf('<g', startIdx);
    const nextMarker = i < kinds.length - 1 ? `@elseif($kind === '${kinds[i + 1]}')` : '@endif';
    const endIdx = raw.indexOf(nextMarker, gStart);
    if (gStart === -1 || endIdx === -1) continue;
    let snippet = raw.slice(gStart, endIdx).trim();
    snippet = snippet.replace(/\{\{\s*\$fluttering\s*\?\s*'[^']*'\s*:\s*'([^']*)'\s*\}\}/g, '$1');
    map[kind] = snippet;
  }
  return map;
}

function renderSticker(stickers: Record<string, string>, kind: string, size = 40, extraClass = ''): string {
  const body = stickers[kind] || stickers.bear || '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" class="select-none drop-shadow-[0_4px_6px_rgba(61,48,40,0.14)] ${extraClass}" aria-hidden="true">${body}</svg>`;
}

function renderWashiTape(pattern: 'striped' | 'dotted', tone: 'soft-1' | 'soft-2' | 'soft-3' | 'soft-4', extraClass = ''): string {
  const bgImage =
    pattern === 'striped'
      ? 'repeating-linear-gradient(-45deg, transparent 0px, transparent 5px, rgba(255,255,255,0.48) 5px, rgba(255,255,255,0.48) 9px)'
      : 'radial-gradient(rgba(255,255,255,0.72) 1.5px, transparent 1.6px)';
  const bgSize = pattern === 'dotted' ? ' background-size: 7px 7px;' : '';
  return `<span aria-hidden="true" class="pointer-events-none block h-4 rounded-[2px] opacity-90 shadow-[0_1px_2px_rgba(61,48,40,0.09)] ${extraClass}" style="background-color: var(--theme-${tone}); background-image: ${bgImage};${bgSize}"></span>`;
}

function themeStyleTag(tokens: Record<string, string>): string {
  return `<style id="haru-ssr-theme">:root{
    --theme-background:${tokens.background};
    --theme-surface:${tokens.surface};
    --theme-primary:${tokens.primary};
    --theme-primary-dark:${tokens.primary};
    --theme-primary-text:${tokens.primary_text};
    --theme-accent:${tokens.accent};
    --theme-soft-1:${tokens.soft_1};
    --theme-soft-2:${tokens.soft_2};
    --theme-soft-3:${tokens.soft_3};
    --theme-soft-4:${tokens.soft_4};
    --theme-text:${tokens.text};
    --theme-muted:${tokens.muted};
    --theme-border:${tokens.border};
    --theme-sidebar:${tokens.sidebar};
    --theme-sidebar-text:${tokens.sidebar_text};
    --haru-cream:${tokens.background};
    --haru-card:${tokens.surface};
    --haru-terracotta:${tokens.primary};
    --haru-terracotta-dark:${tokens.primary};
    --haru-rose:${tokens.accent};
    --haru-blush:${tokens.soft_1};
    --haru-sage:${tokens.soft_2};
    --haru-yellow:${tokens.soft_3};
    --haru-ink:${tokens.text};
    --haru-muted:${tokens.muted};
    --haru-line:${tokens.border};
  }</style>`;
}

export function createLaravelPreviewRouter(rootDir: string): Router {
  const router = Router();
  const laravelRoot = path.resolve(rootDir, 'haru-laravel-app');
  const laravelPublic = path.join(laravelRoot, 'public');
  const stickers = loadBladeStickers(laravelRoot);
  const base = '/laravel-preview';

  // Active preview theme state (switches live from Admin Studio preview)
  let previewPreset = 'haru-default';

  // Compile real haru-laravel-app/resources/css/app.css using @tailwindcss/node
  let cachedCss: string | null = null;
  async function getCompiledCss(): Promise<string> {
    if (cachedCss) return cachedCss;
    const cssPath = path.join(laravelRoot, 'resources/css/app.css');
    const sourceCss = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '@import "tailwindcss";';
    const compiler = await compile(sourceCss, {
      base: path.dirname(cssPath),
      onDependency() {},
    });

    // Scan Blade views + this preview file for every Tailwind class token
    const candidates = new Set<string>();
    const scanDir = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) scanDir(full);
        else if (/\.(blade\.php|ts|js|html)$/.test(entry.name)) {
          const text = fs.readFileSync(full, 'utf8');
          const matches = text.match(/[a-zA-Z0-9_:\/\-\.\[\]%#(),]+/g);
          if (matches) matches.forEach((m) => candidates.add(m));
        }
      }
    };
    scanDir(path.join(laravelRoot, 'resources/views'));
    const selfFile = path.resolve(rootDir, 'server/laravelPreview.ts');
    if (fs.existsSync(selfFile)) {
      const text = fs.readFileSync(selfFile, 'utf8');
      const matches = text.match(/[a-zA-Z0-9_:\/\-\.\[\]%#(),]+/g);
      if (matches) matches.forEach((m) => candidates.add(m));
    }

    cachedCss = compiler.build(Array.from(candidates));
    return cachedCss;
  }

  // Real seeded data from Haru reference
  const allProducts: Product[] = INITIAL_STATE.products.filter((p) => p.active);
  const categories = CATEGORIES;
  const journalPosts = INITIAL_STATE.posts;
  const faqs = INITIAL_STATE.faqs;
  const coupons = INITIAL_STATE.coupons;
  const crmCustomers = INITIAL_STATE.crmCustomers;
  const tickets = INITIAL_STATE.tickets;
  const reviews = allProducts.flatMap((p) => p.reviews || []);
  const leads = INITIAL_STATE.leads;
  const emailLogs = INITIAL_STATE.emailLogs;
  const seoEntries = INITIAL_STATE.seoEntries;
  const redirects = INITIAL_STATE.redirects;
  const activities = INITIAL_STATE.activityLog;

  function imgUrl(raw?: string): string {
    if (!raw) return '';
    if (raw.startsWith('/assets/')) return `${base}${raw}`;
    return raw;
  }

  function renderProductCard(p: Product, idx: number): string {
    const price = effectivePrice(p);
    const hasSale = !p.isFree && p.salePrice && p.salePrice > 0 && p.salePrice < p.price;
    const pastelBg = softBgForIndex(idx);
    const previewPages = (p.previewPages && p.previewPages.length
      ? p.previewPages
      : [{ label: p.title, imageUrl: p.imageUrl, caption: p.subtitle }]
    ).map((pg) => ({
      label: pg.label || p.title,
      imageUrl: imgUrl(pg.imageUrl || p.imageUrl),
      caption: pg.caption || '',
    }));

    return `<article class="group relative bg-surface rounded-[16px] border border-border-token shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] hover:-translate-y-1 transition-[transform,box-shadow] duration-200 overflow-hidden flex flex-col h-full">
      <a href="${base}/products/${esc(p.slug)}" class="flex flex-col h-full">
        <div class="relative aspect-[7/8] w-full p-3 flex items-center justify-center overflow-hidden" style="background: radial-gradient(circle at 50% 50%, var(--theme-surface) 0%, ${pastelBg} 72%);">
          ${
            p.imageUrl
              ? `<img src="${esc(imgUrl(p.imageUrl))}" alt="${esc(p.title)}" loading="lazy" class="w-full h-full object-contain rounded-[10px] select-none transition-transform duration-200 group-hover:scale-[1.02] drop-shadow-[0_10px_18px_rgba(61,48,40,0.16)]" />`
              : `<div class="w-full h-full rounded-[10px] bg-soft-1/70 flex items-center justify-center text-xs font-medium text-muted">${esc(p.format)}</div>`
          }
          ${p.isNew ? `<span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-primary text-primary-text text-[10px] font-semibold tracking-wide uppercase shadow-sm">NEW</span>` : ''}
        </div>
        <div class="px-3 py-2.5 flex flex-col gap-1 border-t border-border-token/70 flex-1 pr-11">
          <h3 class="text-[13px] font-semibold text-ink truncate leading-snug group-hover:text-terracotta transition-colors">${esc(p.title)}</h3>
          <div class="mt-auto flex items-baseline gap-1.5 min-w-0 pt-0.5">
            <span class="text-[13px] font-semibold text-ink tabular-nums">${p.isFree ? 'Free' : inr(price)}</span>
            ${hasSale ? `<span class="text-[11px] text-muted line-through tabular-nums truncate">${inr(p.price)}</span>` : ''}
          </div>
        </div>
      </a>
      <button
        type="button"
        data-toggle-wishlist="${esc(p.id)}"
        aria-label="Save ${esc(p.title)} to wishlist"
        aria-pressed="false"
        class="haru-wish-btn absolute bottom-2 right-2.5 z-10 w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer bg-background text-muted hover:text-primary hover:bg-soft-1"
      >
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
      </button>
      <template class="hidden" data-preview-pages="${esc(p.id)}">${esc(JSON.stringify(previewPages))}</template>
    </article>`;
  }

  function renderPreviewRibbon(isAdmin: boolean): string {
    return `<div class="bg-[#3D3028] text-[#FAF5F1] text-[11px] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10">
      <div class="flex items-center gap-2 min-w-0">
        <span class="px-2 py-0.5 rounded-full bg-[#D58873]/30 text-[#FAF5F1] font-semibold uppercase tracking-wider text-[9px] shrink-0">Laravel Preview</span>
        <span class="truncate text-[#FAF5F1]/85">Static HTML preview of Haru’s Blade templates &amp; Tailwind v4 CSS (PHP/MySQL cannot run in this container).</span>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <a href="${base}/" class="px-2.5 py-0.5 rounded-full ${!isAdmin ? 'bg-[#FAF5F1] text-[#3D3028] font-semibold' : 'bg-white/10 hover:bg-white/20'}">Storefront</a>
        <a href="${base}/admin" class="px-2.5 py-0.5 rounded-full ${isAdmin ? 'bg-[#FAF5F1] text-[#3D3028] font-semibold' : 'bg-white/10 hover:bg-white/20'}">Admin Studio</a>
        <a href="/" class="px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20">React Ref ↗</a>
      </div>
    </div>`;
  }

  function renderHeader(activePath: string): string {
    const navItems = [
      { label: 'Shop', href: `${base}/shop`, active: activePath === '/shop' },
      { label: 'Kids Learning', href: `${base}/kids-learning`, active: activePath === '/kids-learning' },
      { label: 'Calendars', href: `${base}/shop?category=calendars-2027`, active: false },
      { label: 'Planners', href: `${base}/shop?category=planners`, active: false },
      { label: 'E-books', href: `${base}/shop?category=ebooks`, active: false },
      { label: 'Freebies', href: `${base}/freebies`, active: activePath === '/freebies' },
      { label: 'Blog', href: `${base}/journal`, active: activePath === '/journal' },
    ];
    return `<div class="sticky top-0 z-40">
      <div id="haru-announcement" class="bg-blush/95 text-ink border-b border-line px-4 py-1.5 text-xs flex items-center justify-center relative">
        <p class="text-center truncate pr-6">2027 calendars, planners &amp; kids’ learning printables are live · Instant PDF delivery</p>
        <button type="button" onclick="document.getElementById('haru-announcement').remove()" aria-label="Dismiss announcement" class="absolute right-3 p-1 text-muted hover:text-ink transition-colors cursor-pointer">
          <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
        </button>
      </div>
      <header class="bg-cream/95 backdrop-blur-md border-b border-line">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          <a href="${base}/" class="flex items-center shrink-0" aria-label="Haru Home">
            <img src="${base}/assets/brand/haru-logo-horizontal.png" alt="Haru 하루" class="h-10 sm:h-12 w-auto object-contain select-none" />
          </a>
          <nav class="hidden xl:flex items-center gap-5 text-[13px] font-medium text-muted" aria-label="Primary">
            ${navItems
              .map(
                (i) =>
                  `<a href="${i.href}" class="whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${i.active ? 'text-ink border-terracotta' : 'border-transparent hover:text-ink hover:border-sage'}">${esc(i.label)}</a>`
              )
              .join('')}
          </nav>
          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button type="button" onclick="openHaruSearch()" aria-label="Search store" class="w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-blush/50 transition-colors cursor-pointer">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </button>
            <a href="${base}/account" aria-label="Wishlist and Account" class="relative w-9 h-9 rounded-full hidden sm:flex items-center justify-center text-muted hover:text-ink hover:bg-blush/50 transition-colors">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
              <span id="haru-wishlist-count" class="hidden absolute top-1 right-1 text-[9px] font-semibold bg-rose text-white rounded-full w-3.5 h-3.5 items-center justify-center tabular-nums">0</span>
            </a>
            <a href="${base}/account" aria-label="Account" class="hidden sm:flex w-9 h-9 rounded-full items-center justify-center text-muted hover:text-ink hover:bg-blush/50 transition-colors">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </a>
            <button type="button" onclick="openHaruCart()" class="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[38px] rounded-full bg-terracotta text-white text-xs sm:text-sm font-medium hover:bg-terracotta-dark transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
              <span class="hidden sm:inline">Cart</span>
              <span class="tabular-nums">(<span id="haru-cart-count">0</span>)</span>
            </button>
            <button type="button" onclick="document.getElementById('haru-mobile-nav').classList.toggle('hidden')" aria-label="Open menu" class="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-ink hover:bg-blush/60 cursor-pointer">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
            </button>
          </div>
        </div>
        <div id="haru-mobile-nav" class="hidden xl:hidden border-t border-line bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
          <div class="grid grid-cols-2 gap-1">
            ${navItems.map((i) => `<a href="${i.href}" class="px-3 py-2.5 rounded-xl text-sm font-medium text-ink hover:bg-cream">${esc(i.label)}</a>`).join('')}
            <a href="${base}/contact" class="px-3 py-2.5 rounded-xl text-sm text-muted hover:bg-cream">Contact</a>
            <a href="${base}/account" class="px-3 py-2.5 rounded-xl text-sm text-muted hover:bg-cream">Account &amp; Wishlist</a>
          </div>
        </div>
      </header>
    </div>`;
  }

  function renderFooter(): string {
    const legalLinks: [string, string][] = [
      ['Terms', '/terms'],
      ['Privacy', '/privacy'],
      ['Refunds', '/refund'],
      ['Digital Delivery', '/digital-delivery'],
      ['Licence & Usage', '/licence'],
      ['Cookies', '/cookies'],
      ['Disclaimer', '/disclaimer'],
      ['Copyright', '/copyright'],
      ['Grievance', '/grievance'],
      ['Children’s Privacy', '/childrens-privacy'],
    ];
    return `<footer class="bg-[#F4ECE6] border-t border-line mt-20">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div class="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div class="md:col-span-4 space-y-4">
            <a href="${base}/" class="inline-block"><img src="${base}/assets/brand/haru-logo-horizontal.png" alt="Haru" class="h-12 w-auto object-contain" /></a>
            <p class="font-script text-2xl text-rose leading-tight">Little things for lovely days.</p>
            <p class="text-sm text-muted leading-relaxed max-w-xs">Original 2027 calendars, planners, e-books &amp; parent-guided kids’ learning printables crafted for India. Buyers and account holders are 18+.</p>
          </div>
          <div class="md:col-span-2 space-y-3">
            <h3 class="text-sm font-semibold text-ink">Shop</h3>
            <ul class="space-y-2 text-sm text-muted">
              <li><a href="${base}/shop" class="hover:text-terracotta">All Downloads</a></li>
              <li><a href="${base}/kids-learning" class="hover:text-terracotta">Kids Learning</a></li>
              <li><a href="${base}/shop?category=calendars-2027" class="hover:text-terracotta">2027 Calendars</a></li>
              <li><a href="${base}/shop?category=planners" class="hover:text-terracotta">Planners</a></li>
              <li><a href="${base}/shop?category=ebooks" class="hover:text-terracotta">E-books</a></li>
              <li><a href="${base}/freebies" class="hover:text-terracotta">Freebies</a></li>
            </ul>
          </div>
          <div class="md:col-span-2 space-y-3">
            <h3 class="text-sm font-semibold text-ink">Helpful</h3>
            <ul class="space-y-2 text-sm text-muted">
              <li><a href="${base}/about" class="hover:text-terracotta">About Haru</a></li>
              <li><a href="${base}/journal" class="hover:text-terracotta">Blog</a></li>
              <li><a href="${base}/faq" class="hover:text-terracotta">FAQ</a></li>
              <li><a href="${base}/contact" class="hover:text-terracotta">Contact</a></li>
            </ul>
          </div>
          <div class="md:col-span-4 space-y-3">
            <h3 class="text-sm font-semibold text-ink">Slow mail letters (18+)</h3>
            <p class="text-sm text-muted leading-relaxed">Occasional notes when a new seasonal printable or learning pack arrives.</p>
            <form onsubmit="event.preventDefault(); showHaruToast('Thank you for subscribing to Haru letters.'); this.reset();" class="space-y-2.5">
              <input type="text" placeholder="First name (optional)" class="w-full rounded-full bg-card border border-line px-4 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:border-terracotta" />
              <div class="flex gap-2">
                <input type="email" required placeholder="you@example.com" class="flex-1 min-w-0 rounded-full bg-card border border-line px-4 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:border-terracotta" />
                <button type="submit" class="px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shrink-0 cursor-pointer">Join</button>
              </div>
              <label class="flex items-start gap-2 text-xs text-muted cursor-pointer">
                <input type="checkbox" required class="mt-0.5 accent-terracotta" />
                <span>I am 18 or older and consent to receive Haru email updates.</span>
              </label>
            </form>
          </div>
        </div>
        <div class="mt-12 pt-6 border-t border-line flex flex-col gap-4 text-xs text-muted">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
            ${legalLinks.map(([lbl, href], idx) => `<span class="inline-flex items-center gap-3"><a href="${base}${href}" class="hover:text-ink">${esc(lbl)}</a>${idx < legalLinks.length - 1 ? '<span aria-hidden="true">·</span>' : ''}</span>`).join('')}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p>&copy; ${new Date().getFullYear()} ${esc(INITIAL_STATE.settings.businessLegalName)} · ${esc(INITIAL_STATE.settings.supportEmail)}</p>
            <a href="${base}/admin" class="inline-flex items-center gap-1.5 rounded-full border border-line bg-card/80 px-3.5 py-1.5 text-[11px] font-medium text-muted hover:text-terracotta hover:border-terracotta/40 transition-colors">
              <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <span>Admin Panel</span>
            </a>
          </div>
        </div>
      </div>
    </footer>`;
  }

  function renderModals(): string {
    const catalogJson = safeJsonForScript(
      allProducts.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        subtitle: p.subtitle,
        category: p.category,
        format: p.format,
        pages: p.pages,
        language: p.language,
        price: effectivePrice(p),
        regularPrice: p.price,
        isFree: p.isFree,
        imageUrl: imgUrl(p.imageUrl),
      }))
    );
    const postsJson = safeJsonForScript(
      journalPosts.map((post) => ({
        id: post.id,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        category: post.category,
        readTime: post.readTime,
      }))
    );
    const stickersJson = safeJsonForScript({
      fox: stickers.fox || '',
      panda: stickers.panda || '',
      cat: stickers.cat || '',
      bear: stickers.bear || '',
      dog: stickers.dog || '',
      butterfly: stickers.butterfly || '',
    });

    return `
    <!-- Full-viewport ambient randomly flying butterfly -->
    <div id="haru-ambient-layer" class="fixed inset-0 z-30 pointer-events-none overflow-hidden" aria-hidden="true">
      <div id="haru-ambient-bfly" class="absolute top-0 left-0 will-change-transform ambient-bfly-glide" style="transform:translate3d(42vw,28vh,0) translate(-50%,-50%) scale(0.94);opacity:0.86;">
        ${renderSticker(stickers, 'butterfly', 38)}
      </div>
    </div>
    <button
      id="haru-ambient-toggle"
      type="button"
      onclick="toggleAmbientButterfly()"
      aria-pressed="true"
      aria-label="Pause floating butterfly"
      title="Pause butterfly"
      class="fixed bottom-14 right-4 z-[35] w-9 h-9 rounded-full bg-surface/92 backdrop-blur-sm border border-border-token shadow-[var(--shadow-soft)] inline-flex items-center justify-center text-muted hover:text-primary hover:border-primary/60 transition-colors cursor-pointer"
    >
      <svg id="haru-bfly-on" class="w-4 h-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>
      <svg id="haru-bfly-off" class="hidden w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg>
    </button>

    <!-- Cart Drawer (100% React CartDrawer.tsx parity) -->
    <div id="haru-cart-drawer" class="hidden fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div class="fixed inset-0 bg-ink/35 backdrop-blur-[2px]" onclick="closeHaruCart()"></div>
      <aside class="relative z-10 w-full max-w-md bg-card border-l border-line h-full flex flex-col shadow-2xl animate-fade-soft">
        <div class="px-6 py-5 border-b border-line flex items-center justify-between">
          <div>
            <h2 class="font-display text-2xl font-semibold text-ink">Your bag</h2>
            <p id="haru-cart-subtitle" class="text-xs text-muted tabular-nums">0 digital editions</p>
          </div>
          <button type="button" onclick="closeHaruCart()" aria-label="Close bag" class="w-10 h-10 rounded-full flex items-center justify-center text-muted hover:bg-cream hover:text-ink cursor-pointer">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div id="haru-cart-items" class="flex-1 overflow-y-auto px-6 py-5 space-y-4"></div>
        <div id="haru-cart-footer" class="hidden px-6 py-5 border-t border-line bg-cream/60 space-y-4">
          <div class="flex items-center justify-between text-sm">
            <span class="text-muted">Subtotal</span>
            <span id="haru-cart-subtotal" class="text-lg font-semibold text-ink tabular-nums">₹0</span>
          </div>
          <p class="text-xs text-muted">Coupons (try <span class="font-medium text-ink">HARU10</span>) and optional GST details are applied at checkout.</p>
          <a href="${base}/checkout" class="block text-center w-full py-3.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-sm">Proceed to checkout</a>
        </div>
      </aside>
    </div>

    <!-- Smart Search Modal (exact SearchModal.tsx parity) -->
    <div id="haru-search-modal" class="hidden fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-16" role="dialog" aria-modal="true" aria-label="Search Haru eStore">
      <div class="fixed inset-0 bg-ink/38 backdrop-blur-[4px] transition-opacity" onclick="closeHaruSearch()"></div>
      <div class="relative z-10 w-full max-w-2xl rounded-[26px] bg-surface border border-border-token shadow-[0_24px_64px_-16px_rgba(61,48,40,0.28)] animate-fade-soft flex flex-col max-h-[82dvh]">
        ${renderWashiTape('striped', 'soft-3', 'w-24 absolute -top-2.5 left-10 -rotate-[2deg] z-20')}
        <button type="button" onclick="popSearchBuddy()" aria-label="Say hello to the search buddy sticker" class="hidden sm:block absolute -top-8 right-10 z-20 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-primary transition-transform duration-200 hover:-translate-y-1">
          <div id="haru-search-buddy">${renderSticker(stickers, 'fox', 50)}</div>
        </button>

        <div class="p-4 sm:p-5 pb-3.5 border-b border-border-token/80 space-y-3.5 shrink-0">
          <div class="flex items-center gap-3">
            <span class="w-9 h-9 rounded-full bg-soft-1 text-primary inline-flex items-center justify-center shrink-0">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </span>
            <input id="haru-search-input" type="search" oninput="onHaruSearchInput(this.value)" placeholder="Search 2027 calendars, Hangul words, planners, notes…" class="flex-1 min-w-0 bg-transparent text-[15px] sm:text-base font-medium text-text placeholder:text-muted/85 focus:outline-none" />
            <button id="haru-search-clear" type="button" onclick="clearHaruSearch()" aria-label="Clear search query" class="hidden w-8 h-8 rounded-full hover:bg-background text-muted hover:text-text inline-flex items-center justify-center cursor-pointer transition-colors shrink-0">✕</button>
            <button type="button" onclick="closeHaruSearch()" aria-label="Close search" class="px-2.5 h-8 rounded-full bg-background border border-border-token text-[11px] font-medium text-muted hover:text-text hover:border-primary/50 cursor-pointer transition-colors shrink-0">Esc</button>
          </div>
          <div id="haru-search-tabs" class="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] pb-0.5" role="tablist"></div>
        </div>

        <div class="flex-1 overflow-y-auto px-3 sm:px-4 py-3 space-y-4">
          <div id="haru-search-suggestions" class="px-1.5 space-y-3"></div>
          <div id="haru-search-results" class="space-y-1.5"></div>
        </div>

        <div class="px-4 sm:px-5 py-3 border-t border-border-token/80 bg-background/60 rounded-b-[26px] flex items-center justify-between gap-3 shrink-0">
          <div class="hidden sm:flex items-center gap-3 text-[11px] text-muted">
            <span class="inline-flex items-center gap-1"><span class="px-1.5 py-0.5 rounded bg-surface border border-border-token font-medium text-text">↑↓</span>Move</span>
            <span class="inline-flex items-center gap-1"><span class="px-1.5 py-0.5 rounded bg-surface border border-border-token font-medium text-text">↵</span>Open</span>
            <span class="inline-flex items-center gap-1"><span class="px-1.5 py-0.5 rounded bg-surface border border-border-token font-medium text-text">Esc</span>Close</span>
          </div>
          <a id="haru-search-footer-link" href="${base}/shop" class="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline whitespace-nowrap">Browse all editions →</a>
        </div>
      </div>
    </div>

    <!-- 3D Book-Flip Preview Modal (exact BookFlipPreviewModal.tsx parity) -->
    <div id="haru-flip-modal" class="hidden fixed inset-0 z-[90] h-dvh w-screen overflow-hidden flex flex-col bg-sidebar/88 backdrop-blur-md text-sidebar-text" role="dialog" aria-modal="true" aria-label="Look inside preview">
      <header class="shrink-0 h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-sidebar-text/15 bg-sidebar/95">
        <div class="min-w-0">
          <h2 id="haru-flip-title" class="font-display text-base sm:text-lg font-semibold text-sidebar-text truncate leading-tight"></h2>
          <p id="haru-flip-meta" class="text-[11px] text-sidebar-text/75 tabular-nums truncate"></p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <div class="hidden sm:inline-flex items-center rounded-full border border-sidebar-text/20 bg-sidebar-text/10 p-0.5">
            <button type="button" id="haru-flip-mode-spread" onclick="setFlipMode('spread')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer bg-sidebar-text text-sidebar">Book</button>
            <button type="button" id="haru-flip-mode-single" onclick="setFlipMode('single')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer text-sidebar-text/80 hover:text-sidebar-text">Single</button>
          </div>
          <button type="button" onclick="toggleFlipZoom()" id="haru-flip-zoom-btn" aria-label="Zoom preview" class="w-9 h-9 rounded-full border border-sidebar-text/25 bg-sidebar-text/10 hover:bg-sidebar-text/20 text-sidebar-text inline-flex items-center justify-center cursor-pointer">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/></svg>
          </button>
          <button type="button" onclick="closeHaruFlip()" aria-label="Close preview" class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-surface text-text hover:bg-soft-1 text-xs font-semibold transition-colors cursor-pointer shadow-sm">✕ <span class="hidden sm:inline">Close</span></button>
        </div>
      </header>
      <div id="haru-flip-backdrop" class="flex-1 min-h-0 w-full relative flex items-center justify-center px-3 sm:px-14 py-3 sm:py-4 overflow-hidden">
        <button type="button" id="haru-flip-prev" onclick="stepHaruFlip(-1)" aria-label="Previous page" class="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/95 text-text border border-border-token shadow-lg inline-flex items-center justify-center hover:bg-soft-1 disabled:opacity-35 cursor-pointer">‹</button>
        <button type="button" id="haru-flip-next" onclick="stepHaruFlip(1)" aria-label="Next page" class="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/95 text-text border border-border-token shadow-lg inline-flex items-center justify-center hover:bg-soft-1 disabled:opacity-35 cursor-pointer">›</button>
        <div id="haru-flip-stage" class="book-stage relative h-full w-full flex items-center justify-center overflow-hidden"></div>
      </div>
      <footer class="shrink-0 h-16 px-4 sm:px-6 border-t border-sidebar-text/15 bg-sidebar/95 flex items-center justify-between gap-4">
        <p id="haru-flip-caption" class="hidden md:block text-xs text-sidebar-text/80 truncate max-w-[260px]"></p>
        <div id="haru-flip-thumbs" class="flex-1 flex items-center justify-center gap-2 overflow-x-auto py-1"></div>
        <div id="haru-flip-total" class="hidden sm:flex items-center gap-1.5 text-[11px] text-sidebar-text/70 shrink-0 tabular-nums"></div>
      </footer>
    </div>

    <div id="haru-toast" class="hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] max-w-sm px-5 py-2.5 rounded-full bg-ink text-cream text-sm font-medium shadow-lg pointer-events-none"></div>

    <script>
      window.__HARU_CATALOG__ = ${catalogJson};
      window.__HARU_POSTS__ = ${postsJson};
      window.__HARU_STICKERS__ = ${stickersJson};
      window.__HARU_BASE__ = ${JSON.stringify(base)};

      function haruEsc(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
      function haruStickerSvg(kind, size) {
        const body = window.__HARU_STICKERS__[kind] || window.__HARU_STICKERS__.bear || '';
        return '<svg width="' + (size || 40) + '" height="' + (size || 40) + '" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" class="select-none drop-shadow-[0_4px_6px_rgba(61,48,40,0.14)]" aria-hidden="true">' + body + '</svg>';
      }
      function haruSoftBg(i) { return ['var(--theme-soft-1)','var(--theme-soft-2)','var(--theme-soft-3)','var(--theme-soft-4)'][((i % 4) + 4) % 4]; }

      // Ambient full-viewport randomized flying butterfly
      (function initAmbientButterfly() {
        const STORAGE_KEY = 'haru_ambient_butterfly_v1';
        const layer = document.getElementById('haru-ambient-layer');
        const bfly = document.getElementById('haru-ambient-bfly');
        const toggle = document.getElementById('haru-ambient-toggle');
        const onIcon = document.getElementById('haru-bfly-on');
        const offIcon = document.getElementById('haru-bfly-off');
        if (!layer || !bfly || !toggle) return;

        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (mq.matches) { layer.classList.add('hidden'); toggle.classList.add('hidden'); return; }

        let enabled = true;
        try { const saved = localStorage.getItem(STORAGE_KEY); if (saved !== null) enabled = saved === 'true'; } catch {}
        let timer = null;
        let state = { x: 12 + Math.random() * 66, y: 14 + Math.random() * 58, angle: -8 + Math.random() * 16, scale: 0.94, dur: 900, hovering: false };

        function apply() {
          layer.classList.toggle('hidden', !enabled);
          toggle.setAttribute('aria-pressed', String(enabled));
          toggle.setAttribute('aria-label', enabled ? 'Pause floating butterfly' : 'Show floating butterfly');
          onIcon.classList.toggle('hidden', !enabled);
          offIcon.classList.toggle('hidden', enabled);
          bfly.classList.toggle('ambient-bfly-rest', state.hovering);
          bfly.classList.toggle('ambient-bfly-glide', !state.hovering);
          bfly.style.transition = 'transform ' + state.dur + 'ms cubic-bezier(0.37, 0.04, 0.63, 0.96)';
          bfly.style.transform = 'translate3d(' + state.x + 'vw, ' + state.y + 'vh, 0) translate(-50%, -50%) rotate(' + state.angle + 'deg) scale(' + state.scale + ')';
        }
        function step() {
          if (!enabled) return;
          const hover = !state.hovering && Math.random() < 0.24;
          if (hover) {
            state = { x: Math.max(6, Math.min(92, state.x + (Math.random() * 6 - 3))), y: Math.max(8, Math.min(88, state.y + (Math.random() * 6 - 3))), angle: Math.random() * 20 - 10, scale: state.scale, dur: Math.round(1400 + Math.random() * 1000), hovering: true };
          } else {
            let nx = state.x, ny = state.y, dist = 0;
            for (let i = 0; i < 6; i++) {
              nx = 6 + Math.random() * 86; ny = 8 + Math.random() * 80;
              dist = Math.hypot(nx - state.x, ny - state.y);
              if (dist >= 22) break;
            }
            const ang = Math.max(-24, Math.min(24, (Math.atan2(ny - state.y, nx - state.x) * 180 / Math.PI) * 0.28));
            state = { x: nx, y: ny, angle: ang, scale: Number((0.82 + Math.random() * 0.24).toFixed(2)), dur: Math.round(Math.max(3200, Math.min(6800, dist * 78 + (Math.random() * 1100 - 400)))), hovering: false };
          }
          apply();
          timer = setTimeout(step, Math.max(700, state.dur - 140));
        }
        window.toggleAmbientButterfly = function() {
          enabled = !enabled;
          try { localStorage.setItem(STORAGE_KEY, String(enabled)); } catch {}
          if (timer) { clearTimeout(timer); timer = null; }
          apply();
          if (enabled) step();
        };
        apply();
        if (enabled) timer = setTimeout(step, 500);
      })();

      // Wishlist persistence & UI sync
      const WISH_KEY = 'haru_preview_wishlist_v1';
      function getWishlist() { try { return JSON.parse(localStorage.getItem(WISH_KEY) || '[]'); } catch { return []; } }
      function saveWishlist(w) { try { localStorage.setItem(WISH_KEY, JSON.stringify(w)); } catch {} syncWishlistUI(); }
      function toggleWishlist(id) {
        const w = getWishlist();
        const idx = w.indexOf(id);
        if (idx >= 0) { w.splice(idx, 1); showHaruToast('Removed from wishlist'); }
        else { w.push(id); showHaruToast('Saved to wishlist'); }
        saveWishlist(w);
      }
      function syncWishlistUI() {
        const w = getWishlist();
        const badge = document.getElementById('haru-wishlist-count');
        if (badge) {
          badge.textContent = String(w.length);
          badge.classList.toggle('hidden', w.length === 0);
          badge.classList.toggle('flex', w.length > 0);
        }
        document.querySelectorAll('[data-toggle-wishlist]').forEach((btn) => {
          const id = btn.getAttribute('data-toggle-wishlist');
          const active = w.includes(id);
          btn.setAttribute('aria-pressed', String(active));
          const svg = btn.querySelector('svg');
          if (svg) svg.classList.toggle('fill-current', active);
          if (btn.classList.contains('haru-pdp-wish')) {
            btn.classList.toggle('bg-blush', active);
            btn.classList.toggle('border-rose', active);
            btn.classList.toggle('text-terracotta', active);
            btn.classList.toggle('bg-card', !active);
            btn.classList.toggle('border-line', !active);
            btn.classList.toggle('text-muted', !active);
          } else {
            btn.classList.toggle('bg-primary', active);
            btn.classList.toggle('text-primary-text', active);
            btn.classList.toggle('bg-background', !active);
            btn.classList.toggle('text-muted', !active);
          }
        });
      }

      // Cart & Toasts
      function getCart() { try { return JSON.parse(sessionStorage.getItem('haru_lp_cart') || '[]'); } catch { return []; } }
      function saveCart(c) { try { sessionStorage.setItem('haru_lp_cart', JSON.stringify(c)); } catch {} renderCart(); syncCartButtonsUI(); }
      function showHaruToast(msg) {
        const el = document.getElementById('haru-toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.remove('hidden');
        clearTimeout(window.__haruToastT);
        window.__haruToastT = setTimeout(() => el.classList.add('hidden'), 2400);
      }
      function syncCartButtonsUI() {
        const c = getCart();
        document.querySelectorAll('[data-pdp-cart-btn]').forEach((btn) => {
          const id = btn.getAttribute('data-pdp-cart-btn');
          const inBag = c.includes(id);
          btn.setAttribute('aria-pressed', String(inBag));
          const addLabel = btn.getAttribute('data-add-label') || 'Add to cart';
          if (inBag) {
            btn.classList.remove('bg-terracotta', 'hover:bg-terracotta-dark');
            btn.classList.add('bg-olive', 'hover:bg-olive/90');
            btn.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 6 9 17l-5-5"/></svg><span>Added · View bag</span>';
          } else {
            btn.classList.add('bg-terracotta', 'hover:bg-terracotta-dark');
            btn.classList.remove('bg-olive', 'hover:bg-olive/90');
            btn.textContent = addLabel;
          }
        });
      }
      function renderCart() {
        const c = getCart();
        const badge = document.getElementById('haru-cart-count');
        if (badge) badge.textContent = String(c.length);
        const subTitle = document.getElementById('haru-cart-subtitle');
        if (subTitle) subTitle.textContent = c.length + ' digital ' + (c.length === 1 ? 'edition' : 'editions');
        const list = document.getElementById('haru-cart-items');
        const sub = document.getElementById('haru-cart-subtotal');
        const footer = document.getElementById('haru-cart-footer');
        if (!list || !sub) return;
        if (!c.length) {
          list.innerHTML = '<div class="py-16 text-center space-y-3"><p class="font-display text-xl text-ink">Your bag is quiet right now</p><p class="text-sm text-muted">Add a 2027 calendar, planner, or story e-book to begin.</p><button type="button" onclick="closeHaruCart()" class="px-5 py-2.5 rounded-full bg-cream border border-line text-sm text-ink cursor-pointer">Continue browsing</button></div>';
          sub.textContent = '₹0';
          if (footer) footer.classList.add('hidden');
          return;
        }
        if (footer) footer.classList.remove('hidden');
        let sum = 0;
        list.innerHTML = c.map((id, i) => {
          const p = window.__HARU_CATALOG__.find((x) => x.id === id);
          if (!p) return '';
          sum += Number(p.price || 0);
          return '<div class="flex gap-4 pb-4 border-b border-line/70 last:border-0">'
            + '<div class="w-20 h-20 rounded-2xl bg-soft-1/60 border border-line/60 shrink-0 overflow-hidden flex items-center justify-center">'
            + (p.imageUrl ? '<img src="' + haruEsc(p.imageUrl) + '" alt="' + haruEsc(p.title) + '" class="w-full h-full object-cover select-none" />' : '')
            + '</div><div class="flex-1 min-w-0 flex flex-col justify-between">'
            + '<div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="text-sm font-medium text-ink leading-snug line-clamp-2">' + haruEsc(p.title) + '</div><div class="text-xs text-muted mt-0.5">' + haruEsc(p.format || 'PDF') + '</div></div>'
            + '<button type="button" onclick="removeFromCart(' + i + ')" aria-label="Remove item" class="text-muted hover:text-terracotta p-1 cursor-pointer shrink-0"><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg></button></div>'
            + '<div class="flex items-center justify-between pt-2"><span class="text-xs text-muted">Personal copy · 1 licence</span><span class="text-sm font-semibold text-ink tabular-nums">' + (p.isFree ? 'Free' : '₹' + Number(p.price).toLocaleString('en-IN')) + '</span></div></div></div>';
        }).join('');
        sub.textContent = '₹' + sum.toLocaleString('en-IN');
      }
      function addToCart(id) {
        const c = getCart();
        if (!c.includes(id)) c.push(id);
        saveCart(c);
        showHaruToast('Added to cart');
        if (!document.getElementById('haru-search-modal')?.classList.contains('hidden')) renderHaruSearch();
      }
      function removeFromCart(idx) { const c = getCart(); c.splice(idx, 1); saveCart(c); }
      function openHaruCart() { renderCart(); document.getElementById('haru-cart-drawer')?.classList.remove('hidden'); }
      function closeHaruCart() { document.getElementById('haru-cart-drawer')?.classList.add('hidden'); }

      // Smart Search Modal
      const SEARCH_RECENT_KEY = 'haru_recent_searches_v1';
      const POPULAR_TERMS = ['2027 calendar', 'Hangul', 'Colouring', 'Tracing', 'Planner'];
      window.__S_SCOPE__ = 'all';
      window.__S_QUERY__ = '';
      window.__S_ACTIVE__ = 0;
      window.__S_ITEMS__ = [];

      function readRecent() { try { return JSON.parse(localStorage.getItem(SEARCH_RECENT_KEY) || '[]').slice(0, 5); } catch { return []; } }
      function saveRecent(t) {
        const clean = String(t || '').trim();
        if (!clean) return;
        const next = [clean, ...readRecent().filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
        try { localStorage.setItem(SEARCH_RECENT_KEY, JSON.stringify(next)); } catch {}
      }
      function removeRecentTerm(t) {
        const next = readRecent().filter((x) => x !== t);
        try { localStorage.setItem(SEARCH_RECENT_KEY, JSON.stringify(next)); } catch {}
        renderHaruSearch();
      }
      function popSearchBuddy() {
        const el = document.getElementById('haru-search-buddy');
        if (!el) return;
        el.innerHTML = haruStickerSvg(window.__S_QUERY__.trim() ? 'panda' : 'fox', 50);
        el.classList.remove('animate-sticker-pop');
        void el.offsetWidth;
        el.classList.add('animate-sticker-pop');
      }
      function highlightMatchHtml(text, q) {
        const safe = haruEsc(text);
        const term = String(q || '').trim();
        if (!term) return safe;
        const escTerm = haruEsc(term).replace(/[.*+?^$\{\}()|[\\]\\\\]/g, '\\\\$&');
        return safe.replace(new RegExp('(' + escTerm + ')', 'ig'), '<mark class="bg-soft-3 text-text rounded-[4px] px-0.5 font-semibold">$1</mark>');
      }
      function openHaruSearch() {
        document.getElementById('haru-search-modal')?.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        window.__S_ACTIVE__ = 0;
        renderHaruSearch();
        popSearchBuddy();
        setTimeout(() => document.getElementById('haru-search-input')?.focus(), 40);
      }
      function closeHaruSearch() {
        document.getElementById('haru-search-modal')?.classList.add('hidden');
        document.body.style.overflow = '';
      }
      function onHaruSearchInput(val) {
        window.__S_QUERY__ = val;
        window.__S_ACTIVE__ = 0;
        document.getElementById('haru-search-clear')?.classList.toggle('hidden', !val);
        popSearchBuddy();
        renderHaruSearch();
      }
      function clearHaruSearch() {
        const inp = document.getElementById('haru-search-input');
        if (inp) { inp.value = ''; inp.focus(); }
        onHaruSearchInput('');
      }
      function applySearchSuggestion(term) {
        const inp = document.getElementById('haru-search-input');
        if (inp) { inp.value = term; inp.focus(); }
        onHaruSearchInput(term);
      }
      function setSearchScope(sc) {
        window.__S_SCOPE__ = sc;
        window.__S_ACTIVE__ = 0;
        popSearchBuddy();
        renderHaruSearch();
      }
      function renderHaruSearch() {
        const q = String(window.__S_QUERY__ || '');
        const nq = q.trim().toLowerCase();
        const scope = window.__S_SCOPE__;
        const mProd = window.__HARU_CATALOG__.filter((p) => !nq || [p.title, p.subtitle, p.category.replace(/-/g, ' '), p.format, p.language].join(' ').toLowerCase().includes(nq));
        const mKids = mProd.filter((p) => p.category === 'kids-learning');
        const mPost = window.__HARU_POSTS__.filter((p) => !nq || [p.title, p.excerpt, p.category].join(' ').toLowerCase().includes(nq));
        const tabs = [
          { id: 'all', label: 'All', count: mProd.length + mPost.length },
          { id: 'shop', label: 'Shop', count: mProd.length },
          { id: 'kids', label: 'Kids Learning', count: mKids.length },
          { id: 'journal', label: 'Journal', count: mPost.length },
        ];
        const tabBox = document.getElementById('haru-search-tabs');
        if (tabBox) {
          tabBox.innerHTML = tabs.map((t) => '<button type="button" onclick="setSearchScope(\\'' + t.id + '\\')" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[34px] ' + (scope === t.id ? 'bg-primary text-primary-text shadow-xs' : 'bg-background border border-border-token text-muted hover:text-text hover:border-primary/40') + '"><span>' + t.label + '</span><span class="tabular-nums text-[11px] ' + (scope === t.id ? 'text-primary-text/85' : 'text-muted/80') + '">' + t.count + '</span></button>').join('');
        }
        const footLink = document.getElementById('haru-search-footer-link');
        if (footLink) {
          footLink.href = window.__HARU_BASE__ + (scope === 'journal' ? '/journal' : scope === 'kids' ? '/kids-learning' : '/shop');
          footLink.textContent = scope === 'journal' ? 'Open full Journal →' : scope === 'kids' ? 'Explore Kids Learning →' : 'Browse all editions →';
        }
        const sugBox = document.getElementById('haru-search-suggestions');
        if (sugBox) {
          if (nq) { sugBox.innerHTML = ''; }
          else {
            const recent = readRecent();
            sugBox.innerHTML = (recent.length ? '<div class="space-y-1.5"><p class="text-[11px] font-semibold text-muted">Recent searches</p><div class="flex flex-wrap gap-1.5">' + recent.map((term) => '<span class="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full bg-background border border-border-token text-xs text-text"><button type="button" onclick="applySearchSuggestion(\\'' + haruEsc(term).replace(/'/g, '') + '\\')" class="hover:text-primary cursor-pointer">' + haruEsc(term) + '</button><button type="button" onclick="removeRecentTerm(\\'' + haruEsc(term).replace(/'/g, '') + '\\')" class="w-4 h-4 rounded-full hover:bg-soft-1 inline-flex items-center justify-center text-muted hover:text-text cursor-pointer">×</button></span>').join('') + '</div></div>' : '')
              + '<div class="space-y-1.5"><p class="text-[11px] font-semibold text-muted">Popular picks</p><div class="flex flex-wrap gap-1.5">' + POPULAR_TERMS.map((term) => '<button type="button" onclick="applySearchSuggestion(\\'' + term + '\\')" class="px-3 py-1.5 rounded-full bg-soft-1/65 hover:bg-soft-1 border border-border-token/70 text-xs font-medium text-text hover:text-primary cursor-pointer transition-colors">' + term + '</button>').join('') + '</div></div>';
          }
        }
        const pItems = (list) => list.map((p, idx) => ({ kind: 'product', p, title: p.title, subtitle: [p.format, p.pages > 0 ? p.pages + ' pages' : '', p.language].filter(Boolean).join(' · '), url: window.__HARU_BASE__ + '/products/' + p.slug, cIdx: idx }));
        const jItems = mPost.map((post, idx) => ({ kind: 'post', post, title: post.title, subtitle: 'Journal · ' + post.category + ' · ' + post.readTime, url: window.__HARU_BASE__ + '/journal', cIdx: idx + 2 }));
        const items = scope === 'shop' ? pItems(mProd) : scope === 'kids' ? pItems(mKids) : scope === 'journal' ? jItems : [...pItems(nq ? mProd : mProd.slice(0, 5)), ...jItems.slice(0, nq ? 5 : 2)];
        window.__S_ITEMS__ = items;
        if (window.__S_ACTIVE__ >= items.length) window.__S_ACTIVE__ = 0;
        const cart = getCart();
        const resBox = document.getElementById('haru-search-results');
        if (!resBox) return;
        if (!items.length) {
          resBox.innerHTML = '<div class="py-8 px-4 text-center space-y-3"><div class="flex justify-center">' + haruStickerSvg('cat', 58) + '</div><p class="font-display text-xl font-semibold text-text">No matches for “' + haruEsc(q.trim()) + '”</p><p class="text-xs text-muted max-w-sm mx-auto">Try searching for 2027 calendar, Hangul, colouring, or browse our full paper shelf.</p><button type="button" onclick="clearHaruSearch();setSearchScope(\\'all\\')" class="px-4 py-2 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer">Clear search</button></div>';
          return;
        }
        resBox.innerHTML = '<p class="px-2 text-[11px] font-semibold text-muted">' + (nq ? items.length + (items.length === 1 ? ' match' : ' matches') + ' for “' + haruEsc(q.trim()) + '”' : (scope === 'journal' ? 'Latest studio notes' : 'Featured editions')) + '</p>'
          + items.map((item, idx) => {
            const act = idx === window.__S_ACTIVE__;
            const inCart = item.kind === 'product' && cart.includes(item.p.id);
            return '<div class="group flex items-center gap-3 p-2.5 rounded-[18px] transition-all duration-150 ' + (act ? 'bg-soft-1/55 ring-1 ring-primary/35 shadow-xs' : 'hover:bg-background/90') + '">'
              + '<a href="' + item.url + '" onclick="saveRecent(window.__S_QUERY__)" class="flex-1 min-w-0 flex items-center gap-3.5 text-left">'
              + '<div class="w-12 h-14 sm:w-[54px] sm:h-[62px] rounded-[12px] border border-surface shadow-xs p-1 flex items-center justify-center shrink-0 overflow-hidden" style="background-color:' + haruSoftBg(item.cIdx) + '">'
              + (item.kind === 'product' && item.p.imageUrl ? '<img src="' + haruEsc(item.p.imageUrl) + '" alt="' + haruEsc(item.title) + '" class="w-full h-full object-contain rounded-[8px]" />' : '<svg class="w-5 h-5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>')
              + '</div><div class="flex-1 min-w-0 space-y-0.5"><div class="text-[14px] font-semibold text-text truncate group-hover:text-primary transition-colors">' + highlightMatchHtml(item.title, q) + '</div><p class="text-xs text-muted truncate">' + highlightMatchHtml(item.subtitle, q) + '</p></div></a>'
              + (item.kind === 'product' ? '<div class="flex items-center gap-2 shrink-0 pr-0.5"><span class="text-xs sm:text-[13px] font-semibold text-primary tabular-nums">' + (item.p.isFree ? 'Free' : '₹' + Number(item.p.price).toLocaleString('en-IN')) + '</span>' + (!item.p.isFree ? '<button type="button" onclick="addToCart(\\'' + haruEsc(item.p.id) + '\\')" ' + (inCart ? 'disabled' : '') + ' class="w-8 h-8 rounded-full inline-flex items-center justify-center text-sm font-medium shrink-0 ' + (inCart ? 'bg-soft-2 text-text cursor-default' : 'bg-background border border-border-token text-text hover:bg-primary hover:text-primary-text hover:border-primary cursor-pointer') + '">' + (inCart ? '✓' : '+') + '</button>' : '') + '</div>' : '<span class="pr-1.5 text-primary/80 shrink-0">→</span>')
              + '</div>';
          }).join('');
      }

      // 3D Book-Flip Preview Modal
      window.__FLIP__ = { title: '', pages: [], idx: 0, mode: 'spread', zoomed: false, dir: 'next', flipping: false, turningPage: null, timer: null };
      function isFlipSpread() { return window.innerWidth >= 1024 && window.__FLIP__.mode === 'spread' && window.__FLIP__.pages.length > 1; }
      function openHaruFlip(title, pages, startIdx) {
        if (!pages || !pages.length) return;
        const safeStart = Math.max(0, Math.min(pages.length - 1, Number(startIdx) || 0));
        window.__FLIP__ = { title, pages, idx: safeStart, mode: 'spread', zoomed: false, dir: 'next', flipping: false, turningPage: null, timer: null };
        document.getElementById('haru-flip-title').textContent = title;
        document.getElementById('haru-flip-modal').classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        renderHaruFlip();
      }
      function closeHaruFlip() {
        document.getElementById('haru-flip-modal')?.classList.add('hidden');
        document.body.style.overflow = '';
        if (window.__FLIP__.timer) { clearTimeout(window.__FLIP__.timer); window.__FLIP__.timer = null; }
      }
      function setFlipMode(mode) { window.__FLIP__.mode = mode; window.__FLIP__.zoomed = false; renderHaruFlip(); }
      function toggleFlipZoom() { window.__FLIP__.zoomed = !window.__FLIP__.zoomed; renderHaruFlip(); }
      function triggerFlipTo(target, dir) {
        const f = window.__FLIP__;
        if (f.flipping || f.pages.length <= 1) return;
        const clamped = Math.min(Math.max(0, target), f.pages.length - 1);
        const spread = isFlipSpread();
        const curLeft = spread ? Math.floor(f.idx / 2) * 2 : f.idx;
        if (!spread && clamped === f.idx) return;
        if (spread && Math.floor(clamped / 2) * 2 === curLeft) return;
        const rightIdx = spread && curLeft + 1 < f.pages.length ? curLeft + 1 : null;
        f.turningPage = spread ? f.pages[dir === 'next' ? (rightIdx ?? curLeft) : curLeft] : f.pages[f.idx];
        f.zoomed = false; f.dir = dir; f.flipping = true; f.idx = clamped;
        renderHaruFlip();
        if (f.timer) clearTimeout(f.timer);
        f.timer = setTimeout(() => { f.flipping = false; f.turningPage = null; renderHaruFlip(); }, 540);
      }
      function stepHaruFlip(delta) {
        const f = window.__FLIP__;
        const spread = isFlipSpread();
        const leftIdx = spread ? Math.floor(f.idx / 2) * 2 : f.idx;
        if (delta > 0) triggerFlipTo(spread ? Math.min(leftIdx + 2, f.pages.length - 1) : f.idx + 1, 'next');
        else triggerFlipTo(spread ? Math.max(leftIdx - 2, 0) : f.idx - 1, 'prev');
      }
      function renderPageFaceHtml(pg, idx, side) {
        const z = window.__FLIP__.zoomed;
        const round = side === 'left' ? 'rounded-l-[10px] border-r border-border-token/80' : side === 'right' ? 'rounded-r-[10px]' : 'rounded-[12px] border border-border-token/90';
        const sh = side === 'left' ? 'inset -18px 0 28px -20px rgba(61,48,40,0.28)' : side === 'right' ? 'inset 18px 0 28px -20px rgba(61,48,40,0.28)' : '0 22px 48px -20px rgba(61,48,40,0.34),0 2px 8px rgba(61,48,40,0.08)';
        return '<div class="relative h-full w-full flex items-center justify-center bg-surface overflow-hidden select-none ' + round + '" style="box-shadow:' + sh + '">'
          + '<div class="w-full h-full flex items-center justify-center p-2 sm:p-3 ' + (z ? 'overflow-auto' : 'overflow-hidden') + '">'
          + '<img src="' + haruEsc(pg.imageUrl || '') + '" alt="' + haruEsc(pg.caption || pg.label || '') + '" draggable="false" class="' + (z ? 'max-w-none w-[155%] h-auto cursor-zoom-out' : 'max-w-full max-h-full w-auto h-auto object-contain cursor-pointer') + ' select-none rounded-[4px]" />'
          + '</div><span class="pointer-events-none absolute bottom-2 ' + (side === 'left' ? 'left-3' : 'right-3') + ' px-1.5 py-0.5 rounded bg-surface/85 text-[10px] font-medium text-muted tabular-nums border border-border-token/50">' + (idx + 1) + '</span></div>';
      }
      function renderHaruFlip() {
        const f = window.__FLIP__;
        const n = f.pages.length;
        const spread = isFlipSpread();
        const leftIdx = spread ? Math.floor(f.idx / 2) * 2 : f.idx;
        const rightIdx = spread && leftIdx + 1 < n ? leftIdx + 1 : null;
        const canPrev = spread ? leftIdx > 0 : f.idx > 0;
        const canNext = spread ? leftIdx + 2 < n : f.idx + 1 < n;

        document.getElementById('haru-flip-meta').textContent = 'Watermarked sample preview · ' + (spread && rightIdx !== null ? 'Pages ' + (leftIdx + 1) + '–' + (rightIdx + 1) + ' of ' + n : 'Page ' + (f.idx + 1) + ' of ' + n) + ' · Click page edges or press arrows to flip';
        document.getElementById('haru-flip-caption').textContent = f.pages[f.idx]?.caption || f.pages[f.idx]?.label || '';
        document.getElementById('haru-flip-total').textContent = n + ' preview pages';
        document.getElementById('haru-flip-prev').disabled = !canPrev || f.flipping;
        document.getElementById('haru-flip-next').disabled = !canNext || f.flipping;
        document.getElementById('haru-flip-prev').classList.toggle('hidden', n <= 1);
        document.getElementById('haru-flip-next').classList.toggle('hidden', n <= 1);

        const sBtn = document.getElementById('haru-flip-mode-spread');
        const gBtn = document.getElementById('haru-flip-mode-single');
        if (sBtn && gBtn) {
          sBtn.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ' + (f.mode === 'spread' ? 'bg-sidebar-text text-sidebar' : 'text-sidebar-text/80 hover:text-sidebar-text');
          gBtn.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ' + (f.mode === 'single' ? 'bg-sidebar-text text-sidebar' : 'text-sidebar-text/80 hover:text-sidebar-text');
        }

        const stage = document.getElementById('haru-flip-stage');
        if (spread) {
          stage.innerHTML = '<div class="relative h-full max-h-[calc(100dvh-165px)] w-full max-w-[1180px] flex items-stretch justify-center rounded-[14px] p-1.5 sm:p-2 bg-border-token/35 border border-sidebar-text/15" style="box-shadow:0 30px 70px -24px rgba(0,0,0,0.55),0 8px 20px -8px rgba(0,0,0,0.35)">'
            + '<div class="pointer-events-none absolute -bottom-1.5 left-4 right-4 h-2 rounded-b-[10px] bg-soft-4/90 border border-border-token/60"></div>'
            + '<div class="relative w-1/2 h-full min-h-0 cursor-pointer" onclick="stepHaruFlip(-1)">' + renderPageFaceHtml(f.pages[leftIdx], leftIdx, 'left') + '</div>'
            + '<div class="pointer-events-none absolute top-2 bottom-2 left-1/2 -translate-x-1/2 w-8 z-20" style="background:linear-gradient(90deg,rgba(61,48,40,0) 0%,rgba(61,48,40,0.18) 46%,rgba(61,48,40,0.28) 50%,rgba(61,48,40,0.16) 54%,rgba(61,48,40,0) 100%)"></div>'
            + '<div class="relative w-1/2 h-full min-h-0 cursor-pointer" onclick="stepHaruFlip(1)">' + (rightIdx !== null ? renderPageFaceHtml(f.pages[rightIdx], rightIdx, 'right') : '<div class="h-full w-full rounded-r-[10px] bg-soft-1/70 flex items-center justify-center p-6 text-center text-muted border border-border-token/50"><div><p class="font-display text-base font-semibold text-text">End of preview</p></div></div>') + '</div>'
            + (f.flipping && f.turningPage ? '<div class="pointer-events-none absolute top-2 bottom-2 w-[calc(50%-8px)] z-30 ' + (f.dir === 'next' ? 'right-2 book-leaf-next' : 'left-2 book-leaf-prev') + '">' + renderPageFaceHtml(f.turningPage, f.dir === 'next' ? (rightIdx ?? leftIdx) : leftIdx, f.dir === 'next' ? 'right' : 'left') + '<div class="book-sheen pointer-events-none absolute inset-0 rounded-[10px]" style="background:linear-gradient(105deg,rgba(255,255,255,0) 20%,rgba(255,255,255,0.48) 50%,rgba(61,48,40,0.16) 80%)"></div></div>' : '')
            + '</div>';
        } else {
          stage.innerHTML = '<div class="relative h-full max-h-[calc(100dvh-165px)] flex items-center justify-center ' + (f.flipping ? (f.dir === 'next' ? 'book-single-next' : 'book-single-prev') : '') + '" style="max-width:min(92vw,760px);width:100%" onclick="stepHaruFlip(1)">'
            + '<div class="relative h-full w-full flex items-center justify-center">' + renderPageFaceHtml(f.pages[f.idx], f.idx, 'single') + '</div></div>';
        }

        document.getElementById('haru-flip-thumbs').innerHTML = f.pages.map((pg, idx) => {
          const act = spread ? (idx === leftIdx || idx === rightIdx) : idx === f.idx;
          return '<button type="button" onclick="triggerFlipTo(' + idx + ', ' + (idx >= f.idx ? '\\'next\\'' : '\\'prev\\'') + ')" class="shrink-0 h-11 px-2 rounded-lg border inline-flex items-center gap-1.5 text-[11px] font-medium transition-all cursor-pointer ' + (act ? 'bg-surface text-text border-primary ring-2 ring-primary/40 shadow-sm' : 'bg-sidebar-text/10 text-sidebar-text/80 border-sidebar-text/20 hover:bg-sidebar-text/20') + '">'
            + (pg.imageUrl ? '<img src="' + haruEsc(pg.imageUrl) + '" alt="" class="h-8 w-6 object-contain rounded-[2px] bg-surface" />' : '')
            + '<span class="tabular-nums">' + (idx + 1) + '</span></button>';
        }).join('');
      }

      document.addEventListener('click', (e) => {
        const wishBtn = e.target.closest('[data-toggle-wishlist]');
        if (wishBtn) { e.preventDefault(); e.stopPropagation(); toggleWishlist(wishBtn.getAttribute('data-toggle-wishlist')); return; }
        const pdpCartBtn = e.target.closest('[data-pdp-cart-btn]');
        if (pdpCartBtn) {
          e.preventDefault();
          const id = pdpCartBtn.getAttribute('data-pdp-cart-btn');
          if (getCart().includes(id)) openHaruCart();
          else addToCart(id);
          return;
        }
        const addBtn = e.target.closest('[data-add-cart]');
        if (addBtn) { e.preventDefault(); addToCart(addBtn.getAttribute('data-add-cart')); return; }
        const flipBtn = e.target.closest('[data-open-flip]');
        if (flipBtn) {
          const id = flipBtn.getAttribute('data-open-flip');
          const title = flipBtn.getAttribute('data-flip-title') || 'Preview';
          const startIdx = Number(flipBtn.getAttribute('data-flip-start') || 0);
          const tpl = document.querySelector('[data-preview-pages="' + id + '"]');
          if (tpl) { try { openHaruFlip(title, JSON.parse(tpl.textContent || '[]'), startIdx); } catch {} }
        }
      });
      document.addEventListener('keydown', (e) => {
        const searchOpen = !document.getElementById('haru-search-modal')?.classList.contains('hidden');
        const flipOpen = !document.getElementById('haru-flip-modal')?.classList.contains('hidden');
        if (e.key === 'Escape') { closeHaruCart(); closeHaruSearch(); closeHaruFlip(); return; }
        if (searchOpen && window.__S_ITEMS__.length) {
          if (e.key === 'ArrowDown') { e.preventDefault(); window.__S_ACTIVE__ = (window.__S_ACTIVE__ + 1) % window.__S_ITEMS__.length; renderHaruSearch(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); window.__S_ACTIVE__ = (window.__S_ACTIVE__ - 1 + window.__S_ITEMS__.length) % window.__S_ITEMS__.length; renderHaruSearch(); }
          else if (e.key === 'Enter' && document.activeElement?.id === 'haru-search-input') {
            e.preventDefault();
            const chosen = window.__S_ITEMS__[window.__S_ACTIVE__];
            if (chosen) { saveRecent(window.__S_QUERY__); window.location.href = chosen.url; }
          }
        }
        if (flipOpen) {
          if (e.key === 'ArrowRight') { e.preventDefault(); stepHaruFlip(1); }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); stepHaruFlip(-1); }
        }
      });
      renderCart();
      syncWishlistUI();
      syncCartButtonsUI();
    </script>`;
  }

  async function renderLayout(options: {
    title: string;
    body: string;
    activePath?: string;
    chrome?: boolean;
  }): Promise<string> {
    const css = await getCompiledCss();
    const tokens = (THEME_PRESETS[previewPreset] || THEME_PRESETS['haru-default']).tokens;
    const isAdmin = options.chrome === false;

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(options.title)}</title>
  <link rel="icon" type="image/png" href="${base}/assets/brand/haru-favicon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Allura&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />
  ${themeStyleTag(tokens)}
  <style>${css}</style>
</head>
<body class="min-h-screen flex flex-col bg-cream text-ink antialiased selection:bg-blush selection:text-ink">
  ${renderPreviewRibbon(isAdmin)}
  ${options.chrome !== false ? renderHeader(options.activePath || '/') : ''}
  <main class="flex-1">${options.body}</main>
  ${options.chrome !== false ? renderFooter() : ''}
  ${renderModals()}
</body>
</html>`;
  }

  // Static files from haru-laravel-app/public
  router.use('/assets', express.static(path.join(laravelPublic, 'assets')));
  router.use('/fonts', express.static(path.join(laravelPublic, 'fonts')));

  // Switch active preview theme (in-memory only)
  router.get('/set-theme', (req: Request, res: Response) => {
    const id = String(req.query.preset || 'haru-default');
    if (THEME_PRESETS[id]) previewPreset = id;
    res.redirect(`${base}/admin?tab=branding`);
  });

  // HOME
  router.get(['/', '/index.html'], async (_req: Request, res: Response) => {
    const paidPublished = allProducts.filter((p) => !p.isFree && p.publishStatus === 'published');
    const showcaseProducts = paidPublished.slice(0, 5);
    const newArrivals = allProducts.filter((p) => p.isNew).slice(0, 4);
    const featured = allProducts.find((p) => p.slug === '2027-pastel-friends-calendar') || allProducts[0];
    const favourites = allProducts.filter((p) => p.isBestSeller).slice(0, 3);
    const catCounts: Record<string, number> = {};
    allProducts.forEach((p) => { catCounts[p.category] = (catCounts[p.category] || 0) + 1; });

    const heroPreviewProd = showcaseProducts[0] || featured;
    const heroPreviewPages = (heroPreviewProd?.previewPages?.length
      ? heroPreviewProd.previewPages
      : heroPreviewProd ? [{ label: 'Cover', imageUrl: heroPreviewProd.imageUrl, caption: heroPreviewProd.subtitle }] : []
    ).map((pg) => ({ label: pg.label || heroPreviewProd.title, imageUrl: imgUrl(pg.imageUrl || heroPreviewProd.imageUrl), caption: pg.caption || '' }));

    const trustItems = [
      { key: 'instant', sticker: 'panda', tone: 'soft-1', title: 'Instant download', subtitle: 'PDF links open right after payment', detail: 'As soon as your order clears, private PDF download links appear in your account orders so you can print on A4/US Letter or import into your tablet.', actionLabel: 'Open My Orders', href: `${base}/account` },
      { key: 'secure', sticker: 'cat', tone: 'soft-2', title: 'Secure payment', subtitle: 'Server-verified INR checkout', detail: 'Every order total is verified on the server in INR before payment completes, with clean downloadable invoices kept safely with your purchase.', actionLabel: 'Browse Editions', href: `${base}/shop` },
      { key: 'preview', sticker: 'fox', tone: 'soft-3', title: 'Preview before buying', subtitle: 'Inspect watermarked pages first', detail: 'Tap any cover across the shop to flip through real sample spreads inside our 3D book-flip reader before adding an edition to your bag.', actionLabel: 'Try Live Preview', href: '' },
    ];

    const howSteps = [
      { step: '01', title: 'Browse', desc: 'Explore planners, calendars & kids’ books.', noteTone: 'soft-1', tapeTone: 'soft-2', tapePattern: 'dotted' as const, tiltClass: '-rotate-[1.6deg]', companion: 'panda', exampleTag: 'Studio shelf pick', exampleBody: 'Filter by calendars, planners, ebooks, or kids’ learning sheets to find calm digital stationery made to match your week.' },
      { step: '02', title: 'Choose', desc: 'Flip real preview pages before buying.', noteTone: 'soft-3', tapeTone: 'soft-3', tapePattern: 'striped' as const, tiltClass: 'rotate-[1.3deg]', companion: 'cat', exampleTag: 'Inside the pages', exampleBody: 'Tap any cover to open the 3D book-flip reader and inspect watermarked sample spreads before deciding.' },
      { step: '03', title: 'Pay', desc: 'Check out safely in INR with zero fuss.', noteTone: 'soft-2', tapeTone: 'soft-1', tapePattern: 'dotted' as const, tiltClass: '-rotate-[1.3deg]', companion: 'fox', exampleTag: 'Simple INR checkout', exampleBody: 'Prices are verified server-side in INR, with clean receipts and instant confirmation tied to your order.' },
      { step: '04', title: 'Download', desc: 'Save your PDF to print or use on tablet.', noteTone: 'soft-4', tapeTone: 'soft-1', tapePattern: 'striped' as const, tiltClass: 'rotate-[1.2deg]', companion: 'dog', exampleTag: 'Ready to print & enjoy', exampleBody: 'Open your private PDF link immediately after checkout — print on standard A4/US Letter paper or annotate on tablet.' },
    ];

    const howExamples = howSteps.map((s, idx) => {
      const ex = (paidPublished.length ? paidPublished[idx % paidPublished.length] : allProducts[0]);
      const pages = (ex.previewPages?.length ? ex.previewPages : [{ label: 'Cover', imageUrl: ex.imageUrl, caption: ex.subtitle }]).map((pg) => ({
        label: pg.label || ex.title,
        imageUrl: imgUrl(pg.imageUrl || ex.imageUrl),
        caption: pg.caption || '',
      }));
      return {
        title: ex.title,
        url: idx === 0 ? `${base}/shop` : `${base}/products/${ex.slug}`,
        imageUrl: imgUrl(ex.imageUrl),
        price: inr(effectivePrice(ex)),
        pagesLabel: ex.pages > 0 ? `${ex.pages} pages` : `${pages.length} preview pages`,
        format: ex.format || '',
        fileSize: ex.fileSize || '',
        pages,
      };
    });

    const body = `
      <section class="max-w-[1440px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-5 overflow-x-clip">
        <!-- BANNER STAGE (~450px desktop height, exact HomeHeroBanner.tsx parity) -->
        <div class="relative rounded-[28px] border border-border-token overflow-hidden shadow-[var(--shadow-soft)] lg:min-h-[450px] flex items-center" style="background: linear-gradient(128deg, var(--theme-soft-1) 0%, var(--theme-background) 48%, var(--theme-soft-2) 100%);">
          <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <svg class="absolute top-7 left-[31%] w-5 h-5 text-accent/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>
            <svg class="absolute bottom-10 left-[8%] w-4 h-4 text-primary/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>
            <svg class="hidden lg:block absolute top-14 right-[18%] w-5 h-5 text-primary/45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>
            <span class="absolute -top-24 -left-24 w-72 h-72 rounded-full blur-3xl opacity-55" style="background:var(--theme-soft-3)"></span>
            <span class="absolute -bottom-24 right-8 w-80 h-80 rounded-full blur-3xl opacity-50" style="background:var(--theme-soft-1)"></span>
          </div>

          <div class="relative z-10 w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 lg:py-10 flex flex-col lg:flex-row items-center gap-8 lg:gap-6">
            <div class="w-full lg:w-[30%] shrink-0 space-y-4 text-center lg:text-left">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface/90 border border-border-token text-[11px] font-semibold text-primary shadow-sm">
                <span>Digital Stationery</span>
              </span>
              <h1 class="font-display text-[clamp(2rem,3.1vw,2.85rem)] leading-[1.08] font-semibold text-text tracking-tight">
                <span class="block">Little paper</span>
                <span class="block text-primary" style="text-shadow:0 0 22px var(--theme-accent)">joys for calmer,</span>
                <span class="block">lovelier days.</span>
              </h1>
              <p class="text-sm text-muted leading-relaxed line-clamp-2 max-w-sm mx-auto lg:mx-0">Original 2027 calendars, bilingual kids’ learning books, gentle daily planners, and pastel printables crafted for Indian homes and tablets.</p>
              <div class="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-1">
                <a href="${base}/shop" class="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-text text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-sm">Shop 2027 Collection</a>
                <a href="${base}/kids-learning" class="inline-flex items-center gap-1.5 text-sm font-medium text-text hover:text-primary transition-colors">Explore Kids Learning →</a>
              </div>
            </div>

            <div class="relative w-full lg:w-[70%] min-w-0 pt-6 pb-4">
              <div class="hidden sm:block pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-1 w-[94%] h-[58px] rounded-[999px] opacity-85" style="background:radial-gradient(ellipse at center, var(--theme-surface) 0%, var(--theme-soft-1) 68%, transparent 100%); box-shadow:0 16px 32px -18px rgba(61,48,40,0.25);" aria-hidden="true"></div>
              <div class="relative z-10 flex items-end lg:justify-center gap-3 sm:gap-4 overflow-x-auto lg:overflow-visible snap-x snap-mandatory px-1 pb-2 [scrollbar-width:none]">
                ${showcaseProducts
                  .map((hp, idx) => {
                    const bg = softBgForIndex(idx);
                    return `<a href="${base}/products/${esc(hp.slug)}" class="group snap-center shrink-0 flex flex-col items-center gap-2 rounded-2xl transition-transform duration-200 hover:-translate-y-1.5">
                      <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-text border border-surface shadow-sm max-w-[148px]" style="background-color:${bg}">
                        <svg class="w-2.5 h-2.5 text-primary fill-primary shrink-0" viewBox="0 0 24 24"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
                        <span class="truncate">${esc(hp.title)}</span>
                      </span>
                      <div class="h-[190px] sm:h-[225px] lg:h-[248px] border-[3px] border-surface rounded-[16px] shadow-[var(--shadow-polaroid)] group-hover:shadow-[var(--shadow-hover)] p-1.5 flex items-center justify-center overflow-hidden" style="background-color:${bg}">
                        <img src="${esc(imgUrl(hp.imageUrl))}" alt="${esc(hp.title)}" draggable="false" class="h-full w-auto max-w-[156px] sm:max-w-[172px] object-contain rounded-[10px] select-none" />
                      </div>
                    </a>`;
                  })
                  .join('')}
              </div>
            </div>
          </div>
        </div>

        <!-- 3-COLUMN TRUST STRIP (peeking puppy + gliding fluttering butterfly + pop stickers + memo drawer) -->
        <div class="max-w-[1360px] mx-auto pt-4 sm:pt-5">
          <div class="relative">
            <button type="button" onclick="selectTrustIdx(0)" aria-label="Say hi to our puppy sticker" class="hidden sm:block absolute -top-7 left-5 z-20 cursor-pointer rounded-full transition-transform duration-200 hover:-translate-y-1 hover:-rotate-6">
              <div id="haru-trust-dog">${renderSticker(stickers, 'dog', 46)}</div>
            </button>
            <div class="hidden sm:flex pointer-events-none absolute -top-6 inset-x-0 z-20" aria-hidden="true">
              <div id="haru-trust-bfly-track" class="w-1/3 flex justify-end pr-6 transition-transform duration-300 ease-out" style="transform:translateX(200%)">
                <div id="haru-trust-bfly">${renderSticker(stickers, 'butterfly', 42)}</div>
              </div>
            </div>
            <div class="sm:hidden pointer-events-none absolute -top-5 right-3 z-20" aria-hidden="true">
              ${renderSticker(stickers, 'butterfly', 38)}
            </div>

            <div class="relative z-10 rounded-[22px] bg-surface border border-border-token shadow-[var(--shadow-soft)] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border-token overflow-hidden">
              ${trustItems
                .map(
                  (t, idx) => `<button type="button" data-trust-btn="${idx}" onclick="selectTrustIdx(${idx})" onmouseenter="hoverTrustIdx(${idx})" onmouseleave="hoverTrustIdx(null)" class="group relative px-4 sm:px-5 py-4 text-left flex items-center gap-3.5 cursor-pointer transition-colors duration-200 hover:bg-background/60">
                    <span class="w-10 h-10 sm:w-11 sm:h-11 rounded-full inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3 ${idx === 0 ? 'text-primary' : 'text-text'}" style="background-color:var(--theme-${t.tone})">
                      ${
                        idx === 0
                          ? '<svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>'
                          : idx === 1
                            ? '<svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>'
                            : '<svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>'
                      }
                    </span>
                    <div class="min-w-0 flex-1 pr-1">
                      <p class="text-sm font-semibold text-text leading-tight truncate">${esc(t.title)}</p>
                      <p class="text-xs text-muted mt-0.5 leading-snug">${esc(t.subtitle)}</p>
                    </div>
                    <div class="shrink-0 flex items-center gap-1">
                      <span data-trust-stk="${idx}" class="inline-flex transition-transform duration-200 group-hover:-translate-y-0.5">${renderSticker(stickers, t.sticker, 40)}</span>
                      <svg data-trust-chev="${idx}" class="w-3.5 h-3.5 text-muted/70 transition-transform duration-200 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>
                    </div>
                  </button>`
                )
                .join('')}
            </div>

            <div id="haru-trust-drawer" class="hidden relative mt-3 max-w-3xl mx-auto animate-fade-soft">
              <span id="haru-trust-tape" aria-hidden="true" class="pointer-events-none block h-4 w-16 rounded-[2px] opacity-90 shadow-[0_1px_2px_rgba(61,48,40,0.09)] absolute -top-2 left-8 -rotate-[2deg] z-20" style="background-color:var(--theme-soft-1);background-image:radial-gradient(rgba(255,255,255,0.72) 1.5px,transparent 1.6px);background-size:7px 7px;"></span>
              <div class="rounded-[18px] bg-surface border border-dashed border-border-token px-5 py-4 shadow-[var(--shadow-soft)] flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-5">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                  <span id="haru-trust-drawer-stk" class="shrink-0"></span>
                  <p id="haru-trust-drawer-text" class="text-xs sm:text-[13px] text-text/85 leading-relaxed"></p>
                </div>
                <div id="haru-trust-drawer-action" class="flex items-center justify-end gap-2 shrink-0"></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="py-12 sm:py-16 bg-soft-1/35 border-y border-line/70 paper-dots">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div class="text-center space-y-1.5">
            <p class="font-script text-3xl text-rose">find your paper corner</p>
            <h2 class="font-display text-3xl sm:text-4xl font-semibold text-ink">Shop by Category</h2>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            ${categories
              .map((cat, idx) => {
                const count = catCounts[cat.slug] || 0;
                const prod = allProducts.find((p) => p.category === cat.slug);
                const img = prod?.imageUrl || '';
                const href = cat.slug === 'kids-learning' ? `${base}/kids-learning` : `${base}/shop?category=${esc(cat.slug)}`;
                return `<a href="${href}" class="group relative rounded-[22px] bg-surface border border-border-token shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] hover:-translate-y-1 transition-all p-3 flex flex-col items-center text-center">
                  <div class="w-full aspect-square rounded-[16px] overflow-hidden flex items-center justify-center p-2 mb-3" style="background-color:${softBgForIndex(idx)}">
                    ${img ? `<img src="${esc(imgUrl(img))}" alt="${esc(cat.name)}" class="w-full h-full object-contain rounded-lg group-hover:scale-105 transition-transform drop-shadow-sm" />` : ''}
                  </div>
                  <h3 class="text-sm font-semibold text-ink group-hover:text-terracotta">${esc(cat.name)}</h3>
                  <p class="text-[11px] text-muted mt-0.5 tabular-nums">${count} ${count === 1 ? 'Product' : 'Products'}</p>
                </a>`;
              })
              .join('')}
          </div>
        </div>
      </section>

      <section class="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-8">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p class="font-script text-3xl text-rose leading-none">just pinned to the board</p>
            <h2 class="font-display text-3xl sm:text-4xl font-semibold text-ink">New Arrivals</h2>
          </div>
          <a href="${base}/shop?sort=new" class="text-sm font-medium text-terracotta hover:underline">View all new &rarr;</a>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          ${newArrivals
            .map((item, idx) => {
              const tilt = idx % 2 === 0 ? '-rotate-1' : 'rotate-1';
              const tones: Array<'soft-1' | 'soft-2' | 'soft-3' | 'soft-4'> = ['soft-3', 'soft-1', 'soft-2', 'soft-4'];
              return `<div class="relative pt-3 ${tilt} hover:rotate-0 transition-transform duration-200">
                ${renderWashiTape(idx % 2 === 0 ? 'striped' : 'dotted', tones[idx % 4], 'w-16 absolute top-1 left-1/2 -translate-x-1/2 z-20')}
                ${renderProductCard(item, idx)}
                <button type="button" data-open-flip="${esc(item.id)}" data-flip-title="${esc(item.title)}" class="mt-2 w-full py-1.5 rounded-full bg-cream border border-dashed border-terracotta/40 text-[11px] font-medium text-terracotta hover:bg-soft-1/50 cursor-pointer">Peek inside</button>
              </div>`;
            })
            .join('')}
        </div>
      </section>

      ${
        featured
          ? `<section class="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
              <div class="rounded-[28px] bg-soft-1/60 border border-border-token shadow-[var(--shadow-soft)] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div class="lg:col-span-5">
                  <div class="aspect-[4/5] rounded-2xl bg-surface border border-line p-4 flex items-center justify-center shadow-sm">
                    <img src="${esc(imgUrl(featured.imageUrl))}" alt="${esc(featured.title)}" class="w-full h-full object-contain rounded-xl drop-shadow-md" />
                  </div>
                </div>
                <div class="lg:col-span-7 space-y-4">
                  <p class="text-xs font-semibold uppercase tracking-wider text-terracotta">Featured release · Haru (하루) · A4 + US Letter</p>
                  <h2 class="font-display text-3xl sm:text-4xl font-semibold text-ink">${esc(featured.title)}</h2>
                  <p class="text-sm sm:text-base text-muted leading-relaxed">${esc(featured.description)}</p>
                  <div class="flex flex-wrap items-center gap-3 pt-2">
                    <span class="text-2xl font-semibold text-ink tabular-nums">${inr(effectivePrice(featured))}</span>
                    ${featured.compareAtPrice ? `<span class="text-sm text-muted line-through tabular-nums">${inr(featured.compareAtPrice)}</span>` : ''}
                  </div>
                  <div class="flex flex-wrap gap-3 pt-2">
                    <button type="button" data-add-cart="${esc(featured.id)}" class="px-6 py-3 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark cursor-pointer">Add to bag</button>
                    <button type="button" data-open-flip="${esc(featured.id)}" data-flip-title="${esc(featured.title)}" class="px-5 py-3 rounded-full bg-surface border border-line text-sm font-medium text-ink hover:border-terracotta cursor-pointer">Flip preview pages</button>
                  </div>
                </div>
              </div>
            </section>`
          : ''
      }

      <section id="haru-how-section" aria-labelledby="how-it-works-heading" class="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 space-y-8 sm:space-y-10 overflow-x-clip">
        <div class="flex justify-center pt-3">
          <div class="relative bg-surface border border-dashed border-border-token rounded-[22px] px-7 sm:px-12 py-6 sm:py-7 text-center shadow-[var(--shadow-soft)] -rotate-[1deg] max-w-[440px] w-full sm:w-auto">
            ${renderWashiTape('striped', 'soft-3', 'w-20 sm:w-24 absolute -top-2.5 left-1/2 -translate-x-1/2 rotate-[1deg]')}
            <p class="font-script text-[26px] sm:text-[32px] text-primary leading-none mb-1">easy as 1, 2, 3, 4</p>
            <h2 id="how-it-works-heading" class="font-display text-3xl sm:text-[42px] font-semibold text-text leading-[1.08] tracking-tight">How It Works</h2>
            <p class="text-xs sm:text-[13px] text-muted mt-2 leading-snug">Tap any sticky note to see a real studio example</p>
          </div>
        </div>

        <div class="relative space-y-0">
          <div class="hidden lg:block relative h-14 -mb-3 select-none" aria-hidden="true">
            <svg viewBox="0 0 1000 64" preserveAspectRatio="none" class="w-full h-full overflow-visible">
              <path d="M 40 34 C 190 4, 320 56, 480 34 C 650 10, 810 12, 960 36" fill="none" stroke="var(--theme-border)" stroke-width="2.5" stroke-dasharray="10 9" stroke-linecap="round" />
            </svg>
            <div id="haru-bear-desk" class="absolute top-0 -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-[left,top] duration-300 ease-out" style="left:83%;top:22px;">
              ${renderSticker(stickers, 'bear', 50)}
            </div>
          </div>

          <div class="relative pl-12 sm:pl-14 lg:pl-0">
            <div class="lg:hidden absolute left-[18px] sm:left-[22px] top-6 bottom-6 w-0.5 border-l-2 border-dashed border-border-token pointer-events-none" aria-hidden="true">
              <div id="haru-bear-mob" class="absolute -left-[22px] sm:-left-[23px] transition-transform duration-300 ease-out" style="top:100%;transform:translateY(-50%);">
                ${renderSticker(stickers, 'bear', 44)}
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-5 pt-2 sm:pt-3">
              ${howSteps
                .map(
                  (item, idx) => `<button type="button" data-how-card="${idx}" onclick="selectHowStep(${idx})" class="group relative text-left rounded-[22px] p-5 sm:p-6 min-h-[168px] flex flex-col justify-between cursor-pointer transition-[transform,box-shadow,border-color] duration-200 ${idx === 3 ? 'rotate-0 border-[1.5px] border-primary ring-2 ring-primary/15 shadow-[var(--shadow-hover)] lg:-translate-y-1 z-10' : `${item.tiltClass} border border-border-token/80 shadow-[var(--shadow-soft)] hover:rotate-0 hover:-translate-y-1 hover:shadow-[var(--shadow-hover)]`}" style="background-color:var(--theme-${item.noteTone});">
                    ${renderWashiTape(item.tapePattern, item.tapeTone as 'soft-1' | 'soft-2' | 'soft-3' | 'soft-4', `w-16 sm:w-[74px] absolute -top-2 right-5 sm:right-6 ${idx % 2 === 0 ? 'rotate-[2deg]' : '-rotate-[2deg]'}`)}
                    <span data-how-dot="${idx}" class="lg:hidden absolute -left-[37px] sm:-left-[41px] top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-surface transition-colors ${idx === 3 ? 'bg-primary scale-110' : 'bg-border-token'}" aria-hidden="true"></span>
                    <div class="flex items-center justify-between gap-2 w-full">
                      <span class="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface text-primary inline-flex items-center justify-center shadow-xs transition-transform duration-200 group-hover:scale-105">
                        ${
                          idx === 0
                            ? '<svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>'
                            : idx === 1
                              ? '<svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"/></svg>'
                              : idx === 2
                                ? '<svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>'
                                : '<svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>'
                        }
                      </span>
                      <span class="font-display text-xl sm:text-[22px] font-semibold text-primary/70 tabular-nums">${item.step}</span>
                    </div>
                    <div class="mt-5 space-y-1.5">
                      <h3 class="font-display text-[21px] sm:text-[23px] font-semibold text-text leading-tight">${esc(item.title)}</h3>
                      <p class="text-[13px] text-text/80 leading-relaxed">${esc(item.desc)}</p>
                    </div>
                  </button>`
                )
                .join('')}
            </div>
          </div>
        </div>

        <!-- Studio Example Card -->
        <div id="haru-how-example" class="relative max-w-[920px] mx-auto bg-surface border border-dashed border-border-token rounded-[24px] p-5 sm:p-7 shadow-[var(--shadow-soft)]">
          <div id="haru-how-companion" class="hidden sm:block absolute -top-6 -right-4 z-10 pointer-events-none" aria-hidden="true">${renderSticker(stickers, 'dog', 56)}</div>
          <div id="haru-how-example-body" class="flex flex-col sm:flex-row items-center gap-5 sm:gap-7"></div>
          <div class="mt-5 pt-4 border-t border-dashed border-border-token/80 flex items-center justify-between gap-3">
            <button type="button" onclick="selectHowStep((window.__HOW_IDX__ + 3) % 4)" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer min-h-[36px]">‹ <span class="hidden sm:inline">Prev</span></button>
            <div class="flex items-center gap-2" id="haru-how-pager"></div>
            <button type="button" onclick="selectHowStep((window.__HOW_IDX__ + 1) % 4)" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer min-h-[36px]"><span class="hidden sm:inline">Next</span> ›</button>
          </div>
        </div>
      </section>

      <section class="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div class="text-center space-y-1">
          <p class="font-script text-3xl text-rose">most loved by Haru homes</p>
          <h2 class="font-display text-3xl sm:text-4xl font-semibold text-ink">Favourites</h2>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          ${favourites.map((f, i) => renderProductCard(f, i)).join('')}
        </div>
      </section>

      <section class="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div class="flex items-end justify-between gap-3">
          <div>
            <p class="font-script text-3xl text-rose leading-none">notes from our desk</p>
            <h2 class="font-display text-3xl font-semibold text-ink">From the Blog</h2>
          </div>
          <a href="${base}/journal" class="text-sm font-medium text-terracotta hover:underline">Read all &rarr;</a>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          ${journalPosts
            .slice(0, 3)
            .map(
              (post) => `<a href="${base}/journal" class="group relative rounded-[22px] bg-surface border border-border-token shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] transition-all overflow-hidden flex flex-col">
                ${renderWashiTape('striped', 'soft-3', 'w-16 mx-auto mt-2 -rotate-1')}
                <div class="p-5 flex-1 flex flex-col gap-2">
                  <span class="text-[11px] font-medium text-rose">${esc(post.category)} · ${esc(post.readTime)}</span>
                  <h3 class="font-display text-xl font-semibold text-ink group-hover:text-terracotta leading-snug">${esc(post.title)}</h3>
                  <p class="text-xs text-muted leading-relaxed line-clamp-3">${esc(post.excerpt)}</p>
                </div>
              </a>`
            )
            .join('')}
        </div>
      </section>

      <script>
        window.__TRUST__ = ${safeJsonForScript(trustItems)};
        window.__HERO_PREVIEW__ = ${safeJsonForScript({ title: heroPreviewProd?.title || '', pages: heroPreviewPages })};
        window.__HOW_STEPS__ = ${safeJsonForScript(howSteps)};
        window.__HOW_EXAMPLES__ = ${safeJsonForScript(howExamples)};
        window.__TRUST_ACTIVE__ = null;
        window.__HOW_IDX__ = 3;
        window.__HOW_PICKED__ = false;

        function flutterTrustButterfly() {
          const el = document.getElementById('haru-trust-bfly');
          if (!el) return;
          el.classList.remove('butterfly-flutter-active');
          void el.offsetWidth;
          el.classList.add('butterfly-flutter-active');
          setTimeout(() => el.classList.remove('butterfly-flutter-active'), 520);
        }
        function hoverTrustIdx(idx) {
          const target = idx !== null ? idx : (window.__TRUST_ACTIVE__ !== null ? window.__TRUST_ACTIVE__ : 2);
          const track = document.getElementById('haru-trust-bfly-track');
          if (track) track.style.transform = 'translateX(' + (target * 100) + '%)';
          if (idx !== null) {
            flutterTrustButterfly();
            const stk = document.querySelector('[data-trust-stk="' + idx + '"]');
            if (stk) { stk.classList.remove('animate-sticker-pop'); void stk.offsetWidth; stk.classList.add('animate-sticker-pop'); }
          }
        }
        function selectTrustIdx(idx) {
          window.__TRUST_ACTIVE__ = window.__TRUST_ACTIVE__ === idx ? null : idx;
          const track = document.getElementById('haru-trust-bfly-track');
          if (track) track.style.transform = 'translateX(' + ((window.__TRUST_ACTIVE__ ?? 2) * 100) + '%)';
          flutterTrustButterfly();
          document.querySelectorAll('[data-trust-btn]').forEach((b) => {
            const on = Number(b.getAttribute('data-trust-btn')) === window.__TRUST_ACTIVE__;
            b.classList.toggle('bg-background/90', on);
          });
          document.querySelectorAll('[data-trust-chev]').forEach((c) => {
            const on = Number(c.getAttribute('data-trust-chev')) === window.__TRUST_ACTIVE__;
            c.classList.toggle('rotate-180', on);
            c.classList.toggle('text-primary', on);
          });
          const drawer = document.getElementById('haru-trust-drawer');
          if (window.__TRUST_ACTIVE__ === null) { drawer.classList.add('hidden'); return; }
          const item = window.__TRUST__[window.__TRUST_ACTIVE__];
          document.getElementById('haru-trust-tape').style.backgroundColor = 'var(--theme-' + item.tone + ')';
          document.getElementById('haru-trust-drawer-stk').innerHTML = haruStickerSvg(item.sticker, 42);
          document.getElementById('haru-trust-drawer-text').textContent = item.detail;
          document.getElementById('haru-trust-drawer-action').innerHTML = item.key === 'preview'
            ? '<button type="button" onclick="openHaruFlip(window.__HERO_PREVIEW__.title, window.__HERO_PREVIEW__.pages)" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-text text-xs font-medium hover:bg-terracotta-dark cursor-pointer whitespace-nowrap">' + haruEsc(item.actionLabel) + '</button>'
            : '<a href="' + item.href + '" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-text text-xs font-medium hover:bg-terracotta-dark whitespace-nowrap">' + haruEsc(item.actionLabel) + ' →</a>';
          drawer.classList.remove('hidden');
          drawer.classList.remove('animate-fade-soft');
          void drawer.offsetWidth;
          drawer.classList.add('animate-fade-soft');
        }

        function sampleWave(t) {
          const c = Math.max(0, Math.min(1, t));
          return { x: 6 + c * 88, y: 28 - Math.sin(c * Math.PI * 2.55) * 14 + 4 };
        }
        function moveBearWave(t, pop) {
          const pos = sampleWave(t);
          const desk = document.getElementById('haru-bear-desk');
          if (desk) {
            desk.style.left = pos.x + '%'; desk.style.top = pos.y + 'px';
            if (pop) { desk.classList.remove('animate-sticker-pop'); void desk.offsetWidth; desk.classList.add('animate-sticker-pop'); }
          }
          const mob = document.getElementById('haru-bear-mob');
          if (mob) mob.style.top = ((window.__HOW_IDX__ / 3) * 100) + '%';
        }
        function selectHowStep(idx) {
          window.__HOW_IDX__ = (idx + 4) % 4;
          window.__HOW_PICKED__ = true;
          const s = window.__HOW_STEPS__[window.__HOW_IDX__];
          const ex = window.__HOW_EXAMPLES__[window.__HOW_IDX__];
          document.querySelectorAll('[data-how-card]').forEach((el) => {
            const ci = Number(el.getAttribute('data-how-card'));
            const on = ci === window.__HOW_IDX__;
            const st = window.__HOW_STEPS__[ci];
            el.className = 'group relative text-left rounded-[22px] p-5 sm:p-6 min-h-[168px] flex flex-col justify-between cursor-pointer transition-[transform,box-shadow,border-color] duration-200 '
              + (on ? 'rotate-0 border-[1.5px] border-primary ring-2 ring-primary/15 shadow-[var(--shadow-hover)] lg:-translate-y-1 z-10' : st.tiltClass + ' border border-border-token/80 shadow-[var(--shadow-soft)] hover:rotate-0 hover:-translate-y-1 hover:shadow-[var(--shadow-hover)]');
          });
          document.querySelectorAll('[data-how-dot]').forEach((d) => {
            const on = Number(d.getAttribute('data-how-dot')) === window.__HOW_IDX__;
            d.classList.toggle('bg-primary', on); d.classList.toggle('scale-110', on); d.classList.toggle('bg-border-token', !on);
          });
          moveBearWave((window.__HOW_IDX__ + 0.5) / 4, true);
          const comp = document.getElementById('haru-how-companion');
          if (comp) { comp.innerHTML = haruStickerSvg(s.companion, 56); comp.classList.remove('animate-sticker-pop'); void comp.offsetWidth; comp.classList.add('animate-sticker-pop'); }
          const body = document.getElementById('haru-how-example-body');
          if (body && ex) {
            body.innerHTML = '<button type="button" onclick="openHaruFlip(window.__HOW_EXAMPLES__[' + window.__HOW_IDX__ + '].title, window.__HOW_EXAMPLES__[' + window.__HOW_IDX__ + '].pages)" class="group relative shrink-0 w-[132px] sm:w-[152px] h-[176px] sm:h-[200px] rounded-[16px] border border-border-token p-2 flex items-center justify-center shadow-sm cursor-pointer transition-transform duration-200 hover:-translate-y-0.5" style="background-color:var(--theme-' + s.noteTone + ')"><img src="' + haruEsc(ex.imageUrl) + '" alt="' + haruEsc(ex.title) + '" class="w-full h-full object-contain rounded-[10px] select-none transition-transform duration-200 group-hover:scale-[1.03]" /></button>'
              + '<div class="flex-1 min-w-0 text-center sm:text-left space-y-2.5">'
              + '<div class="flex items-center justify-center sm:justify-start gap-2 text-xs text-muted"><span class="font-semibold text-primary">Step ' + s.step + ' · ' + haruEsc(s.title) + '</span><span>·</span><span>' + haruEsc(s.exampleTag) + '</span></div>'
              + '<h3 class="font-display text-xl sm:text-2xl font-semibold text-text leading-snug">' + haruEsc(ex.title) + '</h3>'
              + '<p class="text-sm text-muted leading-relaxed max-w-xl">' + haruEsc(s.exampleBody) + '</p>'
              + '<div class="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-xs font-medium text-text/80 tabular-nums pt-0.5"><span class="font-semibold text-text">' + haruEsc(ex.price) + '</span><span class="text-muted">·</span><span>' + haruEsc(ex.pagesLabel) + '</span>' + (ex.format ? '<span class="text-muted">·</span><span>' + haruEsc(ex.format) + '</span>' : '') + (ex.fileSize ? '<span class="text-muted">·</span><span>' + haruEsc(ex.fileSize) + '</span>' : '') + '</div>'
              + '<div class="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-2">'
              + '<button type="button" onclick="openHaruFlip(window.__HOW_EXAMPLES__[' + window.__HOW_IDX__ + '].title, window.__HOW_EXAMPLES__[' + window.__HOW_IDX__ + '].pages)" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-text text-xs sm:text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-xs cursor-pointer whitespace-nowrap">Flip preview pages</button>'
              + '<a href="' + ex.url + '" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-background border border-border-token text-xs sm:text-sm font-medium text-text hover:border-primary hover:text-primary transition-colors whitespace-nowrap">' + (window.__HOW_IDX__ === 0 ? 'Browse shop' : 'View edition') + ' →</a></div></div>';
            body.classList.remove('animate-note-bounce'); void body.offsetWidth; body.classList.add('animate-note-bounce');
          }
          const pager = document.getElementById('haru-how-pager');
          if (pager) {
            pager.innerHTML = window.__HOW_STEPS__.map((st, i) => '<button type="button" onclick="selectHowStep(' + i + ')" aria-label="Step ' + st.step + '" class="h-2.5 rounded-full transition-all duration-200 cursor-pointer ' + (i === window.__HOW_IDX__ ? 'w-7 bg-primary' : 'w-2.5 bg-border-token hover:bg-primary/50') + '"></button>').join('') + '<span class="sm:hidden ml-1.5 inline-flex items-center">' + haruStickerSvg(s.companion, 28) + '</span>';
          }
        }
        // Gentle scroll-linked wave glide before user picks a sticky note
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          window.addEventListener('scroll', () => {
            if (window.__HOW_PICKED__) return;
            const el = document.getElementById('haru-how-section');
            if (!el) return;
            const r = el.getBoundingClientRect();
            const vh = window.innerHeight || 800;
            const raw = (vh * 0.85 - r.top) / (vh * 0.9 + r.height * 0.45);
            moveBearWave(Math.max(0.08, Math.min(0.92, raw)), false);
          }, { passive: true });
        }
        selectHowStep(3);
      </script>`;

    res.send(await renderLayout({ title: 'Haru eStore — Laravel Blade Preview', body, activePath: '/' }));
  });

  // Exact Lucide SVG icon helper (matching lucide-react 1:1)
  const lucide = (d: string, cls = 'w-4 h-4') =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

  const ICONS = {
    search: lucide('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
    heart: lucide('<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>'),
    bookmark: lucide('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>', 'w-3.5 h-3.5'),
    clock: lucide('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', 'w-3 h-3'),
    bookOpen: lucide('<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>'),
    arrowRight: lucide('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'),
    arrowLeft: lucide('<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>'),
    download: lucide('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>'),
    shieldCheck: lucide('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>'),
    checkCircle: lucide('<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>', 'w-12 h-12'),
    chevronDown: lucide('<path d="m6 9 6 6 6-6"/>', 'w-5 h-5'),
    fileText: lucide('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>'),
    printer: lucide('<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>', 'w-3.5 h-3.5'),
    lock: lucide('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
    user: lucide('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', 'w-3.5 h-3.5'),
    star: lucide('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>', 'w-3.5 h-3.5'),
    keyRound: lucide('<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>', 'w-3.5 h-3.5'),
    msgSquare: lucide('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', 'w-3.5 h-3.5'),
    logOut: lucide('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>', 'w-4 h-4'),
    trash: lucide('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>'),
    smartphone: lucide('<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>'),
    creditCard: lucide('<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>'),
    landmark: lucide('<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>'),
    wallet: lucide('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'),
    menu: lucide('<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>'),
    x: lucide('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    pin: lucide('<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>'),
    store: lucide('<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>'),
    dashboard: lucide('<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>', 'w-[18px] h-[18px] shrink-0'),
    package: lucide('<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>', 'w-[18px] h-[18px] shrink-0'),
    ticket: lucide('<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>', 'w-[18px] h-[18px] shrink-0'),
    cart: lucide('<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>', 'w-[18px] h-[18px] shrink-0'),
    reviews: lucide('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v2"/><path d="M12 13h.01"/>', 'w-[18px] h-[18px] shrink-0'),
    users: lucide('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', 'w-[18px] h-[18px] shrink-0'),
    headphones: lucide('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>', 'w-[18px] h-[18px] shrink-0'),
    mail: lucide('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>', 'w-[18px] h-[18px] shrink-0'),
    globe: lucide('<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>', 'w-[18px] h-[18px] shrink-0'),
    shield: lucide('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>', 'w-[18px] h-[18px] shrink-0'),
    settings: lucide('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>', 'w-[18px] h-[18px] shrink-0'),
    sparkles: lucide('<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>', 'w-[18px] h-[18px] shrink-0'),
    eye: lucide('<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>', 'w-3.5 h-3.5'),
    maximize: lucide('<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>', 'w-3.5 h-3.5'),
    copy: lucide('<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>', 'w-3.5 h-3.5'),
    penLine: lucide('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>', 'w-3.5 h-3.5'),
    flag: lucide('<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>', 'w-3 h-3'),
  };

  // SHOP (100% React ShopView parity)
  router.get('/shop', async (req: Request, res: Response) => {
    const activeCat = String(req.query.category || 'all');
    const q = String(req.query.q || '').trim().toLowerCase();
    const sort = String(req.query.sort || 'featured');
    const priceCap = String(req.query.price || 'all');
    let filtered = allProducts
      .filter((p) => !p.isFree)
      .filter((p) => activeCat === 'all' || p.category === activeCat)
      .filter((p) => {
        if (!q) return true;
        return (p.title + ' ' + p.subtitle + ' ' + p.format + ' ' + p.language + ' ' + (p.tags || []).join(' ')).toLowerCase().includes(q);
      })
      .filter((p) => {
        if (priceCap === 'under-250') return effectivePrice(p) <= 250;
        if (priceCap === 'under-400') return effectivePrice(p) <= 400;
        return true;
      });
    if (sort === 'price-asc') filtered = [...filtered].sort((a, b) => effectivePrice(a) - effectivePrice(b));
    if (sort === 'price-desc') filtered = [...filtered].sort((a, b) => effectivePrice(b) - effectivePrice(a));
    if (sort === 'new') filtered = [...filtered].sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)));
    if (sort === 'featured') filtered = [...filtered].sort((a, b) => Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller)));

    const activeCatName = activeCat === 'all' ? 'All Editions' : categories.find((c) => c.slug === activeCat)?.name || 'Shop';

    const body = `<div class="max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 space-y-8 animate-fade-soft">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
        <div class="space-y-1.5">
          <p class="text-xs text-terracotta font-medium">Digital stationery shop</p>
          <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink">${esc(activeCatName)}</h1>
          <p class="text-sm text-muted">Instant signed downloads after payment · ${filtered.length} ${filtered.length === 1 ? 'edition' : 'editions'} shown</p>
        </div>
        <form method="GET" action="${base}/shop" class="relative w-full md:w-72">
          <input type="hidden" name="category" value="${esc(activeCat)}" />
          <input type="hidden" name="sort" value="${esc(sort)}" />
          <input type="hidden" name="price" value="${esc(priceCap)}" />
          <span class="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">${ICONS.search}</span>
          <input type="search" name="q" value="${esc(req.query.q || '')}" placeholder="Search Hangul, bunny, planner…" class="w-full rounded-full bg-card border border-line pl-10 pr-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta" />
        </form>
      </div>
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFE7E0] rounded-full w-fit">
          ${[{ slug: 'all', name: 'All' }, ...categories]
            .map(
              (c) => `<a href="${c.slug === 'kids-learning' ? `${base}/kids-learning` : `${base}/shop?category=${esc(c.slug)}&sort=${esc(sort)}&price=${esc(priceCap)}`}" class="px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${activeCat === c.slug ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}">${esc(c.name)}</a>`
            )
            .join('')}
        </div>
        <form method="GET" action="${base}/shop" class="flex flex-wrap items-center gap-3 text-sm">
          <input type="hidden" name="category" value="${esc(activeCat)}" />
          <input type="hidden" name="q" value="${esc(req.query.q || '')}" />
          <select name="price" aria-label="Filter by price" onchange="this.form.submit()" class="rounded-full bg-card border border-line px-4 py-2 text-xs font-medium text-ink">
            <option value="all" ${priceCap === 'all' ? 'selected' : ''}>Any price</option>
            <option value="under-250" ${priceCap === 'under-250' ? 'selected' : ''}>Under ₹250</option>
            <option value="under-400" ${priceCap === 'under-400' ? 'selected' : ''}>Under ₹400</option>
          </select>
          <select name="sort" aria-label="Sort products" onchange="this.form.submit()" class="rounded-full bg-card border border-line px-4 py-2 text-xs font-medium text-ink">
            <option value="featured" ${sort === 'featured' ? 'selected' : ''}>Sort: Featured</option>
            <option value="new" ${sort === 'new' ? 'selected' : ''}>Sort: Newest</option>
            <option value="price-asc" ${sort === 'price-asc' ? 'selected' : ''}>Price: Low to high</option>
            <option value="price-desc" ${sort === 'price-desc' ? 'selected' : ''}>Price: High to low</option>
          </select>
        </form>
      </div>
      ${
        filtered.length
          ? `<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">${filtered.map((p, i) => renderProductCard(p, i)).join('')}</div>`
          : `<div class="rounded-[24px] bg-card border border-line p-12 text-center space-y-4"><div class="flex justify-center">${renderSticker(stickers, 'cat', 56)}</div><p class="font-display text-2xl text-ink">No stationery matches that search yet</p><a href="${base}/shop" class="inline-block px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium">Reset filters</a></div>`
      }
    </div>`;
    res.send(await renderLayout({ title: `${activeCatName} | Haru Laravel Preview`, body, activePath: '/shop' }));
  });

  // KIDS LEARNING (100% React KidsLearningView parity)
  router.get('/kids-learning', async (req: Request, res: Response) => {
    const age = String(req.query.age || 'all');
    const skill = String(req.query.skill || 'all');
    const lang = String(req.query.lang || 'all');
    const fmt = String(req.query.format || 'all');
    const kidsPool = allProducts.filter((p) => !p.isFree && (p.category === 'kids-learning' || (p.skills && p.skills.length > 0)));
    const langs = Array.from(new Set(kidsPool.map((p) => p.language).filter(Boolean)));
    const skillList = [
      { id: 'alphabet', label: 'Alphabet & Hangul' },
      { id: 'numbers', label: 'Numbers' },
      { id: 'writing', label: 'Writing' },
      { id: 'reading', label: 'Reading' },
      { id: 'maths', label: 'Maths' },
      { id: 'colouring', label: 'Colouring' },
      { id: 'habits', label: 'Habits' },
    ];
    const filtered = kidsPool
      .filter((p) => age === 'all' || p.ageGroup === age)
      .filter((p) => skill === 'all' || (p.skills && (p.skills as string[]).includes(skill)))
      .filter((p) => lang === 'all' || p.language === lang)
      .filter((p) => fmt === 'all' || p.format.toLowerCase().includes(fmt));

    const body = `<div class="max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 space-y-10 animate-fade-soft">
      <div class="rounded-[28px] bg-[#FBEAEF] border border-line p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div class="lg:col-span-7 space-y-3">
          <p class="font-script text-3xl text-rose leading-none">screen-free &amp; gentle</p>
          <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink">Kids Learning (for Parents &amp; Educators)</h1>
          <p class="text-sm sm:text-base text-muted leading-relaxed max-w-2xl">Every printable workbook, bilingual Hangul colouring book, and study sheet is designed for offline family learning. Parents and adults (18+) purchase and print; children enjoy zero ads, zero accounts, and zero tracking.</p>
        </div>
        <div class="lg:col-span-5 grid grid-cols-2 gap-3">
          <img src="${base}/assets/images/haru_korean_coloring_cover_1798214030602.jpg" alt="Original Korean words colouring book cover" class="w-full aspect-[4/3] object-cover rounded-2xl border border-line shadow-sm" />
          <img src="${base}/assets/images/haru_kawaii_colouring_flatlay_1798214030473.jpg" alt="Original kawaii colouring book flat-lay" class="w-full aspect-[4/3] object-cover rounded-2xl border border-line shadow-sm" />
        </div>
      </div>

      <div class="rounded-[24px] bg-card border border-line p-5 sm:p-6 space-y-4 shadow-[var(--shadow-soft)]">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-medium text-muted mr-1">Age group:</span>
          ${['all', '3-5', '6-8', '9-12', '13-17']
            .map(
              (a) => `<a href="${base}/kids-learning?age=${a}&skill=${esc(skill)}&lang=${esc(lang)}&format=${esc(fmt)}" class="px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${age === a ? 'bg-terracotta text-white border-terracotta' : 'bg-cream text-ink border-line hover:border-terracotta'}">${a === 'all' ? 'All ages' : `Ages ${a}`}</a>`
            )
            .join('')}
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-medium text-muted mr-1">Skill:</span>
          <a href="${base}/kids-learning?age=${esc(age)}&skill=all&lang=${esc(lang)}&format=${esc(fmt)}" class="px-3 py-1.5 rounded-full text-xs font-medium border ${skill === 'all' ? 'bg-olive text-white border-olive' : 'bg-cream text-muted border-line hover:text-ink'}">All skills</a>
          ${skillList
            .map(
              (sk) => `<a href="${base}/kids-learning?age=${esc(age)}&skill=${sk.id}&lang=${esc(lang)}&format=${esc(fmt)}" class="px-3 py-1.5 rounded-full text-xs font-medium border ${skill === sk.id ? 'bg-olive text-white border-olive' : 'bg-cream text-muted border-line hover:text-ink'}">${esc(sk.label)}</a>`
            )
            .join('')}
        </div>
        <form method="GET" action="${base}/kids-learning" class="flex flex-wrap items-center gap-3 pt-2 border-t border-line">
          <input type="hidden" name="age" value="${esc(age)}" />
          <input type="hidden" name="skill" value="${esc(skill)}" />
          <select name="lang" onchange="this.form.submit()" class="rounded-full bg-cream border border-line px-4 py-2 text-xs text-ink">
            <option value="all" ${lang === 'all' ? 'selected' : ''}>All languages</option>
            ${langs.map((l) => `<option value="${esc(l)}" ${lang === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}
          </select>
          <select name="format" onchange="this.form.submit()" class="rounded-full bg-cream border border-line px-4 py-2 text-xs text-ink">
            <option value="all" ${fmt === 'all' ? 'selected' : ''}>All formats</option>
            <option value="pdf" ${fmt === 'pdf' ? 'selected' : ''}>PDF</option>
            <option value="epub" ${fmt === 'epub' ? 'selected' : ''}>EPUB</option>
            <option value="zip" ${fmt === 'zip' ? 'selected' : ''}>ZIP</option>
          </select>
          <span class="text-xs text-muted ml-auto tabular-nums">Showing ${filtered.length} learning ${filtered.length === 1 ? 'pack' : 'packs'}</span>
        </form>
      </div>

      ${
        filtered.length
          ? `<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">${filtered.map((p, i) => renderProductCard(p, i)).join('')}</div>`
          : `<div class="rounded-[24px] bg-card border border-line p-10 text-center space-y-3"><div class="flex justify-center">${renderSticker(stickers, 'panda', 56)}</div><p class="font-display text-2xl text-ink">No packs match that combination yet</p><a href="${base}/kids-learning" class="inline-block px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium">Show all Kids Learning</a></div>`
      }
    </div>`;
    res.send(await renderLayout({ title: 'Kids Learning | Haru Laravel Preview', body, activePath: '/kids-learning' }));
  });

  // PRODUCT DETAIL (100% React ProductDetailView parity: 4-mode gallery + PortraitProductBanner + tablet mockup + interactive reviews/FAQs/related/mobile sticky bar)
  function renderPortraitProductBanner(p: Product, pPages: Array<{ label: string; imageUrl: string; caption: string }>): string {
    if (p.portraitBannerUrl) {
      return `<div class="relative w-full aspect-[4/5] rounded-[24px] overflow-hidden border border-line bg-cream shadow-[var(--shadow-soft)]"><img src="${esc(imgUrl(p.portraitBannerUrl))}" alt="${esc(p.title)} portrait showcase banner" class="w-full h-full object-contain bg-cream select-none" /></div>`;
    }
    const cleaned = p.title.replace(/\s*2027(?:[-–]28)?\s*/g, ' ').replace(/\s+/g, ' ').trim();
    const words = cleaned.split(' ').filter(Boolean);
    let line1 = cleaned.toUpperCase(), line2 = 'EDITION';
    if (words.length === 2) { line1 = words[0].toUpperCase(); line2 = words[1].toUpperCase(); }
    else if (words.length > 2) { const mid = Math.ceil(words.length / 2); line1 = words.slice(0, mid).join(' ').toUpperCase(); line2 = words.slice(mid).join(' ').toUpperCase(); }

    let yearPill = p.pages > 1 ? `${p.pages} PAGES` : 'DIGITAL';
    let rhythmPill = 'READ · CREATE · UNWIND';
    let tagline = 'Little Things for Lovely Days';
    let features: [string, string, string][] = [
      ['Original', 'Edition', 'sparkles'], ['Crisp PDF', 'Ready', 'bookOpen'], ['Calm', 'Design', 'palette'], ['Easy', 'Printing', 'layers'], ['Instant', 'Access', 'check'],
    ];
    if (p.category === 'planners') {
      yearPill = p.title.includes('2027') ? '2027' : 'PRINTABLE';
      rhythmPill = 'PLAN · ORGANIZE · ACHIEVE';
      tagline = 'Your Year, Your Plan';
      features = [['Yearly', 'Goals', 'target'], ['Monthly', 'Planning', 'calendar'], ['Habit', 'Trackers', 'check'], ['Weekly', 'Plans', 'layers'], ['Daily', 'Plans', 'clock']];
    } else if (p.category === 'calendars-2027') {
      yearPill = p.title.includes('2027-28') || p.title.includes('2027–28') ? '2027–28' : '2027';
      rhythmPill = 'DATED · VERIFIED · PRINTABLE';
      tagline = 'Calm Days All Year';
      features = [['Exact 2027', 'Dates', 'calendar'], ['Monday', 'Grid Start', 'layers'], ['A4 & US', 'Letter PDF', 'bookOpen'], ['Original', 'Art Style', 'palette'], ['Instant', 'Download', 'sparkles']];
    } else if (p.category === 'kids-learning') {
      yearPill = `AGES ${p.ageGroup || '3–8'}`;
      rhythmPill = 'LEARN · TRACE · PRACTICE';
      tagline = 'Gentle First Steps';
      features = [['Kid-Safe', 'Layouts', 'heart'], ['Guided', 'Practice', 'target'], ['Easy to', 'Print', 'bookOpen'], ['Calm', 'Colours', 'palette'], ['Skill', 'Builders', 'check']];
    }
    const featSvg = (name: string) => {
      const m: Record<string, string> = {
        target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
        calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
        check: '<path d="M20 6 9 17l-5-5"/>',
        layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
        clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
        bookOpen: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
        palette: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
        sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
        heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
      };
      return `<svg class="w-4 h-4 sm:w-[18px] sm:h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${m[name] || ''}</svg>`;
    };
    const thumbs = pPages.slice(1, 6);
    const slotHtml = (idx: number, posCls: string, fallbackInner: string) => {
      const s = thumbs[idx];
      if (s?.imageUrl) return `<div class="absolute ${posCls} rounded-lg bg-card border border-line/80 shadow-md overflow-hidden"><img src="${esc(s.imageUrl)}" alt="${esc(s.label)}" class="w-full h-full object-contain bg-white" /></div>`;
      return `<div class="absolute ${posCls} rounded-lg bg-card border border-line/80 shadow-md overflow-hidden"><div class="w-full h-full p-2 flex flex-col justify-between bg-card text-[8px] text-muted"><span class="font-semibold text-ink truncate">${esc(s?.label || `Page ${idx + 2}`)}</span>${fallbackInner}<span class="text-[7px] text-rose">Haru</span></div></div>`;
    };
    const coverSrc = imgUrl(p.imageUrl) || pPages[0]?.imageUrl || '';
    return `<div class="relative w-full aspect-[4/5] rounded-[24px] overflow-hidden border border-line bg-[#FAF5F1] text-ink flex flex-col justify-between shadow-[var(--shadow-soft)] select-none p-6 sm:p-8" aria-label="${esc(p.title)} — ${esc(tagline)}">
      <div aria-hidden="true" class="pointer-events-none absolute -top-12 -left-12 w-40 h-40 rounded-full bg-blush/55"></div>
      <div aria-hidden="true" class="pointer-events-none absolute top-1/4 -right-16 w-48 h-64 rounded-full bg-blush/45"></div>
      <div aria-hidden="true" class="pointer-events-none absolute -bottom-14 -left-14 w-44 h-44 rounded-full bg-sage/35"></div>
      <div class="relative z-10 text-center space-y-2.5">
        <div class="inline-flex items-center justify-center gap-2.5 sm:gap-4 max-w-full">
          <svg aria-hidden="true" viewBox="0 0 28 56" class="w-5 h-10 sm:w-7 sm:h-12 shrink-0 text-rose"><line x1="6" y1="6" x2="24" y2="16" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><line x1="2" y1="28" x2="22" y2="28" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><line x1="6" y1="50" x2="24" y2="40" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>
          <div class="min-w-0 leading-[0.95]"><div class="font-display font-bold tracking-tight text-ink truncate text-[28px] sm:text-[38px]">${esc(line1)}</div><div class="font-display font-bold tracking-tight text-rose truncate text-[24px] sm:text-[34px]">${esc(line2)}</div></div>
          <svg aria-hidden="true" viewBox="0 0 28 56" class="w-5 h-10 sm:w-7 sm:h-12 shrink-0 text-rose"><line x1="22" y1="6" x2="4" y2="16" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><line x1="26" y1="28" x2="6" y2="28" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><line x1="22" y1="50" x2="4" y2="40" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>
        </div>
        <div class="flex items-center justify-center gap-3 px-2"><span aria-hidden="true" class="h-[1.5px] flex-1 max-w-[80px] bg-ink/70"></span><span class="rounded-full bg-blush px-5 py-1 text-xs sm:text-sm font-semibold tracking-[0.18em] text-ink tabular-nums">${esc(yearPill)}</span><span aria-hidden="true" class="h-[1.5px] flex-1 max-w-[80px] bg-ink/70"></span></div>
        <div class="inline-block rounded-full bg-blush/85 px-4 sm:px-6 py-1 text-[9px] sm:text-[10px] font-semibold tracking-[0.18em] text-ink/90 uppercase">${esc(rhythmPill)}</div>
      </div>
      <div class="relative z-10 flex-1 my-3 sm:my-4 flex items-center justify-center min-h-[210px]">
        ${slotHtml(0, 'left-0 sm:left-1 top-2 w-[31%] aspect-[3/4] -rotate-6', '<div class="space-y-1"><div class="h-1.5 rounded bg-blush/70 w-full"></div><div class="h-1 rounded bg-cream w-4/5"></div><div class="h-1 rounded bg-cream w-3/4"></div></div>')}
        ${slotHtml(1, 'top-0 left-1/2 -translate-x-1/2 w-[30%] aspect-[3/4]', '<div class="grid grid-cols-2 gap-1"><div class="h-5 rounded bg-blush/50"></div><div class="h-5 rounded bg-sage/45"></div></div>')}
        ${slotHtml(2, 'right-0 sm:right-1 top-2 w-[31%] aspect-[3/4] rotate-6', `<div class="grid grid-cols-4 gap-0.5">${'<div class="h-2.5 rounded-[2px] bg-cream border border-line/50"></div>'.repeat(12)}</div>`)}
        ${slotHtml(3, 'left-0 sm:left-2 bottom-0 w-[30%] aspect-[3/4] -rotate-3', `<div class="space-y-1">${'<div class="h-1.5 rounded bg-sage/40"></div>'.repeat(4)}</div>`)}
        ${slotHtml(4, 'right-0 sm:right-2 bottom-0 w-[30%] aspect-[3/4] rotate-3', `<div class="space-y-1">${'<div class="h-1.5 rounded bg-blush/55"></div>'.repeat(4)}</div>`)}
        <div class="relative z-10 w-[44%] aspect-[3/4] mt-6 rounded-xl bg-white border border-line shadow-[0_20px_42px_-14px_rgba(61,48,40,0.34)] overflow-hidden flex items-center justify-center">
          ${coverSrc ? `<img src="${esc(coverSrc)}" alt="${esc(p.title)} cover" class="w-full h-full object-contain bg-white" />` : `<div class="w-full h-full flex items-center justify-center ${esc(p.accentBg || 'bg-soft-1')} text-xs text-muted">${esc(p.format)}</div>`}
        </div>
      </div>
      <div class="relative z-10 space-y-2 pt-1">
        <div class="grid grid-cols-5 divide-x divide-ink/15 items-start">
          ${features.map(([lbl, sub, ic]) => `<div class="px-1 flex flex-col items-center text-center gap-1"><span class="rounded-full bg-blush text-ink inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10">${featSvg(ic)}</span><span class="text-[9px] sm:text-[10px] font-medium text-ink leading-tight">${esc(lbl)}<br/>${esc(sub)}</span></div>`).join('')}
        </div>
        <p class="text-center font-script text-ink leading-none pt-0.5 text-2xl sm:text-3xl">${esc(tagline)}</p>
      </div>
    </div>`;
  }

  router.get('/products/:slug', async (req: Request, res: Response) => {
    const p = allProducts.find((x) => x.slug === req.params.slug) || allProducts[0];
    const pPages = (p.previewPages?.length ? p.previewPages : [{ label: 'Cover', imageUrl: p.imageUrl, caption: p.subtitle }]).map((pg) => ({
      label: pg.label || 'Cover',
      imageUrl: imgUrl(pg.imageUrl || p.imageUrl),
      caption: pg.caption || p.subtitle || '',
    }));
    const approvedRevs = (p.reviews || []).filter((r) => r.approved !== false);
    const avgRating = approvedRevs.length ? (approvedRevs.reduce((s, r) => s + r.rating, 0) / approvedRevs.length).toFixed(1) : null;
    const isCalendarB = p.productKey === 'B';
    const catName = categories.find((c) => c.slug === p.category)?.name || 'Shop';
    const related = allProducts.filter((x) => x.id !== p.id && x.active && x.publishStatus === 'published' && !x.isFree).slice(0, 5);
    const effPrice = effectivePrice(p);
    const faqsList =
      p.productFaqs && p.productFaqs.length > 0
        ? p.productFaqs
        : [
            { q: 'How do I receive my files after paying?', a: 'Your private PDF download links unlock immediately inside your Account after checkout and stay active for 30 days (up to 5 downloads).' },
            { q: 'Are previews watermarked?', a: 'Yes, preview images carry a light Haru watermark. Your paid copy is clean and high-resolution with a small order-number footer.' },
            { q: 'Can I print at home in India or use this on a tablet?', a: `This edition comes as ${p.format} so you can print on standard A4 paper at home or import it into tablet note apps.` },
          ];
    const pagesJson = safeJsonForScript(pPages);

    const body = `<div class="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 pb-20 sm:pb-8 space-y-14 animate-fade-soft">
      <nav class="text-xs text-muted flex items-center gap-2" aria-label="Breadcrumb">
        <a href="${base}/" class="hover:text-ink">Home</a><span aria-hidden="true">/</span>
        <a href="${p.category === 'kids-learning' ? `${base}/kids-learning` : `${base}/shop?category=${esc(p.category)}`}" class="hover:text-ink">${esc(catName)}</a><span aria-hidden="true">/</span>
        <span class="text-ink truncate">${esc(p.title)}</span>
      </nav>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <!-- 4-Mode Product Gallery -->
        <div class="lg:col-span-6 space-y-4 lg:sticky lg:top-28">
          <div class="flex flex-wrap items-center gap-2" role="tablist" aria-label="Product gallery views">
            <button type="button" role="tab" data-gal-tab="banner" onclick="setPdpMode('banner')" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer bg-ink text-cream border-ink">Banner</button>
            <button type="button" role="tab" data-gal-tab="cover" onclick="setPdpMode('cover')" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer bg-card border-line text-muted hover:text-ink hover:border-terracotta/50">Cover</button>
            <button type="button" role="tab" data-gal-tab="pages" onclick="setPdpMode('pages')" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer bg-card border-line text-muted hover:text-ink hover:border-terracotta/50">Inside (${pPages.length})</button>
            <button type="button" role="tab" data-gal-tab="tablet" onclick="setPdpMode('tablet')" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer bg-card border-line text-muted hover:text-ink hover:border-terracotta/50"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><line x1="12" x2="12.01" y1="18" y2="18"/></svg><span>Tablet view</span></button>
          </div>

          <div id="pdp-stage-banner" onclick="openPdpBook()" title="Click to flip through pages" class="max-w-[460px] mx-auto cursor-zoom-in group/banner relative">
            ${renderPortraitProductBanner(p, pPages)}
            <span class="pointer-events-none opacity-0 group-hover/banner:opacity-100 transition-opacity absolute bottom-3 right-3 px-3 py-1 rounded-full bg-sidebar/85 text-sidebar-text text-[11px] font-medium inline-flex items-center gap-1.5 shadow-sm">${ICONS.bookOpen}<span>Flip preview</span></span>
          </div>

          <div id="pdp-stage-tablet" class="hidden rounded-[26px] bg-cream border border-line p-5 sm:p-8 flex flex-col items-center justify-center shadow-[var(--shadow-soft)]">
            <div class="w-full max-w-[440px] rounded-[28px] bg-[#2D2520] p-3.5 sm:p-4 shadow-[0_24px_50px_-16px_rgba(61,48,40,0.45)] border border-[#4A3D34]">
              <div class="flex justify-center mb-2"><span class="w-2 h-2 rounded-full bg-[#4A3D34]" aria-hidden="true"></span></div>
              <div onclick="openPdpBook()" title="Click to open interactive book preview" class="aspect-[4/3] rounded-[16px] bg-white overflow-hidden flex items-center justify-center cursor-zoom-in">
                <img id="pdp-tablet-img" src="${esc(pPages[0].imageUrl)}" alt="${esc(p.title)} preview on tablet" class="w-full h-full object-contain select-none" />
              </div>
              <div class="mt-2.5 flex items-center justify-between text-[10px] text-cream/65 px-1"><span id="pdp-tablet-label">${esc(pPages[0].label)}</span><span>PDF · Goodnotes &amp; Notability ready</span></div>
            </div>
            ${pPages.length > 1 ? `<div class="flex items-center gap-2 mt-4"><button type="button" aria-label="Previous tablet page" onclick="stepPdpPage(-1)" class="w-8 h-8 rounded-full bg-card border border-line flex items-center justify-center text-ink hover:border-terracotta cursor-pointer"><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button><span id="pdp-tablet-counter" class="text-xs text-muted tabular-nums">Page 1 of ${pPages.length}</span><button type="button" aria-label="Next tablet page" onclick="stepPdpPage(1)" class="w-8 h-8 rounded-full bg-card border border-line flex items-center justify-center text-ink hover:border-terracotta cursor-pointer"><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg></button></div>` : ''}
          </div>

          <div id="pdp-stage-photo" onclick="openPdpBook()" title="Click to open interactive book preview" class="hidden group/stage relative aspect-[4/5] max-w-[440px] mx-auto rounded-[26px] ${esc(p.accentBg || 'bg-blush/50')} border border-line overflow-hidden shadow-[var(--shadow-soft)] flex items-center justify-center p-3 cursor-zoom-in">
            <img id="pdp-photo-img" src="${esc(pPages[0].imageUrl)}" alt="${esc(pPages[0].caption)}" class="w-full h-full object-contain select-none rounded-lg" />
            <span class="pointer-events-none opacity-0 group-hover/stage:opacity-100 transition-opacity absolute bottom-3 right-3 px-3 py-1 rounded-full bg-sidebar/85 text-sidebar-text text-[11px] font-medium inline-flex items-center gap-1.5 shadow-sm">${ICONS.bookOpen}<span>Open book view</span></span>
            ${pPages.length > 1 ? `<button id="pdp-prev-btn" type="button" aria-label="Previous preview page" onclick="event.stopPropagation(); stepPdpPage(-1)" class="hidden absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-card/90 border border-line flex items-center justify-center text-ink hover:bg-card cursor-pointer shadow-sm z-30"><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button><button id="pdp-next-btn" type="button" aria-label="Next preview page" onclick="event.stopPropagation(); stepPdpPage(1)" class="hidden absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-card/90 border border-line flex items-center justify-center text-ink hover:bg-card cursor-pointer shadow-sm z-30"><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg></button>` : ''}
          </div>

          <div class="flex items-center justify-between gap-3 text-xs text-muted px-1">
            <span id="pdp-caption">Portrait showcase · Light watermark on previews only</span>
            <button type="button" onclick="openPdpBook()" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-card border border-line text-terracotta font-medium hover:border-terracotta shrink-0 cursor-pointer">${ICONS.bookOpen}<span>Look inside (${pPages.length})</span></button>
          </div>
          <div class="grid grid-cols-3 gap-2">
            ${pPages.map((pg, idx) => `<button type="button" data-pdp-thumb="${idx}" onclick="jumpPdpPage(${idx})" class="px-2 py-2 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer truncate bg-cream border-line text-muted hover:text-ink">${idx + 1}. ${esc(pg.label)}</button>`).join('')}
          </div>
          <template class="hidden" data-preview-pages="${esc(p.id)}">${esc(JSON.stringify(pPages))}</template>
        </div>

        <!-- Purchase Module -->
        <div class="lg:col-span-6 space-y-6">
          <div class="space-y-2">
            <div class="text-xs text-muted flex flex-wrap items-center gap-2">
              <span>${esc(catName)}</span><span aria-hidden="true">·</span><span>${esc(p.language)}</span>
              ${avgRating ? `<span aria-hidden="true">·</span><span class="inline-flex items-center gap-1 text-ink tabular-nums"><svg class="w-3.5 h-3.5 fill-rose text-rose" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>${avgRating} (${approvedRevs.length})</span>` : ''}
            </div>
            <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight">${esc(p.title)}</h1>
            <p class="text-base text-muted leading-relaxed">${esc(p.subtitle)}</p>
            ${isCalendarB ? `<div class="flex flex-wrap items-center gap-2 pt-2 text-[11px] font-semibold"><span class="px-3 py-1 rounded-full bg-blush/80 text-terracotta border border-rose/40">14 Pages</span><span class="px-3 py-1 rounded-full bg-card text-ink border border-line">A4 + US Letter</span><span class="px-3 py-1 rounded-full bg-card text-ink border border-line">Sunday Start</span><span class="px-3 py-1 rounded-full bg-[#E9F1EA] text-olive border border-sage">Hangul Embedded</span></div>` : ''}
          </div>

          <div class="flex items-baseline gap-3 pb-4 border-b border-line">
            <span class="text-3xl font-semibold text-ink tabular-nums">${p.isFree ? 'Free' : inr(effPrice)}</span>
            ${p.compareAtPrice && !p.isFree ? `<span class="text-base text-muted line-through tabular-nums">${inr(p.compareAtPrice)}</span>` : ''}
            <span class="text-xs text-muted ml-auto">Instant digital download</span>
          </div>

          <p class="text-xs text-olive bg-[#F2F6F1] border border-sage/70 rounded-2xl px-4 py-3 flex items-center gap-2">${ICONS.shieldCheck}<span>Full high-resolution files unlock in your Account after checkout via expiring links (30 days · 5 downloads). Every paid copy includes your order number footer.</span></p>
          <p class="text-sm text-ink/85 leading-relaxed">${esc(p.description)}</p>

          <div class="flex flex-wrap items-center gap-3">
            ${p.isFree
              ? `<a href="${base}/freebies" class="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark">${ICONS.download}<span>Claim free sampler (18+)</span></a>`
              : `<button type="button" data-pdp-cart-btn="${esc(p.id)}" data-add-label="Add to cart — ${esc(inr(effPrice))}" aria-pressed="false" class="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors cursor-pointer shadow-sm">Add to cart — ${esc(inr(effPrice))}</button>`}
            <button type="button" data-toggle-wishlist="${esc(p.id)}" aria-label="Save to wishlist" aria-pressed="false" class="haru-pdp-wish w-12 h-12 rounded-full border bg-card border-line text-muted hover:text-terracotta flex items-center justify-center cursor-pointer transition-colors">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
            </button>
            <button type="button" onclick="sharePdpProduct()" class="inline-flex items-center gap-1.5 h-12 px-4 rounded-full bg-card border border-line text-xs font-medium text-ink hover:border-terracotta cursor-pointer">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>
              <span id="pdp-share-label">Share</span>
            </button>
          </div>

          ${p.learningOutcomes?.length ? `<div class="rounded-[20px] bg-[#FBEAEF]/65 border border-line p-5 space-y-2.5"><h2 class="font-display text-lg font-semibold text-ink">Learning outcomes for kids</h2><ul class="space-y-1.5 text-sm text-ink/85">${p.learningOutcomes.map((lo) => `<li class="flex items-start gap-2"><svg class="w-4 h-4 text-terracotta shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 6 9 17l-5-5"/></svg><span>${esc(lo)}</span></li>`).join('')}</ul></div>` : ''}

          <div class="rounded-[20px] bg-card border border-line p-5 space-y-3 text-xs">
            <h2 class="font-display text-lg font-semibold text-ink">Product details</h2>
            <div class="grid grid-cols-2 gap-y-2.5">
              <span class="text-muted">Page count</span><span class="font-medium text-ink tabular-nums">${p.pages}</span>
              <span class="text-muted">Format &amp; size</span><span class="font-medium text-ink">${esc(p.format)} · ${esc(p.fileSize)}</span>
              <span class="text-muted">Language</span><span class="font-medium text-ink">${esc(p.language)}</span>
              <span class="text-muted">Age suitability</span><span class="font-medium text-ink">${esc(p.ageGroup || 'All ages')} (Buy 18+)</span>
              <span class="text-muted">Licence</span><span class="font-medium text-ink">${esc(p.licence)}</span>
            </div>
            ${p.howToUse ? `<div class="pt-2 border-t border-line text-muted leading-relaxed"><strong class="text-ink">How to print / use:</strong> ${esc(p.howToUse)}</div>` : ''}
            <div class="pt-2 border-t border-line flex items-start gap-2 text-muted"><svg class="w-4 h-4 text-olive shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg><span>Refund note: Digital files are refundable within 7 days if corrupted, duplicated, or not yet downloaded.</span></div>
          </div>

          ${p.whatsIncluded?.length ? `<div class="space-y-2.5"><h2 class="font-display text-lg font-semibold text-ink">What’s included</h2><ul class="space-y-1.5 text-sm text-ink/85">${p.whatsIncluded.map((w) => `<li class="flex items-start gap-2"><svg class="w-4 h-4 text-olive shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 6 9 17l-5-5"/></svg><span>${esc(w)}</span></li>`).join('')}</ul></div>` : ''}
          ${p.productFaqs?.length ? `<div class="space-y-3 pt-2 border-t border-line"><h2 class="font-display text-lg font-semibold text-ink">Product FAQs</h2>${p.productFaqs.map((f) => `<div class="rounded-xl bg-card border border-line p-4 text-xs space-y-1"><div class="font-semibold text-ink">${esc(f.q)}</div><div class="text-muted leading-relaxed">${esc(f.a)}</div></div>`).join('')}</div>` : ''}
        </div>
      </div>

      <!-- Verified Buyer Reviews (7/5 split grid) -->
      <section class="pt-8 border-t border-line grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div class="lg:col-span-7 space-y-4">
          <h2 class="font-display text-2xl font-semibold text-ink">Verified buyer reviews (${approvedRevs.length})</h2>
          ${approvedRevs.length ? approvedRevs.map((rev) => `<div class="rounded-2xl bg-card border border-line p-5 space-y-2"><div class="flex items-center justify-between text-xs text-muted"><span class="font-medium text-ink">${esc(rev.author)}</span><span>${esc(rev.date)}</span></div><div class="flex items-center gap-0.5 text-rose">${'<svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'.repeat(rev.rating)}${rev.verifiedBuyer ? '<span class="ml-2 text-xs text-olive">Verified buyer</span>' : ''}</div><p class="text-sm text-ink/85 leading-relaxed">${esc(rev.comment)}</p><button type="button" onclick="this.querySelector('span').textContent='Reported for review'; showHaruToast('Review reported for moderation (preview)')" class="inline-flex items-center gap-1 text-[11px] text-muted hover:text-terracotta cursor-pointer pt-1">${ICONS.flag}<span>Report review</span></button></div>`).join('') : `<p class="text-sm text-muted">No approved reviews yet. Only verified buyers may post one review per purchase.</p>`}
        </div>
        <form onsubmit="event.preventDefault(); showHaruToast('Review submitted for Admin moderation (preview)'); this.reset(); setPdpRating(5);" class="lg:col-span-5 rounded-2xl bg-card border border-line p-6 space-y-4 h-fit">
          <h3 class="font-display text-xl text-ink">Write a review</h3>
          <p class="text-xs text-muted">One review per verified purchase. Submissions go to Admin moderation.</p>
          <input type="text" required placeholder="Your name" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink" />
          <div class="flex items-center gap-2 text-xs text-muted">
            <span>Rating:</span>
            ${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-pdp-star="${n}" onclick="setPdpRating(${n})" class="cursor-pointer" aria-label="Rate ${n}"><svg class="w-4 h-4 fill-rose text-rose" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></button>`).join('')}
          </div>
          <textarea rows="3" required placeholder="Share print quality or how your family uses it…" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"></textarea>
          <button type="submit" class="px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer">Submit for moderation</button>
        </form>
      </section>

      <!-- Frequently asked questions -->
      <section class="space-y-4 pt-6 border-t border-line">
        <h2 class="font-display text-2xl font-semibold text-ink">Frequently asked questions</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">${faqsList.map((item) => `<div class="rounded-2xl bg-card border border-line p-5 space-y-2 shadow-[var(--shadow-soft)]"><h3 class="text-sm font-semibold text-ink">${esc(item.q)}</h3><p class="text-xs text-muted leading-relaxed">${esc(item.a)}</p></div>`).join('')}</div>
      </section>

      <!-- Related editions -->
      <section class="space-y-5 pt-6 border-t border-line">
        <h2 class="font-display text-2xl sm:text-3xl font-semibold text-text">Related editions</h2>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">${related.map((rel, i) => renderProductCard(rel, i)).join('')}</div>
      </section>

      ${!p.isFree ? `<div class="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-card/95 backdrop-blur border-t border-line px-4 py-3 flex items-center justify-between gap-4 shadow-lg"><div class="min-w-0"><div class="text-xs text-muted truncate max-w-[170px]">${esc(p.title)}</div><div class="text-base font-semibold text-ink tabular-nums">${inr(effPrice)}</div></div><button type="button" data-pdp-cart-btn="${esc(p.id)}" data-add-label="Add to cart" aria-pressed="false" class="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark cursor-pointer shrink-0">Add to cart</button></div>` : ''}

      <script>
        (function() {
          const PAGES = ${pagesJson};
          const IS_CAL_B = ${isCalendarB ? 'true' : 'false'};
          const PROD_TITLE = ${JSON.stringify(p.title)};
          const SHARE_TEXT = ${JSON.stringify(`${p.title} — ${inr(effPrice)} at Haru`)};
          let mode = 'banner', idx = 0;

          function render() {
            const b = document.getElementById('pdp-stage-banner');
            const t = document.getElementById('pdp-stage-tablet');
            const ph = document.getElementById('pdp-stage-photo');
            const cap = document.getElementById('pdp-caption');
            b.classList.toggle('hidden', mode !== 'banner');
            t.classList.toggle('hidden', mode !== 'tablet');
            ph.classList.toggle('hidden', mode !== 'cover' && mode !== 'pages');
            const pg = PAGES[Math.min(idx, PAGES.length - 1)] || PAGES[0];
            if (mode === 'cover' || mode === 'pages') {
              const showPortrait = mode === 'cover' || IS_CAL_B;
              ph.classList.toggle('aspect-[4/5]', showPortrait);
              ph.classList.toggle('max-w-[440px]', showPortrait);
              ph.classList.toggle('mx-auto', showPortrait);
              ph.classList.toggle('aspect-[4/3]', !showPortrait);
              const img = document.getElementById('pdp-photo-img');
              if (img) img.src = (mode === 'cover' ? PAGES[0] : pg).imageUrl;
              const prevB = document.getElementById('pdp-prev-btn');
              const nextB = document.getElementById('pdp-next-btn');
              if (prevB) prevB.classList.toggle('hidden', mode !== 'pages');
              if (nextB) nextB.classList.toggle('hidden', mode !== 'pages');
            }
            if (mode === 'tablet') {
              const ti = document.getElementById('pdp-tablet-img');
              const tl = document.getElementById('pdp-tablet-label');
              const tc = document.getElementById('pdp-tablet-counter');
              if (ti) ti.src = pg.imageUrl;
              if (tl) tl.textContent = pg.label;
              if (tc) tc.textContent = 'Page ' + (idx + 1) + ' of ' + PAGES.length;
            }
            if (cap) cap.textContent = mode === 'banner' ? 'Portrait showcase · Light watermark on previews only' : (pg.caption || pg.label);
            document.querySelectorAll('[data-gal-tab]').forEach((el) => {
              const act = el.getAttribute('data-gal-tab') === mode;
              el.setAttribute('aria-selected', String(act));
              el.classList.toggle('bg-ink', act); el.classList.toggle('text-cream', act); el.classList.toggle('border-ink', act);
              el.classList.toggle('bg-card', !act); el.classList.toggle('text-muted', !act); el.classList.toggle('border-line', !act);
            });
            document.querySelectorAll('[data-pdp-thumb]').forEach((el) => {
              const act = mode !== 'banner' && Number(el.getAttribute('data-pdp-thumb')) === idx;
              el.classList.toggle('bg-card', act); el.classList.toggle('border-terracotta', act); el.classList.toggle('text-terracotta', act); el.classList.toggle('shadow-sm', act);
              el.classList.toggle('bg-cream', !act); el.classList.toggle('border-line', !act); el.classList.toggle('text-muted', !act);
            });
          }
          window.setPdpMode = function(m) {
            mode = m;
            if (m === 'cover') idx = 0;
            if (m === 'pages' && idx === 0 && PAGES.length > 1) idx = 1;
            render();
          };
          window.stepPdpPage = function(d) { idx = (idx + d + PAGES.length) % PAGES.length; render(); };
          window.openPdpBook = function() { openHaruFlip(PROD_TITLE, PAGES, mode === 'cover' ? 0 : idx); };
          window.jumpPdpPage = function(i) { idx = i; mode = i === 0 ? 'cover' : 'pages'; render(); openHaruFlip(PROD_TITLE, PAGES, i); };
          window.sharePdpProduct = function() {
            if (navigator.clipboard) navigator.clipboard.writeText(SHARE_TEXT).catch(() => {});
            const lbl = document.getElementById('pdp-share-label');
            if (lbl) { lbl.textContent = 'Copied'; setTimeout(() => { lbl.textContent = 'Share'; }, 2400); }
            showHaruToast('Link summary copied');
          };
          window.setPdpRating = function(n) {
            document.querySelectorAll('[data-pdp-star]').forEach((b) => {
              const v = Number(b.getAttribute('data-pdp-star'));
              const svg = b.querySelector('svg');
              if (!svg) return;
              svg.classList.toggle('fill-rose', v <= n); svg.classList.toggle('text-rose', v <= n); svg.classList.toggle('text-sage', v > n);
            });
          };
          render();
        })();
      </script>
    </div>`;
    res.send(await renderLayout({ title: `${p.title} | Haru`, body }));
  });

  // FREEBIES (100% React FreebiesView parity)
  router.get('/freebies', async (_req, res) => {
    const freebies = allProducts.filter((p) => p.isFree);
    const items = freebies.length ? freebies : allProducts.slice(0, 2);
    const body = `<div class="max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 space-y-10 animate-fade-soft">
      <div class="max-w-2xl space-y-3">
        <p class="font-script text-3xl text-rose leading-none">little gifts from our desk</p>
        <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink">Free Downloads</h1>
        <p class="text-sm sm:text-base text-muted leading-relaxed">Try Haru print quality free before you buy. Email unlocks are strictly for adults aged 18+.</p>
      </div>
      <div class="grid grid-cols-1 gap-8">
        ${items
          .map((item, idx) => {
            const pPages = (item.previewPages?.length ? item.previewPages : [{ label: 'Cover', imageUrl: item.imageUrl, caption: item.subtitle }]).map((pg) => ({
              label: pg.label || item.title,
              imageUrl: imgUrl(pg.imageUrl || item.imageUrl),
              caption: pg.caption || '',
            }));
            return `<div class="rounded-[26px] bg-card border border-line p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center shadow-[var(--shadow-soft)]">
              <button type="button" data-open-flip="${esc(item.id)}" data-flip-title="${esc(item.title)}" class="group/freebie relative md:col-span-5 aspect-[7/8] max-h-[380px] mx-auto w-full rounded-2xl border border-border-token/70 overflow-hidden flex items-center justify-center p-4 cursor-zoom-in" style="background: radial-gradient(circle at 50% 50%, var(--theme-surface) 0%, ${softBgForIndex(idx)} 74%);">
                <img src="${esc(imgUrl(item.imageUrl))}" alt="${esc(item.title)}" class="w-full h-full object-contain rounded-lg drop-shadow-[0_10px_18px_rgba(61,48,40,0.14)] transition-transform duration-200 group-hover/freebie:scale-[1.03]" />
                <span class="pointer-events-none opacity-0 group-hover/freebie:opacity-100 transition-opacity absolute bottom-3 right-3 px-3 py-1 rounded-full bg-sidebar/85 text-sidebar-text text-[11px] font-medium inline-flex items-center gap-1.5 shadow-sm">${ICONS.bookOpen}<span>Flip preview</span></span>
              </button>
              <template class="hidden" data-preview-pages="${esc(item.id)}">${esc(JSON.stringify(pPages))}</template>
              <div class="md:col-span-7 space-y-4">
                <div class="text-xs text-muted">${esc(item.format)} · ${esc(item.fileSize)} · ${item.pages} pages</div>
                <h2 class="font-display text-2xl sm:text-3xl font-semibold text-ink">${esc(item.title)}</h2>
                <p class="text-sm text-muted leading-relaxed">${esc(item.description)}</p>
                <div id="freebie-unlocked-${esc(item.id)}" class="hidden rounded-2xl bg-cream border border-line p-4 flex flex-wrap items-center justify-between gap-4">
                  <div class="text-sm text-olive font-medium">Unlocked — ready to download!</div>
                  <button type="button" onclick="showHaruToast('Downloading ${esc(item.title)} (preview)')" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer">${ICONS.download}<span>Download PDF sheet</span></button>
                </div>
                <form id="freebie-form-${esc(item.id)}" onsubmit="event.preventDefault(); unlockPreviewFreebie('${esc(item.id)}');" class="space-y-3 pt-2">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="text" placeholder="First name" class="rounded-full bg-cream border border-line px-4 py-2.5 text-sm" />
                    <input type="email" required placeholder="Adult email (18+)" class="rounded-full bg-cream border border-line px-4 py-2.5 text-sm" />
                  </div>
                  <label class="flex items-start gap-2 text-xs text-muted cursor-pointer">
                    <input type="checkbox" required class="mt-0.5 accent-terracotta" />
                    <span>I confirm I am 18 or older and consent to receive this printable and occasional Haru emails.</span>
                  </label>
                  <button type="submit" class="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer">${ICONS.download}<span>Unlock free sampler</span></button>
                </form>
              </div>
            </div>`;
          })
          .join('')}
      </div>
      <script>
        function unlockPreviewFreebie(id) {
          document.getElementById('freebie-form-' + id)?.classList.add('hidden');
          document.getElementById('freebie-unlocked-' + id)?.classList.remove('hidden');
          try { const a = JSON.parse(localStorage.getItem('haru_preview_freebies') || '[]'); if (!a.includes(id)) a.push(id); localStorage.setItem('haru_preview_freebies', JSON.stringify(a)); } catch {}
          showHaruToast('Sampler unlocked! Click Download PDF sheet.');
        }
        try { JSON.parse(localStorage.getItem('haru_preview_freebies') || '[]').forEach(id => { document.getElementById('freebie-form-' + id)?.classList.add('hidden'); document.getElementById('freebie-unlocked-' + id)?.classList.remove('hidden'); }); } catch {}
      </script>
    </div>`;
    res.send(await renderLayout({ title: 'Free Downloads | Haru Laravel Preview', body, activePath: '/freebies' }));
  });

  // JOURNAL LIST (100% React JournalView parity)
  router.get('/journal', async (_req, res) => {
    const first = journalPosts[0];
    const cats = Array.from(new Set(journalPosts.map((p) => p.category).filter(Boolean)));
    const postsJson = safeJsonForScript(
      journalPosts.map((p) => ({ ...p, imageUrl: imgUrl(p.imageUrl), url: `${base}/journal/${p.slug}` }))
    );
    const body = `<div class="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 sm:pt-10 pb-8 space-y-10 sm:space-y-12 animate-fade-soft overflow-x-clip">
      <section class="relative rounded-[28px] border border-border-token shadow-[var(--shadow-soft)] overflow-hidden" style="background: linear-gradient(125deg, var(--theme-soft-1) 0%, var(--theme-background) 52%, var(--theme-soft-3) 100%);">
        <div class="pointer-events-none absolute inset-0 paper-dots opacity-50" aria-hidden="true"></div>
        <div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center px-6 sm:px-10 lg:px-12 py-8 sm:py-10">
          <div class="lg:col-span-7 space-y-4 text-center lg:text-left">
            <span class="font-script text-[28px] sm:text-[34px] text-primary leading-none block">slow paper thoughts</span>
            <h1 class="font-display text-3xl sm:text-5xl font-semibold text-text leading-[1.08] tracking-tight">Journal &amp; Studio Notes</h1>
            <p class="text-sm sm:text-base text-muted leading-relaxed max-w-xl mx-auto lg:mx-0">Calm morning rituals, practical home-printing guides, and gentle ways to learn Korean Hangul together on paper.</p>
            <div class="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 text-xs sm:text-[13px] text-muted pt-1 tabular-nums">
              <span>${journalPosts.length} ${journalPosts.length === 1 ? 'note' : 'notes'}</span><span>·</span>
              <span>${cats.length} ${cats.length === 1 ? 'topic' : 'topics'}</span>
              <span id="haru-j-saved-stat" class="hidden text-primary font-medium"></span>
            </div>
            <div class="flex items-center justify-center lg:justify-start gap-2 pt-2">
              ${['bear', 'panda', 'fox', 'cat', 'dog']
                .map((k) => `<button type="button" onclick="this.classList.remove('animate-sticker-pop'); void this.offsetWidth; this.classList.add('animate-sticker-pop');" class="cursor-pointer transition-transform duration-200 hover:-translate-y-1 hover:rotate-3 rounded-full">${renderSticker(stickers, k, 38)}</button>`)
                .join('')}
              <span class="pl-1 pointer-events-none">${renderSticker(stickers, 'butterfly', 38, 'butterfly-idle-gentle')}</span>
            </div>
          </div>
          ${first ? `<div class="lg:col-span-5 flex justify-center lg:justify-end">
            <a href="${base}/journal/${esc(first.slug)}" class="group relative w-full max-w-[380px] bg-surface border border-border-token rounded-[22px] p-3 pb-4 shadow-[var(--shadow-polaroid)] rotate-[1.8deg] hover:rotate-0 hover:-translate-y-1 transition-[transform,box-shadow] duration-200 text-left">
              ${renderWashiTape('striped', 'soft-3', 'w-24 absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-[2deg] z-20')}
              <div class="aspect-[16/10] w-full rounded-[14px] overflow-hidden bg-soft-4 flex items-center justify-center"><img src="${esc(imgUrl(first.imageUrl) || `${base}/assets/images/haru_slow_paper_journal_banner_1798214033789.jpg`)}" alt="${esc(first.title)}" class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" /></div>
              <div class="pt-3 px-1 flex items-center justify-between gap-2"><div class="min-w-0"><p class="text-[11px] font-medium text-primary">Latest studio note</p><p class="font-display text-[15px] font-semibold text-text truncate">${esc(first.title)}</p></div><span class="w-8 h-8 rounded-full bg-soft-1 text-primary inline-flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-text transition-colors">${ICONS.arrowRight}</span></div>
            </a>
          </div>` : ''}
        </div>
      </section>

      <section class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div id="haru-j-tabs" class="flex flex-wrap items-center gap-2"></div>
        <div class="flex items-center gap-3 w-full md:w-auto">
          <div class="relative flex-1 md:w-64">
            <span class="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">${ICONS.search}</span>
            <input id="haru-j-search" type="search" placeholder="Search notes…" class="w-full h-10 pl-10 pr-4 rounded-full bg-surface border border-border-token text-sm text-text placeholder:text-muted focus:outline-none focus:border-primary" />
          </div>
          <span class="hidden sm:inline-flex shrink-0">${renderSticker(stickers, 'bear', 40)}</span>
        </div>
      </section>

      <div id="haru-j-featured"></div>
      <div id="haru-j-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7"></div>
      <div id="haru-j-empty" class="hidden rounded-[24px] bg-surface border border-dashed border-border-token p-10 text-center space-y-4">
        <div class="flex justify-center">${renderSticker(stickers, 'cat', 64)}</div>
        <h2 class="font-display text-2xl font-semibold text-text">No matching notes found</h2>
        <button type="button" onclick="resetJournalFilters()" class="px-5 py-2.5 rounded-full bg-primary text-primary-text text-sm font-medium cursor-pointer">Show all notes</button>
      </div>
      <script>
        (function() {
          const POSTS = ${postsJson};
          const CATS = ${safeJsonForScript(cats)};
          const BM_KEY = 'haru_blog_bookmarks_v1';
          const STICKER_BEAR = ${safeJsonForScript(renderSticker(stickers, 'bear', 54))};
          const STICKER_SM = ${safeJsonForScript({ bear: renderSticker(stickers, 'bear', 28), panda: renderSticker(stickers, 'panda', 28), fox: renderSticker(stickers, 'fox', 28) })};
          let activeCat = 'all', q = '';
          let bms = [];
          try { bms = JSON.parse(localStorage.getItem(BM_KEY) || '[]'); } catch {}
          function escH(s) { return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
          function stFor(cat) { const c = String(cat||'').toLowerCase(); if (c.includes('kid')||c.includes('hangul')) return STICKER_SM.panda; if (c.includes('paper')||c.includes('print')) return STICKER_SM.fox; return STICKER_SM.bear; }
          function render() {
            const tabsEl = document.getElementById('haru-j-tabs');
            const tabItems = [{ id:'all', label:'All notes' }, ...CATS.map(c => ({ id:c, label:c })), { id:'saved', label:'Saved (' + bms.length + ')' }];
            tabsEl.innerHTML = tabItems.map(t => '<button type="button" data-jcat="' + escH(t.id) + '" class="px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer min-h-[40px] ' + (activeCat===t.id ? 'bg-primary text-primary-text shadow-xs' : 'bg-surface border border-border-token text-text hover:border-primary/60') + '">' + escH(t.label) + '</button>').join('');
            tabsEl.querySelectorAll('[data-jcat]').forEach(btn => btn.addEventListener('click', () => { activeCat = btn.getAttribute('data-jcat'); render(); }));
            const stat = document.getElementById('haru-j-saved-stat');
            if (bms.length > 0) { stat.textContent = '· ' + bms.length + ' saved'; stat.classList.remove('hidden'); } else { stat.classList.add('hidden'); }
            const term = q.trim().toLowerCase();
            const list = POSTS.filter(p => {
              if (activeCat==='saved' && !bms.includes(p.slug)) return false;
              if (activeCat!=='all' && activeCat!=='saved' && p.category!==activeCat) return false;
              if (!term) return true;
              return (p.title+' '+p.excerpt+' '+p.category).toLowerCase().includes(term);
            });
            const featEl = document.getElementById('haru-j-featured');
            const gridEl = document.getElementById('haru-j-grid');
            const emptyEl = document.getElementById('haru-j-empty');
            if (!list.length) { featEl.innerHTML=''; gridEl.innerHTML=''; emptyEl.classList.remove('hidden'); return; }
            emptyEl.classList.add('hidden');
            const showFeat = activeCat==='all' && !term;
            const feat = showFeat ? list[0] : null;
            const rest = showFeat ? list.slice(1) : list;
            if (feat) {
              const saved = bms.includes(feat.slug);
              featEl.innerHTML = '<article onclick="location.href=\\''+escH(feat.url)+'\\'" class="group relative rounded-[28px] bg-surface border border-dashed border-border-token p-5 sm:p-8 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] transition-all hover:-translate-y-0.5 cursor-pointer"><div class="h-5 w-24 absolute -top-2.5 left-8 -rotate-[2deg] z-20 rounded-[2px] opacity-85" style="background: radial-gradient(circle, rgba(255,253,251,0.8) 2px, transparent 2.5px) 0 0 / 10px 10px, var(--theme-soft-1);"></div><div class="hidden sm:block absolute -top-6 right-8 pointer-events-none z-20">'+STICKER_BEAR+'</div><div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 items-center"><div class="lg:col-span-6 aspect-[16/10] rounded-[20px] overflow-hidden border border-border-token/70 flex items-center justify-center p-2" style="background:var(--theme-soft-1)"><img src="'+escH(feat.imageUrl)+'" alt="'+escH(feat.title)+'" class="w-full h-full object-cover rounded-[14px]" /></div><div class="lg:col-span-6 space-y-4"><div class="flex items-center justify-between gap-2"><div class="text-xs text-muted flex flex-wrap items-center gap-2"><span class="font-semibold text-primary">'+escH(feat.category)+'</span><span>·</span><span>'+escH(feat.publishedAt)+'</span><span>·</span><span>'+escH(feat.readTime)+'</span></div><button type="button" data-jbm="'+escH(feat.slug)+'" class="w-9 h-9 rounded-full border inline-flex items-center justify-center cursor-pointer '+(saved?'bg-soft-1 border-primary text-primary':'bg-background border-border-token text-muted')+'">${ICONS.bookmark.replace(/'/g, "\\'")}</button></div><h2 class="font-display text-2xl sm:text-4xl font-semibold text-text group-hover:text-primary transition-colors leading-[1.16]">'+escH(feat.title)+'</h2><p class="text-sm sm:text-base text-muted leading-relaxed">'+escH(feat.excerpt)+'</p><div class="flex items-center gap-4 pt-2"><span class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-text text-sm font-medium">Read this note →</span><span class="text-xs text-muted">By '+escH(feat.author)+'</span></div></div></div></article>';
            } else { featEl.innerHTML=''; }
            gridEl.innerHTML = rest.map((p, i) => {
              const saved = bms.includes(p.slug);
              const tone = 'var(--theme-soft-' + (((i+1)%4)+1) + ')';
              return '<article onclick="location.href=\\''+escH(p.url)+'\\'" class="group relative rounded-[24px] bg-surface border border-border-token shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] hover:-translate-y-1 transition-all cursor-pointer flex flex-col"><div class="h-5 w-20 absolute -top-2 left-1/2 -translate-x-1/2 z-20 rounded-[2px] opacity-85 '+(i%2===0?'rotate-[2deg]':'-rotate-[2deg]')+'" style="background: repeating-linear-gradient(45deg, '+tone+', '+tone+' 6px, rgba(255,253,251,0.55) 6px, rgba(255,253,251,0.55) 12px);"></div><div class="aspect-[16/10] m-3 mb-0 rounded-[16px] overflow-hidden flex items-center justify-center p-2" style="background:'+tone+'"><img src="'+escH(p.imageUrl)+'" alt="'+escH(p.title)+'" class="w-full h-full object-cover rounded-[12px]" /></div><div class="p-5 pt-4 flex-1 flex flex-col gap-2.5"><div class="flex items-center justify-between gap-2"><div class="text-xs text-muted truncate"><span class="font-semibold text-primary">'+escH(p.category)+'</span> · '+escH(p.readTime)+'</div><button type="button" data-jbm="'+escH(p.slug)+'" class="w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer '+(saved?'bg-soft-1 text-primary':'text-muted hover:bg-background')+'">${ICONS.bookmark.replace(/'/g, "\\'")}</button></div><h2 class="font-display text-xl font-semibold text-text group-hover:text-primary transition-colors leading-snug">'+escH(p.title)+'</h2><p class="text-sm text-muted leading-relaxed line-clamp-3">'+escH(p.excerpt)+'</p><div class="mt-auto pt-3 border-t border-dashed border-border-token/80 flex items-center justify-between gap-2"><span class="text-xs text-muted">'+escH(p.publishedAt)+'</span><div class="flex items-center gap-2">'+stFor(p.category)+'<span class="text-xs font-semibold text-primary">Read →</span></div></div></div></article>';
            }).join('');
            document.querySelectorAll('[data-jbm]').forEach(b => b.addEventListener('click', (e) => {
              e.stopPropagation();
              const sl = b.getAttribute('data-jbm');
              bms = bms.includes(sl) ? bms.filter(x => x !== sl) : [...bms, sl];
              try { localStorage.setItem(BM_KEY, JSON.stringify(bms)); } catch {}
              render();
            }));
          }
          window.resetJournalFilters = function() { activeCat='all'; q=''; document.getElementById('haru-j-search').value=''; render(); };
          document.getElementById('haru-j-search').addEventListener('input', (e) => { q = e.target.value; render(); });
          render();
        })();
      </script>
    </div>`;
    res.send(await renderLayout({ title: 'Journal & Studio Notes | Haru Laravel Preview', body, activePath: '/journal' }));
  });

  // JOURNAL ARTICLE DETAIL (100% React ArticleView Reading Sanctuary parity)
  router.get('/journal/:slug', async (req: Request, res: Response) => {
    const idx = Math.max(0, journalPosts.findIndex((p) => p.slug === req.params.slug));
    const post = journalPosts[idx] || journalPosts[0];
    const prevPost = idx > 0 ? journalPosts[idx - 1] : null;
    const nextPost = idx < journalPosts.length - 1 ? journalPosts[idx + 1] : null;
    const matchProd = allProducts.find((p) => !p.isFree && (post.category.toLowerCase().includes('kid') ? p.category === 'kids-learning' : p.category === 'calendars-2027')) || allProducts[0];
    const matchPages = (matchProd.previewPages?.length ? matchProd.previewPages : [{ label: 'Cover', imageUrl: matchProd.imageUrl, caption: matchProd.subtitle }]).map((pg) => ({
      label: pg.label || matchProd.title,
      imageUrl: imgUrl(pg.imageUrl || matchProd.imageUrl),
      caption: pg.caption || '',
    }));
    const catL = post.category.toLowerCase();
    const buddy = catL.includes('kid') || catL.includes('hangul') ? 'panda' : catL.includes('paper') ? 'fox' : 'bear';

    const body = `<div id="haru-reader-root" class="min-h-[75vh] transition-colors duration-300 relative" style="background-color: var(--theme-background);">
      <div class="fixed top-0 inset-x-0 h-[3px] bg-border-token/40 z-[60] pointer-events-none"><div id="haru-r-bar" class="h-full w-full bg-primary origin-left" style="transform: scaleX(0);"></div></div>
      <div class="sticky top-0 z-40 backdrop-blur-md bg-surface/88 border-b border-border-token/70">
        <div class="max-w-[1160px] mx-auto px-4 sm:px-6 h-12 sm:h-[52px] flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 sm:gap-3 min-w-0">
            <a href="${base}/journal" class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-muted hover:text-text shrink-0">${ICONS.arrowLeft}<span>Journal</span></a>
            <span class="hidden md:inline text-border-token">|</span>
            <span class="hidden md:inline text-xs text-muted truncate max-w-[260px]">${esc(post.title)}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span id="haru-r-pct" class="hidden sm:inline text-[11px] font-medium text-muted tabular-nums pr-1">0%</span>
            <div class="inline-flex items-center rounded-full bg-background border border-border-token p-0.5">
              <button type="button" onclick="setReaderFont('sm')" data-rf="sm" class="w-7 h-7 rounded-full font-serif text-[11px] text-muted cursor-pointer">A</button>
              <button type="button" onclick="setReaderFont('md')" data-rf="md" class="w-7 h-7 rounded-full font-serif text-[13px] bg-primary text-primary-text cursor-pointer">A</button>
              <button type="button" onclick="setReaderFont('lg')" data-rf="lg" class="w-7 h-7 rounded-full font-serif text-[15px] text-muted cursor-pointer">A</button>
            </div>
            <div class="hidden sm:inline-flex items-center gap-1 px-1.5 py-1 rounded-full bg-background border border-border-token">
              <button type="button" onclick="setReaderTone('cream')" aria-label="Warm cream paper" class="w-5 h-5 rounded-full ring-2 ring-primary cursor-pointer" style="background:var(--theme-background)"></button>
              <button type="button" onclick="setReaderTone('paper')" aria-label="Crisp paper" class="w-5 h-5 rounded-full border border-border-token cursor-pointer" style="background:var(--theme-surface)"></button>
              <button type="button" onclick="setReaderTone('sage')" aria-label="Soft sage paper" class="w-5 h-5 rounded-full border border-border-token cursor-pointer" style="background:var(--theme-soft-2)"></button>
            </div>
            <button type="button" onclick="toggleReaderFocus()" id="haru-r-focus-btn" class="inline-flex items-center gap-1 px-3 h-8 rounded-full border bg-background text-text border-border-token text-xs font-medium cursor-pointer">${ICONS.maximize}<span class="hidden sm:inline">Focus</span></button>
            <button type="button" onclick="navigator.clipboard?.writeText(location.href); showHaruToast('Link copied');" class="hidden sm:inline-flex w-8 h-8 rounded-full border bg-background border-border-token text-muted items-center justify-center cursor-pointer">${ICONS.copy}</button>
          </div>
        </div>
      </div>

      <div id="haru-r-layout" class="max-w-[1160px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-16 sm:pb-20 grid grid-cols-1 xl:grid-cols-12 gap-10 xl:gap-12 items-start animate-fade-soft">
        <article class="xl:col-span-8 space-y-8 max-w-[740px] mx-auto w-full">
          <header class="text-center space-y-4">
            <div class="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-[13px] text-muted"><span class="font-semibold text-primary">${esc(post.category)}</span><span>·</span><span>${esc(post.publishedAt)}</span><span>·</span><span>${esc(post.readTime)}</span><span>·</span><span>${esc(post.author)}</span></div>
            <h1 class="font-display text-3xl sm:text-[42px] lg:text-[46px] font-semibold text-text leading-[1.14] tracking-tight">${esc(post.title)}</h1>
            <p class="text-base sm:text-lg text-muted leading-relaxed max-w-2xl mx-auto">${esc(post.excerpt)}</p>
          </header>
          <figure class="relative">
            ${renderWashiTape('striped', 'soft-3', 'w-24 sm:w-28 absolute -top-2.5 left-1/2 -translate-x-1/2 rotate-[1deg] z-20')}
            <div class="hidden sm:block absolute -bottom-5 -right-4 z-20">${renderSticker(stickers, buddy, 58)}</div>
            <div class="rounded-[24px] bg-surface border border-border-token p-3 sm:p-4 shadow-[var(--shadow-polaroid)]"><div class="aspect-[16/9] rounded-[16px] overflow-hidden flex items-center justify-center p-2" style="background:var(--theme-soft-1)"><img src="${esc(imgUrl(post.imageUrl) || `${base}/assets/images/haru_slow_paper_journal_banner_1798214033789.jpg`)}" alt="${esc(post.title)}" class="w-full h-full object-cover rounded-[12px]" /></div></div>
          </figure>
          <div class="rounded-[20px] bg-surface/90 border border-dashed border-border-token px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">${renderSticker(stickers, buddy, 38)}<div><p id="haru-r-mood" class="text-xs sm:text-[13px] font-medium text-text">Take a slow breath and read.</p><p class="text-[11px] text-muted">${esc(post.readTime)}</p></div></div>
            <button type="button" onclick="toggleReaderGuide()" id="haru-r-guide-btn" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium border bg-background border-border-token text-muted cursor-pointer">${ICONS.eye}<span>Highlight line</span></button>
          </div>
          <div id="haru-r-prose" class="space-y-6 text-text/92 font-sans text-[16.5px] sm:text-[18px] leading-[1.9]">
            ${post.body
              .map((para, i) => {
                const isH = /^#{1,3}\s+/.test(para);
                const clean = para.replace(/^#{1,3}\s+/, '');
                if (isH) return `<h2 class="font-display text-2xl sm:text-[28px] font-semibold text-text pt-4 leading-snug">${esc(clean)}</h2>`;
                return `<div><p data-para="${i}" onclick="tapReaderPara(${i})" class="rounded-2xl transition-colors duration-200 ${i === 0 ? 'first-letter:float-left first-letter:font-display first-letter:text-[3.4rem] first-letter:leading-[0.82] first-letter:pr-3 first-letter:pt-1 first-letter:font-semibold first-letter:text-primary' : ''}">${esc(clean)}</p>${i < post.body.length - 1 ? `<div class="flex items-center justify-center gap-2 pt-5 text-primary/40 select-none"><span class="w-6 h-px bg-border-token"></span><span class="text-xs">✦</span><span class="w-6 h-px bg-border-token"></span></div>` : ''}</div>`;
              })
              .join('')}
          </div>
          <div class="pt-4 flex flex-col items-center gap-2 text-center">
            <div class="flex items-center gap-2">${renderSticker(stickers, 'butterfly', 36, 'butterfly-idle-gentle')}<span class="font-script text-2xl sm:text-3xl text-primary leading-none">thank you for reading slowly</span></div>
            <p class="text-xs text-muted">Written by ${esc(post.author)} · ${esc(post.publishedAt)}</p>
          </div>
          <section class="rounded-[24px] bg-surface border border-dashed border-border-token p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div><p class="text-xs font-semibold text-primary">How did this note feel?</p><p class="text-xs text-muted mt-0.5">Stamp your favourite reaction — saved on this device.</p></div>
              <div class="flex flex-wrap items-center gap-2">
                ${[['loved', 'Loved it', 'bear'], ['helpful', 'Helpful', 'fox'], ['saved', 'Try soon', 'panda']].map(([k, l, st]) => `<button type="button" onclick="this.classList.toggle('bg-soft-1'); this.classList.toggle('border-primary'); this.classList.toggle('text-text'); showHaruToast('Stamped ${l}!');" class="inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full border border-border-token bg-background text-muted text-xs font-medium cursor-pointer min-h-[40px]">${renderSticker(stickers, st, 24)}<span>${l}</span></button>`).join('')}
              </div>
            </div>
            <form onsubmit="event.preventDefault(); showHaruToast('Margin note saved locally!');" class="pt-4 border-t border-dashed border-border-token/80 space-y-2.5">
              <label class="flex items-center gap-1.5 text-xs font-semibold text-text">${ICONS.penLine}<span>Personal margin note</span></label>
              <div class="flex flex-col sm:flex-row gap-2.5"><input type="text" maxlength="180" placeholder="Jot a tiny takeaway to remember later…" class="flex-1 h-10 px-4 rounded-full bg-background border border-border-token text-sm" /><button type="submit" class="px-5 h-10 rounded-full bg-primary text-primary-text text-xs font-medium cursor-pointer shrink-0">Save note</button></div>
            </form>
          </section>
          <section class="relative rounded-[24px] bg-soft-1/75 border border-border-token p-5 sm:p-6 shadow-[var(--shadow-soft)]">
            ${renderWashiTape('dotted', 'soft-3', 'w-20 absolute -top-2 right-8 rotate-[2deg] z-10')}
            <div class="flex flex-col sm:flex-row items-center gap-5">
              <button type="button" data-open-flip="${esc(matchProd.id)}" data-flip-title="${esc(matchProd.title)}" class="shrink-0 w-[112px] h-[148px] rounded-[14px] bg-surface border border-border-token p-1.5 shadow-sm cursor-pointer flex items-center justify-center"><img src="${esc(imgUrl(matchProd.imageUrl))}" alt="${esc(matchProd.title)}" class="w-full h-full object-contain rounded-[8px]" /></button>
              <template class="hidden" data-preview-pages="${esc(matchProd.id)}">${esc(JSON.stringify(matchPages))}</template>
              <div class="flex-1 min-w-0 text-center sm:text-left space-y-2">
                <p class="text-[11px] font-semibold text-primary">From the studio desk</p>
                <h3 class="font-display text-xl sm:text-2xl font-semibold text-text leading-snug">${esc(matchProd.title)}</h3>
                <p class="text-xs sm:text-sm text-muted line-clamp-2">${esc(matchProd.subtitle)}</p>
                <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
                  <span class="text-sm font-semibold text-text tabular-nums">${inr(effectivePrice(matchProd))}</span>
                  <button type="button" data-open-flip="${esc(matchProd.id)}" data-flip-title="${esc(matchProd.title)}" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-border-token text-xs font-medium text-text cursor-pointer">${ICONS.bookOpen}<span>Flip preview</span></button>
                  <a href="${base}/products/${esc(matchProd.slug)}" class="px-4 py-2 rounded-full bg-primary text-primary-text text-xs font-medium">View edition →</a>
                </div>
              </div>
            </div>
          </section>
          <nav class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            ${prevPost ? `<a href="${base}/journal/${esc(prevPost.slug)}" class="text-left rounded-[18px] bg-surface border border-border-token p-4 hover:border-primary flex items-center gap-3 shadow-xs"><span class="text-primary">←</span><div class="min-w-0"><p class="text-[11px] text-muted">Previous note</p><p class="font-display text-sm font-semibold text-text truncate">${esc(prevPost.title)}</p></div></a>` : `<div class="hidden sm:block"></div>`}
            ${nextPost ? `<a href="${base}/journal/${esc(nextPost.slug)}" class="text-right rounded-[18px] bg-surface border border-border-token p-4 hover:border-primary flex items-center justify-end gap-3 shadow-xs"><div class="min-w-0"><p class="text-[11px] text-muted">Next note</p><p class="font-display text-sm font-semibold text-text truncate">${esc(nextPost.title)}</p></div><span class="text-primary">→</span></a>` : ''}
          </nav>
        </article>
        <aside class="hidden xl:flex xl:col-span-4 flex-col gap-5 sticky top-20">
          <div class="relative rounded-[22px] bg-surface border border-dashed border-border-token p-5 space-y-4 shadow-[var(--shadow-soft)]">
            ${renderWashiTape('striped', 'soft-2', 'w-16 absolute -top-2 right-6 rotate-[2deg]')}
            <div class="flex items-center gap-4">
              <div class="relative w-12 h-12 shrink-0 flex items-center justify-center"><svg class="w-12 h-12 -rotate-90" viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="var(--theme-border)" stroke-width="3.5"/><circle id="haru-r-ring" cx="22" cy="22" r="18" fill="none" stroke="var(--theme-primary)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="113.097" stroke-dashoffset="113.097"/></svg><span id="haru-r-ring-pct" class="absolute text-[11px] font-semibold text-text tabular-nums">0%</span></div>
              <div><p class="text-sm font-semibold text-text">Reading buddy</p><p id="haru-r-rail-mood" class="text-xs text-muted">Cozy pace.</p></div>
            </div>
            <div class="flex items-center justify-between pt-2 border-t border-dashed border-border-token/80">${renderSticker(stickers, buddy, 44)}${renderSticker(stickers, 'butterfly', 34, 'butterfly-idle-gentle')}</div>
            <button type="button" onclick="toggleReaderFocus()" class="w-full py-2 rounded-full bg-primary text-primary-text text-xs font-medium cursor-pointer">Enter focus mode</button>
          </div>
        </aside>
      </div>
      <script>
        (function(){
          let guideOn = false, focusOn = false, activeP = null;
          window.setReaderFont = function(sz){
            const el = document.getElementById('haru-r-prose');
            el.className = 'space-y-6 text-text/92 font-sans ' + (sz==='sm'?'text-[15px] sm:text-[16px] leading-[1.82]':sz==='lg'?'text-[18px] sm:text-[20px] leading-[1.95]':'text-[16.5px] sm:text-[18px] leading-[1.9]');
            document.querySelectorAll('[data-rf]').forEach(b => { const act = b.getAttribute('data-rf')===sz; b.classList.toggle('bg-primary',act); b.classList.toggle('text-primary-text',act); b.classList.toggle('text-muted',!act); });
          };
          window.setReaderTone = function(t){
            document.getElementById('haru-reader-root').style.backgroundColor = t==='paper'?'var(--theme-surface)':t==='sage'?'color-mix(in srgb, var(--theme-soft-2) 32%, var(--theme-surface))':'var(--theme-background)';
          };
          window.toggleReaderFocus = function(){
            focusOn = !focusOn;
            const r = document.getElementById('haru-reader-root');
            r.classList.toggle('fixed', focusOn); r.classList.toggle('inset-0', focusOn); r.classList.toggle('z-50', focusOn); r.classList.toggle('overflow-y-auto', focusOn);
            document.body.style.overflow = focusOn ? 'hidden' : '';
            document.getElementById('haru-r-focus-btn').querySelector('span').textContent = focusOn ? 'Exit' : 'Focus';
          };
          window.toggleReaderGuide = function(){
            guideOn = !guideOn;
            const b = document.getElementById('haru-r-guide-btn');
            b.classList.toggle('bg-soft-3', guideOn); b.classList.toggle('text-text', guideOn);
            if (!guideOn) { activeP = null; document.querySelectorAll('[data-para]').forEach(p => p.classList.remove('bg-soft-3/45','px-4','py-2.5','-mx-4','opacity-55')); }
          };
          window.tapReaderPara = function(i){
            if (!guideOn) return;
            activeP = activeP === i ? null : i;
            document.querySelectorAll('[data-para]').forEach(p => {
              const idx = Number(p.getAttribute('data-para'));
              p.classList.toggle('bg-soft-3/45', idx === activeP);
              p.classList.toggle('px-4', idx === activeP); p.classList.toggle('py-2.5', idx === activeP); p.classList.toggle('-mx-4', idx === activeP);
              p.classList.toggle('opacity-55', activeP !== null && idx !== activeP);
            });
          };
          function onScr(){
            const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const pct = Math.max(0, Math.min(100, Math.round((window.scrollY / max) * 100)));
            document.getElementById('haru-r-bar').style.transform = 'scaleX(' + (pct/100) + ')';
            document.getElementById('haru-r-pct').textContent = pct + '%';
            document.getElementById('haru-r-ring-pct').textContent = pct + '%';
            document.getElementById('haru-r-ring').style.strokeDashoffset = String(113.097 * (1 - pct/100));
            const m = pct >= 96 ? 'All done — lovely reading!' : pct >= 55 ? 'Past halfway — enjoy the pace.' : pct >= 15 ? 'Cozy reading in progress.' : 'Take a slow breath and read.';
            document.getElementById('haru-r-mood').textContent = m;
            document.getElementById('haru-r-rail-mood').textContent = m;
          }
          window.addEventListener('scroll', onScr, { passive: true });
          onScr();
        })();
      </script>
    </div>`;
    res.send(await renderLayout({ title: `${post.title} | Haru Journal`, body, activePath: '/journal' }));
  });

  // ABOUT / CONTACT / FAQ (100% React InfoViews parity)
  router.get('/about', async (_req, res) => {
    const body = `<div class="max-w-4xl mx-auto px-4 sm:px-6 pt-12 space-y-10 animate-fade-soft">
      <div class="text-center space-y-4">
        <img src="${base}/assets/brand/haru-logo-stacked.png" alt="Haru" class="h-28 mx-auto object-contain" />
        <p class="font-script text-3xl text-rose">${esc(INITIAL_STATE.settings.tagline)}</p>
        <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink">About ${esc(INITIAL_STATE.settings.brandName)} (${esc(INITIAL_STATE.settings.koreanName)})</h1>
        <p class="text-base text-muted leading-relaxed max-w-2xl mx-auto">In Korean, 하루 (haru) means a single day. We design warm, pastel digital stationery—2027 calendars, planners, e-books, and bilingual kids’ learning books—tailored for Indian homes.</p>
      </div>
    </div>`;
    res.send(await renderLayout({ title: 'About | Haru Laravel Preview', body }));
  });

  router.get('/contact', async (_req, res) => {
    const body = `<div class="max-w-3xl mx-auto px-4 sm:px-6 pt-12 space-y-8 animate-fade-soft">
      <div class="space-y-2">
        <p class="text-xs text-terracotta font-medium">We reply within 1 business day</p>
        <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink">Contact Haru</h1>
        <p class="text-sm text-muted">Email: ${esc(INITIAL_STATE.settings.supportEmail)} · Grievance: ${esc(INITIAL_STATE.settings.grievanceEmail)}</p>
      </div>
      <form onsubmit="event.preventDefault(); showHaruToast('Message logged in Support CRM (preview)'); this.reset();" class="rounded-[24px] bg-card border border-line p-6 sm:p-8 space-y-4 shadow-[var(--shadow-soft)]">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input type="text" required placeholder="Your name" class="rounded-xl bg-cream border border-line px-4 py-3 text-sm" />
          <input type="email" required placeholder="Email address" class="rounded-xl bg-cream border border-line px-4 py-3 text-sm" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input type="text" required placeholder="Subject" class="rounded-xl bg-cream border border-line px-4 py-3 text-sm" />
          <input type="text" placeholder="Order number (optional)" class="rounded-xl bg-cream border border-line px-4 py-3 text-sm" />
        </div>
        <textarea rows="4" required placeholder="How can we help?" class="w-full rounded-xl bg-cream border border-line px-4 py-3 text-sm"></textarea>
        <button type="submit" class="px-7 py-3 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer">Send message</button>
      </form>
    </div>`;
    res.send(await renderLayout({ title: 'Contact | Haru Laravel Preview', body }));
  });

  router.get('/faq', async (_req, res) => {
    const body = `<div class="max-w-3xl mx-auto px-4 sm:px-6 pt-12 space-y-8 animate-fade-soft">
      <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink">Frequently Asked Questions</h1>
      <div class="divide-y divide-line rounded-[24px] bg-card border border-line overflow-hidden shadow-[var(--shadow-soft)]">
        ${faqs
          .map(
            (f, i) => `<details ${i === 0 ? 'open' : ''} class="group">
              <summary class="list-none w-full text-left px-6 py-5 flex items-center justify-between gap-4 hover:bg-cream/60 cursor-pointer">
                <div><div class="text-xs text-muted">${esc(f.category)}</div><div class="font-display text-lg font-medium text-ink">${esc(f.question)}</div></div>
                <span class="text-muted shrink-0 transition-transform group-open:rotate-180">${ICONS.chevronDown}</span>
              </summary>
              <div class="px-6 pb-5 text-sm text-muted leading-relaxed">${esc(f.answer)}</div>
            </details>`
          )
          .join('')}
      </div>
    </div>`;
    res.send(await renderLayout({ title: 'FAQ | Haru Laravel Preview', body }));
  });

  // ALL 10 LEGAL PAGES (100% React InfoViews LEGAL_DOCS parity)
  const LEGAL_DOCS: Record<string, { title: string; sections: Array<[string, string]> }> = {
    terms: { title: 'Terms of Service', sections: [['18+ Eligibility', 'Buyers and account holders must be 18 years or older. Minors may view family-friendly previews only with parent or guardian supervision.'], ['Digital Purchases', 'Prices shown in INR are authoritative from the store database at checkout. Payment triggers signed expiring downloads.']] },
    privacy: { title: 'Privacy Policy', sections: [['Data We Collect', 'Name, email, order records, optional GST details, and explicit 18+ newsletter consent. We do not sell personal data.'], ['Security', 'Files sit outside the public directory. Access is gated by expiring signed tokens and download limits.']] },
    refund: { title: 'Refund and Cancellation Policy', sections: [['Instant Digital Products', 'Completed digital downloads are normally non-refundable.'], ['Eligible Refunds', 'Corrupted files, duplicate charges, or undownloaded orders qualify for a refund request within 7 days via hello@harupaper.in.']] },
    'digital-delivery': { title: 'Digital Delivery Policy', sections: [['Signed Expiring Links', 'Every paid order generates signed links valid for 30 days with up to 5 downloads per file.'], ['Link Extensions', 'Lost a file after changing laptops? Contact support with your order number for a fresh link.']] },
    licence: { title: 'Licence and Usage Policy', sections: [['Personal Use', 'Print at home or annotate on your personal tablet. No sharing, reselling, or uploading source PDFs/PNGs.'], ['Family & Classroom Print', 'Up to 30 printed copies inside one household or single school classroom.']] },
    cookies: { title: 'Cookie Policy', sections: [['Essential Only', 'We use essential session/local storage for your cart, wishlist, and account login—zero third-party advertising trackers.']] },
    disclaimer: { title: 'Disclaimer', sections: [['Educational & Stationery Content', 'Kids’ learning sheets and planners are supportive creative resources and do not replace formal educational, medical, or psychological advice.']] },
    copyright: { title: 'Copyright Complaints', sections: [['Original Artwork Notice', 'All Haru designs and layouts are protected copyright works. To report suspected infringement, email grievance@harupaper.in with URLs and ownership details.']] },
    grievance: { title: 'Grievance Contact (India)', sections: [['Grievance Officer', 'Haru Digital Stationery Studio · grievance@harupaper.in · Response acknowledgement within 48 hours and resolution target within 15 days.']] },
    'childrens-privacy': { title: 'Children’s Privacy Statement', sections: [['Zero Child Accounts & Tracking', 'Haru never creates accounts for children under 18, never collects personal details from minors, and runs no behavioural profiling on visitors.']] },
  };
  Object.entries(LEGAL_DOCS).forEach(([slug, doc]) => {
    router.get(`/${slug}`, async (_req, res) => {
      const body = `<div class="max-w-3xl mx-auto px-4 sm:px-6 pt-12 space-y-8 animate-fade-soft">
        <div class="rounded-2xl bg-blush/55 border border-line px-4 py-3 text-xs text-ink flex items-center gap-2"><span class="text-terracotta shrink-0">${ICONS.shieldCheck}</span><span><strong>Editable Draft — Marked for Owner Legal Review.</strong> Edit in Laravel Admin Pages before publishing live.</span></div>
        <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink border-b border-line pb-4">${esc(doc.title)}</h1>
        <div class="space-y-6">${doc.sections.map(([h, b]) => `<section class="space-y-2"><h2 class="font-display text-xl font-semibold text-ink">${esc(h)}</h2><p class="text-sm sm:text-[15px] text-muted leading-relaxed">${esc(b)}</p></section>`).join('')}</div>
      </div>`;
      res.send(await renderLayout({ title: `${doc.title} | Haru Laravel Preview`, body }));
    });
  });

  // AUTH / LOGIN (100% React AccountView auth card parity with peeking Bear/Panda/Fox + shy Cat + Butterfly + Google SVG)
  router.get('/login', async (_req, res) => {
    const body = `<div class="max-w-md mx-auto px-4 pt-16 sm:pt-20 pb-10 animate-fade-soft">
      <div class="relative rounded-[26px] bg-card border border-line p-8 pt-10 space-y-6 shadow-[var(--shadow-soft)]">
        ${renderWashiTape('striped', 'soft-3', 'w-24 absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-[1.5deg] z-20')}
        <button type="button" onclick="this.classList.remove('animate-sticker-pop'); void this.offsetWidth; this.classList.add('animate-sticker-pop');" class="absolute -top-9 left-6 z-20 cursor-pointer rounded-full transition-transform duration-200 hover:-translate-y-1">
          <span id="auth-m-login">${renderSticker(stickers, 'bear', 56)}</span>
          <span id="auth-m-register" class="hidden">${renderSticker(stickers, 'panda', 56)}</span>
          <span id="auth-m-reset" class="hidden">${renderSticker(stickers, 'fox', 56)}</span>
        </button>
        <div id="auth-cat-peek" class="pointer-events-none absolute -top-8 right-6 z-20 transition-transform duration-200" style="transform: rotate(6deg);">${renderSticker(stickers, 'cat', 48)}</div>
        <div class="pointer-events-none absolute -top-12 -right-2 z-20">${renderSticker(stickers, 'butterfly', 34, 'butterfly-idle-gentle')}</div>
        <div class="text-center space-y-1">
          <p id="auth-eyebrow" class="font-script text-3xl text-rose leading-none">welcome back</p>
          <h1 id="auth-title" class="font-display text-3xl font-semibold text-ink">Sign in</h1>
          <p class="text-xs text-muted">Accounts are strictly for adults 18+ to manage purchased downloads and invoices.</p>
        </div>
        <div class="space-y-2.5">
          <a href="${base}/account" class="w-full py-2.5 px-4 rounded-full bg-card border border-line hover:border-terracotta/50 hover:bg-blush/30 text-ink text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors">
            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/><path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"/><path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
            <span>Continue with Google</span>
          </a>
          <div class="flex items-center gap-3 pt-1"><span class="h-px flex-1 bg-line"></span><span class="text-[11px] uppercase tracking-wider text-muted">or use email</span><span class="h-px flex-1 bg-line"></span></div>
        </div>
        <form onsubmit="event.preventDefault(); location.href='${base}/account';" class="space-y-3.5">
          <input id="auth-name-inp" type="text" placeholder="Full name" class="hidden w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-sm focus:outline-none focus:border-primary" />
          <input type="email" required placeholder="Email address" class="w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-sm focus:outline-none focus:border-primary" />
          <input id="auth-pw-inp" type="password" required onfocus="setPwShy(true)" onblur="setPwShy(false)" placeholder="Password (6+ characters)" class="w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-sm focus:outline-none focus:border-primary" />
          <button id="auth-submit-btn" type="submit" class="w-full py-3 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer hover:bg-terracotta-dark">Sign in</button>
        </form>
        <a href="${base}/account" class="block text-center w-full py-2.5 rounded-full bg-cream border border-terracotta/40 text-xs font-medium text-terracotta hover:bg-blush/50 transition-colors">Continue with quick buyer account</a>
        <div class="text-center text-xs text-muted space-x-3 pt-2 border-t border-line">
          <button type="button" onclick="setAuthTab('login')" class="hover:text-terracotta cursor-pointer">Sign in</button>
          <button type="button" onclick="setAuthTab('register')" class="hover:text-terracotta cursor-pointer">Register</button>
          <button type="button" onclick="setAuthTab('reset')" class="hover:text-terracotta cursor-pointer">Forgot password</button>
        </div>
      </div>
      <script>
        let curAuth = 'login';
        function setPwShy(on){
          document.getElementById('auth-cat-peek').style.transform = on ? 'translateY(3px) rotate(-10deg) scale(1.04)' : 'rotate(6deg)';
          document.getElementById('auth-eyebrow').textContent = on ? 'your secret is safe' : curAuth==='register'?'hello, new friend':curAuth==='reset'?'no worries at all':'welcome back';
        }
        function setAuthTab(m){
          curAuth = m;
          ['login','register','reset'].forEach(k => document.getElementById('auth-m-'+k).classList.toggle('hidden', k!==m));
          document.getElementById('auth-name-inp').classList.toggle('hidden', m!=='register');
          document.getElementById('auth-pw-inp').classList.toggle('hidden', m==='reset');
          document.getElementById('auth-pw-inp').required = m!=='reset';
          document.getElementById('auth-title').textContent = m==='login'?'Sign in':m==='register'?'Create 18+ account':'Forgot password';
          document.getElementById('auth-submit-btn').textContent = m==='login'?'Sign in':m==='register'?'Create account':'Send reset link';
          setPwShy(false);
        }
      </script>
    </div>`;
    res.send(await renderLayout({ title: 'Sign In | Haru Laravel Preview', body }));
  });

  // ACCOUNT 7-TAB DASHBOARD (100% React AccountView parity)
  router.get('/account', async (_req, res) => {
    const sampleOrder = INITIAL_STATE.orders[0];
    const body = `<div class="max-w-7xl mx-auto px-4 sm:px-6 pt-10 space-y-8 animate-fade-soft">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-6">
        <div class="flex items-center gap-3.5">
          <div class="hidden sm:block shrink-0">${renderSticker(stickers, 'dog', 50)}</div>
          <div><p class="text-xs text-terracotta font-medium">Customer dashboard (18+ verified · Google)</p><h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink">Hello, ${esc(sampleOrder?.customerName || 'Ananya Menon')}</h1><p class="text-sm text-muted">${esc(sampleOrder?.customerEmail || 'ananya@example.in')}</p></div>
        </div>
        <a href="${base}/login" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cream border border-line text-xs font-medium text-muted hover:text-terracotta w-fit">${ICONS.logOut}<span>Sign out</span></a>
      </div>
      <div class="flex flex-wrap gap-1.5 p-1 bg-[#EFE7E0] rounded-full w-fit">
        ${[
          ['downloads', 'Downloads', ICONS.download],
          ['orders', 'Orders & Invoices', ICONS.fileText],
          ['wishlist', 'Wishlist (3)', ICONS.heart],
          ['reviews', 'My Reviews (1)', ICONS.star],
          ['profile', 'Profile', ICONS.user],
          ['security', 'Password & Delete', ICONS.keyRound],
          ['support', 'Tickets', ICONS.msgSquare],
        ]
          .map(([id, label, icon], i) => `<button type="button" onclick="setAccTab('${id}')" data-acctab="${id}" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${i === 0 ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}"><span class="w-3.5 h-3.5 inline-flex items-center justify-center">${icon}</span><span>${label}</span></button>`)
          .join('')}
      </div>
      <div data-accpane="downloads" class="space-y-4">
        ${allProducts.slice(0, 2).map((p) => `<div class="rounded-2xl bg-card border border-line p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[var(--shadow-soft)]"><div class="flex items-center gap-4"><img src="${esc(imgUrl(p.imageUrl))}" class="w-14 h-16 object-contain rounded-xl bg-cream border border-line p-1 shrink-0" /><div><div class="font-display text-lg font-semibold text-ink">${esc(p.title)}</div><div class="text-xs text-muted tabular-nums">Order ${esc(sampleOrder?.orderNumber || 'HR-2027-001')} · ${esc(p.format)} · 5 of 5 left</div></div></div><button type="button" onclick="showHaruToast('Signed PDF download started (preview)')" class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer shrink-0">${ICONS.download}<span>Download</span></button></div>`).join('')}
      </div>
      <div data-accpane="orders" class="hidden rounded-[24px] bg-card border border-line overflow-x-auto shadow-[var(--shadow-soft)]">
        <table class="w-full text-sm min-w-[600px]"><thead class="border-b border-line text-xs text-muted text-left bg-cream/60"><tr><th class="px-5 py-3.5 font-medium">Order #</th><th class="px-5 py-3.5 font-medium">Date</th><th class="px-5 py-3.5 font-medium">Status</th><th class="px-5 py-3.5 font-medium text-right">Total</th><th class="px-5 py-3.5 font-medium text-right">Invoice</th></tr></thead><tbody class="divide-y divide-line/60">${INITIAL_STATE.orders.map((o) => `<tr><td class="px-5 py-4 font-medium text-ink tabular-nums">${esc(o.orderNumber || o.id)}</td><td class="px-5 py-4 text-muted">${esc(o.createdAt.slice(0, 10))}</td><td class="px-5 py-4 capitalize text-xs font-medium text-olive">${esc(o.status)}</td><td class="px-5 py-4 text-right font-semibold tabular-nums">${inr(o.total)}</td><td class="px-5 py-4 text-right"><a href="${base}/invoice/${esc(o.id)}" class="text-xs font-medium text-terracotta hover:underline">View PDF</a></td></tr>`).join('')}</tbody></table>
      </div>
      <div data-accpane="wishlist" class="hidden grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">${allProducts.slice(0, 3).map((p, i) => renderProductCard(p, i)).join('')}</div>
      <div data-accpane="reviews" class="hidden space-y-3"><div class="rounded-2xl bg-card border border-line p-5 space-y-1.5"><div class="flex justify-between text-xs"><span class="font-semibold text-ink">${esc(allProducts[0].title)}</span><span class="text-olive">Published</span></div><p class="text-sm text-muted">Prints beautifully on 120gsm ivory paper — our morning routine feels so much calmer.</p></div></div>
      <div data-accpane="profile" class="hidden max-w-lg rounded-[24px] bg-card border border-line p-6 space-y-3 shadow-[var(--shadow-soft)]"><h2 class="font-display text-xl font-semibold text-ink">Profile details</h2><input value="${esc(sampleOrder?.customerName || 'Ananya Menon')}" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" /><input value="Bengaluru" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" /><input value="Karnataka" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" /><p class="text-xs text-olive">Saved automatically.</p></div>
      <div data-accpane="security" class="hidden grid grid-cols-1 lg:grid-cols-2 gap-6"><form onsubmit="event.preventDefault(); showHaruToast('Password updated (preview)');" class="rounded-[24px] bg-card border border-line p-6 space-y-3"><h2 class="font-display text-xl font-semibold text-ink">Change password</h2><input type="password" required placeholder="Current password" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" /><input type="password" required placeholder="New password (min 8 chars)" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" /><button type="submit" class="px-5 py-2.5 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer">Update password</button></form><form onsubmit="event.preventDefault(); showHaruToast('Deletion request logged (preview)');" class="rounded-[24px] bg-card border border-line p-6 space-y-3"><div class="flex items-center gap-2 text-terracotta">${ICONS.trash}<h2 class="font-display text-xl font-semibold">Request account deletion</h2></div><p class="text-xs text-muted">Under India privacy norms, submit a deletion request and our team will remove personal profile data while keeping statutory tax invoice records as required by law.</p><button type="submit" class="px-5 py-2.5 rounded-full bg-cream border border-terracotta/50 text-terracotta text-xs font-medium cursor-pointer">Submit deletion request</button></form></div>
      <div data-accpane="support" class="hidden max-w-xl"><form onsubmit="event.preventDefault(); showHaruToast('Support ticket submitted (preview)'); this.reset();" class="rounded-[24px] bg-card border border-line p-6 space-y-3"><h2 class="font-display text-xl font-semibold text-ink">New support ticket</h2><input required placeholder="Subject" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" /><textarea rows="4" required placeholder="How can we help?" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm"></textarea><button type="submit" class="px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer">Submit ticket</button></form></div>
      <script>
        window.setAccTab = function(id){
          document.querySelectorAll('[data-acctab]').forEach(b => { const a = b.getAttribute('data-acctab')===id; b.classList.toggle('bg-card',a); b.classList.toggle('text-ink',a); b.classList.toggle('shadow-sm',a); b.classList.toggle('text-muted',!a); });
          document.querySelectorAll('[data-accpane]').forEach(p => p.classList.toggle('hidden', p.getAttribute('data-accpane')!==id));
        };
      </script>
    </div>`;
    res.send(await renderLayout({ title: 'Account Dashboard | Haru Laravel Preview', body }));
  });

  // CHECKOUT (100% React CheckoutView parity with Razorpay Payment Modal)
  router.get('/checkout', async (_req, res) => {
    const sample = allProducts[0];
    const body = `<div class="max-w-5xl mx-auto px-4 sm:px-6 pt-10 space-y-8 animate-fade-soft">
      <div class="space-y-1"><p class="text-xs text-terracotta font-medium">Secure digital checkout</p><h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink">Checkout</h1></div>
      <form onsubmit="event.preventDefault(); document.getElementById('haru-pay-modal').classList.remove('hidden');" class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div class="lg:col-span-7 space-y-6">
          <div class="rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-[var(--shadow-soft)]">
            <h2 class="font-display text-xl font-semibold text-ink">Buyer details</h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label class="block text-xs text-muted mb-1">Full name</label><input type="text" required value="Ananya Menon" class="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink" /></div>
              <div><label class="block text-xs text-muted mb-1">Verified account email</label><input type="email" readonly value="ananya@example.in" class="w-full rounded-xl bg-cream/60 border border-line px-3.5 py-2.5 text-sm text-muted" /></div>
            </div>
            <label class="flex items-start gap-2.5 text-xs text-ink/85 bg-cream rounded-xl p-3.5 border border-line cursor-pointer"><input type="checkbox" required checked class="mt-0.5 accent-terracotta" /><span>I confirm I am 18 years or older. Prices, discounts, and order status are calculated exclusively by the server, and paid links expire after 30 days / 5 downloads.</span></label>
          </div>
          <div class="rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-[var(--shadow-soft)]">
            <label class="flex items-center justify-between cursor-pointer"><div><h2 class="font-display text-lg font-semibold text-ink">Optional GST invoice details</h2><p class="text-xs text-muted">Add your GSTIN if purchasing for a school, studio, or business.</p></div><input type="checkbox" onchange="document.getElementById('gst-fields').classList.toggle('hidden', !this.checked)" class="w-4 h-4 accent-terracotta" /></label>
            <div id="gst-fields" class="hidden grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <input placeholder="Business / School name" class="rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
              <input placeholder="GSTIN" class="rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
              <input value="Karnataka" placeholder="State" class="rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm" />
            </div>
          </div>
        </div>
        <aside class="lg:col-span-5 rounded-[24px] bg-card border border-line p-6 space-y-5 shadow-[var(--shadow-soft)] lg:sticky lg:top-28">
          <h2 class="font-display text-xl font-semibold text-ink">Order summary</h2>
          <div class="space-y-3 border-b border-line pb-4"><div class="flex items-start justify-between gap-3 text-sm"><div><div class="text-ink font-medium">${esc(sample.title)}</div><div class="text-xs text-muted">Digital copy · ${esc(sample.format)}</div></div><span class="tabular-nums font-medium text-ink">${inr(effectivePrice(sample))}</span></div></div>
          <div class="flex gap-2"><input id="co-coupon" placeholder="Coupon code (HARU10)" class="flex-1 min-w-0 rounded-full bg-cream border border-line px-4 py-2 text-xs text-ink" /><button type="button" onclick="showHaruToast(document.getElementById('co-coupon').value.toUpperCase()==='HARU10' ? 'Applied HARU10: 10% off' : 'Coupon checked (preview)');" class="px-4 py-2 rounded-full bg-cream border border-line text-xs font-medium text-ink cursor-pointer">Apply</button></div>
          <div class="flex justify-between text-base font-semibold text-ink pt-2 border-t border-line"><span>Total payable</span><span class="tabular-nums">${inr(effectivePrice(sample))}</span></div>
          <button type="submit" class="w-full py-3.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark cursor-pointer">Continue to pay ${inr(effectivePrice(sample))}</button>
          <div class="flex items-center justify-center gap-1.5 text-xs text-muted"><span class="text-olive">${ICONS.shieldCheck}</span><span>Test mode · No real card charged</span></div>
        </aside>
      </form>
      <div id="haru-pay-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
        <div class="fixed inset-0 bg-ink/45 backdrop-blur-[2px]" onclick="document.getElementById('haru-pay-modal').classList.add('hidden')"></div>
        <div class="relative z-10 w-full max-w-md rounded-[26px] bg-card border border-line overflow-hidden shadow-2xl">
          <div class="bg-ink text-card px-6 py-4 flex items-center justify-between"><div class="flex items-center gap-3"><img src="${base}/assets/brand/haru-icon.png" class="h-9 w-9 rounded-lg object-contain" /><div><div class="font-display text-base font-semibold">Haru Checkout</div><div class="text-xs opacity-80 tabular-nums">${inr(effectivePrice(sample))}</div></div></div><button type="button" onclick="document.getElementById('haru-pay-modal').classList.add('hidden')" class="p-1.5 rounded-full hover:bg-white/10 cursor-pointer">${ICONS.x}</button></div>
          <div class="p-6 space-y-4">
            <div class="grid grid-cols-2 gap-2">
              ${[[ICONS.smartphone, 'UPI / QR', true], [ICONS.creditCard, 'Card', false], [ICONS.landmark, 'Net Banking', false], [ICONS.wallet, 'Wallets', false]].map(([ic, l, act]) => `<button type="button" class="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-medium cursor-pointer ${act ? 'bg-blush/50 border-terracotta text-ink' : 'bg-cream border-line text-muted'}">${ic}<span>${l}</span></button>`).join('')}
            </div>
            <div class="flex flex-col gap-2">
              <a href="${base}/order-success" class="w-full text-center py-3 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark">Bypass &amp; Complete Order (${inr(effectivePrice(sample))})</a>
              <div class="grid grid-cols-2 gap-2">
                <a href="${base}/order-failed" class="text-center py-2 rounded-full bg-cream border border-line text-xs text-terracotta hover:border-terracotta">Simulate Failure</a>
                <button type="button" onclick="document.getElementById('haru-pay-modal').classList.add('hidden')" class="py-2 rounded-full bg-cream border border-line text-xs text-muted cursor-pointer">Cancel Payment</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>`;
    res.send(await renderLayout({ title: 'Checkout | Haru Laravel Preview', body }));
  });

  // ORDER SUCCESS / FAILED / PRINTABLE INVOICE
  router.get('/order-success', async (_req, res) => {
    const o = INITIAL_STATE.orders[0];
    const body = `<div class="max-w-3xl mx-auto px-4 sm:px-6 pt-12 space-y-8 animate-fade-soft">
      <div class="rounded-[26px] bg-card border border-line p-8 text-center space-y-3 shadow-[var(--shadow-soft)]">
        <div class="text-olive flex justify-center">${ICONS.checkCircle}</div>
        <p class="font-script text-3xl text-rose">thank you for inviting Haru in</p>
        <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink">Order ${esc(o.orderNumber || o.id)} confirmed</h1>
        <p class="text-sm text-muted">Payment verified. Your expiring download links are unlocked for <span class="text-ink font-medium">${esc(o.customerEmail)}</span>.</p>
        <div class="pt-2 flex flex-wrap justify-center gap-3">
          <a href="${base}/invoice/${esc(o.id)}" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-cream border border-line text-sm font-medium text-ink hover:border-terracotta">${ICONS.fileText}<span>View GST Invoice</span></a>
          <a href="${base}/account" class="px-5 py-2.5 rounded-full text-sm font-medium text-terracotta hover:underline">Open downloads vault</a>
        </div>
      </div>
    </div>`;
    res.send(await renderLayout({ title: 'Order Confirmed | Haru Laravel Preview', body }));
  });

  router.get('/order-failed', async (_req, res) => {
    const body = `<div class="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5 animate-fade-soft">
      <div class="rounded-[26px] bg-card border border-line p-8 space-y-4 shadow-[var(--shadow-soft)]">
        <p class="font-script text-3xl text-rose">payment did not go through</p>
        <h1 class="font-display text-3xl font-semibold text-ink">Order Payment Failed</h1>
        <p class="text-sm text-muted">No amount was charged and no download links were issued. Your cart items are safely saved so you can try again.</p>
        <div class="flex justify-center gap-3 pt-2"><a href="${base}/checkout" class="px-6 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium">Retry checkout</a><a href="${base}/shop" class="px-5 py-2.5 rounded-full bg-cream border border-line text-sm text-ink">Back to shop</a></div>
      </div>
    </div>`;
    res.send(await renderLayout({ title: 'Payment Failed | Haru Laravel Preview', body }));
  });

  router.get('/invoice/:orderId', async (req, res) => {
    const o = INITIAL_STATE.orders.find((x) => x.id === req.params.orderId) || INITIAL_STATE.orders[0];
    const body = `<div class="max-w-2xl mx-auto px-4 py-10">
      <div class="rounded-[24px] bg-card border border-line shadow-2xl overflow-hidden">
        <div class="px-6 py-4 border-b border-line flex items-center justify-between print:hidden">
          <span class="text-sm font-medium text-ink">Invoice ${esc(o.orderNumber || o.id)}</span>
          <button type="button" onclick="window.print()" class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer">${ICONS.printer}<span>Print / Save PDF</span></button>
        </div>
        <div id="printable-invoice" class="p-8 space-y-8 bg-card text-ink">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-line pb-6">
            <div class="space-y-2"><img src="${base}/assets/brand/haru-logo-horizontal.png" class="h-11 object-contain" /><div class="text-xs text-muted"><div>${esc(INITIAL_STATE.settings.businessLegalName)}</div><div>${esc(INITIAL_STATE.settings.studioCity)} · GSTIN: ${esc(INITIAL_STATE.settings.gstNumber)}</div></div></div>
            <div class="sm:text-right space-y-1 text-xs text-muted tabular-nums"><div class="font-display text-2xl font-semibold text-terracotta">Tax Invoice</div><div>Invoice #: <span class="text-ink font-medium">${esc(o.orderNumber || o.id)}</span></div><div>Status: <span class="text-olive font-semibold uppercase">${esc(o.status)}</span></div></div>
          </div>
          <div class="text-xs space-y-1"><div class="text-muted">Billed to</div><div class="text-sm font-semibold text-ink">${esc(o.customerName)}</div><div class="text-muted">${esc(o.customerEmail)}</div></div>
          <table class="w-full text-sm border-collapse"><thead><tr class="border-b border-line text-xs text-muted text-left"><th class="py-2.5">Edition</th><th class="py-2.5 text-right">Qty</th><th class="py-2.5 text-right">Amount</th></tr></thead><tbody class="divide-y divide-line/60">${(o.items || []).map((it) => `<tr><td class="py-3 font-medium">${esc(it.title)}</td><td class="py-3 text-right tabular-nums">${it.quantity}</td><td class="py-3 text-right tabular-nums font-medium">${inr(it.price * it.quantity)}</td></tr>`).join('')}</tbody></table>
          <div class="ml-auto max-w-xs space-y-2 text-sm border-t border-line pt-4"><div class="flex justify-between font-semibold text-base text-ink"><span>Total paid</span><span class="tabular-nums">${inr(o.total)}</span></div></div>
        </div>
      </div>
    </div>`;
    res.send(await renderLayout({ title: `Invoice ${o.orderNumber || o.id} | Haru`, body }));
  });

  // ADMIN STUDIO (Exact AdminSidebar.tsx Lucide SVG icons, groups MAIN/SALES/SYSTEM/TOOLS, collapsible/pinnable)
  router.get('/admin', async (req: Request, res: Response) => {
    const tab = String(req.query.tab || 'dashboard');
    type AdminNavItem = { id: string; label: string; icon: string; badge?: number; accent?: boolean };
    const groups: { heading: string; items: AdminNavItem[] }[] = [
      { heading: 'Main', items: [{ id: 'dashboard', label: 'Analytics', icon: ICONS.dashboard }, { id: 'products', label: 'Products', icon: ICONS.package }, { id: 'products', label: 'Coupons', icon: ICONS.ticket }] },
      { heading: 'Sales', items: [{ id: 'orders', label: 'Orders & Refunds', icon: ICONS.cart }, { id: 'reviews', label: 'Reviews', icon: ICONS.reviews, badge: reviews.length }, { id: 'crm', label: 'Customers CRM', icon: ICONS.users }, { id: 'support', label: 'Leads & Tickets', icon: ICONS.headphones, badge: tickets.length }] },
      { heading: 'System', items: [{ id: 'emails', label: 'Email Log', icon: ICONS.mail, badge: emailLogs.length }, { id: 'seo', label: 'SEO & Redirects', icon: ICONS.globe }, { id: 'staff', label: 'Staff & Deletions', icon: ICONS.shield }, { id: 'branding', label: 'Settings & Theme', icon: ICONS.settings }] },
      { heading: 'Tools', items: [{ id: 'assistant', label: 'AI Assistant', icon: ICONS.sparkles, accent: true }] },
    ];
    const allNav = groups.flatMap((g) => g.items);
    const pageTitle = allNav.find((n) => n.id === tab)?.label || 'Analytics';

    const sidebarHtml = `
      <div id="haru-admin-mob-backdrop" class="hidden lg:hidden fixed inset-0 z-40 bg-ink/45 backdrop-blur-[2px]" onclick="closeAdminDrawer()"></div>
      <aside id="haru-admin-sidebar" onmouseenter="adminSidebarEnter()" onmouseleave="adminSidebarLeave()" class="fixed lg:sticky top-0 lg:top-5 left-0 bottom-0 lg:bottom-auto z-50 lg:z-20 w-[260px] lg:w-[90px] -translate-x-full lg:translate-x-0 transition-[width,transform] duration-[250ms] ease-out shrink-0 rounded-r-[28px] lg:rounded-[28px] bg-sidebar text-sidebar-text flex flex-col shadow-[0_18px_40px_-14px_rgba(61,48,40,0.45)] lg:self-start lg:h-[calc(100vh-2.5rem)] overflow-hidden">
        <div class="shrink-0 flex items-center justify-between gap-2 px-4 pt-5 pb-4 border-b border-cream/10">
          <a href="${base}/admin" class="flex items-center gap-2.5 min-w-0">
            <img src="${base}/assets/brand/haru-icon.png" alt="Haru" class="haru-adm-abbr w-11 h-11 rounded-2xl object-cover shadow-sm ring-1 ring-cream/20 shrink-0" />
            <span class="haru-adm-label hidden flex-col items-start min-w-0">
              <img src="${base}/assets/brand/haru-logo-light.png" alt="Haru 하루" class="h-11 w-auto max-w-[164px] object-contain" />
              <span class="pl-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-sidebar-text/60">Admin Studio</span>
            </span>
          </a>
          <button type="button" id="haru-adm-pin" onclick="toggleAdminPin()" aria-label="Pin sidebar open" class="haru-adm-label hidden w-8 h-8 rounded-full inline-flex items-center justify-center text-cream/75 hover:text-cream hover:bg-white/10 cursor-pointer shrink-0">${ICONS.pin}</button>
        </div>
        <nav class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-4 space-y-5">
          ${groups
            .map(
              (g, gi) => `<div class="space-y-1">
                <div class="haru-adm-label hidden px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream/45 whitespace-nowrap">${esc(g.heading)}</div>
                ${gi > 0 ? `<div class="haru-adm-abbr w-8 h-px bg-cream/15 mx-auto mb-2.5"></div>` : ''}
                ${g.items
                  .map(
                    (n) => `<a href="${base}/admin?tab=${n.id}" title="${esc(n.label)}" class="relative flex items-center gap-3 px-3.5 py-2.5 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap ${tab === n.id && n.label !== 'Coupons' ? 'bg-cream text-ink shadow-sm' : (n as { accent?: boolean }).accent ? 'text-rose hover:text-cream hover:bg-white/10' : 'text-cream/75 hover:text-cream hover:bg-white/10'}">
                      ${n.icon}
                      <span class="haru-adm-label hidden flex-1 truncate">${esc(n.label)}</span>
                      ${typeof n.badge === 'number' && n.badge > 0 ? `<span class="haru-adm-label hidden px-2 py-0.5 rounded-full text-[10px] font-semibold leading-none ${tab === n.id ? 'bg-ink text-cream' : 'bg-cream/15 text-cream'}">${n.badge}</span>` : ''}
                    </a>`
                  )
                  .join('')}
              </div>`
            )
            .join('')}
        </nav>
        <div class="shrink-0 border-t border-cream/10 p-3 space-y-2">
          <div class="flex items-center gap-3 px-2 py-1.5">
            <span class="w-10 h-10 rounded-full bg-blush text-ink font-semibold text-sm inline-flex items-center justify-center border-2 border-cream/25 shrink-0">H</span>
            <div class="haru-adm-label hidden min-w-0"><div class="text-xs font-semibold text-cream truncate">Haru Owner</div><div class="text-[11px] text-cream/60 truncate">hello@harupaper.in</div></div>
          </div>
          <div class="flex gap-2">
            <a href="${base}/" class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-white/10 text-cream/85 hover:text-cream hover:bg-white/15 text-xs font-medium whitespace-nowrap">${ICONS.store}<span class="haru-adm-label hidden">Store</span></a>
            <a href="${base}/login" class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-terracotta/90 text-white hover:bg-terracotta text-xs font-medium whitespace-nowrap">${ICONS.logOut}<span class="haru-adm-label hidden">Log out</span></a>
          </div>
        </div>
      </aside>`;

    let mainContent = '';
    if (tab === 'dashboard') {
      mainContent = `<section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="rounded-[22px] bg-blush/55 border border-line p-5"><p class="text-[11px] font-medium text-muted">Total Paid Revenue</p><p class="font-display text-2xl font-semibold text-ink mt-1 tabular-nums">₹${INITIAL_STATE.orders.reduce((a, o) => a + (o.total || 0), 0).toLocaleString('en-IN')}</p><p class="text-[11px] text-muted mt-1">${INITIAL_STATE.orders.length} seeded orders</p></div>
        <div class="rounded-[22px] bg-sage/55 border border-line p-5"><p class="text-[11px] font-medium text-muted">Catalog Products</p><p class="font-display text-2xl font-semibold text-ink mt-1 tabular-nums">${allProducts.length}</p><p class="text-[11px] text-muted mt-1">${allProducts.length} published live</p></div>
        <div class="rounded-[22px] bg-soft-yellow/65 border border-line p-5"><p class="text-[11px] font-medium text-muted">Customers &amp; Leads</p><p class="font-display text-2xl font-semibold text-ink mt-1 tabular-nums">${crmCustomers.length}</p><p class="text-[11px] text-muted mt-1">${leads.length} newsletter leads</p></div>
        <div class="rounded-[22px] bg-soft-4 border border-line p-5"><p class="text-[11px] font-medium text-muted">Open Tickets</p><p class="font-display text-2xl font-semibold text-ink mt-1 tabular-nums">${tickets.length}</p><p class="text-[11px] text-muted mt-1">${reviews.length} reviews</p></div>
      </section>
      <section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-3">
        <h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">Studio Activity</h2>
        <ul class="space-y-2 text-xs">${activities.slice(0, 8).map((a) => `<li class="rounded-xl bg-cream border border-line px-3 py-2"><p class="text-ink font-medium">${esc(a.action)}</p><p class="text-[11px] text-muted mt-0.5">${esc(a.actor)} · ${esc(a.timestamp)}</p></li>`).join('')}</ul>
      </section>`;
    } else if (tab === 'products') {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-4">
        <h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">Catalog (${allProducts.length})</h2>
        <div class="overflow-x-auto"><table class="w-full text-xs text-left"><thead class="text-muted border-b border-line"><tr><th class="py-2 pr-3">Product</th><th class="py-2 pr-3">Category</th><th class="py-2 pr-3">Price</th><th class="py-2">Status</th></tr></thead><tbody class="divide-y divide-line">${allProducts.map((p) => `<tr><td class="py-2.5 pr-3 flex items-center gap-3"><img src="${esc(imgUrl(p.imageUrl))}" class="w-9 h-11 object-contain rounded bg-cream border border-line shrink-0" /><div><p class="font-semibold text-ink">${esc(p.title)}</p><p class="text-[11px] text-muted">${p.pages}p · ${esc(p.format)}</p></div></td><td class="py-2.5 pr-3 text-muted capitalize">${esc(p.category)}</td><td class="py-2.5 pr-3 tabular-nums font-medium">${p.isFree ? 'Free' : inr(effectivePrice(p))}</td><td class="py-2.5"><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sage/70 text-ink">published</span></td></tr>`).join('')}</tbody></table></div>
      </section>
      <section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-3"><h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">Coupons</h2><div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">${coupons.map((c) => `<div class="rounded-2xl bg-cream border border-line p-4"><p class="font-mono font-semibold text-sm text-ink">${esc(c.code)}</p><p class="text-muted">${c.discountPercent}% off · Min ${inr(c.minOrder)}</p></div>`).join('')}</div></section>`;
    } else if (tab === 'orders') {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-3"><h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">Orders &amp; Refunds</h2><div class="overflow-x-auto"><table class="w-full text-xs text-left"><thead class="text-muted border-b border-line"><tr><th class="py-2 pr-3">Order</th><th class="py-2 pr-3">Customer</th><th class="py-2 pr-3">Total</th><th class="py-2">Invoice</th></tr></thead><tbody class="divide-y divide-line">${INITIAL_STATE.orders.map((o) => `<tr><td class="py-2.5 pr-3 font-mono">${esc(o.orderNumber || o.id)}</td><td class="py-2.5 pr-3">${esc(o.customerName)}</td><td class="py-2.5 pr-3 tabular-nums font-semibold">${inr(o.total)}</td><td class="py-2.5"><a href="${base}/invoice/${esc(o.id)}" class="text-terracotta hover:underline">Tax PDF</a></td></tr>`).join('')}</tbody></table></div></section>`;
    } else if (tab === 'branding') {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-6 shadow-[var(--shadow-soft)] space-y-5"><div><h2 class="font-display text-xl font-semibold text-ink">Theme Control (Live Preview Switcher)</h2><p class="text-xs text-muted mt-0.5">Click any preset to switch CSS variables across both Admin Studio and the Storefront preview.</p></div><div class="grid grid-cols-1 md:grid-cols-3 gap-3">${Object.entries(THEME_PRESETS).map(([id, p]) => `<a href="${base}/set-theme?preset=${id}" class="text-left rounded-2xl p-4 border transition-all space-y-2 ${previewPreset === id ? 'border-terracotta ring-2 ring-terracotta/20 bg-cream' : 'border-line bg-card hover:border-terracotta/50'}"><span class="font-display text-base font-semibold text-ink block">${esc(p.name)}</span><span class="text-[11px] text-muted block leading-snug">${esc(p.description)}</span><div class="flex items-center gap-1.5 pt-1">${['background', 'primary', 'accent', 'soft_1', 'soft_2', 'soft_3', 'text'].map((sw) => `<span class="w-5 h-5 rounded-full border border-line" style="background-color:${p.tokens[sw]}"></span>`).join('')}</div></a>`).join('')}</div></section>`;
    } else if (tab === 'reviews') {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-3"><h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">Reviews (${reviews.length})</h2>${reviews.map((r) => `<div class="rounded-2xl bg-cream border border-line p-4 text-xs space-y-1"><div class="flex items-center gap-2"><span class="font-semibold text-ink">${esc(r.author)}</span><span class="text-terracotta">${'★'.repeat(r.rating)}</span></div><p class="text-ink/85">${esc(r.comment)}</p></div>`).join('')}</section>`;
    } else if (tab === 'crm') {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-3"><h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">Customers CRM (${crmCustomers.length})</h2>${crmCustomers.map((c) => `<div class="rounded-xl bg-cream border border-line px-4 py-3 flex justify-between text-xs"><div><p class="font-semibold text-ink">${esc(c.name)}</p><p class="text-muted">${esc(c.email)}</p></div><span class="px-2.5 py-0.5 self-center rounded-full bg-soft-4 text-[10px] font-medium">${esc(c.segment)}</span></div>`).join('')}</section>`;
    } else if (tab === 'support') {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-3"><h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">Tickets (${tickets.length}) &amp; Leads (${leads.length})</h2>${tickets.map((t) => `<div class="rounded-2xl bg-cream border border-line p-4 text-xs space-y-1"><p class="font-semibold text-ink">${esc(t.subject)}</p><p class="text-muted">${esc(t.name)} · ${esc(t.email)}</p><p class="text-ink/85">${esc(t.message)}</p></div>`).join('')}</section>`;
    } else if (tab === 'emails') {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-3"><h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">Email Log (${emailLogs.length})</h2>${emailLogs.map((e) => `<div class="rounded-xl bg-cream border border-line px-4 py-2.5 text-xs flex justify-between gap-2"><div><p class="font-semibold text-ink">${esc(e.subject)}</p><p class="text-muted">${esc(e.to)}</p></div><span class="text-muted shrink-0">${esc(e.sentAt)}</span></div>`).join('')}</section>`;
    } else if (tab === 'seo') {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-3"><h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">SEO Pages (${seoEntries.length}) &amp; Redirects (${redirects.length})</h2>${seoEntries.map((s) => `<div class="rounded-xl bg-cream border border-line px-4 py-2.5 text-xs"><p class="font-mono text-terracotta">${esc(s.slug)}</p><p class="font-semibold text-ink">${esc(s.metaTitle)}</p></div>`).join('')}</section>`;
    } else if (tab === 'staff') {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-5 shadow-[var(--shadow-soft)] space-y-3"><h2 class="font-display text-lg font-semibold text-ink border-b border-line pb-3">Staff &amp; Data Deletions</h2><div class="rounded-xl bg-cream border border-line px-4 py-3 text-xs flex justify-between"><div><p class="font-semibold text-ink">Haru Owner</p><p class="text-muted">Seeded from .env ADMIN_EMAIL</p></div><span class="px-2.5 py-0.5 self-center rounded-full bg-sage/70 text-[10px] font-semibold uppercase">owner</span></div></section>`;
    } else {
      mainContent = `<section class="rounded-[24px] bg-card border border-line p-6 shadow-[var(--shadow-soft)] space-y-4 text-xs"><h2 class="font-display text-xl font-semibold text-ink">Haru Copy Assistant (Server-Side)</h2><p class="text-muted leading-relaxed">In live Laravel, this calls <code>POST /admin/ai-suggest</code> using your server-side <code>GEMINI_API_KEY</code> (with a deterministic studio fallback if unset).</p><div class="rounded-2xl bg-blush/45 border border-line p-4 space-y-1.5"><p class="font-semibold text-ink">Sample generated subtitle:</p><p class="text-ink/85">14 print-ready A4 pages crafted in calm pastel tones for Indian homes and tablets.</p></div></section>`;
    }

    const body = `<div class="min-h-screen bg-cream text-ink p-3 sm:p-5 lg:p-6 font-admin" style="font-family:var(--font-admin)">
      <div class="max-w-[1440px] mx-auto flex flex-col lg:flex-row gap-5 items-stretch">
        ${sidebarHtml}
        <div class="flex-1 min-w-0 space-y-5">
          <header class="flex flex-wrap items-center justify-between gap-3 bg-card rounded-[24px] border border-line px-5 py-4 shadow-[var(--shadow-soft)]">
            <div class="flex items-center gap-3">
              <button type="button" onclick="openAdminDrawer()" aria-label="Open menu" class="lg:hidden w-9 h-9 rounded-full bg-ink text-cream inline-flex items-center justify-center cursor-pointer">${ICONS.menu}</button>
              <div><p class="text-[11px] uppercase tracking-[0.16em] text-muted">Haru Admin Studio</p><h1 class="font-display text-2xl font-semibold text-ink">${esc(pageTitle)}</h1></div>
            </div>
            <a href="${base}/" class="px-4 py-2 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:border-terracotta">View Storefront →</a>
          </header>
          ${mainContent}
        </div>
      </div>
      <script>
        (function() {
          const PIN_KEY = 'haru_admin_sidebar_pinned';
          const sb = document.getElementById('haru-admin-sidebar');
          const bg = document.getElementById('haru-admin-mob-backdrop');
          let pinned = false;
          try { pinned = localStorage.getItem(PIN_KEY) === 'true'; } catch {}
          let hovered = false, timer = null;
          function sync() {
            const exp = pinned || hovered || window.innerWidth < 1024;
            if (window.innerWidth >= 1024) sb.style.width = exp ? '260px' : '90px';
            document.querySelectorAll('.haru-adm-label').forEach((el) => { el.classList.toggle('hidden', !exp); if (el.classList.contains('flex-col')) el.classList.toggle('flex', exp); });
            document.querySelectorAll('.haru-adm-abbr').forEach((el) => el.classList.toggle('hidden', exp));
            const pBtn = document.getElementById('haru-adm-pin');
            if (pBtn) { pBtn.classList.toggle('bg-cream', pinned); pBtn.classList.toggle('text-ink', pinned); }
          }
          window.adminSidebarEnter = function() { if (window.innerWidth < 1024) return; clearTimeout(timer); hovered = true; sync(); };
          window.adminSidebarLeave = function() { if (window.innerWidth < 1024) return; clearTimeout(timer); timer = setTimeout(() => { hovered = false; sync(); }, 180); };
          window.toggleAdminPin = function() { pinned = !pinned; try { localStorage.setItem(PIN_KEY, String(pinned)); } catch {} sync(); };
          window.openAdminDrawer = function() { sb.classList.remove('-translate-x-full'); bg.classList.remove('hidden'); sync(); };
          window.closeAdminDrawer = function() { sb.classList.add('-translate-x-full'); bg.classList.add('hidden'); };
          window.addEventListener('resize', sync);
          sync();
        })();
      </script>
    </div>`;

    res.send(await renderLayout({ title: `${pageTitle} | Admin Studio · Haru Preview`, body, chrome: false }));
  });

  // 404 FALLBACK (100% React InfoViews not-found parity)
  router.use(async (_req, res) => {
    const body = `<div class="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5 animate-fade-soft">
      <img src="${base}/assets/brand/haru-icon.png" alt="Haru" class="h-20 mx-auto object-contain" />
      <p class="font-script text-3xl text-rose">oh, a wandering page</p>
      <h1 class="font-display text-4xl font-semibold text-ink">Page not found (404)</h1>
      <a href="${base}/" class="inline-block px-6 py-3 rounded-full bg-terracotta text-white text-sm font-medium">Back to Home</a>
    </div>`;
    res.status(404).send(await renderLayout({ title: '404 | Haru Laravel Preview', body }));
  });

  return router;
}
