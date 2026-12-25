'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Eye, Loader2, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adMarketplaceAdminService } from '@/services/ad-marketplace-admin.service';
import { resolveApiUrl } from '@/lib/network';
import { formatFaDateTime, formatFaNumber, toFaDigits } from '@/lib/ads';
import { cn } from '@/lib/utils';
import {
  AdConversationStatus,
  AdConversationStatusLabels,
  type AdMarketplaceConversationDto,
  type AdMarketplaceMessageDto,
} from '@/types/ad-marketplace';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = 15;

const CONVERSATION_STATUSES = Object.values(AdConversationStatus).filter((v) => typeof v === 'number') as AdConversationStatus[];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

function conversationStatusClass(status: AdConversationStatus): string {
  switch (status) {
    case AdConversationStatus.Active:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case AdConversationStatus.Blocked:
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export default function AdMarketplaceMonitorPage() {
  const [data, setData] = useState<PagedResponse<AdMarketplaceConversationDto> | null>(null);
  const [loading, setLoading] = useState(true);

  const [pageNumber, setPageNumber] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdConversationStatus | 'all'>('all');
  const [onlyReported, setOnlyReported] = useState(false);

  const [selected, setSelected] = useState<AdMarketplaceConversationDto | null>(null);
  const [messages, setMessages] = useState<AdMarketplaceMessageDto[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  useEffect(() => {
    const h = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(h);
  }, [search]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adMarketplaceAdminService.monitorConversations({
        pageNumber,
        pageSize: PAGE_SIZE,
        search: debouncedSearch || undefined,
        conversationStatus: statusFilter === 'all' ? undefined : statusFilter,
        onlyReported: onlyReported || undefined,
      });
      setData(res);
    } catch {
      toast.error('دریافت فهرست مکالمات انجام نشد');
    } finally {
      setLoading(false);
    }
  }, [pageNumber, debouncedSearch, statusFilter, onlyReported]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const openConversation = async (conversation: AdMarketplaceConversationDto) => {
    setSelected(conversation);
    setMessages([]);
    setMessagesLoading(true);
    try {
      const result = await adMarketplaceAdminService.monitorConversationMessages(conversation.id);
      setMessages(result);
    } catch {
      toast.error('دریافت پیام‌های مکالمه انجام نشد');
    } finally {
      setMessagesLoading(false);
    }
  };

  const totalPages = data?.totalPages ?? 0;

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-6 w-6 text-rose-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">نظارت سوپرادمین بر گفت‌وگوها</h1>
            <p className="mt-1 text-sm text-slate-500">
              مشاهدهٔ مکالمات آگهی با مجوز اختصاصی؛ هر بازدید در AuditLog ثبت می‌شود.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadList}>
          <RefreshCw className="h-4 w-4" />
          به‌روزرسانی
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جست‌وجو در کد درخواست یا عنوان آگهی..."
            className={`${INPUT_CLASS} pr-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as AdConversationStatus))}
          className={`${INPUT_CLASS} w-auto`}
        >
          <option value="all">همهٔ وضعیت‌ها</option>
          {CONVERSATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {AdConversationStatusLabels[s]}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600">
          <input type="checkbox" checked={onlyReported} onChange={(e) => setOnlyReported(e.target.checked)} />
          فقط گزارش‌شده‌ها
        </label>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_440px]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {loading ? (
            <div className="flex items-center justify-center py-24 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : !data || data.items.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">مکالمه‌ای یافت نشد.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-bold">کد درخواست</th>
                    <th className="px-3 py-2 font-bold">آگهی</th>
                    <th className="px-3 py-2 font-bold">وضعیت</th>
                    <th className="px-3 py-2 font-bold">شرکت‌کنندگان</th>
                    <th className="px-3 py-2 font-bold">آخرین پیام</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((conversation) => (
                    <tr
                      key={conversation.id}
                      onClick={() => void openConversation(conversation)}
                      className={cn(
                        'cursor-pointer border-t border-slate-100 transition hover:bg-rose-50/40',
                        selected?.id === conversation.id && 'bg-rose-50',
                      )}
                    >
                      <td className="px-3 py-2 font-bold text-slate-700">{toFaDigits(conversation.requestCode)}</td>
                      <td className="px-3 py-2">
                        <span className="line-clamp-1 max-w-[220px] text-slate-700">{conversation.adTitle}</span>
                      </td>
                      <td className="px-3 py-2">
                        <span className={cn('inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold', conversationStatusClass(conversation.status))}>
                          {AdConversationStatusLabels[conversation.status]}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-500">
                        {conversation.participants.map((p) => p.displayName).join(' ، ') || '—'}
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-400">
                        {conversation.lastMessageAt ? formatFaDateTime(conversation.lastMessageAt) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
              <span>
                صفحه {formatFaNumber(pageNumber)} از {formatFaNumber(totalPages)}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={pageNumber <= 1} onClick={() => setPageNumber((p) => p - 1)}>
                  قبلی
                </Button>
                <Button size="sm" variant="outline" disabled={pageNumber >= totalPages} onClick={() => setPageNumber((p) => p + 1)}>
                  بعدی
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="flex h-[640px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700">
            <Eye className="h-4 w-4 text-rose-500" />
            {selected ? `مشاهدهٔ مکالمهٔ ${toFaDigits(selected.requestCode)}` : 'تاریخچهٔ مکالمه'}
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {!selected ? (
              <p className="py-16 text-center text-sm text-slate-400">یک مکالمه را برای مشاهده انتخاب کنید.</p>
            ) : messagesLoading ? (
              <div className="flex items-center justify-center py-16 text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : messages.length === 0 ? (
              <p className="py-16 text-center text-sm text-slate-400">پیامی وجود ندارد.</p>
            ) : (
              messages.map((message) => (
                <div key={message.id} className={cn('flex', message.isSystem ? 'justify-center' : 'justify-start')}>
                  <div
                    className={cn(
                      'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
                      message.isSystem ? 'bg-slate-100 text-slate-500' : 'border border-slate-200 bg-white text-slate-800',
                    )}
                  >
                    {!message.isSystem && (
                      <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="font-bold">{message.senderName}</span>
                        <span>{message.senderRoleLabel}</span>
                        <span>{formatFaDateTime(message.sentAt)}</span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap leading-6">{message.body}</p>
                    {message.attachments.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {message.attachments.map((file) => (
                          <a
                            key={file.id}
                            href={resolveApiUrl(file.fileUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block truncate text-xs text-teal-700 underline"
                          >
                            {file.originalFileName}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
