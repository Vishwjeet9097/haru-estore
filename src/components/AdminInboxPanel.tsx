import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Mail,
  Paperclip,
  PenSquare,
  RefreshCw,
  Reply,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import {
  adminFetchInbox,
  adminFetchInboxMessage,
  adminSendSupportEmail,
  InboxMessageDetail,
  InboxMessageSummary,
} from '../utils/api';
import { showAppToast } from '../utils/toast';
import { AdminTableSkeleton, ButtonSpinner, SectionErrorState, SkeletonText } from './Skeletons';

const MAX_FILES = 3;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Fallback extractor for Contact Us emails formatted as "Email: customer@domain.com".
 */
function resolveReplyRecipient(msg: InboxMessageDetail): { email: string; name: string; isCustomerRedirect: boolean } {
  if (msg.replyToEmail && msg.replyToEmail.toLowerCase() !== msg.fromEmail.toLowerCase()) {
    return {
      email: msg.replyToEmail,
      name: msg.replyToName || msg.replyToEmail,
      isCustomerRedirect: true,
    };
  }
  const match = msg.body?.match(/^Email:\s*([^\s\r\n]+@[^\s\r\n]+)/im);
  if (match && match[1]) {
    const nameMatch = msg.body?.match(/^Name:\s*(.+)$/im);
    return {
      email: match[1].trim(),
      name: nameMatch ? nameMatch[1].trim() : match[1].trim(),
      isCustomerRedirect: match[1].trim().toLowerCase() !== msg.fromEmail.toLowerCase(),
    };
  }
  return { email: msg.fromEmail, name: msg.fromName, isCustomerRedirect: false };
}

export function AdminInboxPanel() {
  const [messages, setMessages] = useState<InboxMessageSummary[]>([]);
  const [mailbox, setMailbox] = useState('support@vishuestore.com');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [detail, setDetail] = useState<InboxMessageDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Reply state (auto-filled with customer email + subject + optional CC & attachments)
  const [replyTo, setReplyTo] = useState('');
  const [replyCc, setReplyCc] = useState('');
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [replyIsRedirect, setReplyIsRedirect] = useState(false);
  const [sending, setSending] = useState(false);

  // Compose state
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeCc, setComposeCc] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeFiles, setComposeFiles] = useState<File[]>([]);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetchInbox(25);
      if (res.mailbox) setMailbox(res.mailbox);
      setMessages(res.messages || []);
      if (res.error) setError(res.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sync Hostinger mailbox.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const openMessage = async (msg: InboxMessageSummary) => {
    setSelectedUid(msg.uid);
    setDetail(null);
    setReplyBody('');
    setReplyCc('');
    setReplyFiles([]);
    setDetailLoading(true);
    try {
      const res = await adminFetchInboxMessage(msg.uid);
      const m = res.message;
      setDetail(m);
      const target = resolveReplyRecipient(m);
      setReplyTo(target.email);
      setReplyIsRedirect(target.isCustomerRedirect);
      setReplySubject(
        m.subject.toLowerCase().startsWith('re:') ? m.subject : `Re: ${m.subject}`
      );
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not load message.', { tone: 'error' });
    } finally {
      setDetailLoading(false);
    }
  };

  const handlePickFiles = (
    e: ChangeEvent<HTMLInputElement>,
    current: File[],
    setter: (next: File[]) => void
  ) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (picked.length === 0) return;

    const valid: File[] = [];
    for (const f of picked) {
      if (f.size > MAX_FILE_BYTES) {
        showAppToast(`"${f.name}" exceeds 10 MB limit.`, { tone: 'warning' });
        continue;
      }
      valid.push(f);
    }
    const merged = [...current, ...valid].slice(0, MAX_FILES);
    if (current.length + valid.length > MAX_FILES) {
      showAppToast(`Maximum ${MAX_FILES} attachments per email.`, { tone: 'warning' });
    }
    setter(merged);
  };

  const handleReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail || !replyTo.trim() || !replySubject.trim() || !replyBody.trim()) return;
    setSending(true);
    try {
      await adminSendSupportEmail({
        to: replyTo.trim(),
        cc: replyCc.trim() || undefined,
        subject: replySubject.trim(),
        body: replyBody.trim(),
        inReplyTo: detail.messageId,
        attachments: replyFiles,
      });
      setReplyBody('');
      setReplyCc('');
      setReplyFiles([]);
      showAppToast(`Reply sent from ${mailbox} to ${replyTo.trim()}!`, {
        title: 'Reply sent',
      });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not send reply.', { tone: 'error' });
    } finally {
      setSending(false);
    }
  };

  const handleComposeSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) return;
    setSending(true);
    try {
      await adminSendSupportEmail({
        to: composeTo.trim(),
        cc: composeCc.trim() || undefined,
        subject: composeSubject.trim(),
        body: composeBody.trim(),
        attachments: composeFiles,
      });
      setComposeOpen(false);
      setComposeTo('');
      setComposeCc('');
      setComposeSubject('');
      setComposeBody('');
      setComposeFiles([]);
      showAppToast(`Email sent from ${mailbox}!`, { title: 'Email sent' });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not send email.', { tone: 'error' });
    } finally {
      setSending(false);
    }
  };

  const renderFileChips = (files: File[], setter: (next: File[]) => void) => {
    if (files.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1.5">
        {files.map((f, idx) => (
          <span
            key={`${f.name}-${idx}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-soft-1/70 border border-border-token text-[11px] text-text"
          >
            <Paperclip className="w-3 h-3 text-primary" />
            <span className="max-w-[160px] truncate">{f.name}</span>
            <span className="text-muted">({formatBytes(f.size)})</span>
            <button
              type="button"
              onClick={() => setter(files.filter((_, i) => i !== idx))}
              aria-label={`Remove ${f.name}`}
              className="text-muted hover:text-primary cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
    );
  };

  return (
    <section className="rounded-[24px] bg-surface border border-border-token p-5 space-y-4 shadow-[var(--shadow-soft)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-soft-1 flex items-center justify-center text-primary">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-lg font-semibold text-text">Support Inbox</h3>
            <p className="text-[11px] text-muted">{mailbox} · Live Hostinger IMAP &amp; SMTP</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadInbox()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync Inbox
          </button>
          <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark cursor-pointer"
          >
            <PenSquare className="w-3.5 h-3.5" />
            Compose
          </button>
        </div>
      </div>

      {loading && messages.length === 0 ? (
        <AdminTableSkeleton rows={4} columns={3} label="Syncing Hostinger inbox" />
      ) : error && messages.length === 0 ? (
        <SectionErrorState message={error} onRetry={() => void loadInbox()} />
      ) : messages.length === 0 ? (
        <div className="rounded-2xl bg-background border border-dashed border-border-token p-8 text-center text-xs text-muted">
          No emails in {mailbox} yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Message list */}
          <div className="lg:col-span-5 space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {messages.map((msg) => {
              const displayEmail =
                msg.replyToEmail && msg.replyToEmail.toLowerCase() !== msg.fromEmail.toLowerCase()
                  ? msg.replyToEmail
                  : msg.fromEmail;
              const displayName =
                msg.replyToEmail && msg.replyToEmail.toLowerCase() !== msg.fromEmail.toLowerCase()
                  ? msg.replyToName || msg.replyToEmail
                  : msg.fromName;

              return (
                <button
                  key={msg.uid}
                  type="button"
                  onClick={() => void openMessage(msg)}
                  className={`w-full text-left rounded-2xl p-3 border transition-all cursor-pointer space-y-1 ${
                    selectedUid === msg.uid
                      ? 'bg-soft-1/70 border-primary'
                      : 'bg-background border-border-token hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-text truncate">
                      {!msg.seen && <span className="inline-block w-2 h-2 rounded-full bg-primary mr-1.5" />}
                      {displayName}
                    </span>
                    <span className="text-[10px] text-muted shrink-0 tabular-nums">
                      {msg.date ? msg.date.slice(0, 16) : ''}
                    </span>
                  </div>
                  <div className="text-xs text-text/90 truncate">{msg.subject}</div>
                  <div className="text-[10px] text-muted truncate">{displayEmail}</div>
                </button>
              );
            })}
          </div>

          {/* Reading & Enhanced Reply pane */}
          <div className="lg:col-span-7 rounded-2xl bg-background border border-border-token p-4 sm:p-5 space-y-4">
            {!selectedUid ? (
              <div className="py-12 text-center text-xs text-muted">
                Select an email to read and reply from <strong>{mailbox}</strong>.
              </div>
            ) : detailLoading ? (
              <div className="py-4">
                <SkeletonText lines={5} />
              </div>
            ) : detail ? (
              <>
                <div className="border-b border-border-token pb-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-base font-semibold text-text">{detail.subject}</h4>
                    {replyIsRedirect && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-soft-2 text-text text-[10px] font-semibold">
                        <UserCheck className="w-3 h-3 text-olive" />
                        Replying to customer
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted">
                    From: <strong className="text-text">{detail.fromName}</strong> &lt;{detail.fromEmail}&gt;
                  </div>
                  <div className="text-[10px] text-muted">{detail.date}</div>
                </div>

                <div className="text-xs text-text whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto bg-surface rounded-xl border border-border-token p-3.5">
                  {detail.body || '(Empty message body)'}
                </div>

                {/* Enhanced Reply Form: Sent From support@, editable To, CC, Subject, Attachments */}
                <form onSubmit={(e) => void handleReply(e)} className="rounded-2xl bg-surface border border-border-token p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-muted border-b border-border-token/70 pb-2">
                    <span>
                      Sending from: <strong className="text-primary">{mailbox}</strong>
                    </span>
                    <span className="text-[10px]">Max 3 files · 10 MB each</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">To</span>
                      <input
                        type="email"
                        required
                        value={replyTo}
                        onChange={(e) => setReplyTo(e.target.value)}
                        className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">CC (optional)</span>
                      <input
                        type="email"
                        value={replyCc}
                        onChange={(e) => setReplyCc(e.target.value)}
                        placeholder="Optional CC email"
                        className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">Subject</span>
                    <input
                      type="text"
                      required
                      value={replySubject}
                      onChange={(e) => setReplySubject(e.target.value)}
                      className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
                    />
                  </label>

                  <textarea
                    rows={4}
                    required
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder={`Write a warm reply to ${replyTo || 'the customer'}…`}
                    className="w-full rounded-xl bg-background border border-border-token px-3 py-2.5 text-xs text-text focus:outline-none focus:border-primary"
                  />

                  {renderFileChips(replyFiles, setReplyFiles)}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-background border border-border-token text-[11px] font-medium text-text hover:border-primary cursor-pointer">
                      <Paperclip className="w-3.5 h-3.5 text-primary" />
                      <span>Attach file</span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.zip,.txt,.csv,.doc,.docx"
                        onChange={(e) => handlePickFiles(e, replyFiles, setReplyFiles)}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={sending}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
                    >
                      {sending ? <ButtonSpinner /> : <Reply className="w-3.5 h-3.5" />}
                      {sending ? 'Sending…' : 'Send Reply'}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="py-8 text-center text-xs text-muted">Could not load this message.</div>
            )}
          </div>
        </div>
      )}

      {/* Compose modal with CC, Subject & Attachments */}
      {composeOpen && (
        <div className="fixed inset-0 z-[120] bg-ink/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleComposeSend(e)}
            className="w-full max-w-lg rounded-[24px] bg-surface border border-border-token p-5 sm:p-6 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-display text-lg font-semibold text-text">New Email</h4>
                <p className="text-[11px] text-muted">From: <strong className="text-primary">{mailbox}</strong></p>
              </div>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="p-1.5 rounded-full text-muted hover:bg-background cursor-pointer"
                aria-label="Close compose"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="email"
                required
                value={composeTo}
                onChange={(e) => setComposeTo(e.target.value)}
                placeholder="Recipient email *"
                className="w-full rounded-xl bg-background border border-border-token px-3.5 py-2 text-xs text-text"
              />
              <input
                type="email"
                value={composeCc}
                onChange={(e) => setComposeCc(e.target.value)}
                placeholder="CC (optional)"
                className="w-full rounded-xl bg-background border border-border-token px-3.5 py-2 text-xs text-text"
              />
            </div>
            <input
              type="text"
              required
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder="Subject *"
              className="w-full rounded-xl bg-background border border-border-token px-3.5 py-2 text-xs text-text"
            />
            <textarea
              rows={5}
              required
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              placeholder="Write your message…"
              className="w-full rounded-xl bg-background border border-border-token px-3.5 py-2 text-xs text-text"
            />
            {renderFileChips(composeFiles, setComposeFiles)}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-background border border-border-token text-[11px] font-medium text-text hover:border-primary cursor-pointer">
                <Paperclip className="w-3.5 h-3.5 text-primary" />
                <span>Attach file</span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.zip,.txt,.csv,.doc,.docx"
                  onChange={(e) => handlePickFiles(e, composeFiles, setComposeFiles)}
                  className="hidden"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="px-4 py-2 rounded-full bg-background border border-border-token text-xs text-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
                >
                  {sending ? <ButtonSpinner /> : <Send className="w-3.5 h-3.5" />}
                  {sending ? 'Sending…' : 'Send Email'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
