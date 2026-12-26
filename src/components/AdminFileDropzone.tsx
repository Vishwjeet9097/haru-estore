import { ChangeEvent, DragEvent, useRef, useState } from 'react';
import { CheckCircle2, Eye, FileText, Loader2, Lock, Replace, Trash2, Upload } from 'lucide-react';
import { previewAdminPrivatePdf, UploadedAsset, uploadAdminFile } from '../utils/api';
import { resolveMediaUrl } from '../utils/apiBase';
import { showAppToast } from '../utils/toast';

interface AdminFileDropzoneProps {
  label: string;
  helperText?: string;
  kind: 'pdf' | 'image';
  slot: string;
  required?: boolean;
  maxMb?: number;
  currentUrl?: string;
  currentFilename?: string;
  currentSizeLabel?: string;
  onUploaded: (asset: UploadedAsset) => void;
  onRemove?: () => void;
  aspectClass?: string;
}

export function AdminFileDropzone({
  label,
  helperText,
  kind,
  slot,
  required,
  maxMb,
  currentUrl,
  currentFilename,
  currentSizeLabel,
  onUploaded,
  onRemove,
  aspectClass = 'aspect-[4/5]',
}: AdminFileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [justUploaded, setJustUploaded] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);

  const effectiveMaxMb = maxMb ?? (kind === 'pdf' ? 50 : 15);
  const acceptAttr = kind === 'pdf' ? 'application/pdf,.pdf' : 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setJustUploaded(false);

    // Client-side pre-validation for instant feedback (server also validates magic bytes!)
    if (kind === 'pdf') {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        const msg = 'Please choose a PDF file (.pdf).';
        setError(msg);
        showAppToast(msg, { tone: 'warning', title: 'Invalid file' });
        return;
      }
    } else {
      const okType = ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
      if (!okType) {
        const msg = 'Only PNG, JPG, and WebP images are supported.';
        setError(msg);
        showAppToast(msg, { tone: 'warning', title: 'Invalid image' });
        return;
      }
    }

    if (file.size > effectiveMaxMb * 1024 * 1024) {
      const msg = `File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Max allowed is ${effectiveMaxMb} MB.`;
      setError(msg);
      showAppToast(msg, { tone: 'warning', title: 'File too large' });
      return;
    }

    setUploading(true);
    setProgress(5);
    try {
      const asset = await uploadAdminFile(file, kind, slot, (pct) => setProgress(pct));
      setJustUploaded(true);
      onUploaded(asset);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed. Please try again.';
      setError(msg);
      showAppToast(msg, { tone: 'error', title: 'Upload failed' });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleFile(file);
  };

  const hasValue = Boolean(currentUrl || currentFilename);

  const handleOpenPdfPreview = async () => {
    if (!currentFilename) return;
    setPreviewBusy(true);
    setError('');
    try {
      const blobUrl = await previewAdminPrivatePdf(currentFilename);
      // Use temporary download/preview anchor without blocking iframe
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = currentFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not open PDF preview.';
      setError(msg);
      showAppToast(msg, { tone: 'error', title: 'Preview failed' });
    } finally {
      setPreviewBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink inline-flex items-center gap-1.5">
          <span>{label}</span>
          {required && <span className="text-terracotta">*</span>}
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted">
          {kind === 'pdf' ? (
            <>
              <Lock className="w-3 h-3 text-olive" aria-hidden="true" />
              <span>Private · max {effectiveMaxMb} MB</span>
            </>
          ) : (
            <span>Public · max {effectiveMaxMb} MB</span>
          )}
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-2xl border-2 border-dashed transition-colors p-3.5 ${
          dragging
            ? 'border-terracotta bg-blush/50'
            : error
              ? 'border-terracotta/60 bg-[#FDF2F0]'
              : hasValue
                ? 'border-olive/40 bg-cream/60'
                : 'border-line bg-cream/50 hover:border-terracotta/50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={acceptAttr}
          onChange={onInputChange}
          className="sr-only"
          aria-label={`Upload ${label}`}
        />

        {hasValue ? (
          <div className="space-y-3">
            {kind === 'image' && currentUrl ? (
              <div className={`w-full ${aspectClass} max-h-48 rounded-xl overflow-hidden bg-card border border-line flex items-center justify-center`}>
                <img src={resolveMediaUrl(currentUrl)} alt={label} className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl bg-card border border-line p-3">
                <div className="w-10 h-10 rounded-xl bg-sage/40 text-olive flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-ink truncate">{currentFilename || 'Uploaded PDF'}</div>
                  <div className="text-[11px] text-muted">
                    {currentSizeLabel || 'Stored in private server storage'}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-line text-[11px] font-medium text-ink hover:border-terracotta cursor-pointer"
              >
                <Replace className="w-3 h-3" aria-hidden="true" />
                <span>Replace</span>
              </button>
              {kind === 'pdf' && currentFilename && (
                <button
                  type="button"
                  disabled={previewBusy}
                  onClick={() => void handleOpenPdfPreview()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-line text-[11px] font-medium text-olive hover:border-olive cursor-pointer"
                >
                  {previewBusy ? <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> : <Eye className="w-3 h-3" aria-hidden="true" />}
                  <span>Preview PDF</span>
                </button>
              )}
              {onRemove && (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setError('');
                    setJustUploaded(false);
                    onRemove();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-line text-[11px] font-medium text-terracotta hover:bg-blush/50 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              )}
              {justUploaded && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-olive ml-auto">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Saved on server</span>
                </span>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="w-full py-5 px-3 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer disabled:opacity-60"
          >
            <div className="w-10 h-10 rounded-full bg-blush/70 text-terracotta flex items-center justify-center">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Upload className="w-4 h-4" aria-hidden="true" />}
            </div>
            <span className="text-xs font-medium text-ink">
              {uploading ? `Uploading… ${progress}%` : 'Drag & drop or click to upload'}
            </span>
            <span className="text-[11px] text-muted">
              {helperText || (kind === 'pdf' ? 'PDF document · stored privately on server' : 'PNG, JPG, or WebP')}
            </span>
          </button>
        )}

        {uploading && (
          <div className="mt-2.5 space-y-1">
            <div className="h-2 w-full rounded-full bg-line/60 overflow-hidden" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div
                className="h-full bg-terracotta transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="text-[10px] text-muted text-right tabular-nums">{progress}% uploaded</div>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-[11px] text-terracotta font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
