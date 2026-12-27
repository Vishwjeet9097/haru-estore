import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Mail,
  PenSquare,
  RefreshCw,
  Reply,
  Send,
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

export function AdminInboxPanel() {
  const [messages, setMessages] = useState<InboxMessageSummary[]>([]);
  const [mailbox, setMailbox] = useState('support@vishuestore.com');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [detail, setDetail] = useState<InboxMessageDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [replyBody, setReplyBody] = useState('');
  const [sending, setSending] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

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
    setDetailLoading(true);
    try {
      const res = await adminFetchInboxMessage(msg.uid);
      setDetail(res.message);
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not load message.', { tone: 'error' });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail || !replyBody.trim()) return;
    setSending(true);
    try {
      const subject = detail.subject.toLowerCase().startsWith('re:')
        ? detail.subject
        : `Re: ${detail.subject}`;
      await adminSendSupportEmail({
        to: detail.fromEmail,
        subject,
        body: replyBody.trim(),
        inReplyTo: detail.messageId,
      });
      setReplyBody('');
      showAppToast(`Reply sent to ${detail.fromEmail}!`, { title: 'Sent from support@' });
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
        subject: composeSubject.trim(),
        body: composeBody.trim(),
      });
      setComposeOpen(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      showAppToast(`Email sent from ${mailbox}!`, { title: 'Email sent' });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not send email.', { tone: 'error' });
    } finally {
      setSending(false);
    }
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
          <div className="lg:col-span-5 space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {messages.map((msg) => (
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
                    {msg.fromName}
                  </span>
                  <span className="text-[10px] text-muted shrink-0 tabular-nums">
                    {msg.date ? msg.date.slice(0, 16) : ''}
                  </span>
                </div>
                <div className="text-xs text-text/90 truncate">{msg.subject}</div>
                <div className="text-[10px] text-muted truncate">{msg.fromEmail}</div>
              </button>
            ))}
          </div>

          {/* Reading & Reply pane */}
          <div className="lg:col-span-7 rounded-2xl bg-background border border-border-token p-4 space-y-4">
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
                  <h4 className="font-display text-base font-semibold text-text">{detail.subject}</h4>
                  <div className="text-[11px] text-muted">
                    From: <strong className="text-text">{detail.fromName}</strong> &lt;{detail.fromEmail}&gt;
                  </div>
                  <div className="text-[10px] text-muted">{detail.date}</div>
                </div>

                <div className="text-xs text-text whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto bg-surface rounded-xl border border-border-token p-3">
                  {detail.body || '(Empty message body)'}
                </div>

                <form onSubmit={(e) => void handleReply(e)} className="space-y-2.5">
                  <textarea
                    rows={3}
                    required
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder={`Write a reply to ${detail.fromEmail}…`}
                    className="w-full rounded-xl bg-surface border border-border-token px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
                  />
                  <div className="flex justify-end">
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

      {/* Compose modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-[120] bg-ink/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleComposeSend(e)}
            className="w-full max-w-lg rounded-[24px] bg-surface border border-border-token p-5 sm:p-6 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-lg font-semibold text-text">New Email ({mailbox})</h4>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="p-1.5 rounded-full text-muted hover:bg-background cursor-pointer"
                aria-label="Close compose"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="email"
              required
              value={composeTo}
              onChange={(e) => setComposeTo(e.target.value)}
              placeholder="Recipient email"
              className="w-full rounded-xl bg-background border border-border-token px-3.5 py-2 text-xs text-text"
            />
            <input
              type="text"
              required
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder="Subject"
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
            <div className="flex justify-end gap-2 pt-1">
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
          </form>
        </div>
      )}
    </section>
  );
}
