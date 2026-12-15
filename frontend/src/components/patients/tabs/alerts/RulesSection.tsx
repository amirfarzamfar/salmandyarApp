'use client';

import { useMemo, useState } from 'react';
import { Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { cn } from '@/lib/utils';
import {
  metricLabels,
  comparisonOperatorLabels,
  sourceTypeLabels,
  eventOptionsForSource,
} from '@/lib/patient-alerts';
import {
  AlertSeverityBadge,
  ApprovalBadge,
  ChannelChips,
  DemoNotice,
  Card,
  EmptyState,
  Pill,
  SectionTitle,
  Toggle,
  useAlertQuery,
} from './ui';
import RuleWizard from './RuleWizard';
import { mockRules, mockRecipients, mockMessageTemplates } from './mock-data';
import type { AlertRule, AlertRecipient, AlertMessageTemplate } from '@/types/patient-alerts';

export default function RulesSection({ patientId }: { patientId: number }) {
  const rulesFallback = useMemo(() => mockRules(), []);
  const recipientsFallback = useMemo(() => mockRecipients(), []);
  const messagesFallback = useMemo(() => mockMessageTemplates(), []);

  const rulesQ = useAlertQuery<AlertRule[]>(
    ['patient-alerts', patientId, 'rules'],
    () => patientAlertsService.getRules(patientId),
    rulesFallback
  );
  const recipientsQ = useAlertQuery<AlertRecipient[]>(
    ['patient-alerts', patientId, 'recipients'],
    () => patientAlertsService.getRecipients(patientId),
    recipientsFallback
  );
  const messagesQ = useAlertQuery<AlertMessageTemplate[]>(
    ['alert-message-templates'],
    () => patientAlertsService.getMessageTemplates(),
    messagesFallback
  );

  const [localRules, setLocalRules] = useState<AlertRule[] | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [saving, setSaving] = useState(false);

  const rules = localRules ?? rulesQ.data;

  const openCreate = () => {
    setEditingRule(null);
    setWizardOpen(true);
  };

  const openEdit = (rule: AlertRule) => {
    setEditingRule(rule);
    setWizardOpen(true);
  };

  const handleSave = (rule: AlertRule) => {
    const isEdit = Boolean(editingRule);
    setSaving(true);
    setLocalRules((prev) => {
      const base = prev ?? rulesQ.data;
      return isEdit ? base.map((r) => (r.id === rule.id ? rule : r)) : [...base, rule];
    });

    const request = isEdit
      ? patientAlertsService.updateRule(patientId, rule.id, rule)
      : patientAlertsService.createRule(patientId, rule);

    request
      .then(() => toast.success(isEdit ? 'قاعده ویرایش شد' : 'قاعده ذخیره شد'))
      .catch(() => toast.error('ذخیره در سرور انجام نشد — تغییر به‌صورت محلی اعمال شد'))
      .finally(() => {
        setSaving(false);
        setWizardOpen(false);
        setEditingRule(null);
      });
  };

  const toggleActive = (rule: AlertRule) => {
    const updated = { ...rule, isActive: !rule.isActive };
    setLocalRules((prev) => (prev ?? rulesQ.data).map((r) => (r.id === rule.id ? updated : r)));
    patientAlertsService
      .updateRule(patientId, rule.id, updated)
      .catch(() => toast.error('تغییر وضعیت در سرور ذخیره نشد — به‌صورت محلی اعمال شد'));
  };

  const removeRule = (rule: AlertRule) => {
    setLocalRules((prev) => (prev ?? rulesQ.data).filter((r) => r.id !== rule.id));
    patientAlertsService
      .deleteRule(patientId, rule.id)
      .then(() => toast.success('قاعده حذف شد'))
      .catch(() => toast.error('حذف در سرور انجام نشد — به‌صورت محلی اعمال شد'));
  };

  return (
    <div className="space-y-4">
      <DemoNotice show={rulesQ.isFallback} />

      <Card>
        <SectionTitle
          title="قوانین هشدار بیمار"
          icon={<SlidersHorizontal className="h-4 w-4 text-teal-600" />}
          action={
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" /> قاعده جدید
            </button>
          }
        />

        {rulesQ.isPending ? (
          <div className="space-y-2">
            {[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-50" />)}
          </div>
        ) : rules.length === 0 ? (
          <EmptyState
            title="قاعده‌ای تعریف نشده"
            description="با ساخت قاعده، هشدارهای خودکار برای این بیمار فعال می‌شود."
            icon={<SlidersHorizontal className="h-8 w-8" />}
          />
        ) : (
          <ul className="space-y-3">
            {rules.map((rule) => (
              <li key={rule.id} className={cn('rounded-2xl border p-3 sm:p-4', rule.isActive ? 'border-slate-100 bg-white' : 'border-slate-100 bg-slate-50/60')}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-slate-800">{rule.title}</span>
                      <AlertSeverityBadge severity={rule.severity} />
                      <ApprovalBadge status={rule.approvalStatus} />
                      {rule.isCriticalSafety && <Pill className="border-red-200 bg-red-50 text-red-700">ایمنی حیاتی</Pill>}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {sourceTypeLabels[rule.sourceType]} · {ruleDetailText(rule)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Toggle checked={rule.isActive} onChange={() => toggleActive(rule)} />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <ChannelChips channels={rule.channels} />
                  <span>تکرار {rule.repeatIntervalMinutes ?? '—'} دقیقه</span>
                  <span>خنک‌شدن {rule.cooldownMinutes ?? '—'} دقیقه</span>
                  {rule.messageTemplateName && <span className="text-slate-600">الگو: {rule.messageTemplateName}</span>}
                </div>

                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => openEdit(rule)} className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700">
                    <Pencil className="h-3.5 w-3.5" /> ویرایش
                  </button>
                  <button type="button" onClick={() => removeRule(rule)} className="flex items-center gap-1 rounded-xl border border-red-100 bg-white px-3 py-1.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {wizardOpen && (
        <RuleWizard
          patientId={patientId}
          recipients={recipientsQ.data}
          messageTemplates={messagesQ.data}
          initialRule={editingRule}
          saving={saving}
          onClose={() => {
            setWizardOpen(false);
            setEditingRule(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function ruleDetailText(rule: AlertRule): string {
  // قواعد غیرعلائم حیاتی شاخص عددی ندارند؛ به‌جای آن نوع رویداد را نمایش می‌دهیم.
  if (rule.metric == null) {
    const option = eventOptionsForSource(rule.sourceType).find((o) => o.value === rule.eventKey);
    return option ? `رویداد: ${option.label}` : 'رویداد';
  }
  return `${metricLabels[rule.metric] ?? '—'} · ${conditionText(rule)}`;
}

function conditionText(rule: AlertRule): string {
  const operator = comparisonOperatorLabels[rule.comparisonOperator] ?? '';
  const unit = rule.unit ?? '';
  if (rule.thresholdLow != null && rule.thresholdHigh != null) {
    return `${operator} ${rule.thresholdLow} تا ${rule.thresholdHigh} ${unit}`.trim();
  }
  if (rule.thresholdHigh != null) return `${operator} ${rule.thresholdHigh} ${unit}`.trim();
  if (rule.thresholdLow != null) return `${operator} ${rule.thresholdLow} ${unit}`.trim();
  return operator;
}
