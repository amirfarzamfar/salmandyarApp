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
  BarChart3,
  ListTodo,
  AlertCircle,
  CheckCircle2,
  X,
  FileEdit,
  Sparkles,
  Loader2,
  Check,
  RotateCcw,
  SaveAll,
  ExternalLink,
  History,
  MapPin,
  Layers,
  Phone,
  Users,
  Building2,
  ListChecks,
  HelpCircle,
  ArrowUp,
  ArrowDown,
  Globe,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/progress';
import adminContentApi, { type CityDetail } from '@/lib/content-admin-api';
import { serviceCatalogService } from '@/services/service-catalog.service';
import RichTextEditor from '@/components/admin/content/RichTextEditor';
import FeaturedImageUploader from '@/components/admin/content/FeaturedImageUploader';
import { safeNumber, formatJalaliDateTime } from '@/lib/utils';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
type ApiErrorShape = { response?: { data?: { message?: string } }; message?: string };

type ServiceOption = { id: number; code: string; title: string; category: number };

type ServiceSetting = {
  isActive: boolean;
  startingPrice: string;
  estimatedResponseMinutes: string;
  has24HourService: boolean;
  pricingNotes: string;
};

type FaqRow = { question: string; answer: string };

function defaultServiceSetting(): ServiceSetting {
  return {
    isActive: true,
    startingPrice: '',
    estimatedResponseMinutes: '60',
    has24HourService: false,
    pricingNotes: '',
  };
}

function mapApiCityToFormState(data: CityDetail) {
  const resolveString = (...keys: (keyof CityDetail)[]): string => {
    for (const k of keys) {
      const v = data[k];
      if (v !== null && v !== undefined) return String(v);
    }
    return '';
  };

  const services: Record<number, ServiceSetting> = {};
  (data.services ?? []).forEach((s) => {
    services[s.serviceDefinitionId] = {
      isActive: s.isActive ?? true,
      startingPrice: s.startingPrice != null ? String(s.startingPrice) : '',
      estimatedResponseMinutes: s.estimatedResponseMinutes != null ? String(s.estimatedResponseMinutes) : '60',
      has24HourService: !!s.has24HourService,
      pricingNotes: s.pricingNotes ?? '',
    };
  });

  const faqs: FaqRow[] = (data.localFAQs ?? []).map((f) => ({
    question: f.question ?? '',
    answer: f.answer ?? '',
  }));

  return {
    name: resolveString('name'),
    slug: resolveString('slug'),
    englishSlug: resolveString('englishSlug'),
    province: resolveString('province'),
    shortDescription: resolveString('shortDescription'),
    aboutRegion: resolveString('aboutRegion'),
    coveredAreas: (data.coveredAreas ?? []).filter(Boolean).map(String),
    faqs,
    phoneNumber: resolveString('phoneNumber'),
    metaTitle: resolveString('metaTitle'),
    metaDescription: resolveString('metaDescription'),
    primaryKeyword: resolveString('primaryKeyword'),
    secondaryKeywords: (data.secondaryKeywords ?? []).filter(Boolean).map(String),
    canonicalUrl: resolveString('canonicalUrl'),
    coverImageUrl: resolveString('coverImageUrl'),
    ogImageUrl: resolveString('ogImageUrl'),
    latitude: data.latitude != null ? String(data.latitude) : '',
    longitude: data.longitude != null ? String(data.longitude) : '',
    isActive: data.isActive ?? true,
    displayOrder: data.displayOrder != null ? String(data.displayOrder) : '0',
    population: data.population != null ? String(data.population) : '',
    services,
    lastUpdatedAt: data.updatedAt ?? null,
  };
}

export default function CreateCityPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editIdRaw = searchParams.get('edit');
  const editId = safeNumber(editIdRaw, 0) || null;

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [englishSlug, setEnglishSlug] = useState('');
  const [province, setProvince] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [aboutRegion, setAboutRegion] = useState('');

  const [coveredAreas, setCoveredAreas] = useState<string[]>([]);
  const [coveredAreaInput, setCoveredAreaInput] = useState('');

  const [faqs, setFaqs] = useState<FaqRow[]>([]);

  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [primaryKeyword, setPrimaryKeyword] = useState('');
  const [secondaryKeywords, setSecondaryKeywords] = useState<string[]>([]);
  const [secondaryKeywordInput, setSecondaryKeywordInput] = useState('');
  const [canonicalUrl, setCanonicalUrl] = useState('');
  const [ogImageUrl, setOgImageUrl] = useState('');

  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');

  const [phoneNumber, setPhoneNumber] = useState('');
  const [population, setPopulation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const [serviceSettings, setServiceSettings] = useState<Record<number, ServiceSetting>>({});
  const [serviceOptions, setServiceOptions] = useState<ServiceOption[]>([]);
  const [serviceSearch, setServiceSearch] = useState('');

  const [loadingCity, setLoadingCity] = useState(false);
  const [loadCityError, setLoadCityError] = useState<string | null>(null);
  const loadCityLockRef = useRef(false);
  const aliveRef = useRef(true);

  const [submitting, setSubmitting] = useState(false);
  const [saveLock, setSaveLock] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const initialSnapshotRef = useRef<string | null>(null);
  const didInitSnapshotRef = useRef(false);
  const didLoadRef = useRef(false);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    serviceCatalogService
      .getAll()
      .then((items) => {
        if (!alive) return;
        setServiceOptions(
          (items ?? [])
            .map((s) => ({ id: s.id, code: s.code, title: s.title, category: s.category }))
            .sort((a, b) => a.title.localeCompare(b.title, 'fa'))
        );
      })
      .catch(() => { if (alive) setServiceOptions([]); });
    return () => { alive = false; };
  }, []);

  const captureSnapshot = useCallback(() => {
    return JSON.stringify({
      name, slug, englishSlug, province, shortDescription, aboutRegion,
      coveredAreas, faqs, metaTitle, metaDescription, primaryKeyword,
      secondaryKeywords, canonicalUrl, ogImageUrl, coverImageUrl,
      phoneNumber, population, latitude, longitude, displayOrder, isActive,
      serviceSettings,
    });
  }, [name, slug, englishSlug, province, shortDescription, aboutRegion,
      coveredAreas, faqs, metaTitle, metaDescription, primaryKeyword,
      secondaryKeywords, canonicalUrl, ogImageUrl, coverImageUrl,
      phoneNumber, population, latitude, longitude, displayOrder, isActive,
      serviceSettings]);

  useEffect(() => {
    if (editId) return;
    if (didInitSnapshotRef.current) return;
    didInitSnapshotRef.current = true;
    const t = window.setTimeout(() => { initialSnapshotRef.current = captureSnapshot(); }, 0);
    return () => window.clearTimeout(t);
  }, [editId, captureSnapshot]);

  useEffect(() => {
    const snap = captureSnapshot();
    if (initialSnapshotRef.current && snap !== initialSnapshotRef.current) {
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

  const loadCityForEdit = useCallback(async (id: number, silent = false) => {
    if (loadCityLockRef.current) return;
    loadCityLockRef.current = true;
    if (!silent) {
      setLoadingCity(true);
      setLoadCityError(null);
    }
    try {
      const data = await adminContentApi.getCity(id);
      if (!aliveRef.current || !data) {
        if (aliveRef.current) setLoadCityError('داده شهر دریافت نشد');
        return;
      }
      const form = mapApiCityToFormState(data);
      setName(form.name);
      setSlug(form.slug);
      setEnglishSlug(form.englishSlug);
      setProvince(form.province);
      setShortDescription(form.shortDescription);
      setAboutRegion(form.aboutRegion);
      setCoveredAreas(form.coveredAreas);
      setFaqs(form.faqs);
      setPhoneNumber(form.phoneNumber);
      setMetaTitle(form.metaTitle);
      setMetaDescription(form.metaDescription);
      setPrimaryKeyword(form.primaryKeyword);
      setSecondaryKeywords(form.secondaryKeywords);
      setCanonicalUrl(form.canonicalUrl);
      setCoverImageUrl(form.coverImageUrl);
      setOgImageUrl(form.ogImageUrl);
      setLatitude(form.latitude);
      setLongitude(form.longitude);
      setIsActive(form.isActive);
      setDisplayOrder(form.displayOrder);
      setPopulation(form.population);
      setServiceSettings(form.services);
      setLastUpdatedAt(form.lastUpdatedAt);
      if (!silent) toast.success('اطلاعات شهر برای ویرایش بارگذاری شد');
      didLoadRef.current = true;
      window.setTimeout(() => {
        if (!aliveRef.current) return;
        initialSnapshotRef.current = JSON.stringify({
          name: form.name, slug: form.slug, englishSlug: form.englishSlug,
          province: form.province, shortDescription: form.shortDescription,
          aboutRegion: form.aboutRegion, coveredAreas: form.coveredAreas, faqs: form.faqs,
          metaTitle: form.metaTitle, metaDescription: form.metaDescription,
          primaryKeyword: form.primaryKeyword, secondaryKeywords: form.secondaryKeywords,
          canonicalUrl: form.canonicalUrl, ogImageUrl: form.ogImageUrl,
          coverImageUrl: form.coverImageUrl, phoneNumber: form.phoneNumber,
          population: form.population, latitude: form.latitude, longitude: form.longitude,
          displayOrder: form.displayOrder, isActive: form.isActive,
          serviceSettings: form.services,
        });
        setHasUnsavedChanges(false);
      }, 0);
    } catch (err: unknown) {
      if (!aliveRef.current) return;
      const e = err as ApiErrorShape;
      const msg = e?.response?.data?.message ?? e?.message ?? 'خطا در بارگذاری شهر';
      setLoadCityError(msg);
      if (!silent) toast.error(msg);
    } finally {
      if (!silent) setLoadingCity(false);
      loadCityLockRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!editId) return;
    const id = editId;
    const t = window.setTimeout(() => loadCityForEdit(id, false), 0);
    return () => window.clearTimeout(t);
  }, [editId, loadCityForEdit]);

  const handleRetryLoadCity = useCallback(() => {
    if (!editId) return;
    loadCityForEdit(editId, false);
  }, [editId, loadCityForEdit]);

  const wordCount = useMemo(
    () => aboutRegion.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter((w) => w.length).length,
    [aboutRegion]
  );
  const estimatedReadTime = Math.max(1, Math.ceil(wordCount / 200));

  const [seoScore, seoSuggestions] = useMemo(() => {
    let score = 30;
    const suggestions: { text: string; ok: boolean }[] = [];

    const nameOk = name.trim().length >= 3 && name.trim().length <= 70;
    if (nameOk) {
      score += 10;
      suggestions.push({ text: 'طول نام شهر مناسب است', ok: true });
    } else {
      suggestions.push({ text: 'نام شهر باید بین ۳ تا ۷۰ کاراکتر باشد', ok: false });
    }

    const slugOk = slug.trim().length >= 3 && slug.trim().length <= 80;
    if (slugOk) {
      score += 8;
      suggestions.push({ text: 'نامک (Slug) مناسب و خوانا تعریف شده است', ok: true });
    } else {
      suggestions.push({ text: 'نامک کوتاه یا طولانی است و بهینه نیست', ok: false });
    }

    const descOk = shortDescription.trim().length >= 40 && shortDescription.trim().length <= 160;
    if (descOk) {
      score += 10;
      suggestions.push({ text: 'توضیح کوتاه در محدوده ایده‌آل متای توصیف است', ok: true });
    } else {
      suggestions.push({ text: 'توضیح کوتاه بین ۴۰ تا ۱۶۰ کاراکتر باشد', ok: false });
    }

    const contentOk = wordCount >= 300;
    if (contentOk) {
      score += wordCount >= 800 ? 16 : 10;
      suggestions.push({
        text: wordCount >= 800 ? 'متن «درباره شهر» طولانی و جامع است' : 'طول متن «درباره شهر» قابل قبول است',
        ok: true,
      });
    } else {
      suggestions.push({ text: 'متن «درباره شهر» باید حداقل ۳۰۰ کلمه باشد', ok: false });
    }

    if (/<h2[^>]*>[\s\S]*?<\/h2>/i.test(aboutRegion)) {
      score += 6;
      suggestions.push({ text: 'ساختار H2 در متن «درباره شهر» استفاده شده است', ok: true });
    } else {
      suggestions.push({ text: 'حداقل یک عنوان H2 در متن «درباره شهر» قرار دهید', ok: false });
    }

    if (coverImageUrl && imageAlt.trim().length >= 3) {
      score += 8;
      suggestions.push({ text: 'تصویر شاخص با متن جانشین مناسب تعریف شده', ok: true });
    } else {
      suggestions.push({ text: 'تصویر شاخص با متن جانشین (Alt) مناسب انتخاب کنید', ok: false });
    }

    if (primaryKeyword.trim().length >= 3) {
      score += 6;
      suggestions.push({ text: 'کلمه کلیدی اصلی تعریف شده است', ok: true });
    } else {
      suggestions.push({ text: 'کلمه کلیدی اصلی را مشخص کنید', ok: false });
    }

    if (secondaryKeywords.length >= 3) {
      score += 4;
      suggestions.push({ text: 'کلمات کلیدی فرعی کافی تعریف شده‌اند', ok: true });
    } else {
      suggestions.push({ text: 'حداقل ۳ کلمه کلیدی فرعی اضافه کنید', ok: false });
    }

    if (coveredAreas.length >= 1) {
      score += 6;
      suggestions.push({ text: 'مناطق تحت پوشش تعریف شده‌اند', ok: true });
    } else {
      suggestions.push({ text: 'حداقل یک منطقه تحت پوشش اضافه کنید', ok: false });
    }

    if (faqs.length >= 1) {
      score += 4;
      suggestions.push({ text: 'سوالات متداول محلی تعریف شده‌اند', ok: true });
    } else {
      suggestions.push({ text: 'حداقل یک سوال متداول محلی اضافه کنید', ok: false });
    }

    score = Math.min(100, score);
    return [score, suggestions] as const;
  }, [name, slug, shortDescription, wordCount, aboutRegion, coverImageUrl, imageAlt,
      primaryKeyword, secondaryKeywords.length, coveredAreas.length, faqs.length]);

  const handleAutoSlug = () => {
    const clean = name
      .trim()
      .toLowerCase()
      .replace(/[^\s\u0600-\u06FFa-zA-Z0-9]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    setSlug(clean);
    toast.success('نامک از نام شهر ساخته شد');
  };

  const handleAddCoveredArea = () => {
    const val = coveredAreaInput.trim();
    if (!val) return;
    if (coveredAreas.includes(val)) {
      toast.error('این منطقه قبلاً اضافه شده است');
      return;
    }
    setCoveredAreas([...coveredAreas, val]);
    setCoveredAreaInput('');
  };

  const handleRemoveCoveredArea = (index: number) => {
    setCoveredAreas(coveredAreas.filter((_, i) => i !== index));
  };

  const moveCoveredArea = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= coveredAreas.length) return;
    const next = [...coveredAreas];
    [next[index], next[target]] = [next[target], next[index]];
    setCoveredAreas(next);
  };

  const handleAddFaq = () => {
    setFaqs([...faqs, { question: '', answer: '' }]);
  };

  const updateFaq = (index: number, field: keyof FaqRow, value: string) => {
    setFaqs((prev) => prev.map((f, i) => (i === index ? { ...f, [field]: value } : f)));
  };

  const removeFaq = (index: number) => {
    setFaqs(faqs.filter((_, i) => i !== index));
  };

  const addSecondaryKeyword = () => {
    const kw = secondaryKeywordInput.trim();
    if (!kw) return;
    if (!secondaryKeywords.includes(kw)) {
      setSecondaryKeywords([...secondaryKeywords, kw]);
    }
    setSecondaryKeywordInput('');
  };

  const removeSecondaryKeyword = (kw: string) => {
    setSecondaryKeywords(secondaryKeywords.filter((k) => k !== kw));
  };

  const toggleService = (id: number) => {
    setServiceSettings((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = defaultServiceSetting();
      return next;
    });
  };

  const updateServiceSetting = (id: number, patch: Partial<ServiceSetting>) => {
    setServiceSettings((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], ...patch } } : prev));
  };

  const selectedServiceIds = useMemo(() => Object.keys(serviceSettings).map(Number), [serviceSettings]);
  const filteredServiceOptions = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return serviceOptions;
    return serviceOptions.filter((s) => s.title.toLowerCase().includes(q) || s.code.toLowerCase().includes(q));
  }, [serviceOptions, serviceSearch]);

  /** تشخیص مسیر فایل/پوشه تا مسیر پروژه به‌عنوان نام شهر ارسال نشود. */
  const looksLikeFilePath = (value: string) =>
    /(^[A-Za-z]:[\\/])|([\\/](Users|home|Desktop|AppData|salmandyar)[\\/])/i.test((value || '').trim());

  const resolvePayload = (overrideActive?: boolean) => {
    const effectiveSlug = ((slug.trim() || name.trim())
      .trim()
      .toLowerCase()
      .replace(/[\s\u200c]+/g, '-')
      .replace(/[^a-z0-9\-آ-ی]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    ) || `city-${Date.now()}`;

    const servicesPayload = Object.entries(serviceSettings).map(([id, s]) => ({
      serviceDefinitionId: Number(id),
      isActive: s.isActive,
      startingPrice: s.startingPrice.trim() ? Number(s.startingPrice) : null,
      pricingNotes: s.pricingNotes.trim() || null,
      estimatedResponseMinutes: s.estimatedResponseMinutes.trim() ? Number(s.estimatedResponseMinutes) : 60,
      has24HourService: s.has24HourService,
    }));

    const faqsPayload = faqs
      .filter((f) => f.question.trim())
      .map((f, i) => ({
        question: f.question.trim(),
        answer: f.answer.trim() || null,
        displayOrder: i + 1,
      }));

    return {
      name: name.trim(),
      slug: effectiveSlug,
      englishSlug: englishSlug.trim() || null,
      province: province.trim() || null,
      shortDescription: shortDescription.trim() || null,
      aboutRegion: aboutRegion.trim() || null,
      coveredAreas: coveredAreas.filter((a) => a.trim()),
      localFAQs: faqsPayload,
      phoneNumber: phoneNumber.trim() || null,
      coverImageUrl: coverImageUrl || null,
      ogImageUrl: ogImageUrl || null,
      metaTitle: metaTitle.trim() || null,
      metaDescription: metaDescription.trim() || null,
      primaryKeyword: primaryKeyword.trim() || null,
      secondaryKeywords: secondaryKeywords.filter(Boolean),
      canonicalUrl: canonicalUrl.trim() || null,
      latitude: latitude.trim() ? Number(latitude) : null,
      longitude: longitude.trim() ? Number(longitude) : null,
      isActive: overrideActive ?? isActive,
      displayOrder: displayOrder.trim() ? Number(displayOrder) : 0,
      population: population.trim() ? Number(population) : null,
      services: servicesPayload,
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

  const handleSave = async (activate?: boolean) => {
    if (!tryAcquireSaveLock()) return;
    try {
      if (!name.trim()) {
        toast.error('نام شهر الزامی است');
        releaseSaveLock(false);
        return;
      }
      if (looksLikeFilePath(name)) {
        toast.error('نام شهر نامعتبر است؛ به نظر می‌رسد به‌جای نام، مسیر فایل وارد شده است');
        releaseSaveLock(false);
        return;
      }
      if (activate !== undefined) setIsActive(activate);
      const payload = resolvePayload(activate);
      const res = (editId
        ? await adminContentApi.updateCity(editId, payload)
        : await adminContentApi.createCity(payload)) as { message?: string } | undefined;
      toast.success(res?.message || 'اطلاعات شهر با موفقیت ذخیره شد');
      releaseSaveLock(true);
      window.setTimeout(() => router.push('/dashboard/admin/content/cities'), 800);
    } catch (err: unknown) {
      const e = err as ApiErrorShape;
      const msg = e?.response?.data?.message ?? e?.message ?? 'خطا در ذخیره اطلاعات شهر';
      toast.error(msg);
      releaseSaveLock(false);
    }
  };

  const handlePreview = () => {
    const targetSlug = (slug || '').trim();
    if (!targetSlug) {
      toast('برای پیش‌نمایش، ابتدا نامک (Slug) شهر را وارد کنید', { icon: '📝' });
      return;
    }
    window.open(`/cities/${encodeURIComponent(targetSlug)}`, '_blank', 'noopener,noreferrer');
  };

  const handleDiscardChanges = () => {
    if (!editId) {
      if (!confirm('تمامی تغییرات پاک شوند؟')) return;
      setName(''); setSlug(''); setEnglishSlug(''); setProvince(''); setShortDescription('');
      setAboutRegion(''); setCoveredAreas([]); setFaqs([]); setMetaTitle(''); setMetaDescription('');
      setPrimaryKeyword(''); setSecondaryKeywords([]); setCanonicalUrl(''); setOgImageUrl('');
      setCoverImageUrl(''); setImageAlt(''); setPhoneNumber(''); setPopulation('');
      setLatitude(''); setLongitude(''); setDisplayOrder('0'); setIsActive(true);
      setServiceSettings({});
      initialSnapshotRef.current = captureSnapshot();
      setHasUnsavedChanges(false);
      toast.success('فرم بازنشانی شد');
      return;
    }
    if (!confirm('آیا می‌خواهید تغییرات ذخیره نشده را کنار بگذارید و مجدد اطلاعات شهر را بارگذاری کنید؟')) return;
    loadCityForEdit(editId, false);
  };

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
            href="/dashboard/admin/content/cities"
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-teal-600 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            بازگشت به لیست شهرها
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-gray-900">
                {editId ? 'ویرایش شهر' : 'افزودن شهر جدید'}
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
              اطلاعات شهر، متن «درباره شهر» را با ویرایشگر حرفه‌ای بنویسید و تنظیمات سئو، مناطق، سوالات متداول و خدمات مرتبط را تکمیل کنید.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleDiscardChanges} disabled={submitting || loadingCity}>
            <RotateCcw className="ml-2 h-4 w-4" />
            بازنشانی تغییرات
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleSave()} disabled={submitting || loadingCity}>
            {submitting ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Save className="ml-2 h-4 w-4" />}
            ذخیره تغییرات
          </Button>
          <Button variant="ghost" size="sm" onClick={handlePreview} disabled={submitting || loadingCity}>
            <Eye className="ml-2 h-4 w-4" />
            پیش‌نمایش
            {editId && <ExternalLink className="mr-1 h-3 w-3" />}
          </Button>
          <Button
            size="sm"
            onClick={() => handleSave(true)}
            disabled={submitting || loadingCity}
            className="bg-gradient-to-l from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 shadow-lg shadow-teal-600/20"
          >
            {submitting ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="ml-2 h-4 w-4" />}
            {editId ? 'ذخیره و به‌روزرسانی' : 'افزودن شهر'}
          </Button>
        </div>
      </div>

      {loadingCity && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 flex flex-col items-center justify-center gap-3 shadow-sm">
          <Loader2 className="h-10 w-10 text-teal-600 animate-spin" />
          <div className="text-sm font-bold text-slate-700">در حال بارگذاری اطلاعات شهر برای ویرایش...</div>
          <div className="text-xs text-slate-500">لطفاً چند لحظه منتظر بمانید</div>
        </div>
      )}

      {!loadingCity && loadCityError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 shadow-sm space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center flex-shrink-0">
              <AlertCircle className="h-5 w-5 text-rose-600" />
            </div>
            <div className="flex-1">
              <div className="text-base font-black text-rose-800">خطا در بارگذاری اطلاعات شهر</div>
              <div className="mt-1 text-sm font-bold text-rose-600/80">{loadCityError}</div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Button size="sm" variant="outline" onClick={() => router.push('/dashboard/admin/content/cities')}>
                <ArrowLeft className="ml-2 h-4 w-4" />
                بازگشت به لیست
              </Button>
              <Button size="sm" onClick={handleRetryLoadCity}>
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
                  <label className="text-sm font-bold text-slate-700 block">نام شهر (H1)</label>
                  <span className={`text-[11px] font-bold ${name.length > 70 ? 'text-rose-600' : 'text-slate-400'}`}>
                    {name.length}/۷۰
                  </span>
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: تهران"
                  className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-base font-bold text-slate-800 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 block inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    استان
                  </label>
                  <input
                    type="text"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="مثلاً: تهران"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 block inline-flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-slate-400" />
                    نامک انگلیسی (English Slug)
                  </label>
                  <input
                    type="text"
                    value={englishSlug}
                    onChange={(e) => setEnglishSlug(e.target.value)}
                    dir="ltr"
                    placeholder="tehran"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>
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
                    ساخت خودکار از نام شهر
                  </button>
                </div>
                <div className="flex items-stretch overflow-hidden rounded-2xl border border-gray-200 focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10 transition-all">
                  <div className="px-3.5 bg-slate-50 text-xs font-mono text-slate-500 flex items-center border-l border-gray-200">
                    /cities/
                  </div>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    dir="ltr"
                    placeholder="tehran"
                    className="flex-1 bg-white px-3 py-3 text-sm outline-none font-mono text-slate-700"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-700">توضیح کوتاه شهر</label>
                  <span className={`text-xs font-bold ${shortDescription.length > 160 ? 'text-rose-600' : 'text-slate-400'}`}>
                    {shortDescription.length}/۱۶۰
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="خلاصه‌ای کوتاه از شهر و خدمات سالمندیار در آن که در نتایج جستجو و صفحات لیست نمایش داده می‌شود..."
                  className="w-full resize-none rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>
            </div>
          </Card>

          <Card title={`درباره ${name || 'شهر'}`} icon={<FileText className="h-4 w-4 text-blue-600" />}>
            <div className="space-y-4">
              <RichTextEditor
                value={aboutRegion}
                onChange={setAboutRegion}
                minHeight={420}
                placeholder="متن کامل «درباره شهر»، مناطق سرویس‌دهی و توضیحات محلی را اینجا بنویسید..."
              />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5">
                <div className="flex items-center gap-4 text-xs font-bold text-slate-500">
                  <span className="flex items-center gap-1">
                    <BarChart3 className="h-3.5 w-3.5 text-teal-600" />
                    تعداد کلمات: <span className="text-slate-700">{wordCount.toLocaleString('fa-IR')}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    زمان تخمینی مطالعه: <span className="text-slate-700">{estimatedReadTime.toLocaleString('fa-IR')} دقیقه</span>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                  این متن در بخش «درباره شهر» صفحه‌ی عمومی نمایش داده می‌شود.
                </div>
              </div>
            </div>
          </Card>

          <Card
            title="مناطق تحت پوشش"
            icon={<MapPin className="h-4 w-4 text-indigo-500" />}
            action={
              <span className="text-[11px] font-black text-slate-400">
                {coveredAreas.length.toLocaleString('fa-IR')} منطقه
              </span>
            }
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={coveredAreaInput}
                  onChange={(e) => setCoveredAreaInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCoveredArea();
                    }
                  }}
                  placeholder="نام منطقه (مثلاً: سعادت‌آباد) و Enter..."
                  className="flex-1 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
                <button
                  type="button"
                  onClick={handleAddCoveredArea}
                  className="p-2.5 rounded-xl bg-teal-600 text-white hover:bg-teal-700 transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {coveredAreas.length === 0 ? (
                <div className="text-xs text-slate-400 py-1">هنوز منطقه‌ای اضافه نشده است.</div>
              ) : (
                <div className="space-y-2">
                  {coveredAreas.map((area, index) => (
                    <div
                      key={`${area}-${index}`}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                    >
                      <span className="w-6 h-6 shrink-0 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center text-[11px] font-black">
                        {(index + 1).toLocaleString('fa-IR')}
                      </span>
                      <span className="flex-1 text-sm font-bold text-slate-700">{area}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveCoveredArea(index, -1)}
                          disabled={index === 0}
                          title="بالا"
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCoveredArea(index, 1)}
                          disabled={index === coveredAreas.length - 1}
                          title="پایین"
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveCoveredArea(index)}
                          title="حذف"
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <Card
            title="سوالات متداول محلی"
            icon={<HelpCircle className="h-4 w-4 text-amber-500" />}
            action={
              <button
                type="button"
                onClick={handleAddFaq}
                className="text-xs font-bold text-teal-600 hover:text-teal-700 transition-colors inline-flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                افزودن سوال
              </button>
            }
          >
            <div className="space-y-4">
              {faqs.length === 0 ? (
                <div className="text-xs text-slate-400 py-1">هنوز سوالی اضافه نشده است.</div>
              ) : (
                faqs.map((faq, index) => (
                  <div key={index} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 shrink-0 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center text-[11px] font-black">
                        {(index + 1).toLocaleString('fa-IR')}
                      </span>
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => updateFaq(index, 'question', e.target.value)}
                        placeholder="متن سوال"
                        className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-teal-500 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => removeFaq(index)}
                        title="حذف"
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => updateFaq(index, 'answer', e.target.value)}
                      placeholder="متن پاسخ"
                      className="w-full resize-none rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 transition-all"
                    />
                  </div>
                ))
              )}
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
                    {metaTitle.length}/۶۰
                  </span>
                </div>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder={name || 'عنوان صفحه در نتایج گوگل (اختیاری - به صورت خودکار از نام شهر استفاده می‌شود)'}
                  className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-700">متای توصیف (Meta Description)</label>
                  <span className={`text-xs font-bold ${metaDescription.length > 160 ? 'text-rose-600' : 'text-slate-400'}`}>
                    {metaDescription.length}/۱۶۰
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  placeholder="توضیح کوتاه برای نمایش در نتایج موتورهای جستجو (اختیاری - می‌تواند با توضیح کوتاه یکسان باشد)"
                  className="w-full resize-none rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 block">کلمه کلیدی اصلی (Focus Keyword)</label>
                <input
                  type="text"
                  value={primaryKeyword}
                  onChange={(e) => setPrimaryKeyword(e.target.value)}
                  placeholder="مثلاً: پرستار در منزل تهران"
                  className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 block">کلمات کلیدی فرعی</label>
                <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-2xl border border-gray-200 bg-white focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10 transition-all">
                  {secondaryKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-1 text-xs font-bold text-teal-700"
                    >
                      <Tag className="h-3 w-3" />
                      {kw}
                      <button
                        type="button"
                        onClick={() => removeSecondaryKeyword(kw)}
                        className="mr-1 p-0.5 rounded-full hover:bg-teal-100 text-teal-500 hover:text-teal-700 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <div className="flex items-center flex-1 min-w-[180px] gap-2">
                    <input
                      type="text"
                      value={secondaryKeywordInput}
                      onChange={(e) => setSecondaryKeywordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSecondaryKeyword();
                        }
                      }}
                      placeholder="افزودن کلمه کلیدی و Enter..."
                      className="flex-1 bg-transparent py-1.5 px-1 text-sm outline-none text-slate-700 min-w-[140px]"
                    />
                    <button
                      type="button"
                      onClick={addSecondaryKeyword}
                      className="p-1.5 rounded-xl bg-teal-600 text-white hover:bg-teal-700 transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 block">آدرس کنونیکال (Canonical)</label>
                <input
                  type="text"
                  value={canonicalUrl}
                  onChange={(e) => setCanonicalUrl(e.target.value)}
                  dir="ltr"
                  placeholder={`/cities/${slug || 'slug'}`}
                  className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Card title="وضعیت و ترتیب نمایش" icon={<ListChecks className="h-4 w-4 text-teal-600" />}>
            <div className="space-y-4">
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 cursor-pointer hover:bg-emerald-50 transition-colors">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <div className="text-sm font-black text-emerald-800">نمایش فعال</div>
                  <div className="text-xs font-bold text-emerald-600/70 mt-0.5">
                    شهر در فهرست عمومی و صفحات مرتبط نمایش داده می‌شود.
                  </div>
                </div>
              </label>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600 block">ترتیب نمایش</label>
                <input
                  type="number"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  min={0}
                  className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
                <p className="text-[11px] font-bold text-slate-400 leading-relaxed">
                  عدد کوچک‌تر در فهرست‌ها بالاتر نمایش داده می‌شود.
                </p>
              </div>
            </div>
          </Card>

          <Card title="موقعیت جغرافیایی و تماس" icon={<MapPin className="h-4 w-4 text-blue-600" />}>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600 block inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  شماره تماس
                </label>
                <input
                  type="text"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  dir="ltr"
                  placeholder="02112345678"
                  className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600 block inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  جمعیت
                </label>
                <input
                  type="number"
                  value={population}
                  onChange={(e) => setPopulation(e.target.value)}
                  min={0}
                  placeholder="مثلاً: ۸۷۰۰۰۰۰"
                  className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600 block">عرض جغرافیایی</label>
                  <input
                    type="text"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    dir="ltr"
                    placeholder="35.6892"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600 block">طول جغرافیایی</label>
                  <input
                    type="text"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    dir="ltr"
                    placeholder="51.3890"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>
              </div>
            </div>
          </Card>

          <Card title="تصویر شاخص و سئوی تصویر" icon={<FileText className="h-4 w-4 text-rose-500" />}>
            <FeaturedImageUploader
              imageUrl={coverImageUrl || null}
              imageAlt={imageAlt}
              onImageChange={(url) => setCoverImageUrl(url || '')}
              onAltChange={setImageAlt}
              title="تصویر شاخص شهر"
            />
            <div className="mt-3 space-y-2">
              <label className="text-xs font-bold text-slate-600 block">تصویر اوپن‌گراف (OG Image)</label>
              <input
                type="text"
                value={ogImageUrl}
                onChange={(e) => setOgImageUrl(e.target.value)}
                dir="ltr"
                placeholder="/uploads/og-tehran.jpg"
                className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
              />
            </div>
          </Card>

          <Card
            title="خدمات مرتبط"
            icon={<Layers className="h-4 w-4 text-indigo-500" />}
            action={
              <span className="text-[11px] font-black text-slate-400">
                {selectedServiceIds.length.toLocaleString('fa-IR')} خدمت
              </span>
            }
          >
            <div className="space-y-4">
              <div className="relative">
                <input
                  type="text"
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  placeholder="جستجوی خدمت..."
                  className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 p-2.5 rounded-2xl border border-gray-200 bg-white max-h-[200px] overflow-y-auto">
                {serviceOptions.length === 0 ? (
                  <span className="text-xs text-slate-400 py-1 px-1">خدمتی تعریف نشده است</span>
                ) : filteredServiceOptions.length === 0 ? (
                  <span className="text-xs text-slate-400 py-1 px-1">نتیجه‌ای یافت نشد</span>
                ) : (
                  filteredServiceOptions.map((service) => {
                    const active = selectedServiceIds.includes(service.id);
                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => toggleService(service.id)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition-all ${
                          active
                            ? 'bg-indigo-600 text-white border border-indigo-600 shadow-sm'
                            : 'bg-slate-50 text-slate-600 border border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
                        }`}
                      >
                        {service.title || service.code}
                      </button>
                    );
                  })
                )}
              </div>

              {selectedServiceIds.length > 0 && (
                <div className="space-y-3">
                  {selectedServiceIds.map((id) => {
                    const opt = serviceOptions.find((s) => s.id === id);
                    const setting = serviceSettings[id];
                    if (!setting) return null;
                    return (
                      <div key={id} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-black text-slate-700 truncate">
                            {opt?.title || `خدمت #${id}`}
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleService(id)}
                            title="حذف خدمت"
                            className="p-1 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 block">قیمت پایه (تومان)</label>
                            <input
                              type="number"
                              value={setting.startingPrice}
                              onChange={(e) => updateServiceSetting(id, { startingPrice: e.target.value })}
                              min={0}
                              placeholder="اختیاری"
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 block">زمان پاسخ (دقیقه)</label>
                            <input
                              type="number"
                              value={setting.estimatedResponseMinutes}
                              onChange={(e) => updateServiceSetting(id, { estimatedResponseMinutes: e.target.value })}
                              min={0}
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-500 block">یادداشت قیمت</label>
                          <input
                            type="text"
                            value={setting.pricingNotes}
                            onChange={(e) => updateServiceSetting(id, { pricingNotes: e.target.value })}
                            placeholder="اختیاری"
                            className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                          />
                        </div>

                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={setting.has24HourService}
                              onChange={(e) => updateServiceSetting(id, { has24HourService: e.target.checked })}
                              className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                            />
                            <span className="text-[11px] font-bold text-slate-600">خدمات ۲۴ ساعته</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={setting.isActive}
                              onChange={(e) => updateServiceSetting(id, { isActive: e.target.checked })}
                              className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span className="text-[11px] font-bold text-slate-600">فعال</span>
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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
