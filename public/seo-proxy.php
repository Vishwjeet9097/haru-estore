<?php
/**
 * Vishu eStore — First-HTML SEO & Link Preview Injector for Hostinger Shared Hosting
 *
 * Hostinger serves the frontend build statically from public_html without Node.js.
 * .htaccess routes HTML page requests here so WhatsApp, Facebook, X/Twitter, Slack,
 * Telegram, and Googlebot receive complete page-specific meta tags, Open Graph tags,
 * Twitter Card tags, canonical URLs, JSON-LD, and real HTTP 404 statuses in the FIRST HTML.
 */

declare(strict_types=1);

$SITE_ORIGIN = 'https://vishuestore.com';
$API_ORIGIN = 'https://backend.vishuestore.com';
$SITE_NAME = 'Vishu eStore';
$HOME_TITLE = 'Vishu eStore | Digital Planners, 2027 Calendars & Printables';
$HOME_DESC = "Shop cute digital planners, 2027 calendars, kids' printables and e-books from Vishu eStore. Instant PDF downloads for home and tablet.";
$DEFAULT_SHARE_IMAGE = $SITE_ORIGIN . '/vishu-share-1200x630.jpg';
$DEFAULT_SHARE_ALT = 'Vishu eStore — Little things for lovely days.';
$CACHE_TTL = 300; // 5 minutes

$requestUri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
$parsedUrl = parse_url($requestUri);
$path = '/' . ltrim((string) ($parsedUrl['path'] ?? '/'), '/');
$path = $path === '//' ? '/' : $path;
$queryString = (string) ($parsedUrl['query'] ?? '');
parse_str($queryString, $query);

// Strip trailing slash except root
if ($path !== '/' && str_ends_with($path, '/')) {
    $path = rtrim($path, '/');
}

// Always serve fresh live sitemap.xml from backend (tries dynamic API route first so static files can never shadow it)
if ($path === '/sitemap.xml') {
    $candidates = [
        $API_ORIGIN . '/api/v1/sitemap.xml?t=' . time(),
        $API_ORIGIN . '/sitemap.xml?t=' . time(),
    ];
    $xml = '';

    foreach ($candidates as $sitemapUrl) {
        if (function_exists('curl_init')) {
            $ch = curl_init($sitemapUrl);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_TIMEOUT => 6,
                CURLOPT_CONNECTTIMEOUT => 3,
                CURLOPT_HTTPHEADER => ['Accept: application/xml, text/xml', 'Cache-Control: no-cache'],
                CURLOPT_USERAGENT => 'VishuSeoProxy/1.0',
            ]);
            $result = curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if ($code === 200 && is_string($result) && str_contains($result, '<urlset')) {
                $xml = $result;
                break;
            }
        } else {
            $ctx = stream_context_create([
                'http' => [
                    'timeout' => 6,
                    'ignore_errors' => true,
                    'header' => "Accept: application/xml, text/xml\r\nCache-Control: no-cache\r\nUser-Agent: VishuSeoProxy/1.0\r\n",
                ],
            ]);
            $result = @file_get_contents($sitemapUrl, false, $ctx);
            if (is_string($result) && str_contains($result, '<urlset')) {
                $xml = $result;
                break;
            }
        }
    }

    if ($xml === '') {
        $fallbackFile = __DIR__ . '/sitemap.xml';
        if (is_file($fallbackFile)) {
            $xml = (string) file_get_contents($fallbackFile);
        }
    }

    if ($xml !== '') {
        http_response_code(200);
        header('Content-Type: application/xml; charset=UTF-8');
        header('Cache-Control: no-cache, must-revalidate');
        echo $xml;
        exit;
    }

    http_response_code(404);
    header('Content-Type: text/plain; charset=UTF-8');
    echo 'Sitemap unavailable';
    exit;
}

function h(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function absUrl(string $url, string $siteOrigin): string
{
    $url = trim($url);
    if ($url === '') {
        return $siteOrigin . '/vishu-share-1200x630.jpg';
    }
    if (preg_match('#^https?://#i', $url)) {
        return $url;
    }
    return $siteOrigin . '/' . ltrim($url, '/');
}

function fetchJsonCached(string $url, int $ttl): array
{
    $cacheDir = rtrim(sys_get_temp_dir(), '/\\') . '/vishu_seo_cache';
    if (!is_dir($cacheDir)) {
        @mkdir($cacheDir, 0755, true);
    }
    $cacheFile = $cacheDir . '/' . sha1($url) . '.json';

    if (is_file($cacheFile) && (time() - (int) filemtime($cacheFile)) < $ttl) {
        $raw = @file_get_contents($cacheFile);
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }
    }

    $status = 0;
    $body = '';

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_TIMEOUT => 4,
            CURLOPT_CONNECTTIMEOUT => 3,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
            CURLOPT_USERAGENT => 'VishuSeoProxy/1.0',
        ]);
        $result = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if (is_string($result)) {
            $body = $result;
        }
    } else {
        $ctx = stream_context_create([
            'http' => [
                'timeout' => 4,
                'ignore_errors' => true,
                'header' => "Accept: application/json\r\nUser-Agent: VishuSeoProxy/1.0\r\n",
            ],
        ]);
        $result = @file_get_contents($url, false, $ctx);
        if (is_string($result)) {
            $body = $result;
        }
        $headers = function_exists('http_get_last_response_headers')
            ? (http_get_last_response_headers() ?? [])
            : [];
        if (isset($headers[0]) && preg_match('#\s(\d{3})\s#', (string) $headers[0], $m)) {
            $status = (int) $m[1];
        }
    }

    $payload = ['status' => $status, 'data' => json_decode($body, true)];
    if ($status === 200 || $status === 404) {
        @file_put_contents($cacheFile, json_encode($payload));
    }

    return $payload;
}

function stripExistingHeadTags(string $html): string
{
    $patterns = [
        '/<title\b[^>]*>.*?<\/title>/is',
        '/<meta\b[^>]*\bname=["\'](?:description|robots|twitter:[^"\']+)["\'][^>]*>/is',
        '/<meta\b[^>]*\bproperty=["\']og:[^"\']+["\'][^>]*>/is',
        '/<link\b[^>]*\brel=["\']canonical["\'][^>]*>/is',
        '/<link\b[^>]*\brel=["\']alternate["\'][^>]*\bhreflang=["\'][^"\']+["\'][^>]*>/is',
        '/<script\b[^>]*\btype=["\']application\/ld\+json["\'][^>]*>.*?<\/script>/is',
    ];
    foreach ($patterns as $pattern) {
        $html = (string) preg_replace($pattern, '', $html);
    }
    return $html;
}

function imageMimeFromUrl(string $url): string
{
    $path = strtolower((string) (parse_url($url, PHP_URL_PATH) ?? ''));
    if (str_ends_with($path, '.png')) {
        return 'image/png';
    }
    if (str_ends_with($path, '.webp')) {
        return 'image/webp';
    }
    if (str_ends_with($path, '.avif')) {
        return 'image/avif';
    }
    return 'image/jpeg';
}

$privatePrefixes = [
    '/admin', '/dashboard', '/login', '/register',
    '/cart', '/checkout', '/account', '/downloads',
    '/order-success', '/order-failed',
];
$isNoIndex = isset($query['q']) && trim((string) $query['q']) !== '';
foreach ($privatePrefixes as $prefix) {
    if ($path === $prefix || str_starts_with($path, $prefix . '/')) {
        $isNoIndex = true;
        break;
    }
}

$httpStatus = 200;
$canonical = $SITE_ORIGIN . ($path === '/' ? '/' : $path);
$title = $HOME_TITLE;
$description = $HOME_DESC;
$ogType = 'website';
$ogImage = $DEFAULT_SHARE_IMAGE;
$ogImageWidth = '1200';
$ogImageHeight = '630';
$ogImageAlt = $DEFAULT_SHARE_ALT;
$robots = $isNoIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large';
$schemas = [];

if ($path === '/') {
    $schemas[] = [
        '@context' => 'https://schema.org',
        '@type' => 'Organization',
        'name' => $SITE_NAME,
        'url' => $SITE_ORIGIN . '/',
        'logo' => $SITE_ORIGIN . '/icon-512.png',
    ];
    $schemas[] = [
        '@context' => 'https://schema.org',
        '@type' => 'WebSite',
        'name' => $SITE_NAME,
        'alternateName' => 'VishuEStore',
        'url' => $SITE_ORIGIN . '/',
        'potentialAction' => [
            '@type' => 'SearchAction',
            'target' => $SITE_ORIGIN . '/shop?q={search_term_string}',
            'query-input' => 'required name=search_term_string',
        ],
    ];
} elseif (preg_match('#^/product/([^/]+)$#', $path, $m)) {
    $slug = rawurlencode($m[1]);
    $res = fetchJsonCached($API_ORIGIN . '/api/v1/products/' . $slug, $CACHE_TTL);

    if (($res['status'] ?? 0) === 404) {
        $httpStatus = 404;
        $robots = 'noindex, nofollow';
        $isNoIndex = true;
        $title = "Product Not Found | {$SITE_NAME}";
        $description = "This product is no longer available on {$SITE_NAME}.";
    } elseif (is_array($res['data']['product'] ?? null)) {
        $p = $res['data']['product'];
        $pTitle = (string) ($p['title'] ?? 'Digital Product');
        $metaTitle = trim((string) ($p['metaTitle'] ?? ''));
        $metaDesc = trim((string) ($p['metaDescription'] ?? ($p['subtitle'] ?? ($p['description'] ?? ''))));
        $title = $metaTitle !== '' ? $metaTitle : "{$pTitle} | {$SITE_NAME}";
        $description = $metaDesc !== '' ? mb_substr(strip_tags($metaDesc), 0, 160) : $HOME_DESC;
        $ogType = 'product';
        if (!empty($p['imageUrl'])) {
            $ogImage = absUrl((string) $p['imageUrl'], $SITE_ORIGIN);
            $ogImageAlt = $pTitle . ' — ' . $SITE_NAME;
        }

        $price = $p['effectivePrice'] ?? (!empty($p['isFreeNow']) ? 0 : ($p['salePrice'] ?? ($p['price'] ?? 0)));
        $galleryUrls = is_array($p['galleryUrls'] ?? null) ? $p['galleryUrls'] : [];
        $imageObjects = [];
        $seenImgs = [];
        $allImgUrls = array_filter(array_merge([$p['imageUrl'] ?? ''], $galleryUrls));
        foreach ($allImgUrls as $idx => $rawImg) {
            $abs = absUrl((string) $rawImg, $SITE_ORIGIN);
            if (isset($seenImgs[$abs])) {
                continue;
            }
            $seenImgs[$abs] = true;
            $imageObjects[] = [
                '@type' => 'ImageObject',
                'contentURL' => $abs,
                'thumbnail' => $abs,
                'author' => $SITE_NAME,
                'description' => $idx === 0
                    ? $ogImageAlt
                    : $pTitle . ' — inside preview page ' . $idx . ' | ' . $SITE_NAME,
            ];
        }
        if (empty($imageObjects)) {
            $imageObjects[] = [
                '@type' => 'ImageObject',
                'contentURL' => $ogImage,
                'thumbnail' => $ogImage,
                'author' => $SITE_NAME,
                'description' => $ogImageAlt,
            ];
        }

        $productSchema = [
            '@context' => 'https://schema.org',
            '@type' => 'Product',
            'name' => $pTitle,
            'description' => $description,
            'image' => $imageObjects,
            'sku' => (string) ($p['id'] ?? $m[1]),
            'brand' => [
                '@type' => 'Brand',
                'name' => $SITE_NAME,
                'logo' => $SITE_ORIGIN . '/icon-512.png',
            ],
            'category' => (string) ($p['category'] ?? 'Digital Download'),
            'url' => $canonical,
            'offers' => [
                '@type' => 'Offer',
                'url' => $canonical,
                'priceCurrency' => 'INR',
                'price' => (string) $price,
                'availability' => 'https://schema.org/InStock',
                'shippingDetails' => [
                    '@type' => 'OfferShippingDetails',
                    'shippingRate' => [
                        '@type' => 'MonetaryAmount',
                        'value' => 0,
                        'currency' => 'INR',
                    ],
                ],
                'hasMerchantReturnPolicy' => [
                    '@type' => 'MerchantReturnPolicy',
                    'applicableCountry' => ['IN', 'US', 'CA', 'DE'],
                    'returnPolicyCategory' => 'https://schema.org/MerchantReturnFiniteReturnWindow',
                    'merchantReturnDays' => 7,
                    'returnMethod' => 'https://schema.org/ReturnByMail',
                    'returnFees' => 'https://schema.org/FreeReturn',
                ],
            ],
        ];

        $approvedReviews = array_values(array_filter(
            is_array($p['reviews'] ?? null) ? $p['reviews'] : [],
            static fn ($r) => is_array($r) && !empty($r['approved'])
        ));
        if (count($approvedReviews) > 0) {
            $sum = array_reduce($approvedReviews, static fn ($c, $r) => $c + (float) ($r['rating'] ?? 0), 0.0);
            $productSchema['aggregateRating'] = [
                '@type' => 'AggregateRating',
                'ratingValue' => number_format($sum / count($approvedReviews), 2, '.', ''),
                'reviewCount' => (string) count($approvedReviews),
            ];
            $productSchema['review'] = array_map(
                static fn ($r) => [
                    '@type' => 'Review',
                    'reviewRating' => [
                        '@type' => 'Rating',
                        'ratingValue' => (string) ($r['rating'] ?? 5),
                        'bestRating' => '5',
                    ],
                    'author' => [
                        '@type' => 'Person',
                        'name' => (string) ($r['author'] ?? 'Verified Buyer'),
                    ],
                    'reviewBody' => mb_substr(strip_tags((string) ($r['comment'] ?? '')), 0, 500),
                ],
                array_slice($approvedReviews, 0, 10)
            );
        }

        $schemas[] = $productSchema;
        $schemas[] = [
            '@context' => 'https://schema.org',
            '@type' => 'BreadcrumbList',
            'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $SITE_ORIGIN . '/'],
                ['@type' => 'ListItem', 'position' => 2, 'name' => 'Shop', 'item' => $SITE_ORIGIN . '/shop'],
                ['@type' => 'ListItem', 'position' => 3, 'name' => $pTitle, 'item' => $canonical],
            ],
        ];
        $schemas[] = [
            '@context' => 'https://schema.org',
            '@type' => 'FAQPage',
            'mainEntity' => [
                [
                    '@type' => 'Question',
                    'name' => "How do I receive {$pTitle}?",
                    'acceptedAnswer' => [
                        '@type' => 'Answer',
                        'text' => 'This is a 100% digital download. Immediately after payment confirmation, your signed PDF download links appear on the confirmation screen, in Account > Downloads, and in your order email with zero shipping charges.',
                    ],
                ],
                [
                    '@type' => 'Question',
                    'name' => 'Can I print or use this on a tablet?',
                    'acceptedAnswer' => [
                        '@type' => 'Answer',
                        'text' => 'Yes. All Vishu eStore PDFs are designed for easy home printing and digital annotation on tablets (iPad/GoodNotes, Android, and PDF readers).',
                    ],
                ],
                [
                    '@type' => 'Question',
                    'name' => 'Can I resell or share the files I purchase?',
                    'acceptedAnswer' => [
                        '@type' => 'Answer',
                        'text' => 'No. Digital files from Vishu eStore are for personal, family, or single-classroom use only and may not be resold, redistributed, or uploaded publicly.',
                    ],
                ],
            ],
        ];
    }
} elseif (preg_match('#^/journal/([^/]+)$#', $path, $m)) {
    $slug = rawurlencode($m[1]);
    $res = fetchJsonCached($API_ORIGIN . '/api/v1/blog/' . $slug, $CACHE_TTL);

    if (($res['status'] ?? 0) === 404) {
        $httpStatus = 404;
        $robots = 'noindex, nofollow';
        $isNoIndex = true;
        $title = "Article Not Found | {$SITE_NAME}";
        $description = "This article is no longer available on {$SITE_NAME}.";
    } elseif (is_array($res['data']['post'] ?? null)) {
        $post = $res['data']['post'];
        $postTitle = (string) ($post['title'] ?? 'Journal Article');
        $metaTitle = trim((string) ($post['metaTitle'] ?? ''));
        $metaDesc = trim((string) ($post['metaDescription'] ?? ($post['excerpt'] ?? '')));
        $title = $metaTitle !== '' ? $metaTitle : "{$postTitle} | {$SITE_NAME} Journal";
        $description = $metaDesc !== '' ? mb_substr(strip_tags($metaDesc), 0, 160) : $HOME_DESC;
        $ogType = 'article';
        if (!empty($post['bannerImage'])) {
            $ogImage = absUrl((string) $post['bannerImage'], $SITE_ORIGIN);
            $ogImageAlt = (string) ($post['bannerAlt'] ?? $postTitle);
        } elseif (!empty($post['coverImage'])) {
            $ogImage = absUrl((string) $post['coverImage'], $SITE_ORIGIN);
            $ogImageAlt = $postTitle;
        }

        $articleSchema = [
            '@context' => 'https://schema.org',
            '@type' => 'Article',
            'headline' => $postTitle,
            'description' => $description,
            'image' => [$ogImage],
            'author' => ['@type' => 'Organization', 'name' => (string) ($post['author'] ?? $SITE_NAME)],
            'publisher' => [
                '@type' => 'Organization',
                'name' => $SITE_NAME,
                'logo' => ['@type' => 'ImageObject', 'url' => $SITE_ORIGIN . '/icon-512.png'],
            ],
        ];
        if (!empty($post['date'])) {
            $articleSchema['datePublished'] = (string) $post['date'];
        }
        $schemas[] = $articleSchema;
        $schemas[] = [
            '@context' => 'https://schema.org',
            '@type' => 'BreadcrumbList',
            'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $SITE_ORIGIN . '/'],
                ['@type' => 'ListItem', 'position' => 2, 'name' => 'Journal', 'item' => $SITE_ORIGIN . '/journal'],
                ['@type' => 'ListItem', 'position' => 3, 'name' => $postTitle, 'item' => $canonical],
            ],
        ];
    }
} else {
    $staticMeta = [
        '/shop' => ['Shop All Digital Downloads', "Browse all cute digital planners, 2027 calendars, kids' learning printables and e-books from Vishu eStore."],
        '/kids-learning' => ["Kids' Learning Printables", "Screen-free alphabet tracing, math fun, good habits & colouring printables for kids. Instant PDF download."],
        '/freebies' => ['Free Printables & Downloads', "Download free cute planners, calendars and kids' learning sheets from Vishu eStore."],
        '/journal' => ['Vishu Journal', "Guides, tips and ideas for calm planning, 2027 desk setups, and screen-free kids' learning."],
        '/faq' => ['Frequently Asked Questions', 'Answers about instant PDF downloads, payments, printing sizes, refunds and licensing at Vishu eStore.'],
        '/about' => ['About Vishu eStore', 'Little things for lovely days — original digital planners, 2027 calendars and printables from Vishu eStore.'],
        '/contact' => ['Contact Us', 'Get in touch with Vishu eStore support for order help, download issues or product questions.'],
        '/terms' => ['Terms and Conditions', 'Terms and conditions for purchasing and using digital downloads from Vishu eStore.'],
        '/privacy' => ['Privacy Policy', 'How Vishu eStore collects, uses and protects your personal information.'],
        '/digital-delivery' => ['Shipping & Digital Delivery Policy', 'All Vishu eStore products are delivered instantly as digital PDF downloads after payment.'],
        '/refund' => ['Cancellation and Refunds Policy', 'Cancellation, refund and duplicate-charge policy for digital downloads at Vishu eStore.'],
        '/licence' => ['Licence and Usage Policy', 'Personal, family and single-classroom usage rights for Vishu eStore digital downloads.'],
        '/category/planners' => ['Digital Planners', 'Cute printable and tablet-ready digital planners from Vishu eStore. Instant PDF downloads for GoodNotes, Android tablets, and A4 or US Letter home printing.'],
        '/category/calendars-2027' => ['2027 Calendars', 'Pastel printable 2027 desk calendars, wall posters, and academic calendars from Vishu eStore. Instant PDF download for home and office planning.'],
        '/category/kids-learning' => ['Kids Printables', "Screen-free alphabet tracing, math fun, good habits, and colouring printables for kids. Instant PDF downloads designed for parents and teachers."],
        '/category/ebooks' => ['E-books', 'Cozy digital e-books, calm study guides, and illustrated colouring books from Vishu eStore. Instant PDF downloads for tablet and print.'],
    ];

    if (isset($staticMeta[$path])) {
        [$label, $desc] = $staticMeta[$path];
        $title = "{$label} | {$SITE_NAME}";
        $description = $desc;
        $schemas[] = [
            '@context' => 'https://schema.org',
            '@type' => 'BreadcrumbList',
            'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $SITE_ORIGIN . '/'],
                ['@type' => 'ListItem', 'position' => 2, 'name' => $label, 'item' => $canonical],
            ],
        ];
    } elseif ($isNoIndex) {
        $label = ucwords(str_replace(['-', '/'], [' ', ' '], trim($path, '/')));
        $title = ($label !== '' ? $label : 'Account') . " | {$SITE_NAME}";
    } else {
        $httpStatus = 404;
        $robots = 'noindex, nofollow';
        $isNoIndex = true;
        $title = "Page Not Found | {$SITE_NAME}";
        $description = "The page you are looking for could not be found on {$SITE_NAME}.";
    }
}

$indexPath = __DIR__ . '/index.html';
$html = is_file($indexPath)
    ? (string) file_get_contents($indexPath)
    : '<!doctype html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head><body><div id="root"></div></body></html>';

$html = stripExistingHeadTags($html);

$imgMime = imageMimeFromUrl($ogImage);
$t = h($title);
$d = h($description);
$c = h($canonical);
$img = h($ogImage);
$imgAlt = h($ogImageAlt);
$r = h($robots);
$ot = h($ogType);
$sn = h($SITE_NAME);

$headTags = "\n    <title>{$t}</title>\n"
    . "    <meta name=\"description\" content=\"{$d}\" />\n"
    . "    <meta name=\"robots\" content=\"{$r}\" />\n"
    . "    <link rel=\"canonical\" href=\"{$c}\" />\n"
    . "    <link rel=\"alternate\" hreflang=\"en\" href=\"{$c}\" />\n"
    . "    <link rel=\"alternate\" hreflang=\"x-default\" href=\"{$c}\" />\n"
    . "    <meta property=\"og:site_name\" content=\"{$sn}\" />\n"
    . "    <meta property=\"og:locale\" content=\"en_IN\" />\n"
    . "    <meta property=\"og:type\" content=\"{$ot}\" />\n"
    . "    <meta property=\"og:title\" content=\"{$t}\" />\n"
    . "    <meta property=\"og:description\" content=\"{$d}\" />\n"
    . "    <meta property=\"og:url\" content=\"{$c}\" />\n"
    . "    <meta property=\"og:image\" content=\"{$img}\" />\n"
    . "    <meta property=\"og:image:secure_url\" content=\"{$img}\" />\n"
    . "    <meta property=\"og:image:type\" content=\"{$imgMime}\" />\n"
    . ($ogImage === $DEFAULT_SHARE_IMAGE
        ? "    <meta property=\"og:image:width\" content=\"{$ogImageWidth}\" />\n    <meta property=\"og:image:height\" content=\"{$ogImageHeight}\" />\n"
        : '')
    . "    <meta property=\"og:image:alt\" content=\"{$imgAlt}\" />\n"
    . "    <meta name=\"twitter:card\" content=\"summary_large_image\" />\n"
    . "    <meta name=\"twitter:title\" content=\"{$t}\" />\n"
    . "    <meta name=\"twitter:description\" content=\"{$d}\" />\n"
    . "    <meta name=\"twitter:image\" content=\"{$img}\" />\n"
    . "    <meta name=\"twitter:image:alt\" content=\"{$imgAlt}\" />\n";

foreach ($schemas as $schema) {
    $json = json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($json !== false) {
        $headTags .= "    <script type=\"application/ld+json\">{$json}</script>\n";
    }
}

$html = str_replace('</head>', $headTags . '  </head>', $html);

http_response_code($httpStatus);
header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
if ($isNoIndex) {
    header('X-Robots-Tag: noindex, nofollow');
}
echo $html;
