import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  Loader2,
  Save,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AgeGroup, CategorySlug, Product, PublishStatus } from '../types';
import {
  adminAiSuggestFromPdf,
  deleteAdminUploadedFile,
  PdfAiSuggestionsResponse,
  UploadedAsset,
} from '../utils/api';
import { AdminAiResearchBar } from './AdminAiResearchBar';
import { AdminFileDropzone } from './AdminFileDropzone';
import { resolveMediaUrl } from '../utils/apiBase';
import { showAppToast } from '../utils/toast';

const CATEGORY_OPTIONS: Array<{ value: CategorySlug; label: string }> = [
  { value: 'kids-learning', label: 'Kids Learning' },
  { value: 'calendars-2027', label: '2027 Calendars' },
  { value: 'planners', label: 'Planners' },
  { value: 'ebooks', label: 'E-books' },
  { value: 'printables', label: 'Printables' },
  { value: 'bundles', label: 'Bundles' },
  { value: 'stickers', label: 'Stickers' },
];

const AGE_OPTIONS: Array<{ value: AgeGroup; label: string }> = [
  { value: 'all-ages', label: 'All ages / Adults' },
  { value: '3-5', label: 'Ages 3–5' },
  { value: '6-8', label: 'Ages 6–8' },
  { value: '9-12', label: 'Ages 9–12' },
  { value: '13-17', label: 'Ages 13–17' },
];

interface ProductDraft {
  title: string;
  slug: string;
  category: CategorySlug;
  shortDescription: string;
  description: string;
  whatsIncludedText: string;
  pages: number;
  format: string;
  language: string;
  ageGroup: AgeGroup;
  tagsText: string;
  price: number;
  salePrice: string;
  publishStatus: PublishStatus;
  metaTitle: string;
  metaDescription: string;
  imageAlt: string;
  pdfFilename?: string;
  pdfStoragePath?: string;
  pdfSizeBytes?: number;
  pdfMimeType?: string;
  fileSize: string;
  hasRealPdf?: boolean;
  portraitBannerUrl?: string;
  imageUrl?: string;
  galleryUrls: string[];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function toDraft(product: Product | null): ProductDraft {
  if (!product) {
    return {
      title: '',
      slug: '',
      category: 'printables',
      shortDescription: '',
      description: '',
      whatsIncludedText: '300 DPI printable PDF\nInstant digital download link',
      pages: 1,
      format: 'PDF (A4 Print-Ready)',
      language: 'English',
      ageGroup: 'all-ages',
      tagsText: '',
      price: 0,
      salePrice: '',
      publishStatus: 'draft',
      metaTitle: '',
      metaDescription: '',
      imageAlt: '',
      fileSize: 'Pending PDF',
      hasRealPdf: false,
      galleryUrls: [],
    };
  }
  return {
    title: product.title || '',
    slug: product.slug || '',
    category: product.category,
    shortDescription: product.shortDescription || product.subtitle || '',
    description: product.description || '',
    whatsIncludedText: (product.whatsIncluded || []).join('\n'),
    pages: product.pages || 1,
    format: product.format || 'PDF (A4 Print-Ready)',
    language: product.language || 'English',
    ageGroup: product.ageGroup || 'all-ages',
    tagsText: (product.tags || []).join(', '),
    price: product.price || 0,
    salePrice: product.salePrice ? String(product.salePrice) : '',
    publishStatus: product.publishStatus || 'draft',
    metaTitle: product.metaTitle || '',
    metaDescription: product.metaDescription || '',
    imageAlt: product.imageAlt || '',
    pdfFilename: product.pdfFilename,
    pdfStoragePath: product.pdfStoragePath,
    pdfSizeBytes: product.pdfSizeBytes,
    pdfMimeType: product.pdfMimeType,
    fileSize: product.fileSize || 'Pending PDF',
    hasRealPdf: Boolean(product.hasRealPdf || product.pdfFilename),
    portraitBannerUrl: product.portraitBannerUrl,
    imageUrl: product.imageUrl,
    galleryUrls: Array.isArray(product.galleryUrls) ? product.galleryUrls : [],
  };
}

interface AdminProductEditorProps {
  product: Product | null; // null = creating new product
  onBack: () => void;
  onSave: (payload: Partial<Product> & { title: string; category: CategorySlug; price: number }, mode: 'draft' | 'publish') => Promise<Product>;
  onPreviewProduct: (slug: string) => void;
}

export function AdminProductEditor({
  product,
  onBack,
  onSave,
  onPreviewProduct,
}: AdminProductEditorProps) {
  const initial = useMemo(() => toDraft(product), [product]);
  const [draft, setDraft] = useState<ProductDraft>(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(product?.slug));
  const [saving, setSaving] = useState<'draft' | 'publish' | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  // AI Suggest state
  const [aiError, setAiError] = useState('');
  const [aiData, setAiData] = useState<PdfAiSuggestionsResponse | null>(null);
  const [aiEvidence, setAiEvidence] = useState<Record<string, any> | null>(null);
  const [acceptedKeys, setAcceptedKeys] = useState<Record<string, boolean>>({});
  const [dismissedKeys, setDismissedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDraft(toDraft(product));
    setSlugTouched(Boolean(product?.slug));
    setError('');
    setSuccess('');
    setAiData(null);
    setAcceptedKeys({});
    setDismissedKeys({});
  }, [product]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(initial),
    [draft, initial]
  );

  // Warn before browser refresh / tab close when unsaved changes exist
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const update = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const publishBlockers = useMemo(() => {
    const missing: string[] = [];
    if (!draft.pdfFilename && !draft.hasRealPdf) missing.push('PDF file');
    if (!draft.imageUrl) missing.push('Cover image');
    if (!draft.price || draft.price <= 0) missing.push('Price (greater than ₹0)');
    return missing;
  }, [draft.pdfFilename, draft.hasRealPdf, draft.imageUrl, draft.price]);

  const buildPayload = (statusOverride?: PublishStatus) => {
    const saleNum = Number(draft.salePrice);
    return {
      title: draft.title.trim(),
      slug: (draft.slug || slugify(draft.title)).trim(),
      category: draft.category,
      shortDescription: draft.shortDescription.trim(),
      subtitle: draft.shortDescription.trim() || undefined,
      description: draft.description.trim(),
      whatsIncluded: draft.whatsIncludedText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      pages: Math.max(1, Math.round(Number(draft.pages) || 1)),
      format: draft.format.trim() || 'PDF (A4 Print-Ready)',
      language: draft.language.trim() || 'English',
      ageGroup: draft.ageGroup,
      tags: draft.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      price: Math.max(0, Math.round(Number(draft.price) || 0)),
      salePrice: Number.isFinite(saleNum) && saleNum > 0 && saleNum < draft.price ? Math.round(saleNum) : undefined,
      publishStatus: statusOverride ?? draft.publishStatus,
      active: (statusOverride ?? draft.publishStatus) === 'published',
      metaTitle: draft.metaTitle.trim() || undefined,
      metaDescription: draft.metaDescription.trim() || undefined,
      imageAlt: draft.imageAlt.trim() || undefined,
      pdfFilename: draft.pdfFilename,
      pdfStoragePath: draft.pdfStoragePath,
      pdfSizeBytes: draft.pdfSizeBytes,
      pdfMimeType: draft.pdfMimeType,
      fileSize: draft.fileSize,
      hasRealPdf: Boolean(draft.pdfFilename || draft.hasRealPdf),
      portraitBannerUrl: draft.portraitBannerUrl,
      imageUrl: draft.imageUrl,
      galleryUrls: draft.galleryUrls,
    };
  };

  const handleSubmit = async (mode: 'draft' | 'publish') => {
    setError('');
    setSuccess('');
    if (!draft.title.trim()) {
      const msg = 'Add a product title before saving.';
      setError(msg);
      showAppToast(msg, { tone: 'warning', title: 'Missing title' });
      return;
    }
    if (mode === 'publish' && publishBlockers.length > 0) {
      const msg = `Cannot publish yet. Please add: ${publishBlockers.join(', ')}.`;
      setError(msg);
      showAppToast(msg, { tone: 'warning', title: 'Cannot publish yet' });
      return;
    }
    const targetStatus: PublishStatus = mode === 'publish' ? 'published' : 'draft';
    setSaving(mode);
    try {
      const saved = await onSave(buildPayload(targetStatus), mode);
      setDraft(toDraft(saved));
      setSuccess(mode === 'publish' ? 'Product published to the store.' : 'Draft saved to server.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save product.';
      setError(msg);
      showAppToast(msg, { tone: 'error', title: 'Save failed' });
    } finally {
      setSaving(null);
    }
  };

  const handleBackClick = () => {
    if (isDirty) {
      setConfirmLeaveOpen(true);
    } else {
      onBack();
    }
  };

  const handleJobCompleted = (data: PdfAiSuggestionsResponse, rawResult: Record<string, any>) => {
    setAiError('');
    setAiData(data);
    setAiEvidence(rawResult);
    setAcceptedKeys({});
    setDismissedKeys({});
  };

  const suggestionRows = useMemo(() => {
    if (!aiData) return [];
    const s = aiData.suggestions;
    const rows: Array<{
      key: string;
      label: string;
      suggestedDisplay: string;
      currentHasText: boolean;
      apply: () => void;
    }> = [];
    if (s.title) {
      rows.push({
        key: 'title',
        label: 'Title',
        suggestedDisplay: s.title,
        currentHasText: draft.title.trim().length > 0,
        apply: () => update('title', s.title!),
      });
    }
    if (s.slug) {
      rows.push({
        key: 'slug',
        label: 'URL Slug',
        suggestedDisplay: s.slug,
        currentHasText: draft.slug.trim().length > 0,
        apply: () => {
          setSlugTouched(true);
          update('slug', s.slug!);
        },
      });
    }
    if (s.category) {
      rows.push({
        key: 'category',
        label: 'Category',
        suggestedDisplay: CATEGORY_OPTIONS.find((c) => c.value === s.category)?.label || s.category,
        currentHasText: false,
        apply: () => update('category', s.category!),
      });
    }
    if (s.shortDescription) {
      rows.push({
        key: 'shortDescription',
        label: 'Short Description',
        suggestedDisplay: s.shortDescription,
        currentHasText: draft.shortDescription.trim().length > 0,
        apply: () => update('shortDescription', s.shortDescription!),
      });
    }
    if (s.longDescription) {
      rows.push({
        key: 'description',
        label: 'Long Description',
        suggestedDisplay: s.longDescription,
        currentHasText: draft.description.trim().length > 0,
        apply: () => update('description', s.longDescription!),
      });
    }
    if (Array.isArray(s.whatsIncluded) && s.whatsIncluded.length > 0) {
      rows.push({
        key: 'whatsIncluded',
        label: "What's Included",
        suggestedDisplay: s.whatsIncluded.join(' · '),
        currentHasText: draft.whatsIncludedText.trim().length > 0 && draft.whatsIncludedText !== initial.whatsIncludedText,
        apply: () => update('whatsIncludedText', s.whatsIncluded!.join('\n')),
      });
    }
    if (s.pages) {
      rows.push({
        key: 'pages',
        label: 'Pages',
        suggestedDisplay: `${s.pages} pages`,
        currentHasText: false,
        apply: () => update('pages', s.pages!),
      });
    }
    if (s.format) {
      rows.push({
        key: 'format',
        label: 'Format',
        suggestedDisplay: s.format,
        currentHasText: draft.format.trim().length > 0 && draft.format !== 'PDF (A4 Print-Ready)',
        apply: () => update('format', s.format!),
      });
    }
    if (s.language) {
      rows.push({
        key: 'language',
        label: 'Language',
        suggestedDisplay: s.language,
        currentHasText: draft.language.trim().length > 0 && draft.language !== 'English',
        apply: () => update('language', s.language!),
      });
    }
    if (s.ageGroup) {
      rows.push({
        key: 'ageGroup',
        label: 'Age Group',
        suggestedDisplay: AGE_OPTIONS.find((a) => a.value === s.ageGroup)?.label || s.ageGroup,
        currentHasText: false,
        apply: () => update('ageGroup', s.ageGroup!),
      });
    }
    if (Array.isArray(s.tags) && s.tags.length > 0) {
      rows.push({
        key: 'tags',
        label: 'Tags',
        suggestedDisplay: s.tags.join(', '),
        currentHasText: draft.tagsText.trim().length > 0,
        apply: () => update('tagsText', s.tags!.join(', ')),
      });
    }
    if (s.metaTitle) {
      rows.push({
        key: 'metaTitle',
        label: 'SEO Meta Title',
        suggestedDisplay: s.metaTitle,
        currentHasText: draft.metaTitle.trim().length > 0,
        apply: () => update('metaTitle', s.metaTitle!),
      });
    }
    if (s.metaDescription) {
      rows.push({
        key: 'metaDescription',
        label: 'SEO Meta Description',
        suggestedDisplay: s.metaDescription,
        currentHasText: draft.metaDescription.trim().length > 0,
        apply: () => update('metaDescription', s.metaDescription!),
      });
    }
    if (s.imageAlt) {
      rows.push({
        key: 'imageAlt',
        label: 'Image Alt Text',
        suggestedDisplay: s.imageAlt,
        currentHasText: draft.imageAlt.trim().length > 0,
        apply: () => update('imageAlt', s.imageAlt!),
      });
    }
    if (typeof s.suggestedPrice === 'number' && s.suggestedPrice > 0) {
      rows.push({
        key: 'price',
        label: 'Suggested Price (Approval Required)',
        suggestedDisplay: `₹${s.suggestedPrice}${s.priceRationale ? ` — ${s.priceRationale}` : ''}`,
        currentHasText: draft.price > 0,
        apply: () => update('price', s.suggestedPrice!),
      });
    }
    return rows;
  }, [aiData, draft, initial.whatsIncludedText]);

  const handleGalleryUpload = (asset: UploadedAsset) => {
    setDraft((prev) => ({
      ...prev,
      galleryUrls: [...prev.galleryUrls, asset.url].slice(0, 3),
    }));
    showAppToast('Gallery image saved on server.', { sticker: 'panda', title: 'Image uploaded' });
  };

  const handleRemoveGalleryAt = (index: number) => {
    const url = draft.galleryUrls[index];
    if (url && (url.startsWith('/uploads/products/') || url.startsWith('/storage/products/'))) {
      void deleteAdminUploadedFile('image', url.split('/').pop() || '').catch(() => {});
    }
    setDraft((prev) => ({
      ...prev,
      galleryUrls: prev.galleryUrls.filter((_, i) => i !== index),
    }));
  };

  const previewSlug = product?.slug || draft.slug;

  return (
    <div className="space-y-6 pb-28">
      {/* Top breadcrumb & AI Suggest bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBackClick}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card border border-line text-xs font-medium text-ink hover:border-terracotta cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to products</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <span className="text-xs font-medium text-terracotta bg-blush/60 border border-terracotta/25 rounded-full px-3 py-1">
              Unsaved changes
            </span>
          )}
          <AdminAiResearchBar
            pdfFilename={draft.pdfFilename}
            productId={product?.id}
            onJobCompleted={handleJobCompleted}
          />
        </div>
      </div>

      {/* Inline status banners */}
      {error && (
        <div role="alert" className="rounded-2xl bg-[#FDF2F0] border border-terracotta/40 px-4 py-3 flex items-start gap-2.5 text-xs text-terracotta">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="font-medium">{error}</span>
        </div>
      )}
      {success && (
        <div role="status" className="rounded-2xl bg-sage/40 border border-olive/30 px-4 py-3 flex items-start gap-2.5 text-xs text-olive">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="font-medium">{success}</span>
        </div>
      )}
      {aiError && (
        <div role="alert" className="rounded-2xl bg-[#FDF2F0] border border-terracotta/40 px-4 py-3 flex items-start gap-2.5 text-xs text-terracotta">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{aiError}</span>
        </div>
      )}

      {/* AI Suggest Review Panel (accept one by one — never overwrites without approval!) */}
      {aiData && (
        <section className="rounded-[24px] bg-[#FFF8F1] border border-olive/30 p-5 space-y-4 shadow-[var(--shadow-soft)]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-semibold text-ink">AI Suggestions from PDF</h2>
                <span className="text-[10px] font-semibold uppercase tracking-wide px-2.5 py-0.5 rounded-full bg-sage/60 text-olive">
                  {aiData.source === 'gemini' ? 'Live Gemini AI' : 'PDF Text Analysis'}
                </span>
              </div>
              <p className="text-xs text-muted mt-1">
                {aiData.notice} Read <strong>{aiData.extracted.pageCount} pages</strong> ({aiData.extracted.sizeLabel}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAiData(null)}
              aria-label="Close AI suggestions"
              className="p-1.5 rounded-full hover:bg-blush/60 text-muted cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Evidence: Keyword Research & Price Calculation */}
          {aiEvidence && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-card border border-line p-3.5 space-y-1.5">
                <div className="font-semibold text-ink">
                  Keyword Research ({aiEvidence.country === 'WORLDWIDE' ? 'Worldwide' : aiEvidence.country} · {aiEvidence.language})
                </div>
                {aiEvidence.keywordResearch?.status === 'ok' && (aiEvidence.keywordResearch?.keywords?.length || 0) > 0 ? (
                  <ul className="space-y-1 text-[11px] text-muted">
                    {aiEvidence.keywordResearch.keywords.slice(0, 6).map((kw: any, i: number) => (
                      <li key={i}>
                        <strong className="text-ink">{kw.keyword}</strong> — Vol: {kw.searchVolume ?? 'No data'} · Comp: {kw.competition ?? 'No data'} · {kw.source} ({kw.checkedAt})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] text-muted">
                    <strong>No data:</strong> {aiEvidence.keywordResearch?.message || 'No live keyword API key configured.'}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-card border border-line p-3.5 space-y-1.5">
                <div className="font-semibold text-ink">Market Price Check (median × 0.70)</div>
                <p className="text-[11px] text-muted">{aiEvidence.marketCheck?.message || 'No comparable prices checked.'}</p>
                {aiEvidence.marketCheck?.pricing && (
                  <div className="text-[11px] text-ink tabular-nums space-y-0.5">
                    <div>
                      Comparables: <strong>{aiEvidence.marketCheck.pricing.comparableCount}/{aiEvidence.marketCheck.pricing.requiredCount}</strong> · Floor: ₹{aiEvidence.marketCheck.pricing.minPriceFloorInr}
                    </div>
                    <div>
                      Calculation: {aiEvidence.marketCheck.pricing.formula}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {suggestionRows.map((row) => {
              const accepted = Boolean(acceptedKeys[row.key]);
              const dismissed = Boolean(dismissedKeys[row.key]);
              if (dismissed) return null;
              return (
                <div key={row.key} className="rounded-xl bg-card border border-line p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{row.label}</span>
                    {row.currentHasText && !accepted && (
                      <span className="text-[10px] text-terracotta">Existing text kept unless accepted</span>
                    )}
                  </div>
                  <p className="text-muted leading-relaxed whitespace-pre-line">{row.suggestedDisplay}</p>
                  <div className="flex items-center gap-2 pt-1">
                    {accepted ? (
                      <span className="inline-flex items-center gap-1 text-olive font-medium">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Accepted
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            row.apply();
                            setAcceptedKeys((prev) => ({ ...prev, [row.key]: true }));
                          }}
                          className="px-3 py-1 rounded-full bg-terracotta text-white font-medium cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => setDismissedKeys((prev) => ({ ...prev, [row.key]: true }))}
                          className="px-3 py-1 rounded-full bg-cream border border-line text-muted hover:text-ink cursor-pointer"
                        >
                          Keep mine
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 1: FILES */}
      <section className="rounded-[24px] bg-card border border-line p-6 space-y-5 shadow-[var(--shadow-soft)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-terracotta">Section 1</p>
            <h2 className="font-display text-2xl font-semibold text-ink">Files</h2>
          </div>
          <p className="text-xs text-muted">PDFs stay in private server storage; images save in public storage.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <AdminFileDropzone
            label="Product PDF"
            kind="pdf"
            slot="pdf"
            required
            maxMb={50}
            helperText="Private PDF · max 50 MB (page count auto-detected)"
            currentFilename={draft.pdfFilename}
            currentSizeLabel={draft.fileSize && draft.fileSize !== 'Pending PDF' ? `${draft.fileSize} · ${draft.pages} pages` : undefined}
            onUploaded={(asset) => {
              setDraft((prev) => ({
                ...prev,
                pdfFilename: asset.filename,
                pdfStoragePath: asset.filename,
                pdfSizeBytes: asset.sizeBytes,
                pdfMimeType: asset.mimeType,
                fileSize: asset.sizeLabel,
                pages: asset.pageCount || prev.pages,
                hasRealPdf: true,
              }));
              const pdfMsg = `PDF uploaded to private storage (${asset.sizeLabel}, ${asset.pageCount || 1} pages).`;
              setSuccess(pdfMsg);
              showAppToast(pdfMsg, { sticker: 'panda', title: 'PDF uploaded' });
            }}
            onRemove={() => {
              if (draft.pdfFilename) {
                void deleteAdminUploadedFile('pdf', draft.pdfFilename).catch(() => {});
              }
              setDraft((prev) => ({
                ...prev,
                pdfFilename: undefined,
                pdfStoragePath: undefined,
                pdfSizeBytes: undefined,
                pdfMimeType: undefined,
                fileSize: 'Pending PDF',
                hasRealPdf: false,
              }));
            }}
          />

          <AdminFileDropzone
            label="Portrait Banner (1080 × 1350 px)"
            kind="image"
            slot="banner"
            maxMb={15}
            aspectClass="aspect-[4/5]"
            helperText="Recommended: 1080 × 1350 px (4:5) · PNG/JPG/WebP"
            currentUrl={draft.portraitBannerUrl}
            onUploaded={(asset) => {
              update('portraitBannerUrl', asset.url);
              setSuccess('Portrait banner saved on server.');
              showAppToast('Portrait banner saved on server.', { sticker: 'panda', title: 'Banner uploaded' });
            }}
            onRemove={() => {
              if (draft.portraitBannerUrl?.startsWith('/uploads/products/') || draft.portraitBannerUrl?.startsWith('/storage/products/')) {
                void deleteAdminUploadedFile('image', draft.portraitBannerUrl.split('/').pop() || '').catch(() => {});
              }
              update('portraitBannerUrl', undefined);
            }}
          />

          <AdminFileDropzone
            label="Cover Image (1080 × 1350 px)"
            kind="image"
            slot="cover"
            required
            maxMb={15}
            aspectClass="aspect-[4/5]"
            helperText="Recommended: 1080 × 1350 px (4:5) · PNG/JPG/WebP"
            currentUrl={draft.imageUrl}
            onUploaded={(asset) => {
              update('imageUrl', asset.url);
              setSuccess('Cover image saved on server.');
              showAppToast('Cover image saved on server.', { sticker: 'panda', title: 'Cover uploaded' });
            }}
            onRemove={() => {
              if (draft.imageUrl?.startsWith('/uploads/products/') || draft.imageUrl?.startsWith('/storage/products/')) {
                void deleteAdminUploadedFile('image', draft.imageUrl.split('/').pop() || '').catch(() => {});
              }
              update('imageUrl', undefined);
            }}
          />
        </div>

        {/* 2–3 Gallery images */}
        <div className="space-y-3 pt-3 border-t border-line">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-ink">Gallery Images (up to 3 inside-page previews)</h3>
              <p className="text-[11px] text-muted">Shown inside the product gallery and tablet view.</p>
            </div>
            <span className="text-[11px] text-muted tabular-nums">{draft.galleryUrls.length} / 3 uploaded</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {draft.galleryUrls.map((url, idx) => (
              <div key={`${url}-${idx}`} className="rounded-2xl border border-line bg-cream/60 p-2.5 space-y-2">
                <div className="aspect-[4/5] max-h-40 rounded-xl overflow-hidden bg-card border border-line flex items-center justify-center">
                  <img src={resolveMediaUrl(url)} alt={`Gallery image ${idx + 1}`} className="w-full h-full object-contain" />
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveGalleryAt(idx)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-terracotta hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Remove image {idx + 1}</span>
                </button>
              </div>
            ))}
            {draft.galleryUrls.length < 3 && (
              <AdminFileDropzone
                label={`Add Gallery Image ${draft.galleryUrls.length + 1} (1080 × 1350 px)`}
                kind="image"
                slot="gallery"
                maxMb={15}
                aspectClass="aspect-[4/5]"
                helperText="Recommended: 1080 × 1350 px (4:5) or 1600 × 1200 px (4:3) · PNG/JPG/WebP"
                onUploaded={handleGalleryUpload}
              />
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2: DETAILS */}
      <section className="rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-[var(--shadow-soft)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-terracotta">Section 2</p>
            <h2 className="font-display text-2xl font-semibold text-ink">Details</h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Title <span className="text-terracotta">*</span></span>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => {
                const val = e.target.value;
                setDraft((prev) => ({
                  ...prev,
                  title: val,
                  slug: slugTouched ? prev.slug : slugify(val),
                }));
              }}
              placeholder="Yearly Planner 2027"
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Slug</span>
            <input
              type="text"
              value={draft.slug}
              onChange={(e) => {
                setSlugTouched(true);
                update('slug', slugify(e.target.value));
              }}
              placeholder="yearly-planner-2027"
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink font-mono"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Category</span>
            <select
              value={draft.category}
              onChange={(e) => update('category', e.target.value as CategorySlug)}
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Age group</span>
            <select
              value={draft.ageGroup}
              onChange={(e) => update('ageGroup', e.target.value as AgeGroup)}
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            >
              {AGE_OPTIONS.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 md:col-span-2">
            <span className="font-semibold text-ink">Short description</span>
            <input
              type="text"
              maxLength={260}
              value={draft.shortDescription}
              onChange={(e) => update('shortDescription', e.target.value)}
              placeholder="One crisp line shown under the product title"
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            />
          </label>

          <label className="space-y-1.5 md:col-span-2">
            <span className="font-semibold text-ink">Long description</span>
            <textarea
              rows={5}
              value={draft.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Describe how buyers will use this printable, what makes it calm and practical, and printing tips."
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            />
          </label>

          <label className="space-y-1.5 md:col-span-2">
            <span className="font-semibold text-ink">What&apos;s included (one item per line)</span>
            <textarea
              rows={4}
              value={draft.whatsIncludedText}
              onChange={(e) => update('whatsIncludedText', e.target.value)}
              placeholder="12 monthly spreads&#10;Weekly & daily planning sheets&#10;Printing guide"
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Pages</span>
            <input
              type="number"
              min={1}
              value={draft.pages}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) => update('pages', Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink tabular-nums"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Format</span>
            <input
              type="text"
              value={draft.format}
              onChange={(e) => update('format', e.target.value)}
              placeholder="PDF (A4 + US Letter)"
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Language</span>
            <input
              type="text"
              value={draft.language}
              onChange={(e) => update('language', e.target.value)}
              placeholder="English"
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Tags (comma separated)</span>
            <input
              type="text"
              value={draft.tagsText}
              onChange={(e) => update('tagsText', e.target.value)}
              placeholder="Planner, 2027, Printable, A4"
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            />
          </label>
        </div>
      </section>

      {/* SECTION 3: PRICE */}
      <section className="rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-[var(--shadow-soft)]">
        <div className="border-b border-line pb-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-terracotta">Section 3</p>
          <h2 className="font-display text-2xl font-semibold text-ink">Price &amp; Status</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Price (₹) <span className="text-terracotta">*</span></span>
            <input
              type="number"
              min={0}
              step={1}
              value={draft.price}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) => update('price', Math.max(0, Math.round(Number(e.target.value) || 0)))}
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink tabular-nums"
            />
            <span className="text-[11px] text-muted block">Mouse-scroll disabled to prevent accidental changes.</span>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Optional Sale Price (₹)</span>
            <input
              type="number"
              min={0}
              step={1}
              value={draft.salePrice}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) => update('salePrice', e.target.value)}
              placeholder="Leave blank if no sale"
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink tabular-nums"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-ink">Status</span>
            <select
              value={draft.publishStatus}
              onChange={(e) => update('publishStatus', e.target.value as PublishStatus)}
              className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        </div>

        {publishBlockers.length > 0 && (
          <div className="rounded-xl bg-softyellow/60 border border-[#E5CFA0] px-4 py-3 text-xs text-ink">
            <strong>Ready-to-publish checklist:</strong> Add {publishBlockers.join(', ')} before publishing. You can save as draft anytime.
          </div>
        )}
      </section>

      {/* SECTION 4: SEO */}
      <section className="rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-[var(--shadow-soft)]">
        <div className="border-b border-line pb-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-terracotta">Section 4</p>
          <h2 className="font-display text-2xl font-semibold text-ink">SEO &amp; Search Preview</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-7 space-y-4">
            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-ink">Meta title</span>
                <span className="text-muted tabular-nums">{draft.metaTitle.length} / 65</span>
              </div>
              <input
                type="text"
                maxLength={160}
                value={draft.metaTitle}
                onChange={(e) => update('metaTitle', e.target.value)}
                placeholder={`${draft.title || 'Product Title'} | Vishu eStore`}
                className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-ink">Meta description</span>
                <span className="text-muted tabular-nums">{draft.metaDescription.length} / 160</span>
              </div>
              <textarea
                rows={3}
                maxLength={320}
                value={draft.metaDescription}
                onChange={(e) => update('metaDescription', e.target.value)}
                placeholder="Write a clear summary parents and planners will see in search results."
                className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-semibold text-ink">Cover image alt text</span>
              <input
                type="text"
                maxLength={180}
                value={draft.imageAlt}
                onChange={(e) => update('imageAlt', e.target.value)}
                placeholder={`${draft.title || 'Printable stationery'} cover preview`}
                className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
              />
            </label>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-2xl bg-cream border border-line p-4 space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Search Result Preview</div>
              <div className="text-[11px] text-olive truncate">vishuestore.com › product › {draft.slug || 'product-slug'}</div>
              <div className="text-base font-semibold text-[#1a0dab] leading-snug line-clamp-2">
                {draft.metaTitle || (draft.title ? `${draft.title} | Vishu eStore` : 'Product title appears here')}
              </div>
              <p className="text-xs text-muted line-clamp-3 leading-relaxed">
                {draft.metaDescription || draft.shortDescription || 'Write a short meta description so shoppers know what is inside your digital edition.'}
              </p>
            </div>

            {/* Live Internal SEO Checklist Score (not a Google score) */}
            {(() => {
              const checks: Array<{ ok: boolean; pts: number; fix: string }> = [
                { ok: draft.title.trim().length >= 10, pts: 15, fix: 'Add a clear product title (10+ characters)' },
                { ok: /^[a-z0-9-]+$/.test(draft.slug.trim()) && draft.slug.trim().length >= 3, pts: 10, fix: 'Use a clean lowercase URL slug' },
                { ok: draft.metaTitle.trim().length >= 30 && draft.metaTitle.trim().length <= 65, pts: 15, fix: 'Write a meta title (30–65 characters)' },
                { ok: draft.metaDescription.trim().length >= 100 && draft.metaDescription.trim().length <= 165, pts: 15, fix: 'Write a meta description (100–165 characters)' },
                { ok: (draft.imageUrl || '').trim().length > 0, pts: 15, fix: 'Upload a cover image' },
                { ok: (draft.imageAlt || '').trim().length >= 6, pts: 10, fix: 'Add descriptive cover image alt text' },
                { ok: (draft.galleryUrls || []).filter(Boolean).length >= 2, pts: 10, fix: 'Upload at least 2 inside-page preview images' },
                { ok: Number(draft.price) > 0, pts: 10, fix: 'Set a valid price' },
              ];
              const score = checks.reduce((sum, c) => sum + (c.ok ? c.pts : 0), 0);
              const missing = checks.filter((c) => !c.ok);
              return (
                <div className="rounded-2xl bg-cream border border-line p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Internal SEO Checklist Score (not a Google score)
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${score >= 85 ? 'bg-sage/60 text-olive' : 'bg-blush text-terracotta'}`}>
                      {score}/100
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-line/70 overflow-hidden">
                    <div className="h-full rounded-full bg-terracotta transition-all" style={{ width: `${score}%` }} />
                  </div>
                  {missing.length > 0 ? (
                    <ul className="space-y-1 text-[11px] text-muted pt-0.5">
                      {missing.slice(0, 4).map((m) => (
                        <li key={m.fix}>• {m.fix}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-olive font-medium">All internal SEO checklist items look complete!</p>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      </section>

      {/* Sticky Save / Preview / Publish bar */}
      <div className="sticky bottom-3 z-20 rounded-full bg-[#3D3028] text-[#FAF5F1] px-4 py-2.5 shadow-lg flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[#FAF5F1]/80 hidden sm:inline px-2">
          {product ? `Editing: ${product.title}` : 'Creating new product'}
        </span>
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => void handleSubmit('draft')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            {saving === 'draft' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Save className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>Save draft</span>
          </button>

          {previewSlug && product && (
            <button
              type="button"
              onClick={() => onPreviewProduct(previewSlug)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview</span>
            </button>
          )}

          <button
            type="button"
            disabled={saving !== null}
            onClick={() => void handleSubmit('publish')}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-terracotta hover:bg-[#B85E48] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving === 'publish' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Send className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>Publish</span>
          </button>
        </div>
      </div>

      {/* Unsaved changes leave confirmation modal */}
      {confirmLeaveOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B231E]/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-xl font-semibold text-ink">Leave without saving?</h3>
            <p className="text-xs text-muted">
              You have unsaved changes on this product. If you leave now, those changes will be lost.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmLeaveOpen(false)}
                className="px-4 py-2 rounded-full bg-cream border border-line text-xs font-medium text-ink cursor-pointer"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmLeaveOpen(false);
                  onBack();
                }}
                className="px-4 py-2 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer"
              >
                Discard changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
