'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { LifeBuoy, Loader2, Plus, RefreshCcw, Send, Trash2 } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceSupportCategory,
  MarketplaceSupportCategoryLabels,
  MarketplaceSupportPriority,
  MarketplaceSupportPriorityLabels,
  MarketplaceSupportStatus,
  MarketplaceSupportStatusLabels,
  toMarketplaceOperationsOptions,
  type CreateSupportTicketDto,
  type SupportTicketDto,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Stars, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const EMPTY: CreateSupportTicketDto = {
  bookingId: '',
  serviceRequestId: '',
  category: MarketplaceSupportCategory.RequestSubmission,
  priority: MarketplaceSupportPriority.Normal,
  subject: '',
  firstMessage: '',
};

function supportTone(status: MarketplaceSupportStatus) {
  if (status === MarketplaceSupportStatus.Resolved) return 'success' as const;
  if (status === MarketplaceSupportStatus.Closed) return 'muted' as const;
  if (status === MarketplaceSupportStatus.WaitingForCustomer) return 'warning' as const;
  if (status === MarketplaceSupportStatus.InProgress || status === MarketplaceSupportStatus.WaitingForSupport) return 'info' as const;
  return 'default' as const;
}

function orNull(value: string | null | undefined) {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

export default function PortalSupportPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CreateSupportTicketDto>(EMPTY);

  const ticketsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'ops', 'support'],
    queryFn: () => marketplaceOperationsService.getMyTickets(),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['portal', 'marketplace', 'ops', 'support'] });

  const createMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.createTicket({
        ...form,
        bookingId: orNull(form.bookingId),
        serviceRequestId: orNull(form.serviceRequestId),
        firstMessage: orNull(form.firstMessage),
      }),
    onSuccess: async () => {
      toast.success('تیکت پشتیبانی ثبت شد.');
      setForm(EMPTY);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const tickets = ticketsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        icon={LifeBuoy}
        title="پشتیبانی"
        description="تیکت پشتیبانی ثبت کنید، پیام‌ها را پیگیری کنید و در پایان از کیفیت رسیدگی امتیاز دهید."
        actions={
          <Button variant="outline" size="sm" onClick={() => ticketsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard title="ثبت تیکت جدید">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <OpsField label="موضوع">
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: Number(e.target.value) as MarketplaceSupportCategory })}
              className={opsInputClass}
            >
              {toMarketplaceOperationsOptions<MarketplaceSupportCategory>(MarketplaceSupportCategoryLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="اولویت">
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: Number(e.target.value) as MarketplaceSupportPriority })}
              className={opsInputClass}
            >
              {toMarketplaceOperationsOptions<MarketplaceSupportPriority>(MarketplaceSupportPriorityLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="عنوان *" className="sm:col-span-2">
            <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={opsInputClass} />
          </OpsField>
          <OpsField label="شناسهٔ رزرو (اختیاری)">
            <input
              dir="ltr"
              value={form.bookingId ?? ''}
              onChange={(e) => setForm({ ...form, bookingId: e.target.value })}
              placeholder="Guid"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="شناسهٔ درخواست خدمت (اختیاری)">
            <input
              dir="ltr"
              value={form.serviceRequestId ?? ''}
              onChange={(e) => setForm({ ...form, serviceRequestId: e.target.value })}
              placeholder="Guid"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="پیام اول (اختیاری)" className="sm:col-span-2">
            <textarea
              rows={3}
              value={form.firstMessage ?? ''}
              onChange={(e) => setForm({ ...form, firstMessage: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
        </div>
        <div className="mt-4 flex justify-end">
          <Button size="sm" onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.subject.trim()}>
            {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <Plus className="h-4 w-4" />
            ثبت تیکت
          </Button>
        </div>
      </SectionCard>

      <StateBlock
        loading={ticketsQuery.isLoading}
        error={ticketsQuery.error ? extractApiError(ticketsQuery.error) : null}
        onRetry={() => ticketsQuery.refetch()}
        empty={tickets.length === 0}
        emptyText="هنوز تیکت پشتیبانی ثبت نکرده‌اید."
      >
        <div className="space-y-3">
          {tickets.map((ticket) => (
            <TicketCard key={ticket.id} ticket={ticket} onChanged={invalidate} />
          ))}
        </div>
      </StateBlock>
    </div>
  );
}

function TicketCard({ ticket, onChanged }: { ticket: SupportTicketDto; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [rating, setRating] = useState(ticket.satisfactionRating ?? 5);

  const addMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.addTicketMessage(ticket.id, { body: message, attachmentPaths: [] }),
    onSuccess: async () => {
      toast.success('پیام ارسال شد.');
      setMessage('');
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const rateMutation = useMutation({
    mutationFn: () => marketplaceOperationsService.rateTicket(ticket.id, rating),
    onSuccess: async () => {
      toast.success('امتیاز شما ثبت شد.');
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => marketplaceOperationsService.deleteTicket(ticket.id),
    onSuccess: async () => {
      toast.success('تیکت حذف شد.');
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const canRate =
    (ticket.status === MarketplaceSupportStatus.Resolved || ticket.status === MarketplaceSupportStatus.Closed) &&
    ticket.satisfactionRating == null;

  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{ticket.subject}</p>
          <p className="mt-1 text-xs text-slate-400">
            کد {ticket.code} · {MarketplaceSupportCategoryLabels[ticket.category]} ·{' '}
            {MarketplaceSupportPriorityLabels[ticket.priority]} · {formatDateTime(ticket.createdAt)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone={supportTone(ticket.status)}>{MarketplaceSupportStatusLabels[ticket.status]}</Badge>
          <span className="text-[11px] text-slate-400">{ticket.messageCount} پیام</span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setOpen((value) => !value)}>
          {open ? 'بستن گفتگو' : 'مشاهدهٔ گفتگو'}
        </Button>
        {ticket.status !== MarketplaceSupportStatus.Closed && (
          <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending}>
            {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <Trash2 className="h-4 w-4" />
            حذف
          </Button>
        )}
      </div>

      {ticket.resolutionNote && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          نتیجهٔ رسیدگی: {ticket.resolutionNote}
        </p>
      )}

      {canRate && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-100 bg-amber-50/50 p-3">
          <span className="text-xs text-slate-600">رضایت خود از رسیدگی را ثبت کنید:</span>
          <div className="flex items-center gap-3">
            <Stars value={rating} onChange={setRating} />
            <Button size="sm" variant="outline" onClick={() => rateMutation.mutate()} disabled={rateMutation.isPending}>
              ثبت امتیاز
            </Button>
          </div>
        </div>
      )}

      {open && (
        <div className="mt-4 space-y-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
          <div className="space-y-2">
            {ticket.messages.length === 0 ? (
              <p className="text-xs text-slate-400">پیامی ثبت نشده است.</p>
            ) : (
              ticket.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl px-3 py-2 text-xs ${
                    msg.isStaff ? 'bg-white text-slate-700' : 'bg-teal-50 text-teal-800'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>{msg.authorName || (msg.isStaff ? 'پشتیبانی' : 'من')}</span>
                    <span>{formatDateTime(msg.createdAt)}</span>
                  </div>
                  <p className="whitespace-pre-wrap">{msg.body}</p>
                </div>
              ))
            )}
          </div>
          {ticket.status !== MarketplaceSupportStatus.Closed && (
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <OpsField label="پیام جدید">
                  <textarea
                    rows={2}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className={opsInputClass}
                  />
                </OpsField>
              </div>
              <Button
                size="sm"
                onClick={() => addMutation.mutate()}
                disabled={addMutation.isPending || !message.trim()}
              >
                {addMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                <Send className="h-4 w-4" />
                ارسال
              </Button>
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}
