'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, MessageSquareMore, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useUser } from '@/components/auth/UserContext';
import { adMarketplaceService } from '@/services/ad-marketplace.service';
import {
  AdMarketplaceRealtimeProvider,
  useAdMarketplaceRealtime,
} from '@/components/ads/marketplace/AdMarketplaceRealtime';
import { AdMarketplaceChatPanel } from '@/components/ads/marketplace/AdMarketplaceChatPanel';
import { formatFaDateTime, formatFaNumber, toFaDigits } from '@/lib/ads';
import { cn } from '@/lib/utils';
import {
  AdConversationStatus,
  AdConversationStatusLabels,
  AdServiceRequestStatus,
  AdServiceRequestStatusLabels,
  type AdMarketplaceConversationDto,
  type AdMarketplaceRequestListItemDto,
} from '@/types/ad-marketplace';

type TabKey = 'conversations' | 'requests';

const REQUEST_TABS: { key: TabKey; label: string }[] = [
  { key: 'conversations', label: 'گفت‌وگوهای من' },
  { key: 'requests', label: 'درخواست‌های من' },
];

function requestStatusBadgeClass(status: AdServiceRequestStatus): string {
  switch (status) {
    case AdServiceRequestStatus.Submitted:
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case AdServiceRequestStatus.Viewed:
    case AdServiceRequestStatus.Negotiating:
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case AdServiceRequestStatus.Accepted:
    case AdServiceRequestStatus.Completed:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case AdServiceRequestStatus.Rejected:
    case AdServiceRequestStatus.Cancelled:
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

function conversationStatusBadgeClass(status: AdConversationStatus): string {
  switch (status) {
    case AdConversationStatus.Active:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case AdConversationStatus.Blocked:
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case AdConversationStatus.Closed:
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

function AdMarketplaceWorkspaceInner() {
  const { user } = useUser();
  const currentUserId = user?.id ?? '';
  const realtime = useAdMarketplaceRealtime();

  const [tab, setTab] = useState<TabKey>('conversations');
  const [conversations, setConversations] = useState<AdMarketplaceConversationDto[]>([]);
  const [requests, setRequests] = useState<AdMarketplaceRequestListItemDto[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [totalUnread, setTotalUnread] = useState(0);

  const loadConversations = useCallback(async () => {
    try {
      const result = await adMarketplaceService.getConversations();
      setConversations(result);
      return result;
    } catch {
      toast.error('دریافت گفت‌وگوها انجام نشد');
      return [];
    }
  }, []);

  const loadRequests = useCallback(async () => {
    try {
      const result = await adMarketplaceService.getMyRequests({ pageSize: 50, sortBy: 'createdAt', sortDescending: true });
      setRequests(result.items ?? []);
    } catch {
      toast.error('دریافت درخواست‌ها انجام نشد');
    }
  }, []);

  const loadUnread = useCallback(async () => {
    try {
      const summary = await adMarketplaceService.getUnreadSummary();
      setTotalUnread(summary.totalUnread);
    } catch {
      // بی‌صدا
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadConversations(), loadRequests(), loadUnread()]);
  }, [loadConversations, loadRequests, loadUnread]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      await refreshAll();
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshAll]);

  // هر پیام زندهٔ تازه، شمارنده‌ها و فهرست را تازه می‌کند.
  useEffect(() => {
    const unsubscribe = realtime.subscribeMessage(() => {
      void loadConversations();
      void loadUnread();
    });
    return unsubscribe;
  }, [realtime, loadConversations, loadUnread]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const openConversation = (conversationId: string) => {
    setActiveConversationId(conversationId);
    setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)));
  };

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">درخواست‌ها و گفت‌وگوی آگهی</h1>
          <p className="mt-1 text-sm text-slate-500">
            پیگیری درخواست‌های ثبت‌شده روی آگهی‌ها و گفت‌وگوی داخلی با پاسخ‌دهنده.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {totalUnread > 0 && (
            <span className="rounded-full bg-rose-500 px-3 py-1 text-xs font-bold text-white">
              {formatFaNumber(totalUnread)} پیام خوانده‌نشده
            </span>
          )}
          <Button variant="outline" size="sm" onClick={refreshAll}>
            <RefreshCw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        </div>
      </div>

      <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1">
        {REQUEST_TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              'flex-1 rounded-lg px-3 py-2 text-sm font-bold transition',
              tab === item.key ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-50',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : tab === 'conversations' ? (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <div className="space-y-2">
            {conversations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
                هنوز گفت‌وگویی ندارید. از صفحهٔ یک آگهی درخواست ثبت کنید.
              </div>
            ) : (
              conversations.map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => openConversation(conversation.id)}
                  className={cn(
                    'w-full rounded-2xl border bg-white p-3 text-right transition hover:border-teal-300',
                    activeConversationId === conversation.id ? 'border-teal-400 ring-1 ring-teal-200' : 'border-slate-200',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="line-clamp-1 text-sm font-bold text-slate-800">{conversation.adTitle}</span>
                    {conversation.unreadCount > 0 && (
                      <span className="shrink-0 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        {formatFaNumber(conversation.unreadCount)}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span>کد درخواست: {toFaDigits(conversation.requestCode)}</span>
                    <span className={cn('rounded-full border px-2 py-0.5', conversationStatusBadgeClass(conversation.status))}>
                      {AdConversationStatusLabels[conversation.status]}
                    </span>
                  </div>
                  {conversation.lastMessageAt && (
                    <p className="mt-1 text-[11px] text-slate-400">آخرین پیام: {formatFaDateTime(conversation.lastMessageAt)}</p>
                  )}
                </button>
              ))
            )}
          </div>

          <div className="min-h-[520px]">
            {activeConversation ? (
              <AdMarketplaceChatPanel
                conversationId={activeConversation.id}
                currentUserId={currentUserId}
                disabled={activeConversation.status !== AdConversationStatus.Active}
                onRead={() => {
                  void loadUnread();
                  void loadConversations();
                }}
                className="h-[600px]"
              />
            ) : (
              <div className="flex h-[600px] items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white text-sm text-slate-400">
                یک گفت‌وگو را از فهرست انتخاب کنید.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
              هنوز درخواستی ثبت نکرده‌اید.
            </div>
          ) : (
            requests.map((request) => (
              <div key={request.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="line-clamp-1 font-bold text-slate-800">{request.adTitle}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      کد درخواست: {toFaDigits(request.code)} • {formatFaDateTime(request.createdAt)}
                    </p>
                  </div>
                  <span className={cn('rounded-full border px-3 py-1 text-xs font-bold', requestStatusBadgeClass(request.status))}>
                    {AdServiceRequestStatusLabels[request.status]}
                  </span>
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-slate-600">{request.messagePreview}</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">
                    {request.isUnassigned
                      ? 'در انتظار تخصیص مسئول پاسخ‌گویی'
                      : `پاسخ‌دهنده: ${request.assignedResponderName ?? '—'}`}
                  </span>
                  {request.conversationId ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setTab('conversations');
                        void loadConversations().then(() => openConversation(request.conversationId!));
                      }}
                    >
                      <MessageSquareMore className="h-4 w-4" />
                      مشاهده گفت‌وگو
                      {request.unreadCount > 0 && (
                        <span className="rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                          {formatFaNumber(request.unreadCount)}
                        </span>
                      )}
                    </Button>
                  ) : (
                    <span className="text-xs text-slate-400">گفت‌وگویی ایجاد نشده است</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** ورک‌اسپیس کاربر: فهرست گفت‌وگوها/درخواست‌ها به‌همراه چت واقعی بلادرنگ. */
export function AdMarketplaceWorkspace() {
  return (
    <AdMarketplaceRealtimeProvider>
      <AdMarketplaceWorkspaceInner />
    </AdMarketplaceRealtimeProvider>
  );
}
