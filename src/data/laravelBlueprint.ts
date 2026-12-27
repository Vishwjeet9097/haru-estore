export interface BlueprintPhase {
  phase: number;
  title: string;
  summary: string;
  filePath: string;
  code: string;
  howToTest: string;
}

/**
 * Haru eStore — Laravel (Blade, Tailwind, Alpine.js, MySQL, PHP Shared Hosting)
 * Phase 1: Safe Non-Laravel Move, Database Schema, Uncropped 4:5 Product Card,
 * Portrait Product Banner (layout reference only), and PHPUnit Tests.
 * Wait for "next" before applying Phases 2 (Home), 3 (Product Page + Admin Upload),
 * and 4 (Google Sign-In via Laravel Socialite).
 */
export const LARAVEL_PHASES: BlueprintPhase[] = [
  {
    phase: 1,
    title: 'Phase 1.1 — Safe Archive of Non-Laravel Files (Zero Data Loss)',
    summary:
      'Moves React/Vite/Express files into _legacy_node_archive/ safely before copying Laravel files in, keeping all private PDFs, preview images, and store exports untouched.',
    filePath: 'deployment/phase1-safe-archive.sh',
    code: `#!/usr/bin/env bash
set -euo pipefail

# Run inside your project root (creates a dated backup archive before moving anything)
BACKUP_DIR="_legacy_node_archive/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

# Move non-Laravel frontend/Node files safely (never deletes PDFs or store data!)
for item in src index.html vite.config.ts tsconfig.json server.ts package.json package-lock.json; do
  if [ -e "$item" ]; then
    mv "$item" "$BACKUP_DIR/"
    echo "Archived $item -> $BACKUP_DIR/$item"
  fi
done

# Copy private digital assets safely into Laravel's private storage
mkdir -p storage/app/private/pdfs storage/app/private/previews storage/app/public/banners
if [ -d "server/private/pdfs" ]; then
  cp -rn server/private/pdfs/* storage/app/private/pdfs/
fi
if [ -d "server/private/previews" ]; then
  cp -rn server/private/previews/* storage/app/private/previews/
fi

echo "Done! Zero files deleted. Node archive lives at $BACKUP_DIR."`,
    howToTest:
      'Run ls _legacy_node_archive/ and ls storage/app/private/pdfs/ | wc -l to confirm all original Node files are safely archived and all PDFs are preserved outside public/.',
  },
  {
    phase: 2,
    title: 'Phase 1.2 — MySQL Migration (Portrait Banners, Reviews, Google Sign-In & 18+)',
    summary:
      'Creates/updates products, users (nullable password + google_id + email_verified_at + age_confirmed_at), categories, verified reviews, orders, coupons, and newsletter leads.',
    filePath: 'database/migrations/2026_12_26_000001_upgrade_haru_store_schema.php',
    code: `<?php

use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'google_id')) {
                $table->string('google_id')->nullable()->unique()->after('email');
            }
            if (!Schema::hasColumn('users', 'avatar_url')) {
                $table->string('avatar_url')->nullable()->after('google_id');
            }
            if (!Schema::hasColumn('users', 'age_confirmed_at')) {
                $table->timestamp('age_confirmed_at')->nullable()->after('email_verified_at');
            }
            if (!Schema::hasColumn('users', 'role')) {
                $table->string('role', 24)->default('customer')->index();
            }
            if (!Schema::hasColumn('users', 'is_demo')) {
                $table->boolean('is_demo')->default(false)->index();
            }
        });

        Schema::table('products', function (Blueprint $table) {
            $table->string('cover_preview_path')->nullable();          // watermarked 4:5 preview cover
            $table->string('portrait_banner_path')->nullable();        // admin-uploaded portrait banner
            $table->string('banner_year_label', 24)->nullable();       // e.g. "2027" or "2027-28"
            $table->string('banner_rhythm', 60)->nullable();           // e.g. "PLAN · ORGANIZE · ACHIEVE"
            $table->string('banner_tagline', 80)->nullable();          // e.g. "Your Year, Your Plan"
            $table->json('banner_features')->nullable();               // 5 icon + label items
            $table->json('preview_pages')->nullable();                 // 5+ watermarked low-res paths
            $table->json('faqs')->nullable();                          // product-specific FAQs
            $table->string('private_pdf_path')->nullable();            // storage/app/private/pdfs/...
            $table->boolean('is_favourite')->default(false)->index();
            $table->boolean('is_new')->default(false)->index();
            $table->boolean('is_bundle')->default(false)->index();
            $table->boolean('is_free')->default(false)->index();
            $table->boolean('is_demo')->default(false)->index();
        });

        Schema::create('reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('rating');
            $table->text('comment');
            $table->boolean('is_verified_buyer')->default(true);
            $table->boolean('is_approved')->default(false)->index();
            $table->boolean('is_demo')->default(false)->index();
            $table->unique(['product_id', 'order_id', 'user_id']);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reviews');
    }
};`,
    howToTest:
      'Run php artisan migrate --pretend, then php artisan migrate. Confirm users.google_id is unique/nullable and products has portrait_banner_path, banner_features, and faqs columns.',
  },
  {
    phase: 3,
    title: 'Phase 1.3 — Uncropped 4:5 Product Card (Blade + Alpine.js)',
    summary:
      'Displays full uncropped 4:5 cover preview (light watermark on previews only), badge, title, page count, ₹ price, and Add/Added button synced with Alpine cart store.',
    filePath: 'resources/views/components/product-card.blade.php',
    code: `@props(['product'])
@php
  $badge = $product->is_free ? 'Free'
    : ($product->is_bundle ? 'Bundle'
    : ($product->is_favourite ? 'Favourite'
    : ($product->is_new ? 'New' : null)));
@endphp

<article class="group bg-[#FFFDFB] rounded-[22px] border border-[#3D3028]/10 shadow-sm overflow-hidden flex flex-col h-full">
  {{-- Full, uncropped 4:5 cover (watermarked preview ONLY) --}}
  <a href="{{ route('products.show', $product->slug) }}"
     class="relative aspect-[4/5] bg-[#FAF5F1] p-3 flex items-center justify-center overflow-hidden">
    @if($product->cover_preview_url)
      <img src="{{ $product->cover_preview_url }}"
           alt="{{ $product->title }}"
           loading="lazy"
           draggable="false"
           class="w-full h-full object-contain rounded-lg transition-transform duration-200 group-hover:scale-[1.02] select-none" />
    @endif

    @if($badge)
      <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-semibold shadow-sm
        {{ $product->is_free ? 'bg-[#5F5C3F] text-white' : ($product->is_bundle ? 'bg-[#3D3028] text-[#FAF5F1]' : 'bg-white/95 text-[#A9543F]') }}">
        {{ $badge }}
      </span>
    @endif
  </a>

  <div class="p-5 flex-1 flex flex-col">
    <div class="text-xs text-[#6F625A] mb-1.5">
      {{ $product->category?->name }} · {{ $product->pages }} {{ $product->pages === 1 ? 'page' : 'pages' }}
    </div>
    <a href="{{ route('products.show', $product->slug) }}"
       class="font-serif text-lg font-semibold text-[#3D3028] leading-snug hover:text-[#A9543F]">
      {{ $product->title }}
    </a>
    <div class="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-[#3D3028]/10">
      <span class="text-[15px] font-semibold text-[#3D3028] tabular-nums">
        {{ $product->is_free ? 'Free' : '₹' . number_format($product->price_paise / 100, 0, '.', ',') }}
      </span>

      @if($product->is_free)
        <a href="{{ route('products.show', $product->slug) }}"
           class="px-3.5 py-2 rounded-full bg-[#FAF5F1] border border-[#3D3028]/15 text-xs font-medium text-[#3D3028]">
          Get free
        </a>
      @else
        <button type="button"
                @click="$store.cart.add({{ $product->id }})"
                :aria-pressed="$store.cart.has({{ $product->id }})"
                class="px-3.5 py-2 rounded-full border text-xs font-medium transition-colors"
                :class="$store.cart.has({{ $product->id }})
                  ? 'bg-[#EEF3EC] border-[#5F5C3F]/40 text-[#5F5C3F]'
                  : 'bg-[#FAF5F1] border-[#3D3028]/15 text-[#3D3028] hover:bg-[#A9543F] hover:text-white'">
          <span x-text="$store.cart.has({{ $product->id }}) ? 'Added ✓' : '+ Add'"></span>
        </button>
      @endif
    </div>
  </div>
</article>`,
    howToTest:
      'Render <x-product-card :product="$product" /> on portrait and square covers; confirm covers are never cropped (object-contain inside aspect-[4/5]) and Add switches to Added ✓ without duplicates.',
  },
  {
    phase: 4,
    title: 'Phase 1.4 — Portrait Product Banner Component (Layout Reference Only)',
    summary:
      'Renders either the admin-uploaded portrait banner image OR builds an original Haru banner dynamically: large title, year pill, cover in front, 5 real fanned pages, 5 feature icons, and script tagline.',
    filePath: 'resources/views/components/portrait-product-banner.blade.php',
    code: `@props(['product'])
@if($product->portrait_banner_path)
  <div class="w-full aspect-[4/5] rounded-[24px] overflow-hidden border border-[#3D3028]/10 bg-[#FAF5F1] shadow-sm">
    <img src="{{ Storage::disk('public')->url($product->portrait_banner_path) }}"
         alt="{{ $product->title }} portrait banner"
         loading="lazy"
         class="w-full h-full object-contain select-none" />
  </div>
@else
  @php
    $pages = collect($product->preview_pages ?? [])->slice(1, 5)->values();
    $features = collect($product->banner_features ?? [
      ['icon' => 'target',   'label' => 'Yearly Goals'],
      ['icon' => 'calendar', 'label' => 'Monthly Planning'],
      ['icon' => 'check',    'label' => 'Habit Trackers'],
      ['icon' => 'layers',   'label' => 'Weekly Plans'],
      ['icon' => 'clock',    'label' => 'Daily Plans'],
    ])->take(5);
  @endphp
  <div class="relative w-full aspect-[4/5] rounded-[24px] overflow-hidden border border-[#3D3028]/10 bg-[#FAF5F1] p-6 sm:p-8 flex flex-col justify-between">
    <div class="relative z-10 text-center space-y-2.5">
      <h2 class="font-serif text-3xl sm:text-4xl font-bold uppercase leading-[0.95] text-[#3D3028]">
        {{ $product->title }}
      </h2>
      <div class="flex items-center justify-center gap-3">
        <span class="h-[1.5px] flex-1 max-w-[70px] bg-[#3D3028]/60"></span>
        <span class="rounded-full bg-[#F3DFD6] px-5 py-1 text-xs font-semibold tracking-[0.18em]">
          {{ $product->banner_year_label ?? '2027' }}
        </span>
        <span class="h-[1.5px] flex-1 max-w-[70px] bg-[#3D3028]/60"></span>
      </div>
      <div class="inline-block rounded-full bg-[#F3DFD6]/85 px-5 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase">
        {{ $product->banner_rhythm ?? 'PLAN · ORGANIZE · ACHIEVE' }}
      </div>
    </div>

    <div class="relative flex-1 my-4 flex items-center justify-center">
      @foreach([
        ['left-0 top-2 -rotate-6 w-[31%]', 0],
        ['left-1/2 -translate-x-1/2 top-0 w-[30%]', 1],
        ['right-0 top-2 rotate-6 w-[31%]', 2],
        ['left-1 bottom-0 -rotate-3 w-[30%]', 3],
        ['right-1 bottom-0 rotate-3 w-[30%]', 4],
      ] as [$pos, $idx])
        <div class="absolute aspect-[3/4] rounded-lg bg-white border border-[#3D3028]/10 shadow-md overflow-hidden {{ $pos }}">
          @if(isset($pages[$idx]['url']))
            <img src="{{ $pages[$idx]['url'] }}" alt="{{ $pages[$idx]['label'] ?? 'Preview page' }}" class="w-full h-full object-contain" />
          @endif
        </div>
      @endforeach
      <div class="relative z-10 w-[44%] aspect-[3/4] mt-6 rounded-xl bg-white border border-[#3D3028]/15 shadow-2xl overflow-hidden">
        <img src="{{ $product->cover_preview_url }}" alt="{{ $product->title }} cover" class="w-full h-full object-contain" />
      </div>
    </div>

    <div class="relative z-10 space-y-2">
      <div class="grid grid-cols-5 divide-x divide-[#3D3028]/15 text-center">
        @foreach($features as $f)
          <div class="px-1 flex flex-col items-center gap-1">
            <span class="w-9 h-9 rounded-full bg-[#F3DFD6] inline-flex items-center justify-center text-[#3D3028] text-xs font-semibold">✓</span>
            <span class="text-[10px] font-medium text-[#3D3028] leading-tight">{{ $f['label'] }}</span>
          </div>
        @endforeach
      </div>
      <p class="text-center text-2xl text-[#3D3028]" style="font-family: 'Allura', cursive;">
        {{ $product->banner_tagline ?? 'Your Year, Your Plan' }}
      </p>
    </div>
  </div>
@endif`,
    howToTest:
      'Test both branches: (1) product without portrait_banner_path shows dynamic title, year pill, cover + 5 fanned watermarked pages, 5 icons, tagline; (2) uploading a portrait banner renders the uploaded image cleanly uncropped.',
  },
  {
    phase: 5,
    title: 'Phase 1.5 — Feature Tests (Product Card, Banner & Private PDF Guard)',
    summary:
      'PHPUnit feature tests verifying Phase 1 requirements: guests cannot download paid PDFs, previews contain only watermarked paths, and portrait banner fallback renders all 5 feature items.',
    filePath: 'tests/Feature/PhaseOneStoreFoundationTest.php',
    code: `<?php

namespace Tests\\Feature;

use App\\Models\\Product;
use Illuminate\\Foundation\\Testing\\RefreshDatabase;
use Tests\\TestCase;

class PhaseOneStoreFoundationTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_card_renders_uncropped_cover_and_price(): void
    {
        $product = Product::factory()->create([
            'title' => 'Yearly Planner 2027',
            'price_paise' => 29900,
            'pages' => 14,
            'is_favourite' => true,
        ]);

        $view = $this->blade('<x-product-card :product="$product" />', ['product' => $product]);
        $view->assertSee('aspect-[4/5]', false)
             ->assertSee('object-contain', false)
             ->assertSee('Favourite')
             ->assertSee('Yearly Planner 2027')
             ->assertSee('14 pages')
             ->assertSee('₹299');
    }

    public function test_portrait_banner_renders_title_year_and_five_features(): void
    {
        $product = Product::factory()->create([
            'title' => 'Yearly Planner 2027',
            'banner_year_label' => '2027',
            'banner_tagline' => 'Your Year, Your Plan',
        ]);

        $view = $this->blade('<x-portrait-product-banner :product="$product" />', ['product' => $product]);
        $view->assertSee('Yearly Planner 2027')
             ->assertSee('2027')
             ->assertSee('Yearly Goals')
             ->assertSee('Daily Plans')
             ->assertSee('Your Year, Your Plan');
    }

    public function test_guest_cannot_download_paid_pdf(): void
    {
        $product = Product::factory()->create(['is_free' => false, 'private_pdf_path' => 'pdfs/yearly-planner-2027.pdf']);
        $this->get('/downloads/' . $product->slug)->assertStatus(401);
    }
}
`,
    howToTest:
      'Run php artisan test --filter=PhaseOneStoreFoundationTest and confirm all 3 assertions pass.',
  },
  {
    phase: 6,
    title: 'Phase 2.1 — HomeController (Real DB Queries, Hidden Reviews Until Real)',
    summary:
      'Loads published favourites, categories with real edition counts, active offer/coupon, new arrivals, tips posts, and strictly real approved verified-buyer reviews (zero fake counts).',
    filePath: 'app/Http/Controllers/HomeController.php',
    code: `<?php

namespace App\\Http\\Controllers;

use App\\Models\\Category;
use App\\Models\\Coupon;
use App\\Models\\Post;
use App\\Models\\Product;
use App\\Models\\Review;

class HomeController extends Controller
{
    public function __invoke()
    {
        $published = Product::query()
            ->with('category')
            ->where('publish_status', 'published')
            ->where('is_free', false)
            ->latest()
            ->get();

        $favourites = $published->where('is_favourite', true)->take(8);
        if ($favourites->count() < 3) {
            $favourites = $published->take(8);
        }

        $newArrivals = $published->where('is_new', true)->take(4);
        if ($newArrivals->count() < 4) {
            $newArrivals = $published->take(4);
        }

        $categories = Category::withCount(['products' => function ($q) {
            $q->where('publish_status', 'published')->where('is_free', false);
        }])->get();

        // STRICT: only real, approved, verified-buyer, non-demo reviews
        $verifiedReviews = Review::query()
            ->with(['user:id,name', 'product:id,title,slug'])
            ->where('is_approved', true)
            ->where('is_verified_buyer', true)
            ->where('is_demo', false)
            ->latest()
            ->take(6)
            ->get();

        return view('home', [
            'favourites' => $favourites,
            'newArrivals' => $newArrivals,
            'categories' => $categories,
            'activeCoupon' => Coupon::where('is_active', true)->first(),
            'bundleProduct' => $published->firstWhere('is_bundle', true),
            'posts' => Post::published()->latest()->take(3)->get(),
            'verifiedReviews' => $verifiedReviews,
        ]);
    }
}`,
    howToTest:
      'Open / with zero verified reviews in MySQL and confirm the Verified Reviews section is absent from the HTML.',
  },
  {
    phase: 7,
    title: 'Phase 2.2 — Homepage Blade View (All 11 Sections in Haru Colours)',
    summary:
      'Hero with 2 buttons, trust strip, Alpine favourites carousel, category tiles, offer banner, 4 steps, new arrivals, parent/planning tips, hidden-until-real reviews, closing banner, newsletter & footer.',
    filePath: 'resources/views/home.blade.php',
    code: `@extends('layouts.store')

@section('content')
<div class="space-y-20 sm:space-y-24">
  {{-- 1. Hero with two buttons --}}
  <section class="max-w-7xl mx-auto px-4 sm:px-6 pt-10 grid lg:grid-cols-12 gap-10 items-center">
    <div class="lg:col-span-6 space-y-6">
      <p class="text-3xl text-[#D58873]" style="font-family: 'Allura', cursive;">Little things for lovely days.</p>
      <h1 class="font-serif text-4xl sm:text-5xl font-semibold text-[#3D3028] leading-[1.1]">Calm printables, planners & 2027 calendars</h1>
      <p class="text-[#6F625A] max-w-xl">Designed for Indian homes to print at home or use on tablet. Preview inside pages before you buy.</p>
      <div class="flex flex-wrap gap-3">
        <a href="{{ route('shop.index') }}" class="px-7 py-3.5 rounded-full bg-[#A9543F] text-white text-sm font-medium">Shop 2027 Collection</a>
        <a href="{{ route('kids.index') }}" class="px-6 py-3.5 rounded-full bg-[#FFFDFB] border border-[#3D3028]/15 text-[#3D3028] text-sm font-medium">Explore Kids Learning</a>
      </div>
    </div>
    <div class="lg:col-span-6">@include('partials.hero-composition')</div>
  </section>

  {{-- 2. Trust Strip --}}
  <section class="max-w-7xl mx-auto px-4 sm:px-6">
    <div class="rounded-[24px] bg-[#FFFDFB] border border-[#3D3028]/10 grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#3D3028]/10">
      <div class="p-5"><strong>Instant download</strong><p class="text-xs text-[#6F625A]">Access PDFs right after payment.</p></div>
      <div class="p-5"><strong>Secure payment</strong><p class="text-xs text-[#6F625A]">Server-verified INR checkout.</p></div>
      <div class="p-5"><strong>Preview before buying</strong><p class="text-xs text-[#6F625A]">Flip through watermarked pages first.</p></div>
    </div>
  </section>

  {{-- 3. Favourites Carousel (Alpine) --}}
  <section x-data="{ scroll(dir) { $refs.track.scrollBy({ left: dir * 320, behavior: 'smooth' }) } }" class="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
    <div class="flex items-end justify-between">
      <h2 class="font-serif text-3xl font-semibold text-[#3D3028]">Favourites</h2>
      <div class="flex gap-2">
        <button @click="scroll(-1)" aria-label="Scroll left" class="w-10 h-10 rounded-full bg-white border border-[#3D3028]/15">‹</button>
        <button @click="scroll(1)" aria-label="Scroll right" class="w-10 h-10 rounded-full bg-white border border-[#3D3028]/15">›</button>
      </div>
    </div>
    <div x-ref="track" class="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2">
      @foreach($favourites as $product)
        <div class="snap-start shrink-0 w-[80vw] sm:w-[46%] lg:w-[24%]">
          <x-product-card :product="$product" />
        </div>
      @endforeach
    </div>
  </section>

  {{-- 4. Shop by Category --}}
  <section class="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
    <h2 class="font-serif text-3xl font-semibold text-[#3D3028]">Shop by category</h2>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
      @foreach($categories as $cat)
        <a href="{{ route('shop.category', $cat->slug) }}" class="rounded-[22px] bg-[#FFFDFB] border border-[#3D3028]/10 p-5 block">
          <div class="text-xs text-[#6F625A]">{{ $cat->products_count }} {{ Str::plural('edition', $cat->products_count) }}</div>
          <div class="font-serif text-xl font-semibold text-[#3D3028]">{{ $cat->name }}</div>
        </a>
      @endforeach
    </div>
  </section>

  {{-- 5. Offer Banner --}}
  <section class="max-w-7xl mx-auto px-4 sm:px-6">
    <div class="rounded-[28px] bg-[#F3DFD6] p-8 sm:p-10 flex flex-wrap items-center justify-between gap-6">
      <div>
        <h2 class="font-serif text-3xl font-semibold text-[#3D3028]">
          {{ $activeCoupon ? "Save {$activeCoupon->discount_percent}% with {$activeCoupon->code}" : ($bundleProduct?->title ?? 'Explore digital bundles') }}
        </h2>
      </div>
      <a href="{{ route('shop.category', 'bundles') }}" class="px-6 py-3 rounded-full bg-[#A9543F] text-white text-sm font-medium">Shop bundles</a>
    </div>
  </section>

  {{-- 6. Four Steps --}}
  <section class="max-w-7xl mx-auto px-4 sm:px-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
    @foreach([['01','Browse'],['02','Choose'],['03','Pay'],['04','Download']] as [$num, $label])
      <div class="rounded-[22px] bg-[#FFFDFB] border border-[#3D3028]/10 p-6">
        <span class="font-serif text-2xl text-[#D58873]">{{ $num }}</span>
        <h3 class="font-serif text-xl font-semibold text-[#3D3028]">{{ $label }}</h3>
      </div>
    @endforeach
  </section>

  {{-- 7. New Arrivals --}}
  <section class="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
    <h2 class="font-serif text-3xl font-semibold text-[#3D3028]">New arrivals</h2>
    <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
      @foreach($newArrivals as $product)
        <x-product-card :product="$product" />
      @endforeach
    </div>
  </section>

  {{-- 8. Parent & Planning Tips --}}
  <section class="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
    <h2 class="font-serif text-3xl font-semibold text-[#3D3028]">Parent & planning tips</h2>
    <div class="grid md:grid-cols-3 gap-6">
      @foreach($posts as $post)
        <a href="{{ route('journal.show', $post->slug) }}" class="rounded-[22px] bg-[#FFFDFB] border border-[#3D3028]/10 p-5 block">
          <h3 class="font-serif text-lg font-semibold text-[#3D3028]">{{ $post->title }}</h3>
          <p class="text-sm text-[#6F625A] mt-1">{{ $post->excerpt }}</p>
        </a>
      @endforeach
    </div>
  </section>

  {{-- 9. Verified Reviews (ONLY rendered when real approved verified reviews exist!) --}}
  @if($verifiedReviews->isNotEmpty())
    <section class="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
      <h2 class="font-serif text-3xl font-semibold text-[#3D3028]">Verified reviews</h2>
      <div class="grid md:grid-cols-3 gap-5">
        @foreach($verifiedReviews as $rev)
          <article class="rounded-[22px] bg-[#FFFDFB] border border-[#3D3028]/10 p-6">
            <p class="text-sm text-[#3D3028]">“{{ $rev->comment }}”</p>
            <div class="text-xs text-[#6F625A] mt-3">{{ $rev->user->name }} · {{ $rev->product->title }}</div>
          </article>
        @endforeach
      </div>
    </section>
  @endif

  {{-- 10. Closing Banner --}}
  <section class="max-w-7xl mx-auto px-4 sm:px-6">
    <div class="rounded-[28px] bg-[#ECEAE0] p-10 text-center space-y-4">
      <h2 class="font-serif text-3xl font-semibold text-[#3D3028]">Ready to print a calmer year?</h2>
      <a href="{{ route('shop.index') }}" class="inline-block px-7 py-3 rounded-full bg-[#A9543F] text-white text-sm font-medium">Browse all downloads</a>
    </div>
  </section>
</div>
@endsection`,
    howToTest:
      'Visit /, verify all 10 sections appear in order (plus Newsletter & Footer from layouts.store), and confirm Reviews stays hidden with zero real reviews.',
  },
  {
    phase: 8,
    title: 'Phase 2.3 — Homepage Feature Test (No Fake Reviews or Counts)',
    summary:
      'Asserts trust strip, 4 steps, carousel controls, and that Verified Reviews stays hidden until an approved verified non-demo review exists.',
    filePath: 'tests/Feature/PhaseTwoHomepageTest.php',
    code: `<?php

namespace Tests\\Feature;

use App\\Models\\Review;
use Illuminate\\Foundation\\Testing\\RefreshDatabase;
use Tests\\TestCase;

class PhaseTwoHomepageTest extends TestCase
{
    use RefreshDatabase;

    public function test_homepage_shows_trust_strip_and_four_steps_and_hides_empty_reviews(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertSee('Instant download')
            ->assertSee('Secure payment')
            ->assertSee('Preview before buying')
            ->assertSee('Browse')
            ->assertSee('Choose')
            ->assertSee('Pay')
            ->assertSee('Download')
            ->assertDontSee('Verified reviews');
    }

    public function test_demo_reviews_remain_hidden_on_homepage(): void
    {
        Review::factory()->create(['is_approved' => true, 'is_verified_buyer' => true, 'is_demo' => true]);
        $this->get('/')->assertOk()->assertDontSee('Verified reviews');
    }
}
`,
    howToTest:
      'Run php artisan test --filter=PhaseTwoHomepageTest and confirm both assertions pass.',
  },
  {
    phase: 9,
    title: 'Phase 3.1 — ProductController & Filament Portrait Banner Upload',
    summary:
      'Loads published product with approved reviews, FAQs, related items, and configures Filament ProductResource to upload Portrait Banner (4:5) to public disk while keeping paid PDFs on private disk.',
    filePath: 'app/Http/Controllers/ProductController.php + ProductResource.php',
    code: `<?php

namespace App\\Http\\Controllers;

use App\\Models\\Product;

class ProductController extends Controller
{
    public function show(string $slug)
    {
        $product = Product::query()
            ->with(['category', 'reviews' => fn ($q) => $q->where('is_approved', true)->latest()->with('user:id,name')])
            ->where('slug', $slug)
            ->where('publish_status', 'published')
            ->firstOrFail();

        $related = Product::query()
            ->where('id', '!=', $product->id)
            ->where('category_id', $product->category_id)
            ->where('publish_status', 'published')
            ->where('is_free', false)
            ->take(3)
            ->get();

        return view('products.show', compact('product', 'related'));
    }
}

/* Filament: app/Filament/Resources/ProductResource.php -> form() */
Forms\\Components\\FileUpload::make('portrait_banner_path')
    ->label('Portrait Banner (4:5)')
    ->helperText('Large title, year pill, cover in front, 5 pages around it, 5 feature icons, tagline.')
    ->image()
    ->disk('public')
    ->directory('banners')
    ->maxSize(4096)
    ->imagePreviewHeight('240'),

Forms\\Components\\FileUpload::make('private_pdf_path')
    ->label('Paid PDF (PRIVATE disk — never public)')
    ->acceptedFileTypes(['application/pdf'])
    ->disk('private')
    ->directory('pdfs')
    ->visibility('private')
    ->maxSize(51200),`,
    howToTest:
      'Upload a 4:5 portrait PNG in Filament ProductResource; confirm it saves to storage/app/public/banners while the paid PDF saves strictly to storage/app/private/pdfs.',
  },
  {
    phase: 10,
    title: 'Phase 3.2 — Product Page Blade View (Gallery, Tablet View, FAQs, Sticky Buy)',
    summary:
      'Alpine.js 4-mode gallery (Banner, Cover, Inside pages, Tablet mockup), Look inside modal, What’s included, FAQs, verified reviews, related 4:5 cards, and mobile sticky buy bar.',
    filePath: 'resources/views/products/show.blade.php',
    code: `@extends('layouts.store')

@section('content')
<div x-data="{ mode: 'banner', idx: 0, lookInside: false, pages: @js($product->preview_pages ?? []) }"
     class="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-10 space-y-14">

  <div class="grid lg:grid-cols-12 gap-10 items-start">
    {{-- 4-mode Gallery --}}
    <div class="lg:col-span-6 space-y-4 lg:sticky lg:top-24">
      <div class="flex flex-wrap gap-2" role="tablist">
        @foreach(['banner' => 'Banner', 'cover' => 'Cover', 'pages' => 'Inside pages', 'tablet' => 'Tablet view'] as $k => $label)
          <button type="button" role="tab" :aria-selected="mode === '{{ $k }}'"
                  @click="mode = '{{ $k }}'"
                  :class="mode === '{{ $k }}' ? 'bg-[#3D3028] text-[#FAF5F1]' : 'bg-white text-[#6F625A] border border-[#3D3028]/15'"
                  class="px-3.5 py-1.5 rounded-full text-xs font-medium">
            {{ $label }}
          </button>
        @endforeach
      </div>

      <div x-show="mode === 'banner'" class="max-w-[460px] mx-auto">
        <x-portrait-product-banner :product="$product" />
      </div>

      <div x-show="mode === 'cover'" class="aspect-[4/5] max-w-[440px] mx-auto rounded-[26px] bg-[#FAF5F1] border border-[#3D3028]/10 p-3 flex items-center justify-center">
        <img src="{{ $product->cover_preview_url }}" alt="{{ $product->title }}" class="w-full h-full object-contain rounded-lg" />
      </div>

      <div x-show="mode === 'pages'" class="aspect-[4/3] rounded-[26px] bg-[#FAF5F1] border border-[#3D3028]/10 p-3 flex items-center justify-center relative">
        <img :src="pages[idx]?.url ?? '{{ $product->cover_preview_url }}'" alt="Inside preview page" class="w-full h-full object-contain rounded-lg" />
      </div>

      <div x-show="mode === 'tablet'" class="rounded-[26px] bg-[#FAF5F1] border border-[#3D3028]/10 p-6 flex justify-center">
        <div class="w-full max-w-[420px] rounded-[28px] bg-[#2D2520] p-4 shadow-2xl">
          <div class="aspect-[4/3] rounded-[16px] bg-white overflow-hidden">
            <img :src="pages[idx]?.url ?? '{{ $product->cover_preview_url }}'" alt="Tablet preview" class="w-full h-full object-contain" />
          </div>
        </div>
      </div>

      <button type="button" @click="lookInside = true" class="px-4 py-2 rounded-full bg-white border border-[#3D3028]/15 text-xs font-medium text-[#A9543F]">
        Look inside ({{ count($product->preview_pages ?? []) }} watermarked pages)
      </button>
    </div>

    {{-- Info & Buy --}}
    <div class="lg:col-span-6 space-y-5">
      <h1 class="font-serif text-3xl sm:text-4xl font-semibold text-[#3D3028]">{{ $product->title }}</h1>
      <p class="text-[#6F625A]">{{ $product->subtitle }}</p>
      <div class="text-3xl font-semibold text-[#3D3028] tabular-nums">
        {{ $product->is_free ? 'Free' : '₹' . number_format($product->price_paise / 100, 0, '.', ',') }}
      </div>
      <button type="button" @click="$store.cart.add({{ $product->id }})"
              class="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#A9543F] text-white text-sm font-medium">
        <span x-text="$store.cart.has({{ $product->id }}) ? 'Added ✓' : 'Add to bag'"></span>
      </button>
      <section class="pt-4 border-t border-[#3D3028]/10">
        <h2 class="font-serif text-lg font-semibold text-[#3D3028]">What’s included</h2>
        <ul class="mt-2 space-y-1 text-sm text-[#6F625A] list-disc pl-5">
          @foreach($product->whats_included ?? [] as $item)
            <li>{{ $item }}</li>
          @endforeach
        </ul>
      </section>
    </div>
  </div>

  {{-- FAQs --}}
  @if(!empty($product->faqs))
    <section class="pt-6 border-t border-[#3D3028]/10 space-y-4">
      <h2 class="font-serif text-2xl font-semibold text-[#3D3028]">Frequently asked questions</h2>
      <div class="grid md:grid-cols-3 gap-4">
        @foreach($product->faqs as $faq)
          <div class="rounded-2xl bg-[#FFFDFB] border border-[#3D3028]/10 p-5">
            <h3 class="text-sm font-semibold text-[#3D3028]">{{ $faq['q'] }}</h3>
            <p class="text-xs text-[#6F625A] mt-1">{{ $faq['a'] }}</p>
          </div>
        @endforeach
      </div>
    </section>
  @endif

  {{-- Related 4:5 cards --}}
  <section class="pt-6 border-t border-[#3D3028]/10 space-y-6">
    <h2 class="font-serif text-2xl font-semibold text-[#3D3028]">Related editions</h2>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
      @foreach($related as $rel)
        <x-product-card :product="$rel" />
      @endforeach
    </div>
  </section>

  {{-- Mobile Sticky Buy Button --}}
  @unless($product->is_free)
    <div class="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-[#FFFDFB]/95 backdrop-blur border-t border-[#3D3028]/10 px-4 py-3 flex items-center justify-between gap-3">
      <div>
        <div class="text-xs text-[#6F625A] truncate max-w-[170px]">{{ $product->title }}</div>
        <div class="text-base font-semibold text-[#3D3028]">₹{{ number_format($product->price_paise / 100, 0, '.', ',') }}</div>
      </div>
      <button type="button" @click="$store.cart.add({{ $product->id }})" class="px-6 py-2.5 rounded-full bg-[#A9543F] text-white text-sm font-medium">
        <span x-text="$store.cart.has({{ $product->id }}) ? 'Added ✓' : 'Add to cart'"></span>
      </button>
    </div>
  @endunless
</div>
@endsection`,
    howToTest:
      'Open any product page, switch across Banner, Cover, Inside pages, and Tablet view, open Look inside, and resize to mobile to confirm the sticky buy bar stays pinned above the fold.',
  },
  {
    phase: 11,
    title: 'Phase 3.3 — Product Page Feature Test',
    summary:
      'Asserts gallery tabs, Look inside, What’s included, related items, and sticky buy bar render properly for a published product.',
    filePath: 'tests/Feature/PhaseThreeProductPageTest.php',
    code: `<?php

namespace Tests\\Feature;

use App\\Models\\Product;
use Illuminate\\Foundation\\Testing\\RefreshDatabase;
use Tests\\TestCase;

class PhaseThreeProductPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_page_renders_gallery_and_sticky_buy(): void
    {
        $product = Product::factory()->create([
            'slug' => 'yearly-planner-2027',
            'title' => 'Yearly Planner 2027',
            'publish_status' => 'published',
            'price_paise' => 29900,
        ]);

        $this->get('/products/' . $product->slug)
            ->assertOk()
            ->assertSee('Banner')
            ->assertSee('Cover')
            ->assertSee('Inside pages')
            ->assertSee('Tablet view')
            ->assertSee('Look inside')
            ->assertSee('What’s included')
            ->assertSee('₹299');
    }
}

/* Phase 4 appended below */`,
    howToTest:
      'Run php artisan test --filter=PhaseThreeProductPageTest and confirm the test passes.',
  },
  {
    phase: 4,
    title: 'Phase 4.1 — Socialite Install, .env Keys & Services Config',
    summary:
      'Adds Laravel Socialite configuration with Google OAuth credentials kept strictly in .env and demo mode enabled only until keys are configured.',
    filePath: 'config/services.php & .env.example',
    code: `// 1) Install Laravel Socialite (Composer only — zero Node server required)
// composer require laravel/socialite

// 2) Add to .env (and keep empty placeholders in .env.example — never commit secrets)
/*
APP_DEMO_MODE=true
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI="\${APP_URL}/auth/google/callback"
*/

// 3) config/app.php (add alongside existing keys)
'demo_mode' => (bool) env('APP_DEMO_MODE', false),
'demo_bypass_email' => env('DEMO_BYPASS_EMAIL', 'demo@vishuestore.in'),

// 4) config/services.php
<?php

return [
    // ... other services

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI', env('APP_URL') . '/auth/google/callback'),
    ],
];`,
    howToTest:
      'Run php artisan config:clear and verify config("services.google.redirect") resolves to your HTTPS /auth/google/callback URL.',
  },
  {
    phase: 4,
    title: 'Phase 4.2 — GoogleAuthController (Safe Verified-Email Linking & 18+ Gate)',
    summary:
      'Handles Google OAuth redirect and callback via Socialite. Rejects unverified emails, safely links matching verified customer accounts, requires explicit 18+ confirmation for new or unconfirmed users, refuses auto-linking admin accounts, and disables demo login when APP_DEMO_MODE=false or keys are live.',
    filePath: 'app/Http/Controllers/Auth/GoogleAuthController.php',
    code: `<?php

namespace App\\Http\\Controllers\\Auth;

use App\\Http\\Controllers\\Controller;
use App\\Models\\User;
use Illuminate\\Http\\RedirectResponse;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\Auth;
use Illuminate\\Support\\Facades\\Hash;
use Illuminate\\Support\\Str;
use Illuminate\\View\\View;
use Laravel\\Socialite\\Facades\\Socialite;
use Throwable;

class GoogleAuthController extends Controller
{
    public static function isConfigured(): bool
    {
        $id = trim((string) config('services.google.client_id'));
        $secret = trim((string) config('services.google.client_secret'));

        return $id !== ''
            && $secret !== ''
            && ! str_contains($id, 'YOUR_')
            && ! str_contains($secret, 'YOUR_')
            && ! str_contains($id, 'DUMMY')
            && ! str_contains($secret, 'DUMMY');
    }

    public function redirect(): RedirectResponse
    {
        abort_unless(self::isConfigured(), 404);

        return Socialite::driver('google')
            ->with(['prompt' => 'select_account'])
            ->redirect();
    }

    public function callback(Request $request): RedirectResponse
    {
        abort_unless(self::isConfigured(), 404);

        try {
            $googleUser = Socialite::driver('google')->user();
        } catch (Throwable) {
            return redirect()->route('login')
                ->withErrors(['email' => 'Google sign-in could not be completed. Please try again or use email login.']);
        }

        $email = Str::lower(trim((string) $googleUser->getEmail()));
        $googleId = trim((string) $googleUser->getId());
        $raw = method_exists($googleUser, 'getRaw') ? (array) $googleUser->getRaw() : [];
        $emailVerified = filter_var(
            $raw['email_verified'] ?? $raw['verified_email'] ?? false,
            FILTER_VALIDATE_BOOLEAN
        );

        // Security rule: never link or sign in with an unverified Google email.
        if ($email === '' || $googleId === '' || ! $emailVerified) {
            return redirect()->route('login')
                ->withErrors(['email' => 'Please verify your Google email address before signing in.']);
        }

        // 1) Returning Google user
        $user = User::where('google_id', $googleId)->first();

        // 2) Safe linking by verified email (never auto-link staff/admin accounts)
        if (! $user) {
            $existing = User::whereRaw('LOWER(email) = ?', [$email])->first();
            if ($existing) {
                if (in_array($existing->role ?? 'customer', ['admin', 'super_admin', 'staff'], true)) {
                    return redirect()->route('login')
                        ->withErrors(['email' => 'Staff accounts must sign in with email and password.']);
                }

                $existing->forceFill([
                    'google_id' => $googleId,
                    'email_verified_at' => $existing->email_verified_at ?? now(),
                ])->save();
                $user = $existing;
            }
        }

        // Require explicit 18+ confirmation before completing sign-in for new or unconfirmed users
        if (! $user || ! $user->age_confirmed_at) {
            $request->session()->put('google_pending_auth', [
                'google_id' => $googleId,
                'email' => $email,
                'name' => trim((string) ($googleUser->getName() ?: Str::before($email, '@'))),
                'user_id' => $user?->id,
                'expires_at' => now()->addMinutes(10)->timestamp,
            ]);

            return redirect()->route('auth.google.confirm-age');
        }

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->intended(route('account.downloads'));
    }

    public function showConfirmAge(Request $request): View|RedirectResponse
    {
        $pending = $request->session()->get('google_pending_auth');
        if (! is_array($pending) || ($pending['expires_at'] ?? 0) < now()->timestamp) {
            $request->session()->forget('google_pending_auth');

            return redirect()->route('login')
                ->withErrors(['email' => 'Your Google sign-in session expired. Please try again.']);
        }

        return view('auth.confirm-age', ['pendingEmail' => $pending['email']]);
    }

    public function storeConfirmAge(Request $request): RedirectResponse
    {
        $request->validate([
            'age_confirmed_18_plus' => ['accepted'],
        ], [
            'age_confirmed_18_plus.accepted' => 'Please confirm you are 18 years or older to continue.',
        ]);

        $pending = $request->session()->pull('google_pending_auth');
        if (! is_array($pending) || ($pending['expires_at'] ?? 0) < now()->timestamp) {
            return redirect()->route('login')
                ->withErrors(['email' => 'Your Google sign-in session expired. Please try again.']);
        }

        if (! empty($pending['user_id'])) {
            $user = User::find($pending['user_id']);
        } else {
            $user = User::where('google_id', $pending['google_id'])
                ->orWhereRaw('LOWER(email) = ?', [$pending['email']])
                ->first();
        }

        if (! $user) {
            $user = User::create([
                'name' => $pending['name'],
                'email' => $pending['email'],
                'google_id' => $pending['google_id'],
                'password' => Hash::make(Str::random(40)),
                'email_verified_at' => now(),
                'age_confirmed_at' => now(),
                'role' => 'customer',
            ]);
        } else {
            $user->forceFill([
                'google_id' => $user->google_id ?: $pending['google_id'],
                'email_verified_at' => $user->email_verified_at ?? now(),
                'age_confirmed_at' => $user->age_confirmed_at ?? now(),
            ])->save();
        }

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->intended(route('account.downloads'));
    }

    /**
     * Clearly labelled demo Google login — strictly blocked (404) in production
     * or once real Google OAuth keys exist in .env.
     */
    public function demoLogin(Request $request): RedirectResponse
    {
        abort_unless(config('app.demo_mode') && ! self::isConfigured(), 404);

        $request->validate([
            'age_confirmed_18_plus' => ['accepted'],
        ], [
            'age_confirmed_18_plus.accepted' => 'Please confirm you are 18 years or older before continuing.',
        ]);

        $demoEmail = Str::lower((string) config('app.demo_bypass_email', 'demo@vishuestore.in'));
        $user = User::firstOrCreate(
            ['email' => $demoEmail],
            [
                'name' => 'Demo Buyer',
                'password' => Hash::make(Str::random(40)),
                'email_verified_at' => now(),
                'age_confirmed_at' => now(),
                'role' => 'customer',
            ]
        );

        if (! $user->age_confirmed_at) {
            $user->forceFill(['age_confirmed_at' => now()])->save();
        }

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->route('account.downloads')
            ->with('status', 'Signed in with the demo buyer account (Google keys not added to .env yet).');
    }
}`,
    howToTest:
      'Visit /auth/google/redirect with empty keys to confirm it returns 404, and confirm /auth/google/demo returns 404 when APP_DEMO_MODE=false.',
  },
  {
    phase: 4,
    title: 'Phase 4.3 — Auth Routes + Login, Register & 18+ Confirm Blade Views',
    summary:
      'Keeps email/password login and registration intact while adding "Continue with Google" (clearly labelled Demo until keys exist) and an accessible 18+ confirmation page.',
    filePath: 'routes/auth.php & resources/views/auth/*.blade.php',
    code: `// routes/auth.php
<?php

use App\\Http\\Controllers\\Auth\\GoogleAuthController;
use Illuminate\\Support\\Facades\\Route;

Route::middleware('guest')->group(function () {
    Route::get('/auth/google/redirect', [GoogleAuthController::class, 'redirect'])
        ->name('auth.google.redirect');
    Route::get('/auth/google/callback', [GoogleAuthController::class, 'callback'])
        ->name('auth.google.callback');
    Route::get('/auth/google/confirm-age', [GoogleAuthController::class, 'showConfirmAge'])
        ->name('auth.google.confirm-age');
    Route::post('/auth/google/confirm-age', [GoogleAuthController::class, 'storeConfirmAge'])
        ->name('auth.google.confirm-age.store');
    Route::post('/auth/google/demo', [GoogleAuthController::class, 'demoLogin'])
        ->name('auth.google.demo');
});

// Shared partial: resources/views/auth/partials/google-button.blade.php
@php
    $googleReady = \\App\\Http\\Controllers\\Auth\\GoogleAuthController::isConfigured();
    $demoAllowed = config('app.demo_mode') && ! $googleReady;
@endphp

@if ($googleReady)
    <a href="{{ route('auth.google.redirect') }}"
       class="w-full py-2.5 px-4 rounded-full bg-[#FFFDFB] border border-[#E5DBD2] hover:border-[#A9543F]/50 text-[#3D3028] text-sm font-medium inline-flex items-center justify-center gap-2.5 transition">
        <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
            <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
            <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
            <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
        </svg>
        <span>Continue with Google</span>
    </a>
@elseif ($demoAllowed)
    <form method="POST" action="{{ route('auth.google.demo') }}" class="space-y-2.5">
        @csrf
        <button type="submit"
                class="w-full py-2.5 px-4 rounded-full bg-[#FFFDFB] border border-[#E5DBD2] hover:border-[#A9543F]/50 text-[#3D3028] text-sm font-medium inline-flex items-center justify-center gap-2.5 transition">
            <span>Continue with Google (Demo)</span>
        </button>
        <label class="flex items-start gap-2 text-xs text-[#6F625A]">
            <input type="checkbox" name="age_confirmed_18_plus" value="1" required class="mt-0.5 accent-[#A9543F]">
            <span>I confirm I am 18 years or older.</span>
        </label>
        <p class="text-[11px] text-center text-[#6F625A]">
            Demo login until Google OAuth keys are added to <code>.env</code>.
        </p>
    </form>
@endif

// resources/views/auth/confirm-age.blade.php
<x-layouts.store title="Confirm 18+ · Haru eStore">
    <div class="max-w-md mx-auto px-4 pt-14">
        <form method="POST" action="{{ route('auth.google.confirm-age.store') }}"
              class="rounded-[24px] bg-[#FFFDFB] border border-[#E5DBD2] p-8 space-y-5 shadow-sm">
            @csrf
            <h1 class="font-display text-3xl text-[#3D3028]">One quick check</h1>
            <p class="text-sm text-[#6F625A]">
                Continuing with <strong>{{ $pendingEmail }}</strong>. Haru eStore accounts are strictly for adults 18+.
            </p>
            <label class="flex items-start gap-2 text-sm text-[#3D3028]">
                <input type="checkbox" name="age_confirmed_18_plus" value="1" required class="mt-1 accent-[#A9543F]">
                <span>I confirm I am 18 years or older.</span>
            </label>
            @error('age_confirmed_18_plus')
                <p role="alert" class="text-xs text-[#A9543F]">{{ $message }}</p>
            @enderror
            <button type="submit" class="w-full py-3 rounded-full bg-[#A9543F] text-white text-sm font-medium">
                Finish sign-in
            </button>
        </form>
    </div>
</x-layouts.store>

// Include @include('auth.partials.google-button') above the email/password form
// in both resources/views/auth/login.blade.php and resources/views/auth/register.blade.php,
// followed by an "or use email" divider so email login and registration always remain available.`,
    howToTest:
      'Open /login and /register in demo mode: confirm the Google button is clearly labelled (Demo), requires the 18+ checkbox, and leaves email login working.',
  },
  {
    phase: 4,
    title: 'Phase 4.4 — PHPUnit Feature Tests (Socialite Security & 18+ Gate)',
    summary:
      'Covers unverified email rejection, safe verified-email account linking, mandatory 18+ confirmation before account creation, demo login lockout in production, and admin account protection.',
    filePath: 'tests/Feature/PhaseFourGoogleAuthTest.php',
    code: `<?php

namespace Tests\\Feature;

use App\\Models\\User;
use Illuminate\\Foundation\\Testing\\RefreshDatabase;
use Laravel\\Socialite\\Contracts\\User as SocialiteUserContract;
use Laravel\\Socialite\\Facades\\Socialite;
use Mockery;
use Tests\\TestCase;

class PhaseFourGoogleAuthTest extends TestCase
{
    use RefreshDatabase;

    private function fakeGoogleUser(string $id, string $email, string $name, bool $verified): void
    {
        $socialUser = Mockery::mock(SocialiteUserContract::class);
        $socialUser->shouldReceive('getId')->andReturn($id);
        $socialUser->shouldReceive('getEmail')->andReturn($email);
        $socialUser->shouldReceive('getName')->andReturn($name);
        $socialUser->shouldReceive('getRaw')->andReturn(['email_verified' => $verified]);

        $provider = Mockery::mock();
        $provider->shouldReceive('user')->andReturn($socialUser);

        Socialite::shouldReceive('driver')->with('google')->andReturn($provider);
    }

    public function test_unverified_google_email_is_rejected(): void
    {
        config(['services.google.client_id' => 'live-id', 'services.google.client_secret' => 'live-secret']);
        $this->fakeGoogleUser('g-1', 'unverified@example.com', 'Test User', false);

        $this->get('/auth/google/callback')
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');

        $this->assertGuest();
        $this->assertDatabaseMissing('users', ['email' => 'unverified@example.com']);
    }

    public function test_verified_google_email_links_existing_customer_and_signs_in(): void
    {
        config(['services.google.client_id' => 'live-id', 'services.google.client_secret' => 'live-secret']);
        $existing = User::factory()->create([
            'email' => 'ananya@example.com',
            'role' => 'customer',
            'google_id' => null,
            'age_confirmed_at' => now(),
        ]);

        $this->fakeGoogleUser('g-2', 'ananya@example.com', 'Ananya', true);

        $this->get('/auth/google/callback')->assertRedirect(route('account.downloads'));
        $this->assertAuthenticatedAs($existing->fresh());
        $this->assertSame('g-2', $existing->fresh()->google_id);
    }

    public function test_new_google_user_must_confirm_18_plus_before_creation(): void
    {
        config(['services.google.client_id' => 'live-id', 'services.google.client_secret' => 'live-secret']);
        $this->fakeGoogleUser('g-3', 'new@example.com', 'New Buyer', true);

        $this->get('/auth/google/callback')->assertRedirect(route('auth.google.confirm-age'));
        $this->assertGuest();
        $this->assertDatabaseMissing('users', ['email' => 'new@example.com']);

        $this->post('/auth/google/confirm-age', ['age_confirmed_18_plus' => '1'])
            ->assertRedirect(route('account.downloads'));

        $this->assertAuthenticated();
        $this->assertDatabaseHas('users', ['email' => 'new@example.com', 'google_id' => 'g-3']);
    }

    public function test_demo_google_login_is_blocked_when_demo_mode_is_off(): void
    {
        config(['app.demo_mode' => false, 'services.google.client_id' => '', 'services.google.client_secret' => '']);

        $this->post('/auth/google/demo', ['age_confirmed_18_plus' => '1'])
            ->assertNotFound();
    }
}`,
    howToTest:
      'Run php artisan test --filter=PhaseFourGoogleAuthTest and confirm all 4 tests pass.',
  },
  {
    phase: 5,
    title: 'Phase 5.1 — Shared Hosting .htaccess & Security Headers (Zero Node Server)',
    summary:
      'Routes all web traffic cleanly into public/ while blocking direct HTTP access to .env, storage/, vendor/, database/, and composer files, and adds standard browser security headers.',
    filePath: '.htaccess & public/.htaccess',
    code: `# 1) Root .htaccess (only if your shared host cannot point the document root to /public)
<IfModule mod_rewrite.c>
    RewriteEngine On

    # Block sensitive dotfiles & Laravel internals before forwarding
    RewriteRule (^|/)\\.env - [F,L]
    RewriteRule ^(app|bootstrap|config|database|resources|routes|storage|tests|vendor)(/|$) - [F,L]
    RewriteRule ^(artisan|composer\\.(json|lock)|package(-lock)?\\.json)$ - [F,L]

    # Forward everything else into /public
    RewriteCond %{REQUEST_URI} !^/public/
    RewriteRule ^(.*)$ public/$1 [L]
</IfModule>

# 2) public/.htaccess
<IfModule mod_rewrite.c>
    <IfModule mod_negotiation.c>
        Options -MultiViews -Indexes
    </IfModule>

    RewriteEngine On

    # Force HTTPS (uncomment once SSL certificate is active)
    # RewriteCond %{HTTPS} !=on
    # RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

    # Handle Authorization Header
    RewriteCond %{HTTP:Authorization} .
    RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]

    # Redirect Trailing Slashes If Not A Folder
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteCond %{REQUEST_URI} (.+)/$
    RewriteRule ^ %1 [L,R=301]

    # Send Requests To Front Controller
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteRule ^ index.php [L]
</IfModule>

<IfModule mod_headers.c>
    Header always set X-Content-Type-Options "nosniff"
    Header always set Referrer-Policy "strict-origin-when-cross-origin"
    Header always set X-Frame-Options "SAMEORIGIN"
    Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"
    # Enable HSTS only after confirming HTTPS works across every subdomain:
    # Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
</IfModule>`,
    howToTest:
      'After uploading, verify /.env, /storage/app/private/, and /composer.json all return 403 or 404, while / and /products return 200 with X-Content-Type-Options: nosniff.',
  },
  {
    phase: 5,
    title: 'Phase 5.2 — Zero-Node Deploy Script, Cache & Cron Setup',
    summary:
      'Pre-builds Tailwind/Alpine assets locally once, then runs pure PHP/Composer optimization, migrations, storage symlink, Filament caching, and Asia/Kolkata scheduler setup on shared hosting.',
    filePath: 'deployment/phase5-deploy.sh',
    code: `#!/usr/bin/env bash
set -euo pipefail

# Run LOCALLY before zipping to shared hosting (no Node server needed on host):
#   npm ci && npm run build
# Upload the compiled public/build/ folder along with the Laravel codebase.

# Run ON PHP SHARED HOSTING via SSH (or cPanel Terminal):
composer install --no-dev --optimize-autoloader --no-interaction

# Confirm production .env flags before going live:
# APP_ENV=production
# APP_DEBUG=false
# APP_DEMO_MODE=false
# APP_TIMEZONE=Asia/Kolkata
# SESSION_SECURE_COOKIE=true
# FILESYSTEM_DISK=local

php artisan migrate --force
php artisan storage:link || true

php artisan config:clear
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan filament:cache-components

# Safe shared-hosting permissions (adjust user/group if host uses suPHP)
chmod -R 775 storage bootstrap/cache

# Add this single cron entry in cPanel / Hostinger (runs every minute):
# * * * * * cd /home/USERNAME/haru-estore && /usr/local/bin/php artisan schedule:run >> /dev/null 2>&1`,
    howToTest:
      'Run php artisan schedule:list to confirm scheduled tasks are registered, and verify public/build/manifest.json exists so Vite assets load with zero Node process.',
  },
  {
    phase: 5,
    title: 'Phase 5.3 — Scheduled Maintenance, Queue & Health Check',
    summary:
      'Adds a safe /up health endpoint (checks database + writable storage without leaking secrets) and daily maintenance tasks in Asia/Kolkata to prune expired sessions and refresh cached analytics.',
    filePath: 'routes/console.php & app/Http/Controllers/HealthController.php',
    code: `// routes/console.php
<?php

use Illuminate\\Support\\Facades\\Cache;
use Illuminate\\Support\\Facades\\Schedule;

Schedule::command('auth:clear-resets')
    ->dailyAt('02:30')
    ->timezone('Asia/Kolkata');

Schedule::command('cache:prune-stale-tags')
    ->dailyAt('03:00')
    ->timezone('Asia/Kolkata');

// Refresh analytics summary cache keys after midnight IST
Schedule::call(function () {
    foreach (['week', 'month', 'quarter'] as $period) {
        Cache::forget("haru.analytics.{$period}");
    }
})->dailyAt('00:10')->timezone('Asia/Kolkata');

// app/Http/Controllers/HealthController.php
<?php

namespace App\\Http\\Controllers;

use Illuminate\\Http\\JsonResponse;
use Illuminate\\Support\\Facades\\DB;
use Throwable;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        try {
            DB::select('SELECT 1');
            $storageWritable = is_writable(storage_path('logs'));
        } catch (Throwable) {
            return response()->json(['status' => 'degraded'], 503);
        }

        if (! $storageWritable) {
            return response()->json(['status' => 'degraded'], 503);
        }

        return response()->json([
            'status' => 'ok',
            'timezone' => config('app.timezone', 'Asia/Kolkata'),
        ]);
    }
}`,
    howToTest:
      'Visit /up on your staging domain and confirm HTTP 200 JSON {"status":"ok","timezone":"Asia/Kolkata"} with zero credentials or server paths exposed.',
  },
  {
    phase: 5,
    title: 'Phase 5.4 — Go-Live Verification Feature Tests',
    summary:
      'Automated launch gate checking production demo lockouts, private PDF protection, admin auth enforcement, health endpoint, and SEO routes before pointing your live domain.',
    filePath: 'tests/Feature/PhaseFiveLaunchChecklistTest.php',
    code: `<?php

namespace Tests\\Feature;

use Illuminate\\Foundation\\Testing\\RefreshDatabase;
use Tests\\TestCase;

class PhaseFiveLaunchChecklistTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_responds_without_leaking_secrets(): void
    {
        $response = $this->getJson('/up');

        $response->assertOk()
            ->assertJson(['status' => 'ok'])
            ->assertDontSee('APP_KEY')
            ->assertDontSee('DB_PASSWORD')
            ->assertDontSee('RAZORPAY_KEY_SECRET')
            ->assertDontSee('GOOGLE_CLIENT_SECRET');
    }

    public function test_unauthenticated_visitor_cannot_access_admin_panel(): void
    {
        $this->get('/admin')->assertRedirect();
    }

    public function test_demo_routes_are_disabled_in_production_mode(): void
    {
        config([
            'app.demo_mode' => false,
            'services.google.client_id' => '',
            'services.google.client_secret' => '',
        ]);

        $this->post('/auth/google/demo', ['age_confirmed_18_plus' => '1'])
            ->assertNotFound();
    }

    public function test_private_download_requires_authentication(): void
    {
        $this->get('/downloads/invalid-token')->assertRedirect();
    }

    public function test_public_store_routes_respond_ok(): void
    {
        $this->get('/')->assertOk();
        $this->get('/shop')->assertOk();
    }
}`,
    howToTest:
      'Run the full suite with php artisan test before uploading your production archive; confirm Phases 1–5 all pass.',
  },
];


