'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Calculator, CalendarDays, Loader2, TrendingUp, Wallet } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { marketplaceIntelligenceService } from '@/services/marketplace-intelligence.service';
import type { DayCapacityDto } from '@/types/marketplace-intelligence';
import { PageHeader, ResponsiveTable, SectionCard, StateBlock, StatCard, extractApiError } from '@/components/multi-tenancy/MtUi';
import { OpsField, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';
import { Button } from '@/components/ui/Button';

/** قالب‌بندی عدد فارسی. */
const num = (value: number) => value.toLocaleString('fa-IR');

/** نمایش مبلغ به تومان. */
const money = (value?: number | null) =>
  value == null ? '—' : `${value.toLocaleString('fa-IR')} تومان`;

/** صفحهٔ قیمت‌گذاری و پیش‌بینی ظرفیت بازار. */
export default function MarketplacePricingPage() {
  const [priceForm, setPriceForm] = useState({ categoryId: '', city: '' });
  const [capacityForm, setCapacityForm] = useState({ providerProfileId: '', days: '14', fromDate: '' });

  // پیشنهاد قیمت بر اساس دسته و شهر (فراخوانی درخواستی).
  const priceMutation = useMutation({
    mutationFn: () =>
      marketplaceIntelligenceService.adminGetPriceSuggestion({
        categoryId: Number(priceForm.categoryId),
        city: priceForm.city.trim() || undefined,
      }),
    onError: (error) => toast.error(extractApiError(error)),
  });

  // پیش‌بینی ظرفیت ارائه‌دهنده (فراخوانی درخواستی).
  const capacityMutation = useMutation({
    mutationFn: () =>
      marketplaceIntelligenceService.adminGetCapacityForecast(
        capacityForm.providerProfileId.trim(),
        Number(capacityForm.days) || 14,
        capacityForm.fromDate || undefined,
      ),
    onError: (error) => toast.error(extractApiError(error)),
  });

  const suggestion = priceMutation.data;
  const forecast = capacityMutation.data;

  const submitPrice = () => {
    if (!priceForm.categoryId.trim()) {
      toast.error('شناسهٔ دسته‌بندی الزامی است.');
      return;
    }
    priceMutation.mutate();
  };

  const submitCapacity = () => {
    if (!capacityForm.providerProfileId.trim()) {
      toast.error('شناسهٔ ارائه‌دهنده الزامی است.');
      return;
    }
    capacityMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={Wallet}
        title="قیمت‌گذاری و پیش‌بینی ظرفیت"
        description="پیشنهاد قیمت مبتنی بر داده و پیش‌بینی ظرفیت ارائه‌دهندگان"
      />

      {/* بخش اول: پیشنهاد قیمت */}
      <SectionCard title="پیشنهاد قیمت" description="بر اساس سابقهٔ قیمت‌گذاری در دسته و شهر">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="شناسهٔ دسته‌بندی *">
            <input
              type="number"
              min={1}
              value={priceForm.categoryId}
              onChange={(event) => setPriceForm({ ...priceForm, categoryId: event.target.value })}
              placeholder="مثلاً 12"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="شهر (اختیاری)">
            <input
              value={priceForm.city}
              onChange={(event) => setPriceForm({ ...priceForm, city: event.target.value })}
              placeholder="مثلاً تهران"
              className={opsInputClass}
            />
          </OpsField>
          <div className="flex items-end">
            <Button variant="primary" size="sm" onClick={submitPrice} disabled={priceMutation.isPending}>
              {priceMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calculator className="h-4 w-4" />}
              محاسبهٔ پیشنهاد
            </Button>
          </div>
        </div>

        {priceMutation.isPending || priceMutation.error || suggestion ? (
          <div className="mt-4">
            <StateBlock
              loading={priceMutation.isPending}
              error={priceMutation.error ? extractApiError(priceMutation.error) : null}
              empty={!priceMutation.isPending && !suggestion}
              emptyText="نتیجه‌ای برای نمایش وجود ندارد."
            >
              {suggestion ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-700">
                      {suggestion.categoryTitle}
                      {suggestion.city ? ` — ${suggestion.city}` : ''}
                    </span>
                    <span className="text-xs text-slate-400">حجم نمونه: {num(suggestion.sampleSize)}</span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <StatCard label="قیمت پیشنهادی" value={money(suggestion.suggestedAmount)} icon={Wallet} tone="success" />
                    <StatCard label="حداقل پیشنهادی" value={money(suggestion.suggestedMin)} icon={TrendingUp} tone="info" />
                    <StatCard label="حداکثر پیشنهادی" value={money(suggestion.suggestedMax)} icon={TrendingUp} tone="info" />
                  </div>

                  <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 p-4 text-sm sm:grid-cols-4">
                    <Info label="میانگین" value={money(suggestion.averageAmount)} />
                    <Info label="میانه" value={money(suggestion.medianAmount)} />
                    <Info label="حداقل" value={money(suggestion.minAmount)} />
                    <Info label="حداکثر" value={money(suggestion.maxAmount)} />
                  </dl>

                  {suggestion.note ? (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-6 text-slate-600">
                      {suggestion.note}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </StateBlock>
          </div>
        ) : null}
      </SectionCard>

      {/* بخش دوم: پیش‌بینی ظرفیت */}
      <SectionCard title="پیش‌بینی ظرفیت" description="ظرفیت آزاد، رزروشده و میزان بهره‌برداری ارائه‌دهنده">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <OpsField label="شناسهٔ ارائه‌دهنده *">
            <input
              value={capacityForm.providerProfileId}
              onChange={(event) => setCapacityForm({ ...capacityForm, providerProfileId: event.target.value })}
              placeholder="شناسهٔ پروفایل ارائه‌دهنده"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="تعداد روز">
            <input
              type="number"
              min={1}
              value={capacityForm.days}
              onChange={(event) => setCapacityForm({ ...capacityForm, days: event.target.value })}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="از تاریخ">
            <input
              type="date"
              value={capacityForm.fromDate}
              onChange={(event) => setCapacityForm({ ...capacityForm, fromDate: event.target.value })}
              className={opsInputClass}
            />
          </OpsField>
          <div className="flex items-end">
            <Button variant="primary" size="sm" onClick={submitCapacity} disabled={capacityMutation.isPending}>
              {capacityMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />}
              پیش‌بینی ظرفیت
            </Button>
          </div>
        </div>

        {capacityMutation.isPending || capacityMutation.error || forecast ? (
          <div className="mt-4">
            <StateBlock
              loading={capacityMutation.isPending}
              error={capacityMutation.error ? extractApiError(capacityMutation.error) : null}
              empty={!capacityMutation.isPending && !forecast}
              emptyText="نتیجه‌ای برای نمایش وجود ندارد."
            >
              {forecast ? (
                <div className="space-y-4">
                  <p className="text-sm font-medium text-slate-700">{forecast.providerDisplayName}</p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard label="ظرفیت آزاد" value={num(forecast.totalAvailableSlots)} tone="info" />
                    <StatCard label="ظرفیت رزروشده" value={num(forecast.totalBookedSlots)} />
                    <StatCard label="ظرفیت باقی‌مانده" value={num(forecast.totalRemaining)} tone="success" />
                    <StatCard label="میزان بهره‌برداری" value={`${forecast.utilizationPercent.toFixed(1)}٪`} tone="warning" />
                  </div>

                  <ResponsiveTable<DayCapacityDto>
                    rows={forecast.days}
                    rowKey={(row) => row.date}
                    emptyText="ظرفیتی برای بازهٔ انتخابی ثبت نشده است."
                    columns={[
                      { key: 'date', header: 'تاریخ', primary: true, cell: (row) => <span className="font-medium text-slate-800">{formatDateTime(row.date)}</span> },
                      { key: 'available', header: 'ظرفیت آزاد', cell: (row) => <span className="text-slate-600">{num(row.availableSlots)}</span> },
                      { key: 'booked', header: 'رزروشده', cell: (row) => <span className="text-slate-600">{num(row.bookedSlots)}</span> },
                      { key: 'remaining', header: 'باقی‌مانده', cell: (row) => <span className="text-slate-600">{num(row.remaining)}</span> },
                      { key: 'utilization', header: 'بهره‌برداری', cell: (row) => <span className="text-slate-600">{row.utilizationPercent.toFixed(1)}٪</span> },
                    ]}
                  />
                </div>
              ) : null}
            </StateBlock>
          </div>
        ) : null}
      </SectionCard>
    </div>
  );
}

/** نمایش یک جفت برچسب/مقدار. */
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-medium text-slate-700">{value}</dd>
    </div>
  );
}
