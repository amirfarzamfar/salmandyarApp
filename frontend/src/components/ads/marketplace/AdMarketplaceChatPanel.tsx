'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, Loader2, Paperclip, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adMarketplaceService } from '@/services/ad-marketplace.service';
import { useAdMarketplaceRealtime } from '@/components/ads/marketplace/AdMarketplaceRealtime';
import { resolveApiUrl } from '@/lib/network';
import { formatFaDateTime } from '@/lib/ads';
import { cn } from '@/lib/utils';
import type { AdMarketplaceMessageDto } from '@/types/ad-marketplace';

interface AdMarketplaceChatPanelProps {
  conversationId: string;
  currentUserId: string;
  /** غیرفعال‌سازی ارسال پیام (مثلاً مکالمه بسته شده است). */
  disabled?: boolean;
  /** حالت فقط‌خواندنی (پنل نظارت سوپرادمین) — بدون ارسال/گزارش. */
  readOnly?: boolean;
  allowAttachments?: boolean;
  /** پس از علامت‌گذاری خوانده‌شده فراخوانی می‌شود (به‌روزرسانی شمارنده‌های خوانده‌نشده). */
  onRead?: () => void;
  className?: string;
}

function formatFileSize(bytes: number): string {
  if (!bytes) return '';
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} کیلوبایت`;
  return `${(kb / 1024).toFixed(1)} مگابایت`;
}

export function AdMarketplaceChatPanel({
  conversationId,
  currentUserId,
  disabled = false,
  readOnly = false,
  allowAttachments = true,
  onRead,
  className,
}: AdMarketplaceChatPanelProps) {
  const [messages, setMessages] = useState<AdMarketplaceMessageDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [sending, setSending] = useState(false);
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reporting, setReporting] = useState(false);

  const realtime = useAdMarketplaceRealtime();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // onRead در مصرف‌کننده‌ها به‌صورت inline ساخته می‌شود (هویت جدید در هر رندر)؛
  // نگه‌داشتن آن در ref مانع از تغییر هویت markRead و در نتیجه حلقهٔ بی‌پایان بارگذاری می‌شود.
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior, block: 'end' }));
  }, []);

  const markRead = useCallback(async () => {
    if (readOnly) return;
    try {
      await adMarketplaceService.markRead(conversationId);
      onReadRef.current?.();
    } catch {
      // علامت‌گذاری خوانده‌شده نباید تجربهٔ کاربر را مختل کند.
    }
  }, [conversationId, readOnly]);

  // بارگذاری اولیهٔ تاریخچهٔ پیام‌ها.
  useEffect(() => {
    let active = true;
    setLoading(true);
    setMessages([]);
    setFiles([]);
    setBody('');

    (async () => {
      try {
        const result = await adMarketplaceService.getMessages(conversationId, 50);
        if (!active) return;
        setMessages(result);
        setHasMore(result.length >= 50);
        scrollToBottom('auto');
        void markRead();
      } catch {
        if (active) toast.error('دریافت پیام‌ها انجام نشد');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [conversationId, markRead, scrollToBottom]);

  // عضویت در گروه مکالمه برای دریافت پیام‌های زنده.
  useEffect(() => {
    void realtime.joinConversation(conversationId);
    return () => {
      void realtime.leaveConversation(conversationId);
    };
  }, [conversationId, realtime]);

  // دریافت پیام زنده در همین مکالمه.
  useEffect(() => {
    const unsubscribe = realtime.subscribeMessage((payload) => {
      if (payload.conversationId !== conversationId) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === payload.message.id)) return prev;
        return [...prev, payload.message];
      });
      scrollToBottom('smooth');
      if (!readOnly && payload.message.senderUserId !== currentUserId) {
        void markRead();
      }
    });
    return unsubscribe;
  }, [conversationId, currentUserId, markRead, readOnly, realtime, scrollToBottom]);

  const loadMore = async () => {
    if (loadingMore || !hasMore || messages.length === 0) return;
    setLoadingMore(true);
    const previousHeight = scrollRef.current?.scrollHeight ?? 0;
    try {
      const older = await adMarketplaceService.getMessages(conversationId, 30, messages[0].id);
      setMessages((prev) => {
        const existing = new Set(prev.map((m) => m.id));
        const merged = older.filter((m) => !existing.has(m.id));
        return [...merged, ...prev];
      });
      setHasMore(older.length >= 30);
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight - previousHeight;
        }
      });
    } catch {
      toast.error('دریافت تاریخچهٔ بیشتر انجام نشد');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSend = async () => {
    if (sending) return; // جلوگیری از ارسال تکراری با کلیک/Enter سریع مکرر
    const trimmed = body.trim();
    if (!trimmed && files.length === 0) return;
    setSending(true);
    try {
      const created = await adMarketplaceService.sendMessage(conversationId, trimmed, files);
      setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      setBody('');
      setFiles([]);
      scrollToBottom('smooth');
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'ارسال پیام ناموفق بود');
    } finally {
      setSending(false);
    }
  };

  const handleReport = async () => {
    if (!reportReason.trim()) {
      toast.error('دلیل گزارش را وارد کنید');
      return;
    }
    setReporting(true);
    try {
      await adMarketplaceService.reportConversation(conversationId, {
        reason: reportReason.trim(),
        description: reportDescription.trim() || null,
      });
      toast.success('گزارش شما ثبت شد و توسط مدیریت بررسی می‌شود');
      setReportOpen(false);
      setReportReason('');
      setReportDescription('');
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'ثبت گزارش ناموفق بود');
    } finally {
      setReporting(false);
    }
  };

  const canSend = !disabled && !readOnly;

  const renderedMessages = useMemo(
    () =>
      messages.map((message) => {
        const isOwn = message.senderUserId === currentUserId;
        if (message.isSystem) {
          return (
            <div key={message.id} className="my-2 flex justify-center">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] text-slate-500">{message.body}</span>
            </div>
          );
        }
        return (
          <div key={message.id} className={cn('flex', isOwn ? 'justify-start' : 'justify-end')}>
            <div
              className={cn(
                'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
                isOwn ? 'bg-teal-600 text-white' : 'border border-slate-200 bg-white text-slate-800',
              )}
            >
              <div className={cn('mb-1 flex items-center gap-2 text-[11px]', isOwn ? 'text-teal-50' : 'text-slate-400')}>
                <span className="font-bold">{message.senderName}</span>
                <span>{message.senderRoleLabel}</span>
                <span>{formatFaDateTime(message.sentAt)}</span>
              </div>
              {message.body && <p className="whitespace-pre-wrap leading-6">{message.body}</p>}
              {message.attachments.length > 0 && (
                <div className="mt-2 space-y-1">
                  {message.attachments.map((file) => (
                    <a
                      key={file.id}
                      href={resolveApiUrl(file.fileUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        'flex items-center gap-2 rounded-lg px-2 py-1 text-xs underline',
                        isOwn ? 'bg-teal-700/40 text-white' : 'bg-slate-50 text-teal-700',
                      )}
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      <span className="truncate">{file.originalFileName}</span>
                      {file.fileSizeBytes > 0 && <span className="opacity-70">({formatFileSize(file.fileSizeBytes)})</span>}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      }),
    [messages, currentUserId],
  );

  return (
    <div className={cn('flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50', className)}>
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
        <span className="text-sm font-bold text-slate-700">تاریخچهٔ گفت‌وگو</span>
        <div className="flex items-center gap-2">
          {!readOnly && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              گزارش تخلف
            </button>
          )}
          <span className={cn('h-2 w-2 rounded-full', realtime.isConnected ? 'bg-emerald-500' : 'bg-slate-300')} />
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {hasMore && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-500 transition hover:border-teal-300 hover:text-teal-600 disabled:opacity-60"
            >
              {loadingMore ? 'در حال بارگذاری...' : 'نمایش پیام‌های قدیمی‌تر'}
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-400">هنوز پیامی رد و بدل نشده است. اولین پیام را بفرستید.</p>
        ) : (
          renderedMessages
        )}
        <div ref={bottomRef} />
      </div>

      {canSend ? (
        <div className="border-t border-slate-200 bg-white p-3">
          {files.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {files.map((file, index) => (
                <span key={`${file.name}-${index}`} className="flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-600">
                  <Paperclip className="h-3 w-3" />
                  <span className="max-w-[160px] truncate">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
                    className="text-slate-400 hover:text-rose-500"
                    aria-label="حذف فایل"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              rows={1}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder="پیام خود را بنویسید..."
              className="max-h-32 min-h-[42px] flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
            />
            {allowAttachments && (
              <label className="flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-teal-300 hover:text-teal-600">
                <Paperclip className="h-4 w-4" />
                <input
                  type="file"
                  multiple
                  hidden
                  onChange={(e) => {
                    const selected = Array.from(e.target.files ?? []);
                    if (selected.length) setFiles((prev) => [...prev, ...selected]);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
            <Button type="button" onClick={handleSend} disabled={sending} className="h-[42px] px-4">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      ) : (
        <div className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-400">
          {readOnly ? 'حالت نظارت: امکان ارسال پیام وجود ندارد.' : 'این گفت‌وگو بسته شده است.'}
        </div>
      )}

      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" dir="rtl">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold text-slate-800">گزارش تخلف در گفت‌وگو</h3>
              <button type="button" onClick={() => setReportOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="mb-3 flex flex-col gap-1.5">
              <span className="text-xs font-bold text-slate-600">دلیل گزارش</span>
              <input
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
                placeholder="مثلاً محتوای نامناسب، تلاش برای کلاهبرداری..."
              />
            </label>
            <label className="mb-4 flex flex-col gap-1.5">
              <span className="text-xs font-bold text-slate-600">توضیحات (اختیاری)</span>
              <textarea
                rows={3}
                value={reportDescription}
                onChange={(e) => setReportDescription(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" type="button" onClick={() => setReportOpen(false)}>
                انصراف
              </Button>
              <Button variant="danger" size="sm" type="button" onClick={handleReport} disabled={reporting}>
                {reporting ? 'در حال ثبت...' : 'ثبت گزارش'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
