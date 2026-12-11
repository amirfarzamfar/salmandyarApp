'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import {
  Plus,
  Eye,
  ArrowLeft,
  Save,
  FileText,
  Tag,
  Stethoscope,
  BarChart3,
  ListTodo,
  AlertCircle,
  CheckCircle2,
  X,
  FileEdit,
  Sparkles,
  Search as SearchIcon,
  Loader2,
  Check,
  RotateCcw,
  SaveAll,
  ExternalLink,
  History,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/progress';
import adminContentApi, {
  type AuthorListItem,
  type CreateDiseasePayload,
} from '@/lib/content-admin-api';
import RichTextEditor from '@/components/admin/content/RichTextEditor';
import FeaturedImageUploader from '@/components/admin/content/FeaturedImageUploader';
import { safeNumber, formatJalaliDateTime } from '@/lib/utils';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
type ApiErrorShape = { response?: { data?: { message?: string } }; message?: string };

type SectionKey =
  | 'definition'
  | 'causes'
  | 'symptoms'
  | 'riskFactors'
  | 'diagnosis'
  | 'treatment'
  | 'prevention'
  | 'homeCareInstructions'
  | 'complications'
  | 'prognosis';

const SECTION_DEFS: { key: SectionKey; label: string; placeholder: string }[] = [
  { key: 'definition', label: 'تعریف بیماری', placeholder: 'توضیح دهید این بیماری چیست و چه ماهیتی دارد...' },
  { key: 'causes', label: 'علل و عوامل ایجاد', placeholder: 'علل و دلایل بروز بیماری...' },
  { key: 'symptoms', label: 'علائم و نشانه‌ها', placeholder: 'مهم‌ترین علائم و نشانه‌های بیماری...' },
  { key: 'riskFactors', label: 'عوامل خطر', placeholder: 'چه عواملی ریسک ابتلا را افزایش می‌دهند؟' },
  { key: 'diagnosis', label: 'روش‌های تشخیص', placeholder: 'آزمایش‌ها و روش‌های تشخیصی...' },
  { key: 'treatment', label: 'درمان و مراقبت', placeholder: 'گزینه‌های درمانی و مراقبتی...' },
  { key: 'prevention', label: 'پیشگیری', placeholder: 'راه‌های پیشگیری از بیماری...' },
  { key: 'homeCareInstructions', label: 'مراقبت در منزل', placeholder: 'توصیه‌های مراقبت در منزل برای بیمار و خانواده...' },
  { key: 'complications', label: 'عوارض', placeholder: 'عوارض احتمالی در صورت عدم درمان...' },
  { key: 'prognosis', label: 'پیش‌آگهی', placeholder: 'روند و پیش‌آگهی بیماری...' },
];

const emptySections: Record<SectionKey, string> = {
  definition: '', causes: '', symptoms: '', riskFactors: '', diagnosis: '',
  treatment: '', prevention: '', homeCareInstructions: '', complications: '', prognosis: '',
};

const normalizeSlug = (value: string) =>
  (value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s\u200c]+/g, '-')
    .replace(/[^a-z0-9\-آ-ی]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

const faToDigits = (num: number | string) =>
  String(num).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** تشخیص مسیر فایل/پوشه تا مسیر پروژه به‌عنوان نام بیماری ارسال نشود. */
const looksLikeFilePath = (value: string) =>
  /(^[A-Za-z]:[\\/])|([\\/](Users|home|Desktop|AppData|salmandyar)[\\/])/i.test((value || '').trim());

export default function CreateDiseasePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editIdRaw = searchParams.get('edit');
  const editId = safeNumber(editIdRaw, 0) || null;

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [sections, setSections] = useState<Record<SectionKey, string>>({ ...emptySections });

  const [icd10Code, setIcd10Code] = useState('');
  const [severityLevel, setSeverityLevel] = useState<string>('');
  const [prevalenceRank, setPrevalenceRank] = useState<string>('');
  const [displayOrder, setDisplayOrder] = useState<string>('0');
  const [requiresImmediate, setRequiresImmediate] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [focusKeyword, setFocusKeyword] = useState('');
  const [keywords, setKeywords] = useState<string[]>([]);
  const [canonicalUrl, setCanonicalUrl] = useState('');

  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [ogImageUrl, setOgImageUrl] = useState('');
  const [medicalReviewerId, setMedicalReviewerId] = useState('');
  const [reviewers, setReviewers] = useState<AuthorListItem[]>([]);

  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [loadingDisease, setLoadingDisease] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadLockRef = useRef(false);
  const aliveRef = useRef(true);

  const [submitting, setSubmitting] = useState(false);
  const [saveLock, setSaveLock] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const initialSnapshotRef = useRef<string | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    adminContentApi.listAuthors()
      .then((data) => {
        if (!alive) return;
        setReviewers((data ?? []).filter((a) => a.isMedicalReviewer));
      })
      .catch(() => { if (alive) setReviewers([]); });
    return () => { alive = false; };
  }, []);

  const captureSnapshot = useCallback(() => {
    return JSON.stringify({
      name, slug, shortDescription, sections, icd10Code, severityLevel, prevalenceRank,
      displayOrder, requiresImmediate, isActive, metaTitle, metaDescription, focusKeyword,
      keywords, canonicalUrl, coverImageUrl, ogImageUrl, medicalReviewerId,
    });
  }, [name, slug, shortDescription, sections, icd10Code, severityLevel, prevalenceRank,
      displayOrder, requiresImmediate, isActive, metaTitle, metaDescription, focusKeyword,
      keywords, canonicalUrl, coverImageUrl, ogImageUrl, medicalReviewerId]);

  useEffect(() => {
    if (editId) return;
    if (initialSnapshotRef.current !== null) return;
    const t = window.setTimeout(() => { initialSnapshotRef.current = captureSnapshot(); }, 0);
    return () => window.clearTimeout(t);
  }, [editId, captureSnapshot]);

  useEffect(() => {
    const snap = captureSnapshot();
    if (initialSnapshotRef.current !== null && snap !== initialSnapshotRef.current) {
      setHasUnsavedChanges(true);
    }
  }, [captureSnapshot]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges && saveStatus !== 'saving') {
        e.preventDefault();
        e.returnValue = 'تغییرات ذخیره نشده‌اند. آیا مطمئن هستید می‌خواهید از صفحه خارج شوید؟';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges, saveStatus]);

  const loadDiseaseForEdit = useCallback(async (id: number) => {
    if (loadLockRef.current) return;
    loadLockRef.current = true;
    setLoadingDisease(true);
    setLoadError(null);
    try {
      const data = await adminContentApi.getDisease(id);
      if (!aliveRef.current || !data) return;
      setName(data.name ?? '');
      setSlug(data.slug ?? '');
      setShortDescription(data.shortDescription ?? '');
      setSections({
        definition: data.definition ?? '',
        causes: data.causes ?? '',
        symptoms: data.symptoms ?? '',
        riskFactors: data.riskFactors ?? '',
        diagnosis: data.diagnosis ?? '',
        treatment: data.treatment ?? '',
        prevention: data.prevention ?? '',
        homeCareInstructions: data.homeCareInstructions ?? '',
        complications: data.complications ?? '',
        prognosis: data.prognosis ?? '',
      });
      setIcd10Code(data.icd10Code ?? '');
      setSeverityLevel(data.severityLevel != null ? String(data.severityLevel) : '');
      setPrevalenceRank(data.prevalenceRank != null ? String(data.prevalenceRank) : '');
      setDisplayOrder(String(data.displayOrder ?? 0));
      setRequiresImmediate(!!data.requiresImmediateMedicalAttention);
      setIsActive(data.isActive !== false);
      setMetaTitle(data.metaTitle ?? '');
      setMetaDescription(data.metaDescription ?? '');
      setFocusKeyword(data.primaryKeyword ?? '');
      setCanonicalUrl(data.canonicalUrl ?? '');
      setCoverImageUrl(data.coverImageUrl ?? '');
      setOgImageUrl(data.ogImageUrl ?? '');
      setMedicalReviewerId(data.medicalReviewerId ? String(data.medicalReviewerId) : '');
      setLastUpdatedAt(data.updatedAt ?? data.createdAt ?? null);
      try {
        const raw = data.secondaryKeywordsJson;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setKeywords(parsed.filter(Boolean).map(String));
        }
      } catch { /* ignore */ }
      window.setTimeout(() => {
        if (!aliveRef.current) return;
        initialSnapshotRef.current = JSON.stringify({
          name: data.name ?? '', slug: data.slug ?? '', shortDescription: data.shortDescription ?? '',
          sections: {
            definition: data.definition ?? '', causes: data.causes ?? '', symptoms: data.symptoms ?? '',
            riskFactors: data.riskFactors ?? '', diagnosis: data.diagnosis ?? '', treatment: data.treatment ?? '',
            prevention: data.prevention ?? '', homeCareInstructions: data.homeCareInstructions ?? '',
            complications: data.complications ?? '', prognosis: data.prognosis ?? '',
          },
          icd10Code: data.icd10Code ?? '',
          severityLevel: data.severityLevel != null ? String(data.severityLevel) : '',
          prevalenceRank: data.prevalenceRank != null ? String(data.prevalenceRank) : '',
          displayOrder: String(data.displayOrder ?? 0),
          requiresImmediate: !!data.requiresImmediateMedicalAttention,
          isActive: data.isActive !== false,
          metaTitle: data.metaTitle ?? '', metaDescription: data.metaDescription ?? '',
          focusKeyword: data.primaryKeyword ?? '', keywords: data.secondaryKeywordsJson ? keywords : [],
          canonicalUrl: data.canonicalUrl ?? '', coverImageUrl: data.coverImageUrl ?? '',
          ogImageUrl: data.ogImageUrl ?? '',
          medicalReviewerId: data.medicalReviewerId ? String(data.medicalReviewerId) : '',
        });
        setHasUnsavedChanges(false);
      }, 0);
      toast.success('اطلاعات بیماری برای ویرایش بارگذاری شد');
    } catch (err: unknown) {
      if (!aliveRef.current) return;
      const e = err as ApiErrorShape;
      const msg = e?.response?.data?.message ?? e?.message ?? 'خطا در بارگذاری بیماری';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoadingDisease(false);
      loadLockRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!editId) return;
    const id = editId;
    const t = window.setTimeout(() => loadDiseaseForEdit(id), 0);
    return () => window.clearTimeout(t);
  }, [editId, loadDiseaseForEdit]);

  const totalWordCount = useMemo(() => {
    const all = [shortDescription, ...Object.values(sections)].join(' ');
    return all.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter((w) => w.length).length;
  }, [shortDescription, sections]);

  const [seoScore, seoSuggestions] = useMemo(() => {
    let score = 30;
    const suggestions: { text: string; ok: boolean }[] = [];

    const nameOk = name.trim().length >= 10 && name.trim().length <= 70;
    if (nameOk) {
      score += 12;
      suggestions.push({ text: 'طول نام بیماری در محدوده ایده‌آل است', ok: true });
    } else {
      suggestions.push({
        text: name.trim().length < 10 ? 'نام بیماری کوتاه‌تر از حد ایده‌آل است' : 'نام بیماری طولانی‌تر از حد ایده‌آل است',
        ok: false,
      });
    }

    const slugOk = slug.trim().length >= 5 && slug.trim().length <= 80;
    if (slugOk) {
      score += 8;
      suggestions.push({ text: 'نامک مناسب و خوانا تعریف شده است', ok: true });
    } else {
      suggestions.push({ text: 'نامک کوتاه یا طولانی است و بهینه نیست', ok: false });
    }

    const descOk = shortDescription.trim().length >= 80 && shortDescription.trim().length <= 300;
    if (descOk) {
      score += 12;
      suggestions.push({ text: 'خلاصه در محدوده ایده‌آل است', ok: true });
    } else {
      suggestions.push({ text: 'خلاصه‌ی کوتاه بین ۸۰ تا ۳۰۰ کاراکتر داشته باشد', ok: false });
    }

    const contentOk = totalWordCount >= 400;
    if (contentOk) {
      score += totalWordCount >= 1000 ? 20 : 14;
      suggestions.push({ text: totalWordCount >= 1000 ? 'محتوای پزشکی جامع (مناسب سئو عمیق)' : 'طول محتوا قابل قبول است', ok: true });
    } else {
      suggestions.push({ text: 'حداقل ۴۰۰ کلمه محتوای پزشکی بنویسید', ok: false });
    }

    if (coverImageUrl) {
      score += 8;
      suggestions.push({ text: 'تصویر شاخص تعریف شده است', ok: true });
    } else {
      suggestions.push({ text: 'تصویر شاخص بیماری را تعریف کنید', ok: false });
    }

    if (focusKeyword.trim().length >= 3) {
      score += 6;
      suggestions.push({ text: 'کلمه کلیدی اصلی تعریف شده است', ok: true });
    } else {
      suggestions.push({ text: 'کلمه کلیدی اصلی را مشخص کنید', ok: false });
    }

    if (keywords.length >= 3) {
      score += 4;
      suggestions.push({ text: 'کلمات کلیدی فرعی کافی تعریف شده‌اند', ok: true });
    } else {
      suggestions.push({ text: 'حداقل ۳ کلمه کلیدی فرعی اضافه کنید', ok: false });
    }

    if (icd10Code.trim()) {
      score += 4;
      suggestions.push({ text: 'کد ICD-10 ثبت شده است', ok: true });
    } else {
      suggestions.push({ text: 'کد ICD-10 بیماری را ثبت کنید', ok: false });
    }

    score = Math.min(100, score);
    return [score, suggestions] as const;
  }, [name, slug, shortDescription, totalWordCount, coverImageUrl, focusKeyword, keywords.length, icd10Code]);

  const handleAutoSlug = () => {
    if (!name.trim()) {
      toast('ابتدا نام بیماری را وارد کنید', { icon: '📝' });
      return;
    }
    setSlug(normalizeSlug(name));
    toast.success('نامک از نام بیماری ساخته شد');
  };

  const handleAddKeyword = () => {
    const kw = focusKeyword.trim();
    if (!kw) return;
    if (!keywords.includes(kw)) {
      setKeywords([...keywords, kw]);
      toast.success('کلمه کلیدی اضافه شد');
    }
    setFocusKeyword('');
  };

  const handleRemoveKeyword = (kw: string) => {
    setKeywords(keywords.filter((k) => k !== kw));
  };

  const setSection = (key: SectionKey, value: string) =>
    setSections((prev) => ({ ...prev, [key]: value }));

  const resolvePayload = (overrideActive?: boolean): CreateDiseasePayload => {
    const effectiveSlug = normalizeSlug(slug || name) || `disease-${Date.now()}`;
    const trimmedKeywords = keywords.filter(Boolean);
    return {
      name: name.trim(),
      slug: effectiveSlug,
      shortDescription: shortDescription.trim() || null,
      definition: sections.definition || null,
      causes: sections.causes || null,
      symptoms: sections.symptoms || null,
      riskFactors: sections.riskFactors || null,
      diagnosis: sections.diagnosis || null,
      treatment: sections.treatment || null,
      prevention: sections.prevention || null,
      homeCareInstructions: sections.homeCareInstructions || null,
      complications: sections.complications || null,
      prognosis: sections.prognosis || null,
      coverImageUrl: coverImageUrl || null,
      ogImageUrl: ogImageUrl || null,
      metaTitle: metaTitle.trim() || null,
      metaDescription: metaDescription.trim() || null,
      primaryKeyword: focusKeyword.trim() || null,
      secondaryKeywordsJson: trimmedKeywords.length ? JSON.stringify(trimmedKeywords) : null,
      canonicalUrl: canonicalUrl.trim() || null,
      icd10Code: icd10Code.trim() || null,
      severityLevel: severityLevel.trim() === '' ? null : Math.max(0, Math.min(100, safeNumber(severityLevel, 0))),
      prevalenceRank: prevalenceRank.trim() === '' ? null : Math.max(0, Math.min(100, safeNumber(prevalenceRank, 0))),
      requiresImmediateMedicalAttention: requiresImmediate,
      isActive: overrideActive ?? isActive,
      displayOrder: safeNumber(displayOrder, 0),
      medicalReviewerId: safeNumber(medicalReviewerId, 0),
    };
  };

  const tryAcquireSaveLock = () => {
    if (saveLock || submitting) return false;
    setSaveLock(true);
    setSubmitting(true);
    setSaveStatus('saving');
    return true;
  };

  const releaseSaveLock = (success: boolean) => {
    setSaveLock(false);
    setSubmitting(false);
    setSaveStatus(success ? 'saved' : 'error');
    if (success) {
      window.setTimeout(() => {
        if (aliveRef.current) {
          setSaveStatus('idle');
          initialSnapshotRef.current = captureSnapshot();
          setHasUnsavedChanges(false);
        }
      }, 2200);
    }
  };

  const validate = (): boolean => {
    if (!name.trim()) {
      toast.error('نام بیماری الزامی است');
      return false;
    }
    if (looksLikeFilePath(name)) {
      toast.error('نام بیماری نامعتبر است؛ به نظر می‌رسد به‌جای نام، مسیر فایل وارد شده است');
      return false;
    }
    return true;
  };

  const handleSave = async (publish = false) => {
    if (!tryAcquireSaveLock()) return;
    if (!validate()) {
      releaseSaveLock(false);
      return;
    }
    try {
      const payload = resolvePayload(publish ? true : undefined);
      const res = (editId
        ? await adminContentApi.updateDisease(editId, payload)
        : await adminContentApi.createDisease(payload)) as { message?: string } | undefined;
      toast.success(res?.message || 'تغییرات بیماری با موفقیت ذخیره شد');
      releaseSaveLock(true);
      window.setTimeout(() => router.push('/dashboard/admin/content/diseases'), 800);
    } catch (err: unknown) {
      const e = err as ApiErrorShape;
      const msg = e?.response?.data?.message ?? e?.message ?? 'خطا در ذخیره تغییرات';
      toast.error(msg);
      releaseSaveLock(false);
    }
  };

  const handlePreview = () => {
    const targetSlug = normalizeSlug(slug || name);
    if (!targetSlug) {
      toast('برای پیش‌نمایش، ابتدا نامک (Slug) بیماری را وارد کنید', { icon: '📝' });
      return;
    }
    window.open(`/diseases/${encodeURIComponent(targetSlug)}`, '_blank', 'noopener,noreferrer');
  };

  const handleDiscardChanges = () => {
    if (!editId) {
      if (!confirm('تمامی تغییرات پاک شوند؟')) return;
      setName(''); setSlug(''); setShortDescription(''); setSections({ ...emptySections });
      setIcd10Code(''); setSeverityLevel(''); setPrevalenceRank(''); setDisplayOrder('0');
      setRequiresImmediate(false); setIsActive(true);
      setMetaTitle(''); setMetaDescription(''); setFocusKeyword(''); setKeywords([]); setCanonicalUrl('');
      setCoverImageUrl(''); setOgImageUrl(''); setMedicalReviewerId('');
      initialSnapshotRef.current = captureSnapshot();
      setHasUnsavedChanges(false);
      toast.success('فرم بازنشانی شد');
      return;
    }
    if (!confirm('آیا می‌خواهید تغییرات ذخیره نشده را کنار بگذارید و مجدد بیماری را بارگذاری کنید؟')) return;
    loadDiseaseForEdit(editId);
  };

  const handleRetryLoad = useCallback(() => {
    if (!editId) return;
    loadDiseaseForEdit(editId);
  }, [editId, loadDiseaseForEdit]);

  const renderSaveStatusBadge = () => {
    if (saveStatus === 'saving' || submitting) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-black text-blue-700">
          <Loader2 className="h-3 w-3 animate-spin" />
          در حال ذخیره...
        </span>
      );
    }
    if (saveStatus === 'saved') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-black text-emerald-700">
          <Check className="h-3 w-3" />
          ذخیره شد
        </span>
      );
    }
    if (hasUnsavedChanges) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-black text-amber-700">
          <SaveAll className="h-3 w-3" />
          تغییرات ذخیره نشده
        </span>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <Link
            href="/dashboard/admin/content/diseases"
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-teal-600 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            بازگشت به لیست بیماری‌ها
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-gray-900">
                {editId ? 'ویرایش بیماری' : 'ثبت بیماری جدید'}
              </h1>
              {renderSaveStatusBadge()}
              {editId && lastUpdatedAt && (
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-1 text-[11px] font-black text-slate-600"
                  title={String(lastUpdatedAt)}
                >
                  <History className="h-3 w-3" />
                  آخرین ویرایش: {formatJalaliDateTime(String(lastUpdatedAt))}
                </span>
              )}
            </div>
            <p className="mt-2 text-sm text-gray-500">
              اطلاعات اصلی بیماری را وارد کنید، سپس محتوای پزشکی را در بخش‌های تخصصی بنویسید و تنظیمات انتشار را تکمیل نمایید.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleDiscardChanges} disabled={submitting || loadingDisease}>
            <RotateCcw className="ml-2 h-4 w-4" />
            بازنشانی تغییرات
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleSave(false)} disabled={submitting || loadingDisease}>
            {submitting ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Save className="ml-2 h-4 w-4" />}
            ذخیره تغییرات
          </Button>
          <Button variant="ghost" size="sm" onClick={handlePreview} disabled={submitting || loadingDisease}>
            <Eye className="ml-2 h-4 w-4" />
            پیش‌نمایش
            {editId && <ExternalLink className="mr-1 h-3 w-3" />}
          </Button>
          <Button
            size="sm"
            onClick={() => handleSave(true)}
            disabled={submitting || loadingDisease}
            className="bg-gradient-to-l from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 shadow-lg shadow-teal-600/20"
          >
            {submitting ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="ml-2 h-4 w-4" />}
            {editId ? 'ذخیره و فعال‌سازی' : 'ثبت بیماری'}
          </Button>
        </div>
      </div>

      {loadingDisease && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 flex flex-col items-center justify-center gap-3 shadow-sm">
          <Loader2 className="h-10 w-10 text-teal-600 animate-spin" />
          <div className="text-sm font-bold text-slate-700">در حال بارگذاری اطلاعات بیماری برای ویرایش...</div>
          <div className="text-xs text-slate-500">لطفاً چند لحظه منتظر بمانید</div>
        </div>
      )}

      {!loadingDisease && loadError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 shadow-sm space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center flex-shrink-0">
              <AlertCircle className="h-5 w-5 text-rose-600" />
            </div>
            <div className="flex-1">
              <div className="text-base font-black text-rose-800">خطا در بارگذاری اطلاعات بیماری</div>
              <div className="mt-1 text-sm font-bold text-rose-600/80">{loadError}</div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Button size="sm" variant="outline" onClick={() => router.push('/dashboard/admin/content/diseases')}>
                <ArrowLeft className="ml-2 h-4 w-4" />
                بازگشت به لیست
              </Button>
              <Button size="sm" onClick={handleRetryLoad}>
                <RotateCcw className="ml-2 h-4 w-4" />
                تلاش مجدد
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <Card title="اطلاعات اصلی" icon={<FileEdit className="h-4 w-4 text-teal-600" />}>
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-700 block">نام بیماری</label>
                  <span className={`text-[11px] font-bold ${name.length > 70 ? 'text-rose-600' : 'text-slate-400'}`}>
                    {faToDigits(name.length)}/۷۰
                  </span>
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: بیماری آلزایمر"
                  className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-base font-bold text-slate-800 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-700">نامک URL (Slug)</label>
                  <button
                    type="button"
                    onClick={handleAutoSlug}
                    disabled={!name.trim()}
                    className="text-xs font-bold text-teal-600 hover:text-teal-700 disabled:text-slate-300 disabled:hover:text-slate-300 transition-colors inline-flex items-center gap-1"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    ساخت خودکار از نام
                  </button>
                </div>
                <div className="flex items-stretch overflow-hidden rounded-2xl border border-gray-200 focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10 transition-all">
                  <div className="px-3.5 bg-slate-50 text-xs font-mono text-slate-500 flex items-center border-l border-gray-200">
                    /diseases/
                  </div>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    dir="ltr"
                    placeholder="alzheimer"
                    className="flex-1 bg-white px-3 py-3 text-sm outline-none font-mono text-slate-700"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-700">خلاصه کوتاه بیماری</label>
                  <span className={`text-xs font-bold ${shortDescription.length > 300 ? 'text-rose-600' : 'text-slate-400'}`}>
                    {faToDigits(shortDescription.length)}/۳۰۰
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="خلاصه‌ای کوتاه از بیماری که در لیست‌ها و نتایج جستجو نمایش داده می‌شود..."
                  className="w-full resize-none rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 block">کد ICD-10</label>
                  <input
                    type="text"
                    value={icd10Code}
                    onChange={(e) => setIcd10Code(e.target.value)}
                    dir="ltr"
                    placeholder="G30.9"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-mono text-slate-700 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 block">ترتیب نمایش</label>
                  <input
                    type="number"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 block">شدت بیماری (۰ تا ۱۰۰)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={severityLevel}
                    onChange={(e) => setSeverityLevel(e.target.value)}
                    placeholder="مثلاً 75"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 block">رتبه شیوع (۰ تا ۱۰۰)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={prevalenceRank}
                    onChange={(e) => setPrevalenceRank(e.target.value)}
                    placeholder="مثلاً 60"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50/60 border border-red-200 cursor-pointer hover:bg-red-50 transition-colors">
                <input
                  type="checkbox"
                  checked={requiresImmediate}
                  onChange={(e) => setRequiresImmediate(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-red-300 text-red-600 focus:ring-red-500"
                />
                <div>
                  <div className="text-sm font-black text-red-800">نیاز به مراقبت فوری پزشکی</div>
                  <div className="text-xs font-bold text-red-600/70 mt-0.5">
                    در صورت بروز علائم این بیماری، مراجعه فوری به پزشک ضروری است.
                  </div>
                </div>
              </label>
            </div>
          </Card>

          <Card title="محتوای پزشکی و توضیحات" icon={<FileText className="h-4 w-4 text-blue-600" />}>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5">
              <div className="flex items-center gap-4 text-xs font-bold text-slate-500">
                <span className="flex items-center gap-1">
                  <BarChart3 className="h-3.5 w-3.5 text-teal-600" />
                  تعداد کلمات: <span className="text-slate-700">{faToDigits(totalWordCount)}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400">
                <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                هر بخش محتوای مستقل با ویرایشگر حرفه‌ای قابل ویرایش است
              </div>
            </div>
            <div className="space-y-6 mt-4">
              {SECTION_DEFS.map((section) => (
                <div key={section.key} className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 block">{section.label}</label>
                  <RichTextEditor
                    value={sections[section.key]}
                    onChange={(html) => setSection(section.key, html)}
                    minHeight={200}
                    placeholder={section.placeholder}
                  />
                </div>
              ))}
            </div>
          </Card>

          <Card title="سئو و پیشنهاد هوشمند" icon={<Sparkles className="h-4 w-4 text-amber-500" />}>
            <div className="space-y-5">
              <div className="rounded-2xl border border-teal-100 bg-gradient-to-l from-teal-50 via-emerald-50 to-teal-50 p-4 flex items-center justify-between flex-wrap gap-4">
                <div>
                  <div className="text-xs font-bold text-slate-500">امتیاز سئو</div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-3xl font-black text-teal-700">{seoScore}</span>
                    <span className="text-sm font-bold text-slate-400">/۱۰۰</span>
                  </div>
                </div>
                <div className="flex-1 min-w-[180px]">
                  <Progress value={seoScore} className="h-2.5 bg-white border border-teal-100" />
                  <div className="mt-2 text-xs font-bold text-teal-700 text-left">
                    وضعیت: {seoScore >= 85 ? 'عالی ✨' : seoScore >= 65 ? 'خوب 👍' : seoScore >= 45 ? 'متوسط 📊' : 'نیاز به بهبود ⚠️'}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-3">
                <div className="text-xs font-black text-slate-700 mb-2 flex items-center gap-1">
                  <ListTodo className="h-3.5 w-3.5 text-indigo-500" />
                  پیشنهادهای هوشمند سئو
                </div>
                {seoSuggestions.map((s, i) => (
                  <div key={i} className={`flex items-start gap-2 rounded-lg px-2.5 py-1.5 ${s.ok ? 'bg-emerald-50/60' : 'bg-amber-50/50'}`}>
                    {s.ok
                      ? <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                      : <AlertCircle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />}
                    <span className={`text-xs font-bold leading-relaxed ${s.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {s.text}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-700">عنوان Google (Meta Title)</label>
                  <span className={`text-xs font-bold ${metaTitle.length > 60 ? 'text-rose-600' : 'text-slate-400'}`}>
                    {faToDigits(metaTitle.length)}/۶۰
                  </span>
                </div>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder={name || 'عنوان صفحه در نتایج گوگل (اختیاری)'}
                  className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-700">متای توصیف (Meta Description)</label>
                  <span className={`text-xs font-bold ${metaDescription.length > 160 ? 'text-rose-600' : 'text-slate-400'}`}>
                    {faToDigits(metaDescription.length)}/۱۶۰
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  placeholder="توضیح کوتاه برای نمایش در نتایج موتورهای جستجو (اختیاری)"
                  className="w-full resize-none rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 block">کلمات کلیدی (Focus Keywords)</label>
                <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-2xl border border-gray-200 bg-white focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10 transition-all">
                  {keywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-1 text-xs font-bold text-teal-700"
                    >
                      <Tag className="h-3 w-3" />
                      {kw}
                      <button
                        type="button"
                        onClick={() => handleRemoveKeyword(kw)}
                        className="mr-1 p-0.5 rounded-full hover:bg-teal-100 text-teal-500 hover:text-teal-700 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <div className="flex items-center flex-1 min-w-[180px] gap-2">
                    <input
                      type="text"
                      value={focusKeyword}
                      onChange={(e) => setFocusKeyword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddKeyword();
                        }
                      }}
                      placeholder="افزودن کلمه کلیدی و Enter..."
                      className="flex-1 bg-transparent py-1.5 px-1 text-sm outline-none text-slate-700 min-w-[140px]"
                    />
                    <button
                      type="button"
                      onClick={handleAddKeyword}
                      className="p-1.5 rounded-xl bg-teal-600 text-white hover:bg-teal-700 transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 block">آدرس Canonical (اختیاری)</label>
                <input
                  type="text"
                  value={canonicalUrl}
                  onChange={(e) => setCanonicalUrl(e.target.value)}
                  dir="ltr"
                  placeholder="https://salmandyarapp.ir/diseases/alzheimer"
                  className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-mono text-slate-700 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Card title="وضعیت انتشار" icon={<Sparkles className="h-4 w-4 text-teal-600" />}>
            <div className="space-y-4">
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-teal-50/60 border border-teal-200 cursor-pointer hover:bg-teal-50 transition-colors">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-teal-300 text-teal-600 focus:ring-teal-500"
                />
                <div>
                  <div className="text-sm font-black text-teal-800">نمایش در سایت</div>
                  <div className="text-xs font-bold text-teal-600/70 mt-0.5">
                    در صورت غیرفعال بودن، این بیماری در صفحات عمومی نمایش داده نمی‌شود.
                  </div>
                </div>
              </label>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-bold text-slate-500 leading-relaxed">
                این بیماری در مسیر
                <span className="mx-1 font-mono text-slate-700" dir="ltr">/diseases/{slug || '…'}</span>
                در دسترس خواهد بود.
              </div>
            </div>
          </Card>

          <Card title="بررسی پزشکی (E-E-A-T)" icon={<Stethoscope className="h-4 w-4 text-emerald-600" />}>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600 block">بررسی‌کننده پزشکی</label>
                <select
                  value={medicalReviewerId}
                  onChange={(e) => setMedicalReviewerId(e.target.value)}
                  className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                >
                  <option value="">بدون بررسی پزشکی</option>
                  {reviewers.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.fullName} - {a.title || 'متخصص'}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] font-bold text-slate-400 leading-relaxed">
                  با انتخاب بررسی‌کننده، نام و اعتبار پزشکی او در صفحه بیماری نمایش داده می‌شود.
                </p>
              </div>
            </div>
          </Card>

          <Card title="تصویر شاخص و سئوی تصویر" icon={<FileText className="h-4 w-4 text-rose-500" />}>
            <FeaturedImageUploader
              imageUrl={coverImageUrl || null}
              imageAlt={name}
              onImageChange={(url) => setCoverImageUrl(url || '')}
              onAltChange={() => { /* Alt تصویر از نام بیماری استفاده می‌شود */ }}
              title="تصویر شاخص بیماری"
            />
            <div className="space-y-2 mt-4">
              <label className="text-xs font-bold text-slate-600 block">تصویر Open Graph (OgImage)</label>
              <FeaturedImageUploader
                imageUrl={ogImageUrl || null}
                imageAlt={name}
                onImageChange={(url) => setOgImageUrl(url || '')}
                onAltChange={() => { /* OgImage از نام بیماری استفاده می‌کند */ }}
                title="تصویر اشتراک‌گذاری"
              />
            </div>
          </Card>

          <Card title="ارتباط با سایر محتواها" icon={<SearchIcon className="h-4 w-4 text-indigo-500" />}>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-bold text-slate-500 leading-relaxed">
              ارتباط مقالات با این بیماری از داخل فرم ویرایش مقاله (فیلد «بیماری مرتبط») تنظیم می‌شود.
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Card({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap border-b border-slate-100 pb-4 -mx-5 px-5 mt-[-2px]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center">
            {icon}
          </div>
          <h2 className="text-base font-black text-gray-900">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
