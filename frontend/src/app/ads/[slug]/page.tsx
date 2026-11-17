'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  Calendar,
  ChevronLeft,
  Eye,
  Hash,
  ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  ScrollText,
  Send,
  Sparkles,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import { AdCard } from '@/components/ads/AdCard';
import { AdContactForm } from '@/components/ads/AdContactForm';
import { AdTypeBadge } from '@/components/admin/ads/AdBadges';
import Navbar from '@/components/landing/Navbar';
import { Button } from '@/components/ui/Button';
import { adPublicService } from '@/services/ad-public.service';
import { buildBaleLink, formatFaDate, formatFaNumber, formatToman, toFaDigits } from '@/lib/ads';
import {
  AdCareRecipientTypeLabels,
  AdConsciousnessLevelLabels,
  AdCooperationTypeLabels,
  AdDutyTypeLabels,
  AdEquipmentConditionLabels,
  AdEquipmentTransactionTypeLabels,
  AdGenderRequirementLabels,
  AdMobilityStatusLabels,
  AdPaymentTypeLabels,
  AdSalaryTypeLabels,
  AdSalaryUnitLabels,
  AdServicePlaceLabels,
  type AdPublicListingDetailDto,
} from '@/types/ad';

interface SpecRow {
  label: string;
  value: string;
}

function labelOf<T extends number>(
  labels: Record<T, string>,
  value: T | null | undefined,
): string | undefined {
  return value === null || value === undefined ? undefined : labels[value];
}

function buildSpecRows(detail: AdPublicListingDetailDto): SpecRow[] {
  const rows: SpecRow[] = [];
  const push = (label: string, value?: string | number | null) => {
    if (value === null || value === undefined || value === '') return;
    rows.push({ label, value: String(value) });
  };
  const pushBool = (label: string, value: boolean) => {
    rows.push({ label, value: value ? 'بله' : 'خیر' });
  };

  const {
    employmentDetail: emp,
    careRecipientDetail: care,
    serviceDetail: svc,
    equipmentDetail: eq,
    cooperationDetail: coop,
  } = detail;

  if (emp) {
    push('عنوان شغل', emp.jobTitle);
    push('تعداد مورد نیاز', emp.requiredCount);
    push('جنسیت', labelOf(AdGenderRequirementLabels, emp.genderRequirement));
    push('حداقل سن', emp.minAge);
    push('حداکثر سن', emp.maxAge);
    push('مقطع تحصیلی', emp.educationLevel);
    push('رشته تحصیلی', emp.fieldOfStudy);
    push('گواهی حرفه‌ای', emp.professionalCertificate);
    push('سابقه کار', emp.workExperience);
    push('مهارت‌ها', emp.skills);
    push('نوع همکاری', labelOf(AdCooperationTypeLabels, emp.cooperationType));
    push('روزهای کاری', emp.workingDays);
    push('ساعت شروع', emp.shiftStartTime);
    push('ساعت پایان', emp.shiftEndTime);
    pushBool('ارائه خوابگاه', emp.accommodationProvided);
    pushBool('ارائه بیمه', emp.insuranceProvided);
    push('مزایا', emp.benefits);
    push('نوع حقوق', labelOf(AdSalaryTypeLabels, emp.salaryType));
    if (emp.minSalary != null || emp.maxSalary != null) {
      const text =
        emp.minSalary != null && emp.maxSalary != null
          ? `${formatToman(emp.minSalary)} تا ${formatToman(emp.maxSalary)}`
          : formatToman(emp.minSalary ?? emp.maxSalary);
      push('حقوق', text);
    }
    push('واحد حقوق', labelOf(AdSalaryUnitLabels, emp.salaryUnit));
    push('توضیحات تکمیلی', emp.extraNotes);
  }

  if (care) {
    push('نوع دریافت‌کننده', labelOf(AdCareRecipientTypeLabels, care.recipientType));
    push('جنسیت', labelOf(AdGenderRequirementLabels, care.gender));
    push('سن تقریبی', care.approximateAge);
    push('سطح هوشیاری', labelOf(AdConsciousnessLevelLabels, care.consciousnessLevel));
    push('وضعیت تحرک', labelOf(AdMobilityStatusLabels, care.mobilityStatus));
    pushBool('توانایی راه رفتن', care.canWalk);
    pushBool('نیاز به ویلچر', care.needsWheelchair);
    pushBool('نیاز به مراقبت در بستر', care.needsBedCare);
    pushBool('نیاز به پوشک', care.needsDiaper);
    push('وضعیت تغذیه', care.nutritionStatus);
    push('وضعیت شناختی', care.cognitiveStatus);
    pushBool('آلزایمر یا زوال عقل', care.hasAlzheimerOrDementia);
    pushBool('نیاز به مراقبت شبانه', care.needsNightCare);
    pushBool('نیاز به مراقبت تخصصی', care.needsSpecializedCare);
    push('تعداد دریافت‌کننده', care.recipientCount);
    push('توضیحات تکمیلی', care.extraNotes);
  }

  if (svc) {
    push('نوع خدمت', svc.serviceType);
    push('محل ارائه', labelOf(AdServicePlaceLabels, svc.servicePlace));
    if (svc.requiredDate) push('تاریخ مورد نیاز', formatFaDate(svc.requiredDate));
    push('ساعت مورد نیاز', svc.requiredTime);
    push('تعداد جلسات', svc.sessionCount);
    push('وضعیت بیمار', svc.patientStatus);
    push('تجهیزات مورد نیاز', svc.requiredEquipment);
    push('نوع پرداخت', labelOf(AdPaymentTypeLabels, svc.paymentType));
    push('توضیحات تکمیلی', svc.extraNotes);
  }

  if (eq) {
    push('نام محصول', eq.productName);
    push('برند', eq.brand);
    push('مدل', eq.model);
    push('وضعیت', labelOf(AdEquipmentConditionLabels, eq.condition));
    push('نوع معامله', labelOf(AdEquipmentTransactionTypeLabels, eq.transactionType));
    if (eq.price != null) push('قیمت', formatToman(eq.price));
    pushBool('قابل اجاره', eq.isRentable);
    push('مدت اجاره', eq.rentDuration);
    push('شرایط تحویل', eq.deliveryTerms);
    push('توضیحات تکمیلی', eq.extraNotes);
  }

  if (coop) {
    push('نام مرکز', coop.centerName);
    push('نوع مرکز', coop.centerType);
    push('شماره مجوز', coop.licenseNumber);
    push('نوع همکاری', coop.cooperationKind);
    push('حوزه فعالیت', coop.activityScope);
    push('خدمات ارائه‌شده', coop.servicesOffered);
    push('ظرفیت', coop.capacity);
    push('تلفن تماس', coop.contactPhone);
    push('وب‌سایت', coop.website);
    push('توضیحات تکمیلی', coop.extraNotes);
  }

  return rows;
}

function SectionCard({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_16px_-10px_rgba(15,23,42,0.2)] sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
          <Icon size={17} />
        </span>
        {title}
      </h2>
      {children}
    </div>
  );
}

export default function AdDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [detail, setDetail] = useState<AdPublicListingDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    adPublicService
      .getBySlug(slug)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (detail) void adPublicService.registerView(detail.id).catch(() => {});
  }, [detail]);

  useEffect(() => {
    if (detail) document.title = `${detail.title} | آگهی‌های سالمندیار`;
  }, [detail]);

  if (loading) {
    return (
      <div dir="rtl">
        <Navbar />
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-3 px-4 py-32 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
          <span className="text-sm font-medium">در حال بارگذاری آگهی...</span>
        </div>
      </div>
    );
  }

  if (notFound || !detail) {
    return (
      <div dir="rtl">
        <Navbar />
        <div className="mx-auto max-w-6xl px-4 py-32">
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-20 text-center">
            <p className="text-lg font-black text-slate-700">آگهی یافت نشد</p>
            <p className="mt-2 text-sm text-slate-400">این آگهی حذف شده یا آدرس آن تغییر کرده است.</p>
            <Link href="/ads" className="mt-5 inline-block">
              <Button variant="outline" size="sm">
                بازگشت به همه آگهی‌ها
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const baleLink = buildBaleLink(detail.baleUsername);
  const canBale = !!baleLink;
  const canCall = detail.isContactPhonePublic && !!detail.publicPhone;
  const hasDirectContact = canBale || canCall;

  const location =
    [detail.cityName || detail.province, detail.region, detail.neighborhood]
      .filter((part) => part && part.trim() !== '')
      .join(' · ') || '—';
  const specRows = buildSpecRows(detail);

  return (
    <div dir="rtl" className="pb-28 lg:pb-12">
      <Navbar />
      {/* ============================== HERO ============================== */}
      <section className="relative mt-16 overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white">
        <div className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pb-32 pt-8 sm:pt-10">
          <nav className="hidden flex-wrap items-center gap-1.5 text-xs text-teal-100/80 sm:flex">
            <Link href="/" className="transition hover:text-white">
              خانه
            </Link>
            <span>/</span>
            <Link href="/ads" className="transition hover:text-white">
              آگهی‌ها
            </Link>
            <span>/</span>
            <Link href={`/ads/category/${detail.categorySlug}`} className="transition hover:text-white">
              {detail.categoryTitle}
            </Link>
            <span>/</span>
            <span className="truncate text-white/90">{detail.title}</span>
          </nav>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <AdTypeBadge type={detail.type} className="shadow-sm" />
            {detail.isFeatured && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/95 px-2.5 py-0.5 text-xs font-black text-amber-700 shadow-sm">
                <Sparkles size={12} />
                ویژه
              </span>
            )}
            {detail.subCategoryTitle && (
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold text-white backdrop-blur">
                {detail.subCategoryTitle}
              </span>
            )}
          </div>

          <h1 className="mt-3 max-w-3xl text-2xl font-black leading-relaxed sm:text-3xl">{detail.title}</h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-teal-50/90">
            <span className="flex items-center gap-1.5">
              <MapPin size={15} />
              {location}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar size={15} />
              {formatFaDate(detail.publishedAt)}
            </span>
            <span className="flex items-center gap-1.5">
              <Eye size={15} />
              {formatFaNumber(detail.viewCount)} بازدید
            </span>
            <span className="flex items-center gap-1.5">
              <Hash size={15} />
              کد آگهی: {toFaDigits(detail.code)}
            </span>
          </div>
        </div>
      </section>

      {/* ============================== CONTENT ============================== */}
      <div className="relative z-10 mx-auto -mt-24 max-w-6xl px-4">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {detail.featuredImageUrl && (
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={detail.featuredImageUrl}
                  alt={detail.title}
                  className="max-h-[420px] w-full object-cover"
                />
              </div>
            )}

            <SectionCard icon={ScrollText} title="شرح آگهی">
              <div className="whitespace-pre-line text-sm leading-8 text-slate-700">{detail.description}</div>
            </SectionCard>

            {specRows.length > 0 && (
              <SectionCard icon={Tag} title="مشخصات">
                <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                  {specRows.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-start justify-between gap-3 rounded-xl bg-slate-50/70 px-3 py-2 text-sm"
                    >
                      <span className="shrink-0 text-slate-500">{row.label}</span>
                      <span className="text-left font-bold text-slate-800">{row.value}</span>
                    </div>
                  ))}
                </div>
              </SectionCard>
            )}

            {detail.duties.length > 0 && (
              <SectionCard icon={BadgeCheck} title="وظایف و خدمات مورد نیاز">
                <div className="flex flex-wrap gap-2">
                  {detail.duties.map((duty) => (
                    <span
                      key={duty.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700"
                    >
                      <BadgeCheck size={13} />
                      {duty.customText || AdDutyTypeLabels[duty.dutyType]}
                    </span>
                  ))}
                </div>
              </SectionCard>
            )}

            {detail.images.length > 0 && (
              <SectionCard icon={ImageIcon} title="تصاویر">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {detail.images.map((image) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={image.id}
                      src={image.url}
                      alt={image.alt || detail.title}
                      loading="lazy"
                      className="aspect-[4/3] w-full rounded-2xl border border-slate-100 object-cover"
                    />
                  ))}
                </div>
              </SectionCard>
            )}
          </div>

          {/* ============================== SIDEBAR ============================== */}
          <aside className="lg:col-span-1">
            <div className="space-y-4 lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
                <div className="bg-gradient-to-l from-teal-600 to-teal-700 px-5 py-4 text-white">
                  <h2 className="flex items-center gap-2 text-base font-black">
                    <MessageCircle size={18} />
                    ارتباط با ثبت‌کننده
                  </h2>
                  {detail.advertiserName && (
                    <p className="mt-1 text-xs text-teal-50/90">
                      آگهی‌دهنده: <span className="font-bold text-white">{detail.advertiserName}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-3 p-5">
                  {canBale && (
                    <a
                      href={baleLink!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-l from-emerald-500 to-green-600 px-4 py-3 text-sm font-black text-white shadow-md shadow-emerald-500/25 transition hover:-translate-y-0.5 hover:shadow-lg"
                    >
                      <Send size={17} />
                      گفت‌وگو در بله با ثبت‌کننده
                    </a>
                  )}

                  {canCall && (
                    <a
                      href={`tel:${detail.publicPhone}`}
                      className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-teal-600 px-4 py-3 text-sm font-black text-teal-700 transition hover:bg-teal-50"
                    >
                      <Phone size={17} />
                      <span dir="ltr">{detail.publicPhone}</span>
                    </a>
                  )}

                  {!hasDirectContact && (
                    <p className="rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500">
                      اطلاعات تماس مستقیم برای این آگهی فعال نیست؛ از فرم زیر درخواست خود را ثبت کنید تا
                      با شما هماهنگ شود.
                    </p>
                  )}

                  <div className="flex items-center gap-2 rounded-2xl bg-teal-50/60 px-4 py-2.5 text-[11px] font-medium text-teal-700">
                    <BadgeCheck size={14} className="shrink-0" />
                    این آگهی توسط تیم سالمندیار بررسی و تأیید شده است.
                  </div>

                  <div className="border-t border-dashed border-slate-200 pt-4">
                    <AdContactForm adListingId={detail.id} title="یا درخواست خود را ثبت کنید" />
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {detail.relatedListings.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-black text-slate-900">آگهی‌های مشابه</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {detail.relatedListings.map((item) => (
                <AdCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        <div className="mt-10">
          <Link
            href="/ads"
            className="inline-flex items-center gap-1 text-sm font-black text-teal-600 hover:text-teal-700"
          >
            <ChevronLeft size={16} />
            بازگشت به همه آگهی‌ها
          </Link>
        </div>
      </div>

      {/* ============================== MOBILE STICKY BAR ============================== */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-slate-200 bg-white/95 p-3 backdrop-blur lg:hidden">
        {canBale && (
          <a
            href={baleLink!}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-l from-emerald-500 to-green-600 py-3 text-sm font-black text-white shadow-md"
          >
            <Send size={16} />
            بله
          </a>
        )}
        {canCall && (
          <a
            href={`tel:${detail.publicPhone}`}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-teal-600 py-3 text-sm font-black text-teal-700"
          >
            <Phone size={16} />
            تماس
          </a>
        )}
        <a
          href="#contact-form"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-teal-600 py-3 text-sm font-black text-white shadow-md"
        >
          ثبت درخواست
        </a>
      </div>
    </div>
  );
}
