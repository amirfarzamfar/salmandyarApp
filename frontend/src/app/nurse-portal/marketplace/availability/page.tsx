'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { CalendarClock, CalendarOff, Clock, Loader2, Plus, RefreshCcw, Trash2 } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import { marketplaceProviderService } from '@/services/marketplace-provider.service';
import {
  MarketplaceBookingStatusLabels,
  MarketplaceWeekDay,
  MarketplaceWeekDayLabels,
  type CreateProviderAvailabilityDto,
  type CreateProviderTimeOffDto,
  type ProviderAvailabilityDto,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

/** تبدیل «HH:mm» (خروجی input type=time) به فرمت پذیرفتهٔ TimeSpan بک‌اند. */
function toTimeSpan(value: string): string {
  return value.length === 5 ? `${value}:00` : value;
}

export default function NurseAvailabilityPage() {
  const queryClient = useQueryClient();
  const [slotForm, setSlotForm] = useState<CreateProviderAvailabilityDto>({
    weekDay: MarketplaceWeekDay.Saturday,
    startTime: '09:00',
    endTime: '17:00',
    capacity: 1,
    isActive: true,
  });
  const [timeOffForm, setTimeOffForm] = useState<CreateProviderTimeOffDto>({ startAt: '', endAt: '', reason: '' });

  const availabilityQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'availability'],
    queryFn: () => marketplaceOperationsService.getMyAvailability(),
  });
  const timeOffsQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'timeoffs'],
    queryFn: () => marketplaceOperationsService.getTimeOffs(),
  });
  const calendarQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'calendar'],
    queryFn: () => marketplaceOperationsService.getCalendar(),
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'ops', 'availability'] }),
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'ops', 'timeoffs'] }),
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'ops', 'calendar'] }),
    ]);
  };

  const addSlotMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.addAvailability({
        ...slotForm,
        startTime: toTimeSpan(slotForm.startTime),
        endTime: toTimeSpan(slotForm.endTime),
      }),
    onSuccess: async () => {
      toast.success('بازهٔ کاری افزوده شد.');
      await invalidateAll();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const updateSlotMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CreateProviderAvailabilityDto }) =>
      marketplaceOperationsService.updateAvailability(id, payload),
    onSuccess: async () => {
      toast.success('بازهٔ کاری به‌روزرسانی شد.');
      await invalidateAll();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteSlotMutation = useMutation({
    mutationFn: (id: string) => marketplaceOperationsService.deleteAvailability(id),
    onSuccess: async () => {
      toast.success('بازهٔ کاری حذف شد.');
      await invalidateAll();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const addTimeOffMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.addTimeOff({
        startAt: timeOffForm.startAt,
        endAt: timeOffForm.endAt,
        reason: timeOffForm.reason?.trim() ? timeOffForm.reason : null,
      }),
    onSuccess: async () => {
      toast.success('مرخصی ثبت شد.');
      setTimeOffForm({ startAt: '', endAt: '', reason: '' });
      await invalidateAll();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteTimeOffMutation = useMutation({
    mutationFn: (id: string) => marketplaceOperationsService.deleteTimeOff(id),
    onSuccess: async () => {
      toast.success('مرخصی حذف شد.');
      await invalidateAll();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const weeklySlots = availabilityQuery.data ?? [];
  const timeOffs = timeOffsQuery.data ?? [];
  const calendar = calendarQuery.data;

  return (
    <div className="space-y-5">
      <PageHeader
        icon={CalendarClock}
        title="تقویم و ظرفیت"
        description="الگوی هفتگی، مرخصی‌ها، رزروهای پیش‌رو و بررسی دسترسی زمانی خود را مدیریت کنید."
        actions={
          <Button variant="outline" size="sm" onClick={() => invalidateAll()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard title="افزودن بازهٔ کاری هفتگی">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <OpsField label="روز هفته">
            <select
              value={slotForm.weekDay}
              onChange={(e) => setSlotForm({ ...slotForm, weekDay: Number(e.target.value) as MarketplaceWeekDay })}
              className={opsInputClass}
            >
              {Object.entries(MarketplaceWeekDayLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="ساعت شروع">
            <input
              type="time"
              value={slotForm.startTime}
              onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="ساعت پایان">
            <input
              type="time"
              value={slotForm.endTime}
              onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="ظرفیت">
            <input
              type="number"
              min={1}
              value={slotForm.capacity}
              onChange={(e) => setSlotForm({ ...slotForm, capacity: Number(e.target.value) || 1 })}
              className={opsInputClass}
            />
          </OpsField>
          <div className="flex items-end gap-3">
            <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={slotForm.isActive}
                onChange={(e) => setSlotForm({ ...slotForm, isActive: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-teal-600"
              />
              فعال
            </label>
            <Button size="sm" onClick={() => addSlotMutation.mutate()} disabled={addSlotMutation.isPending}>
              {addSlotMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              افزودن
            </Button>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="بازه‌های کاری هفتگی">
        <StateBlock
          loading={availabilityQuery.isLoading}
          error={availabilityQuery.error ? extractApiError(availabilityQuery.error) : null}
          onRetry={() => availabilityQuery.refetch()}
          empty={weeklySlots.length === 0}
          emptyText="هنوز بازهٔ کاری ثبت نشده است."
        >
          <div className="space-y-2">
            {weeklySlots.map((slot) => (
              <SlotRow
                key={slot.id}
                slot={slot}
                onToggle={() =>
                  updateSlotMutation.mutate({
                    id: slot.id,
                    payload: {
                      weekDay: slot.weekDay,
                      startTime: slot.startTime,
                      endTime: slot.endTime,
                      capacity: slot.capacity,
                      isActive: !slot.isActive,
                    },
                  })
                }
                onDelete={() => deleteSlotMutation.mutate(slot.id)}
                busy={updateSlotMutation.isPending || deleteSlotMutation.isPending}
              />
            ))}
          </div>
        </StateBlock>
      </SectionCard>

      <SectionCard
        title="مرخصی‌ها"
        description="بازه‌هایی که در آن‌ها در دسترس نیستید"
        actions={<CalendarOff className="h-4 w-4 text-slate-400" />}
      >
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <OpsField label="از تاریخ‌وزمان">
            <input
              type="datetime-local"
              value={timeOffForm.startAt}
              onChange={(e) => setTimeOffForm({ ...timeOffForm, startAt: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="تا تاریخ‌وزمان">
            <input
              type="datetime-local"
              value={timeOffForm.endAt}
              onChange={(e) => setTimeOffForm({ ...timeOffForm, endAt: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="دلیل">
            <div className="flex gap-2">
              <input
                value={timeOffForm.reason ?? ''}
                onChange={(e) => setTimeOffForm({ ...timeOffForm, reason: e.target.value })}
                className={opsInputClass}
              />
              <Button
                size="sm"
                onClick={() => addTimeOffMutation.mutate()}
                disabled={addTimeOffMutation.isPending || !timeOffForm.startAt || !timeOffForm.endAt}
              >
                افزودن
              </Button>
            </div>
          </OpsField>
        </div>

        <StateBlock
          loading={timeOffsQuery.isLoading}
          error={timeOffsQuery.error ? extractApiError(timeOffsQuery.error) : null}
          onRetry={() => timeOffsQuery.refetch()}
          empty={timeOffs.length === 0}
          emptyText="مرخصی‌ای ثبت نشده است."
        >
          <div className="space-y-2">
            {timeOffs.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
              >
                <div className="text-xs text-slate-600">
                  <span>{formatDateTime(item.startAt)}</span>
                  <span className="mx-1 text-slate-400">تا</span>
                  <span>{formatDateTime(item.endAt)}</span>
                  {item.reason ? <span className="mr-2 text-slate-400">— {item.reason}</span> : null}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => deleteTimeOffMutation.mutate(item.id)}
                  disabled={deleteTimeOffMutation.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                  حذف
                </Button>
              </div>
            ))}
          </div>
        </StateBlock>
      </SectionCard>

      <SectionCard title="رزروهای پیش‌رو" actions={<Clock className="h-4 w-4 text-slate-400" />}>
        <StateBlock
          loading={calendarQuery.isLoading}
          error={calendarQuery.error ? extractApiError(calendarQuery.error) : null}
          onRetry={() => calendarQuery.refetch()}
          empty={(calendar?.upcomingBookings.length ?? 0) === 0}
          emptyText="رزرو فعالی در پیش نیست."
        >
          <div className="space-y-2">
            {calendar?.upcomingBookings.map((booking) => (
              <div
                key={booking.bookingId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2"
              >
                <div className="text-xs text-slate-600">
                  <p className="text-sm font-medium text-slate-700">{booking.title}</p>
                  <p className="mt-0.5 text-slate-400">
                    کد {booking.code} · {formatDateTime(booking.scheduledStartAt)}
                  </p>
                </div>
                <Badge tone="info">{MarketplaceBookingStatusLabels[booking.status]}</Badge>
              </div>
            ))}
          </div>
        </StateBlock>
      </SectionCard>

      <SlotCheckCard />
    </div>
  );
}

function SlotRow({
  slot,
  onToggle,
  onDelete,
  busy,
}: {
  slot: ProviderAvailabilityDto;
  onToggle: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <span className="font-medium text-slate-700">{MarketplaceWeekDayLabels[slot.weekDay]}</span>
        <span dir="ltr">
          {slot.startTime} - {slot.endTime}
        </span>
        <span className="text-slate-400">ظرفیت {slot.capacity}</span>
        {slot.isActive ? <Badge tone="success">فعال</Badge> : <Badge tone="muted">غیرفعال</Badge>}
      </div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" onClick={onToggle} disabled={busy}>
          {slot.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        </Button>
        <Button variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50" onClick={onDelete} disabled={busy}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function SlotCheckCard() {
  const [startAt, setStartAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);

  const providerQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'my-provider-for-slot'],
    queryFn: async () => {
      try {
        return await marketplaceProviderService.getMyProvider();
      } catch {
        return null;
      }
    },
  });

  const checkMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.checkSlot(providerQuery.data!.id, {
        startAt,
        durationMinutes,
      }),
  });

  const providerId = providerQuery.data?.id;
  const result = checkMutation.data;

  return (
    <SectionCard title="بررسی در دسترس بودن بازه">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <OpsField label="زمان شروع">
          <input
            type="datetime-local"
            value={startAt}
            onChange={(e) => setStartAt(e.target.value)}
            className={opsInputClass}
          />
        </OpsField>
        <OpsField label="مدت (دقیقه)">
          <input
            type="number"
            min={1}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
            className={opsInputClass}
          />
        </OpsField>
        <div className="flex items-end">
          <Button
            size="sm"
            onClick={() => checkMutation.mutate()}
            disabled={checkMutation.isPending || !startAt || !providerId}
          >
            {checkMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            بررسی
          </Button>
        </div>
      </div>
      {!providerId && !providerQuery.isLoading && (
        <p className="mt-3 text-xs text-amber-600">برای بررسی بازه ابتدا پروفایل بازار ارائه‌دهنده را تکمیل کنید.</p>
      )}
      {result && (
        <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/60 p-3">
          {result.isAvailable ? (
            <Badge tone="success">این بازه در دسترس است.</Badge>
          ) : (
            <div className="space-y-2">
              <Badge tone="danger">{result.reason || 'این بازه در دسترس نیست.'}</Badge>
              {result.suggestedSlots.length > 0 && (
                <div className="text-xs text-slate-600">
                  پیشنهاد بازه‌های جایگزین:
                  <ul className="mt-1 list-inside list-disc">
                    {result.suggestedSlots.map((s, index) => (
                      <li key={index}>
                        {formatDateTime(s.startAt)} تا {formatDateTime(s.endAt)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}
