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
    "Shop cute digital planners, 2027 calendars, kids' printables and e-books from Vishu eStore. Instant PDF downloads for home and tablet.";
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
      alternateName: 'VishuEStore',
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
    const seenImgs = new Set<string>();
    const imageObjects: Array<Record<string, unknown>> = [];
    [product.imageUrl, ...(product.galleryUrls || [])]
      .filter((u): u is string => Boolean(u && u.trim()))
      .forEach((rawUrl, idx) => {
        const abs = rawUrl.startsWith('http') ? rawUrl : `${origin}/${rawUrl.replace(/^\/+/, '')}`;
        if (seenImgs.has(abs)) return;
        seenImgs.add(abs);
        imageObjects.push({
          '@type': 'ImageObject',
          contentURL: abs,
          thumbnail: abs,
          author: siteName,
          description:
            idx === 0
              ? product.imageAlt || `${product.title} — ${siteName}`
              : `${product.title} — inside preview page ${idx} | ${siteName}`,
        });
      });

    const productSchema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description: description.slice(0, 300),
      image: imageObjects.length > 0 ? imageObjects : [ogImage],
      sku: product.id,
      brand: { '@type': 'Brand', name: siteName, logo: `${origin}/icon-512.png` },
      category: product.category,
      url: canonical,
      offers: {
        '@type': 'Offer',
        url: canonical,
        priceCurrency: 'INR',
        price: String(product.effectivePrice ?? (product.isFreeNow ? 0 : (product.salePrice ?? product.price))),
        availability: 'https://schema.org/InStock',
        shippingDetails: {
          '@type': 'OfferShippingDetails',
          shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'INR' },
        },
        hasMerchantReturnPolicy: {
          '@type': 'MerchantReturnPolicy',
          applicableCountry: ['IN', 'US', 'CA', 'DE'],
          returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
          merchantReturnDays: 7,
          returnMethod: 'https://schema.org/ReturnByMail',
          returnFees: 'https://schema.org/FreeReturn',
        },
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
      productSchema.review = approvedReviews.slice(0, 10).map((r) => ({
        '@type': 'Review',
        reviewRating: { '@type': 'Rating', ratingValue: String(r.rating), bestRating: '5' },
        author: { '@type': 'Person', name: r.author || 'Verified Buyer' },
        reviewBody: String(r.comment || '').slice(0, 500),
      }));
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
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: `How do I receive ${product.title}?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'This is a 100% digital download. Immediately after payment confirmation, your signed PDF download links appear on the confirmation screen, in Account > Downloads, and in your order email with zero shipping charges.',
          },
        },
        {
          '@type': 'Question',
          name: 'Can I print or use this on a tablet?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. All Vishu eStore PDFs are designed for easy home printing and digital annotation on tablets (iPad/GoodNotes, Android, and PDF readers).',
          },
        },
        {
          '@type': 'Question',
          name: 'Can I resell or share the files I purchase?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No. Digital files from Vishu eStore are for personal, family, or single-classroom use only and may not be resold, redistributed, or uploaded publicly.',
          },
        },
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
  setMeta('name', 'robots', isPrivatePath ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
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
