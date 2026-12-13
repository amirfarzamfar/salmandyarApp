'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight, Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adAdminService } from '@/services/ad-admin.service';
import { listCities } from '@/lib/content-api';
import { MediaField } from '@/components/media/MediaPicker';
import JalaliDateInput from '@/components/admin/ads/JalaliDateInput';
import { serviceCatalogService } from '@/services/service-catalog.service';
import { iranProvinces, getCitiesByProvince } from '@/data/iran-locations';
import type { City } from '@/lib/types/content';
import type { ServiceDefinition } from '@/types/service';
import {
  AdCareRecipientType,
  AdCareRecipientTypeLabels,
  AdCooperationType,
  AdCooperationTypeLabels,
  AdConsciousnessLevel,
  AdConsciousnessLevelLabels,
  AdDutyType,
  AdDutyTypeLabels,
  AdEquipmentCondition,
  AdEquipmentConditionLabels,
  AdEquipmentTransactionType,
  AdEquipmentTransactionTypeLabels,
  AdGenderRequirement,
  AdGenderRequirementLabels,
  AdMobilityStatus,
  AdMobilityStatusLabels,
  AdPaymentType,
  AdPaymentTypeLabels,
  AdSalaryType,
  AdSalaryTypeLabels,
  AdSalaryUnit,
  AdSalaryUnitLabels,
  AdServicePlace,
  AdServicePlaceLabels,
  AdType,
  AdTypeLabels,
  toOptions,
} from '@/types/ad';
import type {
  AdCategoryOptionDto,
  AdDutyInputDto,
  AdImageInputDto,
  AdListingDetailsDto,
  CreateAdListingPayload,
} from '@/types/ad';

/* ============================ Constants ============================ */

const inputCls =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100';

const STEP_TITLES = [
  'اطلاعات پایه',
  'موقعیت مکانی و اطلاعات تماس',
  'جزئیات تخصصی',
  'تصاویر',
  'بازبینی',
] as const;

const typeOptions = toOptions(AdTypeLabels);
const genderOptions = toOptions(AdGenderRequirementLabels);
const salaryTypeOptions = toOptions(AdSalaryTypeLabels);
const salaryUnitOptions = toOptions(AdSalaryUnitLabels);
const cooperationTypeOptions = toOptions(AdCooperationTypeLabels);
const recipientTypeOptions = toOptions(AdCareRecipientTypeLabels);
const consciousnessOptions = toOptions(AdConsciousnessLevelLabels);
const mobilityOptions = toOptions(AdMobilityStatusLabels);
const servicePlaceOptions = toOptions(AdServicePlaceLabels);
const paymentTypeOptions = toOptions(AdPaymentTypeLabels);
const equipmentConditionOptions = toOptions(AdEquipmentConditionLabels);
const equipmentTransactionOptions = toOptions(AdEquipmentTransactionTypeLabels);
const dutyTypeOptions = toOptions(AdDutyTypeLabels);

/* ============================ Types ============================ */

interface EmploymentState {
  jobTitle: string;
  requiredCount: string;
  genderRequirement: AdGenderRequirement;
  minAge: string;
  maxAge: string;
  educationLevel: string;
  fieldOfStudy: string;
  professionalCertificate: string;
  workExperience: string;
  skills: string;
  cooperationType: AdCooperationType | '';
  workingDays: string;
  shiftStartTime: string;
  shiftEndTime: string;
  accommodationProvided: boolean;
  insuranceProvided: boolean;
  benefits: string;
  salaryType: AdSalaryType;
  minSalary: string;
  maxSalary: string;
  salaryUnit: AdSalaryUnit | '';
  extraNotes: string;
}

interface CareState {
  recipientType: AdCareRecipientType;
  gender: AdGenderRequirement;
  approximateAge: string;
  consciousnessLevel: AdConsciousnessLevel | '';
  mobilityStatus: AdMobilityStatus | '';
  canWalk: boolean;
  needsWheelchair: boolean;
  needsBedCare: boolean;
  needsDiaper: boolean;
  nutritionStatus: string;
  cognitiveStatus: string;
  hasAlzheimerOrDementia: boolean;
  needsNightCare: boolean;
  needsSpecializedCare: boolean;
  recipientCount: string;
  extraNotes: string;
}

interface ServiceState {
  serviceType: string;
  servicePlace: AdServicePlace | '';
  requiredDate: string;
  requiredTime: string;
  sessionCount: string;
  patientStatus: string;
  requiredEquipment: string;
  paymentType: AdPaymentType | '';
  extraNotes: string;
}

interface EquipmentState {
  productName: string;
  brand: string;
  model: string;
  condition: AdEquipmentCondition;
  transactionType: AdEquipmentTransactionType;
  price: string;
  isRentable: boolean;
  rentDuration: string;
  deliveryTerms: string;
  extraNotes: string;
}

interface CooperationState {
  centerName: string;
  centerType: string;
  licenseNumber: string;
  cooperationKind: string;
  activityScope: string;
  servicesOffered: string;
  capacity: string;
  contactPhone: string;
  website: string;
  extraNotes: string;
}

interface DutyRow {
  dutyType: AdDutyType;
  customText: string;
}

interface ImageRow {
  url: string;
  alt: string;
  displayOrder: string;
  isPrimary: boolean;
}

interface FormState {
  title: string;
  slug: string;
  type: AdType;
  categoryId: string;
  subCategoryId: string;
  serviceDefinitionId: string;
  summary: string;
  description: string;
  isFeatured: boolean;
  isContactPhonePublic: boolean;
  validFrom: string;
  expiresAt: string;
  province: string;
  cityId: string;
  region: string;
  neighborhood: string;
  approximateAddress: string;
  advertiserName: string;
  publicPhone: string;
  baleUsername: string;
  internalContactName: string;
  internalPhone: string;
  internalFollowUpName: string;
  internalExtension: string;
  internalNotes: string;
  featuredImageUrl: string;
  employment: EmploymentState;
  care: CareState;
  service: ServiceState;
  equipment: EquipmentState;
  cooperation: CooperationState;
  duties: DutyRow[];
  images: ImageRow[];
}

export interface AdListingFormProps {
  initial?: AdListingDetailsDto | null;
  submitting?: boolean;
  onSubmit: (payload: CreateAdListingPayload) => Promise<void> | void;
  onCancel?: () => void;
}

/* ============================ Helpers ============================ */

function str(value: string): string | undefined {
  const t = value.trim();
  return t ? t : undefined;
}

function num(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const n = Number(value);
  return Number.isNaN(n) ? undefined : n;
}

function buildInitialState(initial?: AdListingDetailsDto | null): FormState {
  const e = initial?.employmentDetail;
  const c = initial?.careRecipientDetail;
  const s = initial?.serviceDetail;
  const eq = initial?.equipmentDetail;
  const co = initial?.cooperationDetail;
  return {
    title: initial?.title ?? '',
    slug: initial?.slug ?? '',
    type: initial?.type ?? AdType.Employment,
    categoryId: initial?.categoryId != null ? String(initial.categoryId) : '',
    subCategoryId: initial?.subCategoryId != null ? String(initial.subCategoryId) : '',
    serviceDefinitionId: initial?.serviceDefinitionId != null ? String(initial.serviceDefinitionId) : '',
    summary: initial?.summary ?? '',
    description: initial?.description ?? '',
    isFeatured: initial?.isFeatured ?? false,
    isContactPhonePublic: initial?.isContactPhonePublic ?? false,
    validFrom: initial?.validFrom ?? '',
    expiresAt: initial?.expiresAt ?? '',
    province: initial?.province ?? '',
    cityId: initial?.cityId != null ? String(initial.cityId) : '',
    region: initial?.region ?? '',
    neighborhood: initial?.neighborhood ?? '',
    approximateAddress: initial?.approximateAddress ?? '',
    advertiserName: initial?.advertiserName ?? '',
    publicPhone: initial?.publicPhone ?? '',
    baleUsername: initial?.baleUsername ?? '',
    internalContactName: initial?.internalContactName ?? '',
    internalPhone: initial?.internalPhone ?? '',
    internalFollowUpName: initial?.internalFollowUpName ?? '',
    internalExtension: initial?.internalExtension ?? '',
    internalNotes: initial?.internalNotes ?? '',
    featuredImageUrl: initial?.featuredImageUrl ?? '',
    employment: {
      jobTitle: e?.jobTitle ?? '',
      requiredCount: e?.requiredCount != null ? String(e.requiredCount) : '',
      genderRequirement: e?.genderRequirement ?? AdGenderRequirement.Any,
      minAge: e?.minAge != null ? String(e.minAge) : '',
      maxAge: e?.maxAge != null ? String(e.maxAge) : '',
      educationLevel: e?.educationLevel ?? '',
      fieldOfStudy: e?.fieldOfStudy ?? '',
      professionalCertificate: e?.professionalCertificate ?? '',
      workExperience: e?.workExperience ?? '',
      skills: e?.skills ?? '',
      cooperationType: e?.cooperationType ?? '',
      workingDays: e?.workingDays ?? '',
      shiftStartTime: e?.shiftStartTime ?? '',
      shiftEndTime: e?.shiftEndTime ?? '',
      accommodationProvided: e?.accommodationProvided ?? false,
      insuranceProvided: e?.insuranceProvided ?? false,
      benefits: e?.benefits ?? '',
      salaryType: e?.salaryType ?? AdSalaryType.Negotiable,
      minSalary: e?.minSalary != null ? String(e.minSalary) : '',
      maxSalary: e?.maxSalary != null ? String(e.maxSalary) : '',
      salaryUnit: e?.salaryUnit ?? '',
      extraNotes: e?.extraNotes ?? '',
    },
    care: {
      recipientType: c?.recipientType ?? AdCareRecipientType.Elderly,
      gender: c?.gender ?? AdGenderRequirement.Any,
      approximateAge: c?.approximateAge != null ? String(c.approximateAge) : '',
      consciousnessLevel: c?.consciousnessLevel ?? '',
      mobilityStatus: c?.mobilityStatus ?? '',
      canWalk: c?.canWalk ?? false,
      needsWheelchair: c?.needsWheelchair ?? false,
      needsBedCare: c?.needsBedCare ?? false,
      needsDiaper: c?.needsDiaper ?? false,
      nutritionStatus: c?.nutritionStatus ?? '',
      cognitiveStatus: c?.cognitiveStatus ?? '',
      hasAlzheimerOrDementia: c?.hasAlzheimerOrDementia ?? false,
      needsNightCare: c?.needsNightCare ?? false,
      needsSpecializedCare: c?.needsSpecializedCare ?? false,
      recipientCount: c?.recipientCount != null ? String(c.recipientCount) : '',
      extraNotes: c?.extraNotes ?? '',
    },
    service: {
      serviceType: s?.serviceType ?? '',
      servicePlace: s?.servicePlace ?? '',
      requiredDate: s?.requiredDate ?? '',
      requiredTime: s?.requiredTime ?? '',
      sessionCount: s?.sessionCount != null ? String(s.sessionCount) : '',
      patientStatus: s?.patientStatus ?? '',
      requiredEquipment: s?.requiredEquipment ?? '',
      paymentType: s?.paymentType ?? '',
      extraNotes: s?.extraNotes ?? '',
    },
    equipment: {
      productName: eq?.productName ?? '',
      brand: eq?.brand ?? '',
      model: eq?.model ?? '',
      condition: eq?.condition ?? AdEquipmentCondition.New,
      transactionType: eq?.transactionType ?? AdEquipmentTransactionType.Sale,
      price: eq?.price != null ? String(eq.price) : '',
      isRentable: eq?.isRentable ?? false,
      rentDuration: eq?.rentDuration ?? '',
      deliveryTerms: eq?.deliveryTerms ?? '',
      extraNotes: eq?.extraNotes ?? '',
    },
    cooperation: {
      centerName: co?.centerName ?? '',
      centerType: co?.centerType ?? '',
      licenseNumber: co?.licenseNumber ?? '',
      cooperationKind: co?.cooperationKind ?? '',
      activityScope: co?.activityScope ?? '',
      servicesOffered: co?.servicesOffered ?? '',
      capacity: co?.capacity != null ? String(co.capacity) : '',
      contactPhone: co?.contactPhone ?? '',
      website: co?.website ?? '',
      extraNotes: co?.extraNotes ?? '',
    },
    duties: (initial?.duties ?? []).map((d) => ({ dutyType: d.dutyType, customText: d.customText ?? '' })),
    images: (initial?.images ?? []).map((img, i) => ({
      url: img.url,
      alt: img.alt ?? '',
      displayOrder: String(img.displayOrder ?? i + 1),
      isPrimary: img.isPrimary,
    })),
  };
}

/* ============================ Small UI pieces ============================ */

function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-sm font-medium text-slate-600">{label}</label>
      {children}
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-400"
      />
      {label}
    </label>
  );
}

function ReviewRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2 last:border-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="text-sm font-medium text-slate-800">{value ?? '—'}</span>
    </div>
  );
}

/* ============================ Component ============================ */

export default function AdListingForm({ initial, submitting = false, onSubmit, onCancel }: AdListingFormProps) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(() => buildInitialState(initial));
  const [categories, setCategories] = useState<AdCategoryOptionDto[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [services, setServices] = useState<ServiceDefinition[]>([]);

  useEffect(() => {
    setForm(buildInitialState(initial));
  }, [initial]);

  useEffect(() => {
    (async () => {
      try {
        const res = await adAdminService.getCategoryOptions();
        setCategories(res ?? []);
      } catch {
        setCategories([]);
      }
    })();
    (async () => {
      try {
        const res = await listCities();
        setCities(res ?? []);
      } catch {
        setCities([]);
      }
    })();
    (async () => {
      try {
        const res = await serviceCatalogService.getAll();
        setServices(res ?? []);
      } catch {
        setServices([]);
      }
    })();
  }, []);

  const patch = (p: Partial<FormState>) => setForm((prev) => ({ ...prev, ...p }));

  const topCategories = useMemo(
    () => categories.filter((c) => c.parentId == null && (c.adType == null || c.adType === form.type)),
    [categories, form.type],
  );

  const subCategories = useMemo(() => {
    const parentId = form.categoryId ? Number(form.categoryId) : undefined;
    if (!parentId) return [];
    return categories.filter((c) => c.parentId === parentId);
  }, [categories, form.categoryId]);

  /** فهرست استان‌ها: فهرست رسمی کشور + استان‌های موجود در داده‌های شهر + مقدار فعلی (برای ویرایش آگهی‌های قدیمی). */
  const provinceOptions = useMemo(() => {
    const set = new Set<string>(iranProvinces.map((p) => p.name));
    cities.forEach((c) => {
      const p = c.province?.trim();
      if (p) set.add(p);
    });
    const current = form.province.trim();
    if (current) set.add(current);
    return Array.from(set);
  }, [cities, form.province]);

  /** شهرهای وابسته به استان انتخاب‌شده؛ در نبود اطلاعات استان در دیتابیس، تطبیق بر اساس نام انجام می‌شود. */
  const cityOptions = useMemo(() => {
    const province = form.province.trim();
    if (!province) return cities;

    const byProvince = cities.filter((c) => (c.province ?? '').trim() === province);
    if (byProvince.length > 0) return byProvince;

    const names = new Set(getCitiesByProvince(province));
    const byName = cities.filter((c) => names.has(c.name));
    return byName.length > 0 ? byName : cities;
  }, [cities, form.province]);

  const handleTypeChange = (value: AdType) => {
    patch({ type: value, categoryId: '', subCategoryId: '', serviceDefinitionId: '' });
  };

  const handleSubmit = async () => {
    if (!validateStep1()) return;
    const payload = buildPayload();
    await onSubmit(payload);
  };

  const validateStep1 = (): boolean => {
    if (!form.title.trim()) {
      toast.error('عنوان آگهی الزامی است');
      return false;
    }
    if (!form.categoryId) {
      toast.error('انتخاب دسته‌بندی الزامی است');
      return false;
    }
    if (!form.description.trim()) {
      toast.error('توضیحات الزامی است');
      return false;
    }
    return true;
  };

  const goNext = () => {
    if (step === 1 && !validateStep1()) return;
    setStep((s) => Math.min(STEP_TITLES.length, s + 1));
  };
  const goPrev = () => setStep((s) => Math.max(1, s - 1));

  const buildPayload = (): CreateAdListingPayload => {
    const duties: AdDutyInputDto[] = form.duties.map((d) => ({
      dutyType: d.dutyType,
      customText: str(d.customText),
    }));

    const images: AdImageInputDto[] = form.images
      .filter((img) => img.url.trim())
      .map((img, i) => ({
        url: img.url.trim(),
        alt: str(img.alt),
        displayOrder: num(img.displayOrder) ?? i + 1,
        isPrimary: img.isPrimary,
      }));

    const payload: CreateAdListingPayload = {
      title: form.title.trim(),
      slug: str(form.slug) ?? null,
      categoryId: Number(form.categoryId),
      subCategoryId: num(form.subCategoryId) ?? null,
      type: form.type,
      serviceDefinitionId: form.type === AdType.MedicalService ? num(form.serviceDefinitionId) ?? null : null,
      summary: str(form.summary) ?? null,
      description: form.description.trim(),
      featuredImageUrl: str(form.featuredImageUrl) ?? null,
      isFeatured: form.isFeatured,
      isContactPhonePublic: form.isContactPhonePublic,
      validFrom: str(form.validFrom) ?? null,
      expiresAt: str(form.expiresAt) ?? null,
      province: str(form.province) ?? null,
      cityId: num(form.cityId) ?? null,
      region: str(form.region) ?? null,
      neighborhood: str(form.neighborhood) ?? null,
      approximateAddress: str(form.approximateAddress) ?? null,
      advertiserName: str(form.advertiserName) ?? null,
      publicPhone: str(form.publicPhone) ?? null,
      baleUsername: str(form.baleUsername) ?? null,
      internalContactName: str(form.internalContactName) ?? null,
      internalPhone: str(form.internalPhone) ?? null,
      internalFollowUpName: str(form.internalFollowUpName) ?? null,
      internalExtension: str(form.internalExtension) ?? null,
      internalNotes: str(form.internalNotes) ?? null,
      duties,
      images,
    };

    switch (form.type) {
      case AdType.Employment: {
        const e = form.employment;
        payload.employmentDetail = {
          jobTitle: str(e.jobTitle),
          requiredCount: num(e.requiredCount),
          genderRequirement: e.genderRequirement,
          minAge: num(e.minAge),
          maxAge: num(e.maxAge),
          educationLevel: str(e.educationLevel),
          fieldOfStudy: str(e.fieldOfStudy),
          professionalCertificate: str(e.professionalCertificate),
          workExperience: str(e.workExperience),
          skills: str(e.skills),
          cooperationType: e.cooperationType === '' ? undefined : e.cooperationType,
          workingDays: str(e.workingDays),
          shiftStartTime: str(e.shiftStartTime),
          shiftEndTime: str(e.shiftEndTime),
          accommodationProvided: e.accommodationProvided,
          insuranceProvided: e.insuranceProvided,
          benefits: str(e.benefits),
          salaryType: e.salaryType,
          minSalary: num(e.minSalary),
          maxSalary: num(e.maxSalary),
          salaryUnit: e.salaryUnit === '' ? undefined : e.salaryUnit,
          extraNotes: str(e.extraNotes),
        };
        break;
      }
      case AdType.Care: {
        const c = form.care;
        payload.careRecipientDetail = {
          recipientType: c.recipientType,
          gender: c.gender,
          approximateAge: num(c.approximateAge),
          consciousnessLevel: c.consciousnessLevel === '' ? undefined : c.consciousnessLevel,
          mobilityStatus: c.mobilityStatus === '' ? undefined : c.mobilityStatus,
          canWalk: c.canWalk,
          needsWheelchair: c.needsWheelchair,
          needsBedCare: c.needsBedCare,
          needsDiaper: c.needsDiaper,
          nutritionStatus: str(c.nutritionStatus),
          cognitiveStatus: str(c.cognitiveStatus),
          hasAlzheimerOrDementia: c.hasAlzheimerOrDementia,
          needsNightCare: c.needsNightCare,
          needsSpecializedCare: c.needsSpecializedCare,
          recipientCount: num(c.recipientCount),
          extraNotes: str(c.extraNotes),
        };
        break;
      }
      case AdType.MedicalService: {
        const s = form.service;
        payload.serviceDetail = {
          serviceType: str(s.serviceType),
          servicePlace: s.servicePlace === '' ? undefined : s.servicePlace,
          requiredDate: str(s.requiredDate),
          requiredTime: str(s.requiredTime),
          sessionCount: num(s.sessionCount),
          patientStatus: str(s.patientStatus),
          requiredEquipment: str(s.requiredEquipment),
          paymentType: s.paymentType === '' ? undefined : s.paymentType,
          extraNotes: str(s.extraNotes),
        };
        break;
      }
      case AdType.Equipment: {
        const eq = form.equipment;
        payload.equipmentDetail = {
          productName: str(eq.productName),
          brand: str(eq.brand),
          model: str(eq.model),
          condition: eq.condition,
          transactionType: eq.transactionType,
          price: num(eq.price),
          isRentable: eq.isRentable,
          rentDuration: str(eq.rentDuration),
          deliveryTerms: str(eq.deliveryTerms),
          extraNotes: str(eq.extraNotes),
        };
        break;
      }
      case AdType.Cooperation: {
        const co = form.cooperation;
        payload.cooperationDetail = {
          centerName: str(co.centerName),
          centerType: str(co.centerType),
          licenseNumber: str(co.licenseNumber),
          cooperationKind: str(co.cooperationKind),
          activityScope: str(co.activityScope),
          servicesOffered: str(co.servicesOffered),
          capacity: num(co.capacity),
          contactPhone: str(co.contactPhone),
          website: str(co.website),
          extraNotes: str(co.extraNotes),
        };
        break;
      }
      default:
        break;
    }

    return payload;
  };

  /* ------------------- duties / images editors ------------------- */

  const addDuty = () => patch({ duties: [...form.duties, { dutyType: AdDutyType.GeneralCare, customText: '' }] });
  const removeDuty = (index: number) => patch({ duties: form.duties.filter((_, i) => i !== index) });
  const updateDuty = (index: number, p: Partial<DutyRow>) =>
    patch({ duties: form.duties.map((d, i) => (i === index ? { ...d, ...p } : d)) });

  const addImage = () =>
    patch({ images: [...form.images, { url: '', alt: '', displayOrder: String(form.images.length + 1), isPrimary: false }] });
  const removeImage = (index: number) => patch({ images: form.images.filter((_, i) => i !== index) });
  const updateImage = (index: number, p: Partial<ImageRow>) =>
    patch({ images: form.images.map((img, i) => (i === index ? { ...img, ...p } : img)) });

  const DutiesEditor = (
    <div className="mt-4 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-600">وظایف / شرح خدمات</span>
        <Button type="button" variant="outline" size="sm" onClick={addDuty}>
          <Plus className="h-4 w-4" />
          افزودن وظیفه
        </Button>
      </div>
      {form.duties.length === 0 ? (
        <p className="text-xs text-slate-400">وظیفه‌ای ثبت نشده است.</p>
      ) : (
        form.duties.map((duty, index) => (
          <div key={index} className="flex items-end gap-2">
            <Field label="نوع وظیفه" className="w-56">
              <select
                value={duty.dutyType}
                onChange={(e) => updateDuty(index, { dutyType: Number(e.target.value) as AdDutyType })}
                className={inputCls}
              >
                {dutyTypeOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="توضیح تکمیلی" className="flex-1">
              <input
                value={duty.customText}
                onChange={(e) => updateDuty(index, { customText: e.target.value })}
                className={inputCls}
                placeholder="اختیاری"
              />
            </Field>
            <Button type="button" variant="ghost" size="sm" onClick={() => removeDuty(index)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="space-y-6" dir="rtl">
      {/* Step indicator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <ol className="flex flex-wrap items-center gap-2 text-sm">
          {STEP_TITLES.map((title, i) => {
            const n = i + 1;
            const active = n === step;
            const done = n < step;
            return (
              <li key={title} className="flex items-center gap-2">
                <span
                  className={
                    'flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ' +
                    (active
                      ? 'bg-teal-600 text-white'
                      : done
                        ? 'bg-teal-100 text-teal-700'
                        : 'bg-slate-100 text-slate-500')
                  }
                >
                  {n}
                </span>
                <span className={active ? 'font-bold text-slate-800' : 'text-slate-500'}>{title}</span>
                {n < STEP_TITLES.length ? <ChevronLeft className="h-4 w-4 text-slate-300" /> : null}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {/* ======================= Step 1 ======================= */}
        {step === 1 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="عنوان آگهی *" className="sm:col-span-2">
              <input value={form.title} onChange={(e) => patch({ title: e.target.value })} className={inputCls} />
            </Field>
            <Field label="نامک (slug)" hint="خالی بگذارید تا به‌صورت خودکار از دسته، زیردسته و شهر ساخته شود.">
              <input value={form.slug} onChange={(e) => patch({ slug: e.target.value })} className={inputCls} dir="ltr" />
            </Field>
            <Field label="نوع آگهی *">
              <select
                value={form.type}
                onChange={(e) => handleTypeChange(Number(e.target.value) as AdType)}
                className={inputCls}
              >
                {typeOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="دسته‌بندی *">
              <select
                value={form.categoryId}
                onChange={(e) => patch({ categoryId: e.target.value, subCategoryId: '' })}
                className={inputCls}
              >
                <option value="">— انتخاب کنید —</option>
                {topCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="زیر‌دسته‌بندی">
              <select
                value={form.subCategoryId}
                onChange={(e) => patch({ subCategoryId: e.target.value })}
                className={inputCls}
                disabled={subCategories.length === 0}
              >
                <option value="">— انتخاب کنید —</option>
                {subCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </Field>
            {form.type === AdType.MedicalService ? (
              <Field label="خدمت مرجع">
                <select
                  value={form.serviceDefinitionId}
                  onChange={(e) => patch({ serviceDefinitionId: e.target.value })}
                  className={inputCls}
                >
                  <option value="">— انتخاب کنید —</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="خلاصه" className="sm:col-span-2">
              <textarea
                value={form.summary}
                onChange={(e) => patch({ summary: e.target.value })}
                rows={2}
                className={inputCls}
              />
            </Field>
            <Field label="توضیحات *" className="sm:col-span-2">
              <textarea
                value={form.description}
                onChange={(e) => patch({ description: e.target.value })}
                rows={6}
                className={inputCls}
              />
            </Field>
            <Field label="تاریخ اعتبار از">
              <JalaliDateInput
                value={form.validFrom}
                onChange={(v) => patch({ validFrom: v })}
                includeTime
                placeholder="انتخاب تاریخ و ساعت"
              />
            </Field>
            <Field label="تاریخ انقضا">
              <JalaliDateInput
                value={form.expiresAt}
                onChange={(v) => patch({ expiresAt: v })}
                includeTime
                placeholder="انتخاب تاریخ و ساعت"
              />
            </Field>
            <div className="flex items-center gap-6 sm:col-span-2">
              <CheckField label="آگهی ویژه" checked={form.isFeatured} onChange={(v) => patch({ isFeatured: v })} />
              <CheckField
                label="نمایش عمومی شماره تماس"
                checked={form.isContactPhonePublic}
                onChange={(v) => patch({ isContactPhonePublic: v })}
              />
            </div>
          </div>
        ) : null}

        {/* ======================= Step 2 ======================= */}
        {step === 2 ? (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="استان">
                <select
                  value={form.province}
                  onChange={(e) => patch({ province: e.target.value, cityId: '' })}
                  className={inputCls}
                >
                  <option value="">— انتخاب کنید —</option>
                  {provinceOptions.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="شهر" hint="پس از انتخاب استان، فهرست شهرهای همان استان نمایش داده می‌شود.">
                <select
                  value={form.cityId}
                  onChange={(e) => patch({ cityId: e.target.value })}
                  className={inputCls}
                >
                  <option value="">— انتخاب کنید —</option>
                  {cityOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="منطقه">
                <input value={form.region} onChange={(e) => patch({ region: e.target.value })} className={inputCls} />
              </Field>
              <Field label="محله">
                <input
                  value={form.neighborhood}
                  onChange={(e) => patch({ neighborhood: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="آدرس تقریبی" className="sm:col-span-2">
                <input
                  value={form.approximateAddress}
                  onChange={(e) => patch({ approximateAddress: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="نام آگهی‌دهنده">
                <input
                  value={form.advertiserName}
                  onChange={(e) => patch({ advertiserName: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="شماره تماس عمومی">
                <input
                  value={form.publicPhone}
                  onChange={(e) => patch({ publicPhone: e.target.value })}
                  className={inputCls}
                  dir="ltr"
                />
              </Field>
              <Field
                label="نام کاربری بله"
                hint="برای نمایش دکمه گفت‌وگوی مستقیم در بله؛ بدون @ وارد کنید (مثال: SalmandyarSupport)."
              >
                <input
                  value={form.baleUsername}
                  onChange={(e) => patch({ baleUsername: e.target.value })}
                  className={inputCls}
                  dir="ltr"
                  placeholder="username"
                />
              </Field>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <h4 className="mb-3 text-sm font-bold text-amber-800">اطلاعات تماس و پیگیری (فقط برای پرسنل/داخلی)</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="نام رابط داخلی">
                  <input
                    value={form.internalContactName}
                    onChange={(e) => patch({ internalContactName: e.target.value })}
                    className={inputCls}
                  />
                </Field>
                <Field label="تلفن داخلی">
                  <input
                    value={form.internalPhone}
                    onChange={(e) => patch({ internalPhone: e.target.value })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="نام پیگیر">
                  <input
                    value={form.internalFollowUpName}
                    onChange={(e) => patch({ internalFollowUpName: e.target.value })}
                    className={inputCls}
                  />
                </Field>
                <Field label="داخلی">
                  <input
                    value={form.internalExtension}
                    onChange={(e) => patch({ internalExtension: e.target.value })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="یادداشت داخلی" className="sm:col-span-2">
                  <textarea
                    value={form.internalNotes}
                    onChange={(e) => patch({ internalNotes: e.target.value })}
                    rows={3}
                    className={inputCls}
                  />
                </Field>
              </div>
            </div>
          </div>
        ) : null}

        {/* ======================= Step 3 ======================= */}
        {step === 3 ? (
          <div>
            <h3 className="mb-4 text-base font-bold text-slate-800">
              جزئیات تخصصی — {AdTypeLabels[form.type]}
            </h3>

            {form.type === AdType.Employment ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="عنوان شغلی">
                  <input
                    value={form.employment.jobTitle}
                    onChange={(e) => patch({ employment: { ...form.employment, jobTitle: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="تعداد مورد نیاز">
                  <input
                    type="number"
                    value={form.employment.requiredCount}
                    onChange={(e) => patch({ employment: { ...form.employment, requiredCount: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="جنسیت">
                  <select
                    value={form.employment.genderRequirement}
                    onChange={(e) =>
                      patch({
                        employment: { ...form.employment, genderRequirement: Number(e.target.value) as AdGenderRequirement },
                      })
                    }
                    className={inputCls}
                  >
                    {genderOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="حداقل سن">
                  <input
                    type="number"
                    value={form.employment.minAge}
                    onChange={(e) => patch({ employment: { ...form.employment, minAge: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="حداکثر سن">
                  <input
                    type="number"
                    value={form.employment.maxAge}
                    onChange={(e) => patch({ employment: { ...form.employment, maxAge: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="مقطع تحصیلی">
                  <input
                    value={form.employment.educationLevel}
                    onChange={(e) => patch({ employment: { ...form.employment, educationLevel: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="رشته تحصیلی">
                  <input
                    value={form.employment.fieldOfStudy}
                    onChange={(e) => patch({ employment: { ...form.employment, fieldOfStudy: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="گواهی حرفه‌ای">
                  <input
                    value={form.employment.professionalCertificate}
                    onChange={(e) =>
                      patch({ employment: { ...form.employment, professionalCertificate: e.target.value } })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="سابقه کار">
                  <input
                    value={form.employment.workExperience}
                    onChange={(e) => patch({ employment: { ...form.employment, workExperience: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="مهارت‌ها">
                  <input
                    value={form.employment.skills}
                    onChange={(e) => patch({ employment: { ...form.employment, skills: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="نوع همکاری">
                  <select
                    value={form.employment.cooperationType}
                    onChange={(e) =>
                      patch({
                        employment: {
                          ...form.employment,
                          cooperationType: e.target.value === '' ? '' : (Number(e.target.value) as AdCooperationType),
                        },
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">— نامشخص —</option>
                    {cooperationTypeOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="روزهای کاری">
                  <input
                    value={form.employment.workingDays}
                    onChange={(e) => patch({ employment: { ...form.employment, workingDays: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="ساعت شروع شیفت">
                  <input
                    value={form.employment.shiftStartTime}
                    onChange={(e) => patch({ employment: { ...form.employment, shiftStartTime: e.target.value } })}
                    className={inputCls}
                    placeholder="مثلاً 08:00"
                    dir="ltr"
                  />
                </Field>
                <Field label="ساعت پایان شیفت">
                  <input
                    value={form.employment.shiftEndTime}
                    onChange={(e) => patch({ employment: { ...form.employment, shiftEndTime: e.target.value } })}
                    className={inputCls}
                    placeholder="مثلاً 16:00"
                    dir="ltr"
                  />
                </Field>
                <Field label="نوع حقوق">
                  <select
                    value={form.employment.salaryType}
                    onChange={(e) =>
                      patch({
                        employment: { ...form.employment, salaryType: Number(e.target.value) as AdSalaryType },
                      })
                    }
                    className={inputCls}
                  >
                    {salaryTypeOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="حداقل حقوق (تومان)">
                  <input
                    type="number"
                    value={form.employment.minSalary}
                    onChange={(e) => patch({ employment: { ...form.employment, minSalary: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="حداکثر حقوق (تومان)">
                  <input
                    type="number"
                    value={form.employment.maxSalary}
                    onChange={(e) => patch({ employment: { ...form.employment, maxSalary: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="واحد حقوق">
                  <select
                    value={form.employment.salaryUnit}
                    onChange={(e) =>
                      patch({
                        employment: {
                          ...form.employment,
                          salaryUnit: e.target.value === '' ? '' : (Number(e.target.value) as AdSalaryUnit),
                        },
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">— نامشخص —</option>
                    {salaryUnitOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="مزایا">
                  <input
                    value={form.employment.benefits}
                    onChange={(e) => patch({ employment: { ...form.employment, benefits: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <div className="flex items-center gap-6 sm:col-span-2 lg:col-span-3">
                  <CheckField
                    label="امکان اسکان"
                    checked={form.employment.accommodationProvided}
                    onChange={(v) => patch({ employment: { ...form.employment, accommodationProvided: v } })}
                  />
                  <CheckField
                    label="بیمه"
                    checked={form.employment.insuranceProvided}
                    onChange={(v) => patch({ employment: { ...form.employment, insuranceProvided: v } })}
                  />
                </div>
                <Field label="توضیحات تکمیلی" className="sm:col-span-2 lg:col-span-3">
                  <textarea
                    value={form.employment.extraNotes}
                    onChange={(e) => patch({ employment: { ...form.employment, extraNotes: e.target.value } })}
                    rows={3}
                    className={inputCls}
                  />
                </Field>
              </div>
            ) : null}

            {form.type === AdType.Care ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="نوع گیرنده مراقبت">
                  <select
                    value={form.care.recipientType}
                    onChange={(e) =>
                      patch({ care: { ...form.care, recipientType: Number(e.target.value) as AdCareRecipientType } })
                    }
                    className={inputCls}
                  >
                    {recipientTypeOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="جنسیت">
                  <select
                    value={form.care.gender}
                    onChange={(e) =>
                      patch({ care: { ...form.care, gender: Number(e.target.value) as AdGenderRequirement } })
                    }
                    className={inputCls}
                  >
                    {genderOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="سن تقریبی">
                  <input
                    type="number"
                    value={form.care.approximateAge}
                    onChange={(e) => patch({ care: { ...form.care, approximateAge: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="سطح هوشیاری">
                  <select
                    value={form.care.consciousnessLevel}
                    onChange={(e) =>
                      patch({
                        care: {
                          ...form.care,
                          consciousnessLevel: e.target.value === '' ? '' : (Number(e.target.value) as AdConsciousnessLevel),
                        },
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">— نامشخص —</option>
                    {consciousnessOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="وضعیت تحرک">
                  <select
                    value={form.care.mobilityStatus}
                    onChange={(e) =>
                      patch({
                        care: {
                          ...form.care,
                          mobilityStatus: e.target.value === '' ? '' : (Number(e.target.value) as AdMobilityStatus),
                        },
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">— نامشخص —</option>
                    {mobilityOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="تعداد گیرنده مراقبت">
                  <input
                    type="number"
                    value={form.care.recipientCount}
                    onChange={(e) => patch({ care: { ...form.care, recipientCount: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="وضعیت تغذیه">
                  <input
                    value={form.care.nutritionStatus}
                    onChange={(e) => patch({ care: { ...form.care, nutritionStatus: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="وضعیت شناختی">
                  <input
                    value={form.care.cognitiveStatus}
                    onChange={(e) => patch({ care: { ...form.care, cognitiveStatus: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:col-span-2 lg:col-span-3">
                  <CheckField label="توان راه رفتن" checked={form.care.canWalk} onChange={(v) => patch({ care: { ...form.care, canWalk: v } })} />
                  <CheckField label="نیاز به ویلچر" checked={form.care.needsWheelchair} onChange={(v) => patch({ care: { ...form.care, needsWheelchair: v } })} />
                  <CheckField label="نیاز به مراقبت در بستر" checked={form.care.needsBedCare} onChange={(v) => patch({ care: { ...form.care, needsBedCare: v } })} />
                  <CheckField label="نیاز به پوشک" checked={form.care.needsDiaper} onChange={(v) => patch({ care: { ...form.care, needsDiaper: v } })} />
                  <CheckField label="آلزایمر/دمانس" checked={form.care.hasAlzheimerOrDementia} onChange={(v) => patch({ care: { ...form.care, hasAlzheimerOrDementia: v } })} />
                  <CheckField label="نیاز به مراقبت شبانه" checked={form.care.needsNightCare} onChange={(v) => patch({ care: { ...form.care, needsNightCare: v } })} />
                  <CheckField label="نیاز به مراقبت تخصصی" checked={form.care.needsSpecializedCare} onChange={(v) => patch({ care: { ...form.care, needsSpecializedCare: v } })} />
                </div>
                <Field label="توضیحات تکمیلی" className="sm:col-span-2 lg:col-span-3">
                  <textarea
                    value={form.care.extraNotes}
                    onChange={(e) => patch({ care: { ...form.care, extraNotes: e.target.value } })}
                    rows={3}
                    className={inputCls}
                  />
                </Field>
              </div>
            ) : null}

            {form.type === AdType.MedicalService ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="نوع خدمت">
                  <input
                    value={form.service.serviceType}
                    onChange={(e) => patch({ service: { ...form.service, serviceType: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="محل ارائه خدمت">
                  <select
                    value={form.service.servicePlace}
                    onChange={(e) =>
                      patch({
                        service: {
                          ...form.service,
                          servicePlace: e.target.value === '' ? '' : (Number(e.target.value) as AdServicePlace),
                        },
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">— نامشخص —</option>
                    {servicePlaceOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="تاریخ مورد نیاز">
                  <JalaliDateInput
                    value={form.service.requiredDate}
                    onChange={(v) => patch({ service: { ...form.service, requiredDate: v } })}
                    placeholder="انتخاب تاریخ"
                  />
                </Field>
                <Field label="ساعت مورد نیاز">
                  <input
                    value={form.service.requiredTime}
                    onChange={(e) => patch({ service: { ...form.service, requiredTime: e.target.value } })}
                    className={inputCls}
                    placeholder="مثلاً 10:30"
                    dir="ltr"
                  />
                </Field>
                <Field label="تعداد جلسه">
                  <input
                    type="number"
                    value={form.service.sessionCount}
                    onChange={(e) => patch({ service: { ...form.service, sessionCount: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="وضعیت بیمار">
                  <input
                    value={form.service.patientStatus}
                    onChange={(e) => patch({ service: { ...form.service, patientStatus: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="تجهیزات مورد نیاز" className="sm:col-span-2">
                  <input
                    value={form.service.requiredEquipment}
                    onChange={(e) => patch({ service: { ...form.service, requiredEquipment: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="نحوه پرداخت">
                  <select
                    value={form.service.paymentType}
                    onChange={(e) =>
                      patch({
                        service: {
                          ...form.service,
                          paymentType: e.target.value === '' ? '' : (Number(e.target.value) as AdPaymentType),
                        },
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">— نامشخص —</option>
                    {paymentTypeOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="توضیحات تکمیلی" className="sm:col-span-2 lg:col-span-3">
                  <textarea
                    value={form.service.extraNotes}
                    onChange={(e) => patch({ service: { ...form.service, extraNotes: e.target.value } })}
                    rows={3}
                    className={inputCls}
                  />
                </Field>
              </div>
            ) : null}

            {form.type === AdType.Equipment ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="نام محصول">
                  <input
                    value={form.equipment.productName}
                    onChange={(e) => patch({ equipment: { ...form.equipment, productName: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="برند">
                  <input
                    value={form.equipment.brand}
                    onChange={(e) => patch({ equipment: { ...form.equipment, brand: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="مدل">
                  <input
                    value={form.equipment.model}
                    onChange={(e) => patch({ equipment: { ...form.equipment, model: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="وضعیت کالا">
                  <select
                    value={form.equipment.condition}
                    onChange={(e) =>
                      patch({
                        equipment: { ...form.equipment, condition: Number(e.target.value) as AdEquipmentCondition },
                      })
                    }
                    className={inputCls}
                  >
                    {equipmentConditionOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="نوع معامله">
                  <select
                    value={form.equipment.transactionType}
                    onChange={(e) =>
                      patch({
                        equipment: {
                          ...form.equipment,
                          transactionType: Number(e.target.value) as AdEquipmentTransactionType,
                        },
                      })
                    }
                    className={inputCls}
                  >
                    {equipmentTransactionOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="قیمت (تومان)">
                  <input
                    type="number"
                    value={form.equipment.price}
                    onChange={(e) => patch({ equipment: { ...form.equipment, price: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="مدت اجاره">
                  <input
                    value={form.equipment.rentDuration}
                    onChange={(e) => patch({ equipment: { ...form.equipment, rentDuration: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="شرایط تحویل" className="sm:col-span-2">
                  <input
                    value={form.equipment.deliveryTerms}
                    onChange={(e) => patch({ equipment: { ...form.equipment, deliveryTerms: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <div className="flex items-center sm:col-span-2 lg:col-span-3">
                  <CheckField
                    label="امکان اجاره"
                    checked={form.equipment.isRentable}
                    onChange={(v) => patch({ equipment: { ...form.equipment, isRentable: v } })}
                  />
                </div>
                <Field label="توضیحات تکمیلی" className="sm:col-span-2 lg:col-span-3">
                  <textarea
                    value={form.equipment.extraNotes}
                    onChange={(e) => patch({ equipment: { ...form.equipment, extraNotes: e.target.value } })}
                    rows={3}
                    className={inputCls}
                  />
                </Field>
              </div>
            ) : null}

            {form.type === AdType.Cooperation ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="نام مرکز">
                  <input
                    value={form.cooperation.centerName}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, centerName: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="نوع مرکز">
                  <input
                    value={form.cooperation.centerType}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, centerType: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="شماره پروانه">
                  <input
                    value={form.cooperation.licenseNumber}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, licenseNumber: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="نوع همکاری">
                  <input
                    value={form.cooperation.cooperationKind}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, cooperationKind: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="حوزه فعالیت">
                  <input
                    value={form.cooperation.activityScope}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, activityScope: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="ظرفیت">
                  <input
                    type="number"
                    value={form.cooperation.capacity}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, capacity: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="خدمات ارائه‌شده" className="sm:col-span-2">
                  <input
                    value={form.cooperation.servicesOffered}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, servicesOffered: e.target.value } })}
                    className={inputCls}
                  />
                </Field>
                <Field label="تلفن تماس">
                  <input
                    value={form.cooperation.contactPhone}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, contactPhone: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="وب‌سایت">
                  <input
                    value={form.cooperation.website}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, website: e.target.value } })}
                    className={inputCls}
                    dir="ltr"
                  />
                </Field>
                <Field label="توضیحات تکمیلی" className="sm:col-span-2 lg:col-span-3">
                  <textarea
                    value={form.cooperation.extraNotes}
                    onChange={(e) => patch({ cooperation: { ...form.cooperation, extraNotes: e.target.value } })}
                    rows={3}
                    className={inputCls}
                  />
                </Field>
              </div>
            ) : null}

            {form.type === AdType.Employment || form.type === AdType.Care || form.type === AdType.MedicalService
              ? DutiesEditor
              : null}
          </div>
        ) : null}

        {/* ======================= Step 4 ======================= */}
        {step === 4 ? (
          <div className="space-y-4">
            <MediaField
              label="تصویر شاخص"
              value={form.featuredImageUrl || null}
              onChange={(url) => patch({ featuredImageUrl: url ?? '' })}
              imagesOnly
              hint="از کتابخانه رسانه انتخاب کنید یا فایل جدید آپلود کنید؛ قواعد مدیریت رسانه اعمال می‌شود."
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">تصاویر آگهی</span>
                <Button type="button" variant="outline" size="sm" onClick={addImage}>
                  <Plus className="h-4 w-4" />
                  افزودن تصویر
                </Button>
              </div>
              {form.images.length === 0 ? (
                <p className="text-xs text-slate-400">تصویری ثبت نشده است.</p>
              ) : (
                form.images.map((img, index) => (
                  <div key={index} className="flex items-end gap-2">
                    <Field label="آدرس تصویر" className="flex-1">
                      <input
                        value={img.url}
                        onChange={(e) => updateImage(index, { url: e.target.value })}
                        className={inputCls}
                        dir="ltr"
                        placeholder="https://..."
                      />
                    </Field>
                    <Field label="متن جایگزین" className="w-40">
                      <input
                        value={img.alt}
                        onChange={(e) => updateImage(index, { alt: e.target.value })}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="ترتیب" className="w-24">
                      <input
                        type="number"
                        value={img.displayOrder}
                        onChange={(e) => updateImage(index, { displayOrder: e.target.value })}
                        className={inputCls}
                        dir="ltr"
                      />
                    </Field>
                    <label className="flex h-[38px] items-center gap-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={img.isPrimary}
                        onChange={(e) => updateImage(index, { isPrimary: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-400"
                      />
                      اصلی
                    </label>
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeImage(index)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}

        {/* ======================= Step 5 ======================= */}
        {step === 5 ? (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-800">بازبینی اطلاعات</h3>
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <ReviewRow label="عنوان" value={form.title || '—'} />
              <ReviewRow label="نوع" value={AdTypeLabels[form.type]} />
              <ReviewRow
                label="دسته‌بندی"
                value={categories.find((c) => String(c.id) === form.categoryId)?.title ?? '—'}
              />
              <ReviewRow label="خلاصه" value={form.summary || '—'} />
              <ReviewRow label="توضیحات" value={form.description || '—'} />
              <ReviewRow label="آگهی ویژه" value={form.isFeatured ? 'بله' : 'خیر'} />
              <ReviewRow label="نمایش عمومی تلفن" value={form.isContactPhonePublic ? 'بله' : 'خیر'} />
              <ReviewRow label="استان" value={form.province || '—'} />
              <ReviewRow label="شهر" value={cities.find((c) => String(c.id) === form.cityId)?.name ?? '—'} />
              <ReviewRow label="آگهی‌دهنده" value={form.advertiserName || '—'} />
              <ReviewRow label="تلفن عمومی" value={form.publicPhone || '—'} />
              <ReviewRow label="تصویر شاخص" value={form.featuredImageUrl || '—'} />
              <ReviewRow label="تعداد تصاویر" value={form.images.filter((i) => i.url.trim()).length} />
              <ReviewRow label="تعداد وظایف" value={form.duties.length} />
            </div>
          </div>
        ) : null}
      </div>

      {/* Footer navigation */}
      <div className="flex items-center justify-between gap-2">
        <div>
          {onCancel ? (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={submitting}>
              انصراف
            </Button>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {step > 1 ? (
            <Button type="button" variant="outline" size="sm" onClick={goPrev} disabled={submitting}>
              <ChevronRight className="h-4 w-4" />
              مرحله قبل
            </Button>
          ) : null}
          {step < STEP_TITLES.length ? (
            <Button type="button" variant="primary" size="sm" onClick={goNext}>
              مرحله بعد
              <ChevronLeft className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="button" variant="primary" size="sm" onClick={handleSubmit} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              ذخیره آگهی
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
