'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Pencil,
  PowerOff,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AdStatusBadge, AdBaleStatusBadge, AdTypeBadge } from '@/components/admin/ads/AdBadges';
import { AdMarketplaceListingResponderCard } from '@/components/ads/marketplace/AdMarketplaceListingResponderCard';
import { adAdminService } from '@/services/ad-admin.service';
import {
  AdCareRecipientTypeLabels,
  AdCooperationTypeLabels,
  AdConsciousnessLevelLabels,
  AdContactRequestStatusLabels,
  AdDutyTypeLabels,
  AdEquipmentConditionLabels,
  AdEquipmentTransactionTypeLabels,
  AdGenderRequirementLabels,
  AdMobilityStatusLabels,
  AdPaymentTypeLabels,
  AdPublicationDestinationLabels,
  AdSalaryTypeLabels,
  AdSalaryUnitLabels,
  AdServicePlaceLabels,
  AdStatusLabels,
  AdTypeLabels,
} from '@/types/ad';
import type { AdContactRequestDto, AdListingDetailsDto, AdPublicationDto } from '@/types/ad';
import { formatFaDate, formatFaDateTime, formatFaNumber, formatToman, toFaDigits } from '@/lib/ads';

/* ============================ Helpers ============================ */

type ApiError = { response?: { data?: string } };
const errMsg = (e: unknown, fallback: string) => {
  const data = (e as ApiError)?.response?.data;
  return typeof data === 'string' ? data : fallback;
};

function renderVal(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'بله' : 'خیر';
  if (typeof v === 'number') return formatFaNumber(v);
  return String(v);
}

interface DetailRow {
  label: string;
  value: unknown;
}

function DetailList({ rows }: { rows: DetailRow[] }) {
  return (
    <div className="space-y-1">
      {rows.map((r) => (
        <div key={r.label} className="flex items-start justify-between gap-4 border-b border-slate-100 py-2 last:border-0">
          <span className="text-sm text-slate-500">{r.label}</span>
          <span className="text-sm font-medium text-slate-800">{renderVal(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

/* ============================ Component ============================ */

export default function AdListingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [listing, setListing] = useState<AdListingDetailsDto | null>(null);
  const [publications, setPublications] = useState<AdPublicationDto[]>([]);
  const [contactRequests, setContactRequests] = useState<AdContactRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const [renewOpen, setRenewOpen] = useState(false);
  const [renewDays, setRenewDays] = useState(30);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [disableOpen, setDisableOpen] = useState(false);
  const [disableReason, setDisableReason] = useState('');

  const loadListing = useCallback(async () => {
    const res = await adAdminService.getListing(id);
    setListing(res);
    return res;
  }, [id]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        await loadListing();
      } catch (e) {
        console.error(e);
        toast.error('دریافت اطلاعات آگهی انجام نشد');
      } finally {
        setLoading(false);
      }
      try {
        const res = await adAdminService.getPublicationsForListing(id);
        setPublications(res ?? []);
      } catch {
        setPublications([]);
      }
      try {
        const res = await adAdminService.getContactRequestsForListing(id);
        setContactRequests(res ?? []);
      } catch {
        setContactRequests([]);
      }
    };
    void load();
  }, [id, loadListing]);

  const runAction = async (key: string, fn: () => Promise<unknown>, successMsg: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(successMsg);
      await loadListing();
      try {
        const res = await adAdminService.getPublicationsForListing(id);
        setPublications(res ?? []);
      } catch {
        /* ignore */
      }
    } catch (e) {
      console.error(e);
      toast.error(errMsg(e, 'عملیات انجام نشد'));
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    if (!listing) return;
    if (!window.confirm(`آگهی «${listing.title}» حذف شود؟`)) return;
    setBusy('delete');
    try {
      await adAdminService.deleteListing(id);
      toast.success('آگهی حذف شد');
      router.push('/dashboard/admin/ads/listings');
    } catch (e) {
      console.error(e);
      toast.error(errMsg(e, 'حذف آگهی انجام نشد'));
      setBusy(null);
    }
  };

  const confirmRenew = async () => {
    const days = renewDays;
    setRenewOpen(false);
    await runAction('renew', () => adAdminService.renewListing(id, { extendDays: days }), 'آگهی تمدید شد');
  };

  const confirmReject = async () => {
    if (!rejectReason.trim()) {
      toast.error('علت رد الزامی است');
      return;
    }
    const reason = rejectReason.trim();
    setRejectOpen(false);
    setRejectReason('');
    await runAction('reject', () => adAdminService.rejectListing(id, reason), 'آگهی رد شد');
  };

  const confirmDisable = async () => {
    const reason = disableReason.trim() || undefined;
    setDisableOpen(false);
    setDisableReason('');
    await runAction('disable', () => adAdminService.disableListing(id, reason), 'آگهی غیرفعال شد');
  };

  if (loading) {
    return (
      <div className="space-y-6" dir="rtl">
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-24 text-slate-500 shadow-sm">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="space-y-6" dir="rtl">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-slate-500">آگهی مورد نظر یافت نشد.</p>
          <div className="mt-4">
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/admin/ads/listings">بازگشت به فهرست</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const latestPublication = publications.length > 0 ? publications[0] : null;

  const detailRows: DetailRow[] = [];
  if (listing.employmentDetail) {
    const e = listing.employmentDetail;
    detailRows.push(
      { label: 'عنوان شغلی', value: e.jobTitle },
      { label: 'تعداد مورد نیاز', value: e.requiredCount },
      { label: 'جنسیت', value: AdGenderRequirementLabels[e.genderRequirement] },
      { label: 'بازه سنی', value: e.minAge != null || e.maxAge != null ? `${formatFaNumber(e.minAge)} تا ${formatFaNumber(e.maxAge)}` : null },
      { label: 'مقطع تحصیلی', value: e.educationLevel },
      { label: 'رشته تحصیلی', value: e.fieldOfStudy },
      { label: 'گواهی حرفه‌ای', value: e.professionalCertificate },
      { label: 'سابقه کار', value: e.workExperience },
      { label: 'مهارت‌ها', value: e.skills },
      { label: 'نوع همکاری', value: e.cooperationType != null ? AdCooperationTypeLabels[e.cooperationType] : null },
      { label: 'روزهای کاری', value: e.workingDays },
      { label: 'شیفت', value: e.shiftStartTime || e.shiftEndTime ? `${e.shiftStartTime ?? '—'} - ${e.shiftEndTime ?? '—'}` : null },
      { label: 'امکان اسکان', value: e.accommodationProvided },
      { label: 'بیمه', value: e.insuranceProvided },
      { label: 'مزایا', value: e.benefits },
      { label: 'نوع حقوق', value: AdSalaryTypeLabels[e.salaryType] },
      { label: 'حداقل حقوق', value: e.minSalary != null ? formatToman(e.minSalary) : null },
      { label: 'حداکثر حقوق', value: e.maxSalary != null ? formatToman(e.maxSalary) : null },
      { label: 'واحد حقوق', value: e.salaryUnit != null ? AdSalaryUnitLabels[e.salaryUnit] : null },
      { label: 'توضیحات', value: e.extraNotes },
    );
  } else if (listing.careRecipientDetail) {
    const c = listing.careRecipientDetail;
    detailRows.push(
      { label: 'نوع گیرنده مراقبت', value: AdCareRecipientTypeLabels[c.recipientType] },
      { label: 'جنسیت', value: AdGenderRequirementLabels[c.gender] },
      { label: 'سن تقریبی', value: c.approximateAge },
      { label: 'سطح هوشیاری', value: c.consciousnessLevel != null ? AdConsciousnessLevelLabels[c.consciousnessLevel] : null },
      { label: 'وضعیت تحرک', value: c.mobilityStatus != null ? AdMobilityStatusLabels[c.mobilityStatus] : null },
      { label: 'توان راه رفتن', value: c.canWalk },
      { label: 'نیاز به ویلچر', value: c.needsWheelchair },
      { label: 'مراقبت در بستر', value: c.needsBedCare },
      { label: 'نیاز به پوشک', value: c.needsDiaper },
      { label: 'وضعیت تغذیه', value: c.nutritionStatus },
      { label: 'وضعیت شناختی', value: c.cognitiveStatus },
      { label: 'آلزایمر/دمانس', value: c.hasAlzheimerOrDementia },
      { label: 'مراقبت شبانه', value: c.needsNightCare },
      { label: 'مراقبت تخصصی', value: c.needsSpecializedCare },
      { label: 'تعداد گیرنده', value: c.recipientCount },
      { label: 'توضیحات', value: c.extraNotes },
    );
  } else if (listing.serviceDetail) {
    const s = listing.serviceDetail;
    detailRows.push(
      { label: 'نوع خدمت', value: s.serviceType },
      { label: 'محل ارائه', value: s.servicePlace != null ? AdServicePlaceLabels[s.servicePlace] : null },
      { label: 'تاریخ مورد نیاز', value: s.requiredDate ? formatFaDate(s.requiredDate) : null },
      { label: 'ساعت مورد نیاز', value: s.requiredTime },
      { label: 'تعداد جلسه', value: s.sessionCount },
      { label: 'وضعیت بیمار', value: s.patientStatus },
      { label: 'تجهیزات مورد نیاز', value: s.requiredEquipment },
      { label: 'نحوه پرداخت', value: s.paymentType != null ? AdPaymentTypeLabels[s.paymentType] : null },
      { label: 'توضیحات', value: s.extraNotes },
    );
  } else if (listing.equipmentDetail) {
    const eq = listing.equipmentDetail;
    detailRows.push(
      { label: 'نام محصول', value: eq.productName },
      { label: 'برند', value: eq.brand },
      { label: 'مدل', value: eq.model },
      { label: 'وضعیت کالا', value: AdEquipmentConditionLabels[eq.condition] },
      { label: 'نوع معامله', value: AdEquipmentTransactionTypeLabels[eq.transactionType] },
      { label: 'قیمت', value: eq.price != null ? formatToman(eq.price) : null },
      { label: 'امکان اجاره', value: eq.isRentable },
      { label: 'مدت اجاره', value: eq.rentDuration },
      { label: 'شرایط تحویل', value: eq.deliveryTerms },
      { label: 'توضیحات', value: eq.extraNotes },
    );
  } else if (listing.cooperationDetail) {
    const co = listing.cooperationDetail;
    detailRows.push(
      { label: 'نام مرکز', value: co.centerName },
      { label: 'نوع مرکز', value: co.centerType },
      { label: 'شماره پروانه', value: co.licenseNumber },
      { label: 'نوع همکاری', value: co.cooperationKind },
      { label: 'حوزه فعالیت', value: co.activityScope },
      { label: 'خدمات ارائه‌شده', value: co.servicesOffered },
      { label: 'ظرفیت', value: co.capacity },
      { label: 'تلفن تماس', value: co.contactPhone },
      { label: 'وب‌سایت', value: co.website },
      { label: 'توضیحات', value: co.extraNotes },
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">{listing.title}</h1>
            <div className="flex flex-wrap items-center gap-2">
              <AdTypeBadge type={listing.type} />
              <AdStatusBadge status={listing.status} />
              <span className="font-mono text-xs text-slate-500">{listing.code}</span>
            </div>
            <p className="text-xs text-slate-400">
              آخرین به‌روزرسانی: {formatFaDateTime(listing.updatedAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/admin/ads/listings/${id}/edit`}>
                <Pencil className="h-4 w-4" />
                ویرایش
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/admin/ads/listings">
                <ArrowRight className="h-4 w-4" />
                بازگشت
              </Link>
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'تاریخ ایجاد', value: formatFaDate(listing.createdAt) },
            { label: 'انتشار', value: formatFaDateTime(listing.publishedAt) },
            { label: 'انقضا', value: formatFaDate(listing.expiresAt) },
            { label: 'بازدید', value: formatFaNumber(listing.viewCount) },
            { label: 'درخواست تماس', value: formatFaNumber(listing.contactRequestCount) },
            { label: 'تعداد تمدید', value: formatFaNumber(listing.renewCount) },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
              <p className="text-xs text-slate-400">{s.label}</p>
              <p className="mt-1 text-sm font-bold text-slate-800">{s.value}</p>
            </div>
          ))}
        </div>

        {latestPublication ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
            <span>آخرین وضعیت انتشار بله:</span>
            <AdBaleStatusBadge status={latestPublication.status} />
          </div>
        ) : null}
      </div>

      {/* Workflow toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-700">گردش‌کار و عملیات</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={busy !== null}
            onClick={() =>
              runAction('submit', () => adAdminService.submitForApproval(id), 'آگهی برای تأیید ارسال شد')
            }
          >
            {busy === 'submit' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock className="h-4 w-4" />}
            ارسال برای تأیید
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={busy !== null}
            onClick={() => runAction('approve', () => adAdminService.approveListing(id), 'آگهی تأیید شد')}
          >
            {busy === 'approve' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            تأیید
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={busy !== null}
            onClick={() => runAction('publish', () => adAdminService.publishListing(id), 'آگهی منتشر شد')}
          >
            {busy === 'publish' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            انتشار
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy !== null}
            onClick={() => runAction('unpublish', () => adAdminService.unpublishListing(id), 'انتشار لغو شد')}
          >
            {busy === 'unpublish' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
            لغو انتشار
          </Button>
          <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => setRenewOpen(true)}>
            <RefreshCw className="h-4 w-4" />
            تمدید
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy !== null}
            onClick={() => runAction('duplicate', () => adAdminService.duplicateListing(id), 'آگهی کپی شد')}
          >
            {busy === 'duplicate' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
            کپی
          </Button>
          <Button variant="danger" size="sm" disabled={busy !== null} onClick={() => setRejectOpen(true)}>
            <XCircle className="h-4 w-4" />
            رد
          </Button>
          <Button variant="danger" size="sm" disabled={busy !== null} onClick={() => setDisableOpen(true)}>
            <PowerOff className="h-4 w-4" />
            غیرفعال‌سازی
          </Button>
          <Button variant="danger" size="sm" disabled={busy !== null} onClick={handleDelete}>
            {busy === 'delete' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            حذف
          </Button>
        </div>
      </div>

      {detailRows.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-700">جزئیات تخصصی — {AdTypeLabels[listing.type]}</h2>
          <DetailList rows={detailRows} />
        </div>
      ) : null}

      {listing.duties.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-700">وظایف / شرح خدمات</h2>
          <ul className="space-y-2">
            {listing.duties.map((d) => (
              <li key={d.id} className="flex items-start gap-2 text-sm text-slate-700">
                <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-teal-500" />
                <span>
                  {AdDutyTypeLabels[d.dutyType]}
                  {d.customText ? <span className="text-slate-400"> — {d.customText}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {listing.images.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-700">تصاویر</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {listing.images.map((img) => (
              <div
                key={img.id}
                className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.alt ?? ''} className="aspect-square h-full w-full object-cover" loading="lazy" />
                {img.isPrimary ? (
                  <span className="absolute right-1.5 top-1.5 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    اصلی
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Status history */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-700">تاریخچه وضعیت</h2>
        {listing.statusHistory.length === 0 ? (
          <p className="text-sm text-slate-400">تاریخچه‌ای ثبت نشده است.</p>
        ) : (
          <ol className="space-y-4">
            {listing.statusHistory.map((h) => (
              <li key={h.id} className="flex gap-3">
                <span className="mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-teal-500" />
                <div className="space-y-1">
                  <p className="text-sm text-slate-700">
                    {h.fromStatus != null ? `${AdStatusLabels[h.fromStatus]} ← ` : ''}
                    <span className="font-bold">{AdStatusLabels[h.toStatus]}</span>
                  </p>
                  {h.reason ? <p className="text-xs text-slate-500">دلیل: {h.reason}</p> : null}
                  <p className="text-xs text-slate-400">
                    {h.actorName ?? '—'} • {formatFaDateTime(h.changedAt)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Publications */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-700">انتشارها (بله)</h2>
        {publications.length === 0 ? (
          <p className="text-sm text-slate-400">انتشاری ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-grid w-full min-w-[700px] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">مقصد</th>
                  <th className="px-3 py-2 font-medium">وضعیت</th>
                  <th className="px-3 py-2 font-medium">زمان‌بندی</th>
                  <th className="px-3 py-2 font-medium">ارسال</th>
                  <th className="px-3 py-2 font-medium">تلاش</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {publications.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2 text-slate-700">{AdPublicationDestinationLabels[p.destination]}</td>
                    <td className="px-3 py-2">
                      <AdBaleStatusBadge status={p.status} />
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-500">{formatFaDateTime(p.scheduledAtUtc)}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{formatFaDateTime(p.sentAtUtc)}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">
                      {toFaDigits(p.attemptCount)} / {toFaDigits(p.maxAttempts)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ad marketplace responder & chat settings */}
      <AdMarketplaceListingResponderCard adListingId={id} />

      {/* Contact requests */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-700">درخواست‌های تماس</h2>
        {contactRequests.length === 0 ? (
          <p className="text-sm text-slate-400">درخواستی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-grid w-full min-w-[700px] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">نام</th>
                  <th className="px-3 py-2 font-medium">تلفن</th>
                  <th className="px-3 py-2 font-medium">وضعیت</th>
                  <th className="px-3 py-2 font-medium">تاریخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contactRequests.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2 text-slate-700">{c.fullName}</td>
                    <td className="px-3 py-2 text-slate-600" dir="ltr">
                      {c.phoneNumber}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{AdContactRequestStatusLabels[c.status]}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{formatFaDateTime(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Renew modal */}
      {renewOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <h3 className="mb-3 font-bold text-slate-800">تمدید آگهی</h3>
            <label className="mb-1 block text-sm text-slate-600">تعداد روز تمدید</label>
            <input
              type="number"
              min={1}
              value={renewDays}
              onChange={(e) => setRenewDays(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRenewOpen(false)}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" onClick={confirmRenew}>
                تمدید
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject modal */}
      {rejectOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <h3 className="mb-3 font-bold text-slate-800">رد آگهی</h3>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              placeholder="علت رد..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRejectOpen(false)}>
                انصراف
              </Button>
              <Button variant="danger" size="sm" onClick={confirmReject}>
                رد آگهی
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Disable modal */}
      {disableOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <h3 className="mb-3 font-bold text-slate-800">غیرفعال‌سازی آگهی</h3>
            <textarea
              value={disableReason}
              onChange={(e) => setDisableReason(e.target.value)}
              rows={3}
              placeholder="دلیل غیرفعال‌سازی (اختیاری)..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setDisableOpen(false)}>
                انصراف
              </Button>
              <Button variant="danger" size="sm" onClick={confirmDisable}>
                غیرفعال‌سازی
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
