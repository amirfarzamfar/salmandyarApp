'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Layers, Plus, Trash2, ChevronDown, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { cn } from '@/lib/utils';
import {
  metricLabels,
  comparisonOperatorLabels,
  templateCategoryLabels,
  sourceTypeLabels,
} from '@/lib/patient-alerts';
import {
  AlertSeverityBadge,
  ApprovalBadge,
  DemoNotice,
  Card,
  EmptyState,
  Pill,
  SectionTitle,
  useAlertQuery,
} from './ui';
import { mockProfile, mockAlertTemplates } from './mock-data';
import type { AlertProfile, AlertTemplate, AlertTemplateItem, TemplateAssignment } from '@/types/patient-alerts';

export default function TemplatesSection({ patientId }: { patientId: number }) {
  const profileFallback = useMemo(() => mockProfile(patientId), [patientId]);
  const templatesFallback = useMemo(() => mockAlertTemplates(), []);

  const profileQ = useAlertQuery<AlertProfile>(
    ['patient-alerts', patientId, 'profile'],
    () => patientAlertsService.getProfile(patientId),
    profileFallback
  );
  const templatesQ = useAlertQuery<AlertTemplate[]>(
    ['alert-templates', 'list', 'global+org'],
    () => patientAlertsService.getAlertTemplates({ includeGlobal: true }),
    templatesFallback
  );

  const [localAssignments, setLocalAssignments] = useState<TemplateAssignment[] | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);

  const assignments = localAssignments ?? profileQ.data.templateAssignments ?? [];
  const assignedIds = new Set(assignments.map((a) => a.templateId));

  const toggleAssign = (template: AlertTemplate) => {
    const base = localAssignments ?? profileQ.data.templateAssignments ?? [];
    if (assignedIds.has(template.id)) {
      const assignment = base.find((a) => a.templateId === template.id);
      setLocalAssignments(base.filter((a) => a.templateId !== template.id));
      if (assignment) {
        patientAlertsService
          .deleteAssignment(patientId, assignment.id)
          .then(() => toast.success('الگو از بیمار برداشته شد'))
          .catch(() => toast.error('حذف در سرور انجام نشد — تغییر به‌صورت محلی اعمال شد'));
      }
    } else {
      const optimistic: TemplateAssignment = {
        id: -template.id,
        templateId: template.id,
        templateName: template.name,
        category: template.category,
        priority: base.length + 1,
        isActive: true,
        version: template.version,
      };
      setLocalAssignments([...base, optimistic]);
      patientAlertsService
        .createAssignment(patientId, { templateId: template.id })
        .then(() => toast.success('الگو به بیمار تخصیص داده شد'))
        .catch(() => toast.error('ذخیره در سرور انجام نشد — تغییر به‌صورت محلی اعمال شد'));
    }
  };

  const copyToPatientSpecific = (template: AlertTemplate) => {
    patientAlertsService
      .cloneAlertTemplate(template.id)
      .then(() => toast.success('یک نسخه‌ی اختصاصی برای بیمار ساخته شد'))
      .catch(() => toast.error('ساخت نسخه‌ی اختصاصی در سرور انجام نشد'));
  };

  const categories = Array.from(new Set(templatesQ.data.map((t) => t.category)));

  return (
    <div className="space-y-4">
      <DemoNotice show={profileQ.isFallback || templatesQ.isFallback} />

      {/* الگوهای تخصیص‌یافته */}
      <Card>
        <SectionTitle
          title="الگوهای تخصیص‌یافته به بیمار"
          icon={<Layers className="h-4 w-4 text-teal-600" />}
          action={<Pill className="border-teal-200 bg-teal-50 text-teal-700">{assignments.length} الگو</Pill>}
        />
        {profileQ.isPending ? (
          <div className="h-20 animate-pulse rounded-2xl bg-slate-50" />
        ) : assignments.length === 0 ? (
          <EmptyState title="الگویی تخصیص نیافته" description="از فهرست پایین، الگوهای سراسری یا سازمانی را به این بیمار تخصیص دهید." />
        ) : (
          <ul className="space-y-2">
            {assignments.map((assignment) => (
              <li key={assignment.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <div>
                  <p className="text-xs font-bold text-slate-800">{assignment.templateName}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {templateCategoryLabels[assignment.category] ?? '—'} · اولویت {assignment.priority} · نسخه {assignment.version}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLocalAssignments((prev) => (prev ?? profileQ.data.templateAssignments ?? []).filter((a) => a.id !== assignment.id));
                    patientAlertsService
                      .deleteAssignment(patientId, assignment.id)
                      .catch(() => toast.error('حذف در سرور انجام نشد — تغییر محلی اعمال شد'));
                  }}
                  className="rounded-lg p-2 text-red-500 transition hover:bg-red-50"
                  aria-label="برداشتن الگو"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* فهرست الگوها */}
      <Card>
        <SectionTitle
          title="الگوهای سراسری و سازمانی"
          icon={<ShieldCheck className="h-4 w-4 text-teal-600" />}
          action={<Pill className="border-slate-200 bg-slate-50 text-slate-600">{templatesQ.data.length} الگو</Pill>}
        />

        {templatesQ.isPending ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-50" />)}
          </div>
        ) : templatesQ.data.length === 0 ? (
          <EmptyState
            title="الگویی یافت نشد"
            description="اطلاعات الگوهای سراسری یا سازمانی قابل دریافت نیست."
          />
        ) : (
          <div className="space-y-4">
            {categories.map((category) => (
              <div key={category}>
                <p className="mb-2 text-[11px] font-black text-slate-400">{templateCategoryLabels[category] ?? 'سایر'}</p>
                <ul className="space-y-2">
                  {templatesQ.data
                    .filter((t) => t.category === category)
                    .map((template) => {
                      const isAssigned = assignedIds.has(template.id);
                      const isOpen = expanded === template.id;
                      return (
                        <li key={template.id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
                          <div className="flex items-center justify-between gap-2 p-3">
                            <button
                              type="button"
                              onClick={() => setExpanded(isOpen ? null : template.id)}
                              className="flex flex-1 items-center gap-2 text-right"
                            >
                              <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', isOpen && 'rotate-180')} />
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-bold text-slate-800">{template.name}</span>
                                  {template.isGlobal
                                    ? <Pill className="border-sky-200 bg-sky-50 text-sky-700">سراسری</Pill>
                                    : <Pill className="border-violet-200 bg-violet-50 text-violet-700">سازمانی</Pill>}
                                  <ApprovalBadge status={template.approvalStatus} />
                                  {!template.isActive && <Pill className="border-slate-200 bg-slate-50 text-slate-500">غیرفعال</Pill>}
                                </div>
                                <p className="mt-0.5 text-[11px] text-slate-500">
                                  نسخه {template.version} · {template.items.length} قاعده
                                </p>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleAssign(template)}
                              className={cn(
                                'flex items-center gap-1 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition',
                                isAssigned
                                  ? 'border-teal-200 bg-teal-50 text-teal-700'
                                  : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700'
                              )}
                            >
                              {isAssigned ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                              {isAssigned ? 'تخصیص‌یافته' : 'تخصیص'}
                            </button>
                          </div>

                          {isOpen && (
                            <TemplateDetails template={template} onCopy={() => copyToPatientSpecific(template)} />
                          )}
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* بازه‌های پایه‌ی بیمار */}
      <Card>
        <SectionTitle title="بازه‌های پایه‌ی بالینی بیمار" icon={<ShieldCheck className="h-4 w-4 text-teal-600" />} />
        {profileQ.data.baselineRanges.length === 0 ? (
          <EmptyState title="بازه‌ای ثبت نشده" description="برای این بیمار بازه‌ی پایه‌ای تعریف نشده است." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead>
                <tr className="text-slate-400">
                  <th className="px-3 py-2 text-right font-bold">شاخص</th>
                  <th className="px-3 py-2 text-right font-bold">هدف</th>
                  <th className="px-3 py-2 text-right font-bold">هشدار</th>
                  <th className="px-3 py-2 text-right font-bold">بحرانی</th>
                  <th className="px-3 py-2 text-right font-bold">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profileQ.data.baselineRanges.map((range) => (
                  <tr key={range.id}>
                    <td className="px-3 py-2 font-medium text-slate-700">{metricLabels[range.metric] ?? '—'}</td>
                    <td className="px-3 py-2 text-slate-600" dir="ltr">{rangeText(range.targetLower, range.targetUpper)} {range.unit}</td>
                    <td className="px-3 py-2 text-slate-600" dir="ltr">{rangeText(range.alertLower, range.alertUpper)}</td>
                    <td className="px-3 py-2 text-slate-600" dir="ltr">{rangeText(range.criticalLower, range.criticalUpper)}</td>
                    <td className="px-3 py-2">
                      {range.isClinicallyApproved
                        ? <Pill className="border-emerald-200 bg-emerald-50 text-emerald-700">تأیید‌شده</Pill>
                        : <Pill className="border-amber-200 bg-amber-50 text-amber-700">نیازمند تأیید</Pill>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

/** جزئیات کامل یک الگوی هشدار: توضیح، فراداده و فهرست قواعد شاخص. */
function TemplateDetails({ template, onCopy }: { template: AlertTemplate; onCopy: () => void }) {
  const items = [...template.items].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <div className="border-t border-slate-100 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {template.description && (
            <p className="text-[11px] leading-relaxed text-slate-600">{template.description}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
            <span>کد: <span className="font-mono" dir="ltr">{template.code}</span></span>
            <span>·</span>
            <span>{templateCategoryLabels[template.category] ?? '—'}</span>
            <span>·</span>
            <span>نسخه {template.version}</span>
            {template.diseaseTag && (
              <>
                <span>·</span>
                <span>برچسب بیماری: {template.diseaseTag}</span>
              </>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onCopy}
          className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 transition hover:border-teal-300 hover:text-teal-700"
        >
          <Copy className="h-3.5 w-3.5" /> نسخه اختصاصی
        </button>
      </div>

      <p className="mb-1 mt-3 text-[11px] font-black text-slate-400">قواعد شاخص ({items.length})</p>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white p-3 text-center text-[11px] text-slate-400">
          این الگو هنوز قاعده‌ای ندارد.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id} className="rounded-xl border border-slate-100 bg-white p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-700">{metricLabels[item.metric] ?? '—'}</span>
                <AlertSeverityBadge severity={item.severity} />
                {item.isCriticalSafety && <Pill className="border-red-200 bg-red-50 text-red-700">ایمنی حیاتی</Pill>}
                <Pill className="border-slate-200 bg-slate-50 text-slate-500">{sourceTypeLabels[item.sourceType] ?? '—'}</Pill>
              </div>
              <p className="mt-1 font-mono text-[11px] text-slate-600" dir="ltr">{templateItemConditionText(item)}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                <span>پایداری {item.sustainedMinutes} دقیقه</span>
                <span>تأیید {item.confirmationCount} بار</span>
                <span>خنک‌شدن {item.cooldownMinutes} دقیقه</span>
                {item.repeatIntervalMinutes != null && <span>تکرار {item.repeatIntervalMinutes} دقیقه</span>}
              </div>
              {item.alertInstruction && (
                <p className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1 text-[10px] text-amber-700">{item.alertInstruction}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** متن خوانای شرط یک قاعده شاخص بر اساس عملگر و آستانه‌ها. */
function templateItemConditionText(item: AlertTemplateItem): string {
  const operator = comparisonOperatorLabels[item.comparisonOperator] ?? '';
  const unit = item.unit ?? '';
  if (item.thresholdLow != null && item.thresholdHigh != null) {
    return `${operator} ${item.thresholdLow} تا ${item.thresholdHigh} ${unit}`.trim();
  }
  if (item.thresholdHigh != null) return `${operator} ${item.thresholdHigh} ${unit}`.trim();
  if (item.thresholdLow != null) return `${operator} ${item.thresholdLow} ${unit}`.trim();
  if (item.baselineValue != null) return `${operator} (پایه ${item.baselineValue} ${unit})`.trim();
  return operator;
}

function rangeText(lower?: number | null, upper?: number | null): string {
  if (lower == null && upper == null) return '—';
  if (lower != null && upper != null) return `${lower} – ${upper}`;
  if (lower != null) return `≥ ${lower}`;
  return `≤ ${upper}`;
}
