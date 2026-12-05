'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { LifeBuoy, Loader2, RefreshCcw, Save, Send } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceSupportCategoryLabels,
  MarketplaceSupportPriority,
  MarketplaceSupportPriorityLabels,
  MarketplaceSupportStatus,
  MarketplaceSupportStatusLabels,
  toMarketplaceOperationsOptions,
  type SupportTicketDto,
  type SupportTicketQueryParams,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

function supportTone(status: MarketplaceSupportStatus) {
  if (status === MarketplaceSupportStatus.Resolved) return 'success' as const;
  if (status === MarketplaceSupportStatus.Closed) return 'muted' as const;
  if (status === MarketplaceSupportStatus.WaitingForCustomer) return 'warning' as const;
  if (status === MarketplaceSupportStatus.InProgress || status === MarketplaceSupportStatus.WaitingForSupport) return 'info' as const;
  return 'default' as const;
}

export default function AdminMarketplaceSupportPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<SupportTicketQueryParams>({ pageNumber: 1, pageSize: 20 });

  const ticketsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'ops', 'support', filters],
    queryFn: () => marketplaceOperationsService.adminGetTickets(filters),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'ops', 'support'] });

  const data = ticketsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        icon={LifeBuoy}
        title="بازار خدمات — پشتیبانی"
        description="تیکت‌های پشتیبانی بازار را مدیریت، پاسخ‌دهی و تعیین وضعیت کنید"
        actions={
          <Button variant="outline" size="sm" onClick={() => ticketsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard className="mb-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="جست‌وجو">
            <input
              value={filters.search ?? ''}
              onChange={(e) => setFilters({ ...filters, search: e.target.value || undefined, pageNumber: 1 })}
              placeholder="موضوع یا کد تیکت"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="وضعیت">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as MarketplaceSupportStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceOperationsOptions<MarketplaceSupportStatus>(MarketplaceSupportStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="اولویت">
            <select
              value={filters.priority ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  priority: e.target.value ? (Number(e.target.value) as MarketplaceSupportPriority) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceOperationsOptions<MarketplaceSupportPriority>(MarketplaceSupportPriorityLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={ticketsQuery.isLoading}
        error={ticketsQuery.error ? extractApiError(ticketsQuery.error) : null}
        onRetry={() => ticketsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="تیکتی یافت نشد."
      >
        <div className="space-y-3">
          {rows.map((ticket) => (
            <AdminTicketCard key={ticket.id} ticket={ticket} onChanged={invalidate} />
          ))}
        </div>
        <Pager
          page={data?.pageNumber ?? 1}
          totalPages={data?.totalPages ?? 1}
          totalCount={data?.totalCount}
          onPage={(page) => setFilters({ ...filters, pageNumber: page })}
        />
      </StateBlock>
    </div>
  );
}

function AdminTicketCard({ ticket, onChanged }: { ticket: SupportTicketDto; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<MarketplaceSupportStatus>(ticket.status);
  const [priority, setPriority] = useState<MarketplaceSupportPriority>(ticket.priority);
  const [note, setNote] = useState(ticket.resolutionNote ?? '');

  const addMutation = useMutation({
    mutationFn: () => marketplaceOperationsService.adminAddTicketMessage(ticket.id, { body: message, attachmentPaths: [] }),
    onSuccess: async () => {
      toast.success('پیام ارسال شد.');
      setMessage('');
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.adminUpdateTicket(ticket.id, {
        status,
        priority,
        resolutionNote: note.trim() ? note : null,
      }),
    onSuccess: async () => {
      toast.success('تیکت به‌روزرسانی شد.');
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{ticket.subject}</p>
          <p className="mt-1 text-xs text-slate-400">
            کد {ticket.code} · {MarketplaceSupportCategoryLabels[ticket.category]} ·{' '}
            {ticket.createdByName || 'کاربر'} · {formatDateTime(ticket.createdAt)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone={supportTone(ticket.status)}>{MarketplaceSupportStatusLabels[ticket.status]}</Badge>
          <span className="text-[11px] text-slate-400">
            {MarketplaceSupportPriorityLabels[ticket.priority]} · {ticket.messageCount} پیام
          </span>
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>
          {open ? 'بستن' : 'مدیریت و گفتگو'}
        </Button>
      </div>

      {open && (
        <div className="mt-3 space-y-4">
          <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
            {ticket.messages.length === 0 ? (
              <p className="text-xs text-slate-400">پیامی ثبت نشده است.</p>
            ) : (
              ticket.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl px-3 py-2 text-xs ${msg.isStaff ? 'bg-teal-50 text-teal-800' : 'bg-white text-slate-700'}`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>{msg.authorName || (msg.isStaff ? 'پشتیبانی' : 'کاربر')}</span>
                    <span>{formatDateTime(msg.createdAt)}</span>
                  </div>
                  <p className="whitespace-pre-wrap">{msg.body}</p>
                </div>
              ))
            )}
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <OpsField label="پاسخ جدید">
                <textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} className={opsInputClass} />
              </OpsField>
            </div>
            <Button size="sm" onClick={() => addMutation.mutate()} disabled={addMutation.isPending || !message.trim()}>
              {addMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              <Send className="h-4 w-4" />
              ارسال
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-2">
            <OpsField label="وضعیت">
              <select
                value={status}
                onChange={(e) => setStatus(Number(e.target.value) as MarketplaceSupportStatus)}
                className={opsInputClass}
              >
                {toMarketplaceOperationsOptions<MarketplaceSupportStatus>(MarketplaceSupportStatusLabels).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </OpsField>
            <OpsField label="اولویت">
              <select
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value) as MarketplaceSupportPriority)}
                className={opsInputClass}
              >
                {toMarketplaceOperationsOptions<MarketplaceSupportPriority>(MarketplaceSupportPriorityLabels).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </OpsField>
            <OpsField label="یادداشت رسیدگی" className="sm:col-span-2">
              <input value={note} onChange={(e) => setNote(e.target.value)} className={opsInputClass} />
            </OpsField>
            <div className="flex justify-end sm:col-span-2">
              <Button size="sm" onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
                {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                <Save className="h-4 w-4" />
                ذخیره تغییرات
              </Button>
            </div>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
