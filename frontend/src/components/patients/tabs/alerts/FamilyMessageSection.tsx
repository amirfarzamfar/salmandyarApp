'use client';

import { useMemo, useState } from 'react';
import { CalendarClock, Check, Eye, Send, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { cn, formatJalaliDateTime } from '@/lib/utils';
import { Field, inputClass } from '@/components/admin/care-plans/care-plan-shared';
import {
  channelOptions,
  relationshipLabels,
  channelLabels,
} from '@/lib/patient-alerts';
import {
  ChannelChips,
  DeliveryStatusBadge,
  DemoNotice,
  Card,
  EmptyState,
  SectionTitle,
  useAlertQuery,
} from './ui';
import { mockRecipients, mockMessageTemplates, mockFamilyMessages } from './mock-data';
import type { AlertRecipient, AlertMessageTemplate, FamilyMessage } from '@/types/patient-alerts';
import { DeliveryStatus, Relationship, NotificationChannel } from '@/lib/patient-alerts';

const FAMILY_RELATIONSHIPS = new Set<number>([
  Relationship.Patient,
  Relationship.FamilyMember,
  Relationship.Caregiver,
  Relationship.Other,
]);

export default function FamilyMessageSection({ patientId }: { patientId: number }) {
  const recipientsFallback = useMemo(() => mockRecipients(), []);
  const messagesFallback = useMemo(() => mockMessageTemplates(), []);
  const familyMessagesFallback = useMemo(() => mockFamilyMessages(patientId), [patientId]);

  const recipientsQ = useAlertQuery<AlertRecipient[]>(
    ['patient-alerts', patientId, 'recipients'],
    () => patientAlertsService.getRecipients(patientId),
    recipientsFallback
  );
  const templatesQ = useAlertQuery<AlertMessageTemplate[]>(
    ['alert-message-templates'],
    () => patientAlertsService.getMessageTemplates(),
    messagesFallback
  );
  const historyQ = useAlertQuery<FamilyMessage[]>(
    ['patient-alerts', patientId, 'family-messages'],
    () => patientAlertsService.getFamilyMessages(patientId),
    familyMessagesFallback
  );

  const familyRecipients = recipientsQ.data.filter((r) => r.isActive && FAMILY_RELATIONSHIPS.has(r.relationship));
  const familyTemplates = templatesQ.data.filter((t) => t.category >= 3);

  const [selectedRecipients, setSelectedRecipients] = useState<number[] | null>(null);
  const [channel, setChannel] = useState<NotificationChannel>(NotificationChannel.Sms);
  const [templateId, setTemplateId] = useState<number | ''>('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [mode, setMode] = useState<'now' | 'schedule'>('now');
  const [scheduledAt, setScheduledAt] = useState('');
  const [sending, setSending] = useState(false);
  const [localMessages, setLocalMessages] = useState<FamilyMessage[] | null>(null);

  const messages = localMessages ?? historyQ.data;
  const selectedRecipientIds = selectedRecipients ?? familyRecipients.map((r) => r.id);

  const selectedTemplate = familyTemplates.find((t) => t.id === templateId);

  const applyTemplate = (id: number | '') => {
    setTemplateId(id);
    const template = familyTemplates.find((t) => t.id === id);
    if (template) {
      setBody(template.body);
      setSubject(template.subject ?? '');
      if (template.channel != null) setChannel(template.channel);
    }
  };

  const toggleRecipient = (id: number) =>
    setSelectedRecipients((prev) => {
      const base = prev ?? familyRecipients.map((r) => r.id);
      return base.includes(id) ? base.filter((r) => r !== id) : [...base, id];
    });

  const canSend = selectedRecipientIds.length > 0 && body.trim().length > 0 && (mode === 'now' || scheduledAt);

  const handleSend = () => {
    if (!canSend) {
      toast.error('گیرنده، متن پیام و زمان ارسال را کامل کنید');
      return;
    }
    const recipientDetails = selectedRecipientIds
      .map((id) => familyRecipients.find((r) => r.id === id))
      .filter((r): r is AlertRecipient => Boolean(r));

    const isNow = mode === 'now';
    const optimistic: FamilyMessage = {
      id: -(messages.length + 1),
      careRecipientId: patientId,
      senderUserId: 'me',
      senderName: 'کاربر جاری',
      channel,
      subject: subject.trim() || null,
      body: body.trim(),
      status: isNow ? DeliveryStatus.Queued : DeliveryStatus.Pending,
      scheduledAtUtc: isNow ? null : new Date(scheduledAt).toISOString(),
      sentAtUtc: null,
      errorMessage: null,
      createdAtUtc: new Date().toISOString(),
      recipients: recipientDetails.map((r, index) => ({
        id: index + 1,
        userId: r.userId ?? null,
        displayName: r.displayName,
        phoneNumber: r.phoneNumber ?? null,
        email: r.email ?? null,
        status: isNow ? DeliveryStatus.Queued : DeliveryStatus.Pending,
        sentAtUtc: null,
        providerMessageId: null,
        errorMessage: null,
      })),
    };

    setSending(true);
    setLocalMessages((prev) => [optimistic, ...(prev ?? historyQ.data)]);

    patientAlertsService
      .createFamilyMessage(patientId, {
        channel,
        subject: subject.trim() || null,
        body: body.trim(),
        recipientIds: selectedRecipientIds,
        scheduledAtUtc: isNow ? null : new Date(scheduledAt).toISOString(),
      })
      .then(() => toast.success(isNow ? 'پیام ارسال شد' : 'ارسال پیام زمان‌بندی شد'))
      .catch(() => toast.error('ارسال در سرور انجام نشد — پیام به‌صورت محلی ثبت شد'))
      .finally(() => {
        setSending(false);
        setBody('');
        setSubject('');
        setTemplateId('');
      });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <div className="space-y-4 lg:col-span-3">
        <DemoNotice show={recipientsQ.isFallback || templatesQ.isFallback} />

        <Card>
          <SectionTitle title="ارسال پیام به خانواده" icon={<Send className="h-4 w-4 text-teal-600" />} />

          {/* گیرندگان */}
          <Field label="گیرندگان مجاز">
            {familyRecipients.length === 0 ? (
              <p className="text-[11px] text-slate-400">گیرنده‌ی خانوادگی فعالی یافت نشد.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {familyRecipients.map((recipient) => (
                  <label key={recipient.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white p-2.5">
                    <span>
                      <span className="block text-xs font-bold text-slate-800">{recipient.displayName}</span>
                      <span className="block text-[11px] text-slate-500">{relationshipLabels[recipient.relationship]}</span>
                    </span>
                    <input type="checkbox" checked={selectedRecipientIds.includes(recipient.id)} onChange={() => toggleRecipient(recipient.id)} />
                  </label>
                ))}
              </div>
            )}
          </Field>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="کانال ارسال">
              <select className={inputClass} value={channel} onChange={(e) => setChannel(Number(e.target.value) as NotificationChannel)}>
                {channelOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>
            <Field label="الگوی آماده">
              <select className={inputClass} value={templateId} onChange={(e) => applyTemplate(e.target.value === '' ? '' : Number(e.target.value))}>
                <option value="">متن دلخواه</option>
                {familyTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
          </div>

          <div className="mt-3 space-y-3">
            <Field label="موضوع (اختیاری)">
              <input className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="مثلاً وضعیت امروز بیمار" />
            </Field>
            <Field label="متن پیام">
              <textarea className={cn(inputClass, 'min-h-28')} value={body} onChange={(e) => setBody(e.target.value)} placeholder="متن پیام را بنویسید یا از الگوی آماده استفاده کنید..." />
            </Field>
          </div>

          {/* زمان ارسال */}
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <input type="radio" checked={mode === 'now'} onChange={() => setMode('now')} /> ارسال فوری
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <input type="radio" checked={mode === 'schedule'} onChange={() => setMode('schedule')} /> زمان‌بندی
            </label>
            {mode === 'schedule' && (
              <input type="datetime-local" className={cn(inputClass, 'w-auto')} value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            )}
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={handleSend}
              disabled={sending || !canSend}
              className="flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-teal-200 transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? (
                <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> در حال ارسال...</>
              ) : mode === 'now' ? (
                <><Send className="h-4 w-4" /> ارسال پیام</>
              ) : (
                <><CalendarClock className="h-4 w-4" /> زمان‌بندی ارسال</>
              )}
            </button>
          </div>
        </Card>

        {/* تاریخچه‌ی پیام‌های خانواده */}
        <Card>
          <SectionTitle title="پیام‌های ارسالی اخیر" icon={<Users className="h-4 w-4 text-teal-600" />} />
          {messages.length === 0 ? (
            <EmptyState title="پیامی ثبت نشده" description="هنوز پیامی به خانواده ارسال نشده است." />
          ) : (
            <ul className="space-y-2">
              {messages.map((message) => (
                <li key={message.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">{message.subject || 'بدون موضوع'}</span>
                    <DeliveryStatusBadge status={message.status} />
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{message.body}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                    <span>{channelLabels[message.channel]}</span>
                    <span>· {message.recipients.length} گیرنده</span>
                    {message.scheduledAtUtc ? <span>· زمان‌بندی: {formatJalaliDateTime(message.scheduledAtUtc)}</span> : message.sentAtUtc ? <span>· ارسال: {formatJalaliDateTime(message.sentAtUtc)}</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* پیش‌نمایش */}
      <div className="lg:col-span-2">
        <div className="sticky top-4">
          <Card>
            <SectionTitle title="پیش‌نمایش" icon={<Eye className="h-4 w-4 text-teal-600" />} />
            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
              {subject && <p className="mb-2 text-xs font-bold text-slate-700">موضوع: {subject}</p>}
              <p className="whitespace-pre-wrap text-xs leading-6 text-slate-600">{body || 'متن پیام اینجا نمایش داده می‌شود...'}</p>
            </div>
            <div className="mt-3 space-y-2 text-[11px] text-slate-500">
              <div className="flex items-center justify-between">
                <span>کانال</span>
                <ChannelChips channels={[channel]} />
              </div>
              <div className="flex items-center justify-between">
                <span>گیرندگان</span>
                <span className="font-bold text-slate-700">{selectedRecipientIds.length} نفر</span>
              </div>
              <div className="flex items-center justify-between">
                <span>زمان ارسال</span>
                <span className="font-bold text-slate-700">{mode === 'now' ? 'فوری' : scheduledAt ? formatJalaliDateTime(scheduledAt) : 'انتخاب نشده'}</span>
              </div>
              {selectedTemplate && (
                <div className="flex items-center justify-between">
                  <span>الگو</span>
                  <span className="font-bold text-slate-700">{selectedTemplate.name}</span>
                </div>
              )}
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-teal-100 bg-teal-50 px-3 py-2 text-[11px] font-medium text-teal-700">
              <Check className="h-3.5 w-3.5" />
              پیش از ارسال، صحت گیرندگان و متن را بررسی کنید.
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
