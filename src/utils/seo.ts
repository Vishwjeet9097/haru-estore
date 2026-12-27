import { JournalPost, Product, RouteView, SiteSettings } from '../types';

const NOINDEX_ROUTES: RouteView[] = ['admin', 'checkout', 'account', 'order-success', 'order-failed'];

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLink(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function setJsonLd(schemas: Array<Record<string, unknown>>) {
  document.head.querySelectorAll('script[data-haru-jsonld="1"]').forEach((n) => n.remove());
  for (const schema of schemas) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-haru-jsonld', '1');
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
  }
}

export function updateDocumentSeo(opts: {
  route: RouteView;
  settings: SiteSettings;
  product?: Product | null;
  post?: JournalPost | null;
}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const { route, settings, product, post } = opts;
  const origin = window.location.origin;
  const pathname = window.location.pathname || '/';
  const params = new URLSearchParams(window.location.search);
  const siteName = `${settings.brandName || 'Vishu'} eStore`;

  const isPrivatePath =
    NOINDEX_ROUTES.includes(route) ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/cart') ||
    pathname.startsWith('/downloads') ||
    params.has('q');

  let title = `${siteName} | Digital Planners, 2027 Calendars & Printables`;
  let description =
    "Cute digital planners, 2027 calendars, kids' learning printables and e-books. Instant PDF download from Vishu eStore.";
  let ogImage = `${origin}/vishu-share-1200x630.jpg`;
  let ogImageAlt = `${siteName} — ${settings.tagline || 'Little things for lovely days.'}`;
  let ogType = 'website';
  const canonical = `${origin}${pathname}`;
  const schemas: Array<Record<string, unknown>> = [];

  if (route === 'home') {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: siteName,
      url: `${origin}/`,
      logo: `${origin}/icon-512.png`,
      email: settings.supportEmail || 'support@vishuestore.com',
    });
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteName,
      url: `${origin}/`,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${origin}/shop?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    });
  } else if (route === 'product' && product) {
    title = product.metaTitle || `${product.title} | ${siteName}`;
    description = product.metaDescription || product.subtitle || product.description;
    ogType = 'product';
    if (product.imageUrl) {
      ogImage = product.imageUrl.startsWith('http')
        ? product.imageUrl
        : `${origin}/${product.imageUrl.replace(/^\/+/, '')}`;
    }

    const approvedReviews = (product.reviews || []).filter((r) => r.approved);
    const productSchema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description: description.slice(0, 300),
      image: [ogImage],
      sku: product.id,
      brand: { '@type': 'Brand', name: siteName },
      category: product.category,
      url: canonical,
      offers: {
        '@type': 'Offer',
        url: canonical,
        priceCurrency: 'INR',
        price: String(product.effectivePrice ?? (product.isFreeNow ? 0 : (product.salePrice ?? product.price))),
        availability: 'https://schema.org/InStock',
      },
    };
    if (approvedReviews.length > 0) {
      const avg =
        approvedReviews.reduce((sum, r) => sum + r.rating, 0) / approvedReviews.length;
      productSchema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: avg.toFixed(2),
        reviewCount: String(approvedReviews.length),
      };
    }

    schemas.push(productSchema);
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'Shop', item: `${origin}/shop` },
        { '@type': 'ListItem', position: 3, name: product.title, item: canonical },
      ],
    });
  } else if (route === 'article' && post) {
    title = `${post.title} | ${settings.brandName || 'Vishu'} Journal`;
    description = post.excerpt || description;
    ogType = 'article';
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description: description.slice(0, 300),
      author: { '@type': 'Organization', name: post.author || siteName },
      publisher: { '@type': 'Organization', name: siteName },
    });
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'Journal', item: `${origin}/journal` },
        { '@type': 'ListItem', position: 3, name: post.title, item: canonical },
      ],
    });
  } else if (!isPrivatePath) {
    const label = pathname
      .replace(/^\/+|\/+$/g, '')
      .replace(/[-/]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    title = label ? `${label} | ${siteName}` : title;
    if (label) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: label, item: canonical },
        ],
      });
    }
  }

  document.title = title;
  setMeta('name', 'description', description.slice(0, 160));
  setMeta('name', 'robots', isPrivatePath ? 'noindex, nofollow' : 'index, follow');
  setMeta('name', 'theme-color', '#A9543F');
  setMeta('property', 'og:site_name', siteName);
  setMeta('property', 'og:locale', 'en_IN');
  setMeta('property', 'og:type', ogType);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description.slice(0, 160));
  setMeta('property', 'og:url', canonical);
  setMeta('property', 'og:image', ogImage);
  setMeta('property', 'og:image:secure_url', ogImage);
  setMeta('property', 'og:image:alt', ogImageAlt);
  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description.slice(0, 160));
  setMeta('name', 'twitter:image', ogImage);
  setMeta('name', 'twitter:image:alt', ogImageAlt);

  setLink('canonical', canonical);
  setLink('alternate', canonical, 'en');
  setLink('alternate', canonical, 'x-default');
  setJsonLd(schemas);
}
