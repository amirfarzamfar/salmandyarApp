'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import {
  ArrowLeft,
  Save,
  Eye,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Award,
  MapPin,
  Target,
  MessageSquareQuote,
  Image as ImageIcon,
  Upload,
  RotateCcw,
  Search as SearchIcon,
  History,
  SaveAll,
  Check,
  ExternalLink,
  Star,
  Link2,
  Video,
  Wallet,
  LayoutGrid,
  FileText,
  FolderOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/progress';
import adminContentApi, {
  type UpsertServiceLandingOverridePayload,
} from '@/lib/content-admin-api';
import { resolveApiUrl } from '@/lib/network';
import MediaPicker from '@/components/media/MediaPicker';
import type { MediaFileItem } from '@/lib/media-api';
import { listCities, listDiseases } from '@/lib/content-api';
import { safeNumber, formatJalaliDateTime } from '@/lib/utils';
import { serviceSeoProfiles, specialServiceLandingProfiles, sitePageProfiles } from '@/lib/data/content-data';
import type { ServiceSeoProfile } from '@/lib/types/content';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
type ApiErrorShape = { response?: { data?: { message?: string }; status?: number }; message?: string };

type BenefitRow = { title: string; description: string; iconName: string; colorClass: string };
type TargetRow = { title: string; description: string; relatedDiseaseId: string };
type CoverageRow = {
  areaName: string;
  cityId: string;
  district: string;
  notes: string;
  has24HourService: boolean;
  additionalCost: string;
};
type TestimonialRow = {
  clientFullName: string;
  clientRole: string;
  rating: number;
  content: string;
  highlight: string;
  profileImageUrl: string;
  isApproved: boolean;
  isFeatured: boolean;
};

type SeoSectionRow = { heading: string; content: string };
type FaqRow = { question: string; answer: string };

type Option = { id: number; name: string };

const emptyBenefit = (): BenefitRow => ({ title: '', description: '', iconName: '', colorClass: '' });
const emptySeoSection = (): SeoSectionRow => ({ heading: '', content: '' });
const emptyFaq = (): FaqRow => ({ question: '', answer: '' });
const emptyTarget = (): TargetRow => ({ title: '', description: '', relatedDiseaseId: '' });
const emptyCoverage = (): CoverageRow => ({
  areaName: '',
  cityId: '',
  district: '',
  notes: '',
  has24HourService: false,
  additionalCost: '',
});
const emptyTestimonial = (): TestimonialRow => ({
  clientFullName: '',
  clientRole: '',
  rating: 5,
  content: '',
  highlight: '',
  profileImageUrl: '',
  isApproved: true,
  isFeatured: false,
});

function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s\u200c]+/g, '-')
    .replace(/[^\p{L}\p{Nd}-]/gu, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

export default function ServiceLandingFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editSlug = (searchParams.get('edit') ?? '').trim();
  const returnTo = (searchParams.get('from') ?? '').trim();

  const baseProfile = useMemo<ServiceSeoProfile | null>(
    () =>
      [
        ...(serviceSeoProfiles as ServiceSeoProfile[]),
        ...specialServiceLandingProfiles,
        ...sitePageProfiles,
      ].find((s) => s.slug === editSlug) ?? null,
    [editSlug]
  );

  const isSitePage = useMemo(
    () => sitePageProfiles.some((p) => p.slug === editSlug),
    [editSlug]
  );

  const [optionsLoading, setOptionsLoading] = useState(true);
  const [cities, setCities] = useState<Option[]>([]);
  const [diseases, setDiseases] = useState<Option[]>([]);

  const [slug, setSlug] = useState('');
  const [longDescription, setLongDescription] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [primaryKeyword, setPrimaryKeyword] = useState('');
  const [secondaryKeywords, setSecondaryKeywords] = useState<string[]>([]);
  const [keywordDraft, setKeywordDraft] = useState('');
  const [canonicalUrl, setCanonicalUrl] = useState('');

  const [heroImageUrl, setHeroImageUrl] = useState('');
  const [ogImageUrl, setOgImageUrl] = useState('');
  const [twitterImageUrl, setTwitterImageUrl] = useState('');

  const [primaryCtaText, setPrimaryCtaText] = useState('');
  const [primaryCtaLink, setPrimaryCtaLink] = useState('');
  const [videoPresentationUrl, setVideoPresentationUrl] = useState('');

  const [startingPrice, setStartingPrice] = useState('');
  const [priceRangeText, setPriceRangeText] = useState('');

  const [showInHomePage, setShowInHomePage] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [displayOrder, setDisplayOrder] = useState('0');

  const [benefits, setBenefits] = useState<BenefitRow[]>([]);
  const [targetPatients, setTargetPatients] = useState<TargetRow[]>([]);
  const [coverageAreas, setCoverageAreas] = useState<CoverageRow[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialRow[]>([]);
  const [seoSections, setSeoSections] = useState<SeoSectionRow[]>([]);
  const [faqs, setFaqs] = useState<FaqRow[]>([]);
  const [relatedSlugsText, setRelatedSlugsText] = useState('');

  const [loadingDetail, setLoadingDetail] = useState(!!editSlug);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const aliveRef = useRef(true);
  const initialSnapshotRef = useRef<string | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  /* ---------- Load lookups ---------- */
  useEffect(() => {
    let alive = true;
    setOptionsLoading(true);
    Promise.all([
      listCities().catch(() => []),
      listDiseases({ pageSize: 200 }).catch(() => ({ items: [] as Option[] })),
    ])
      .then(([cityList, diseaseRes]) => {
        if (!alive) return;
        setCities(Array.isArray(cityList) ? (cityList as Option[]) : []);
        const diseaseItems = (diseaseRes as { items?: Option[] })?.items ?? [];
        setDiseases(Array.isArray(diseaseItems) ? diseaseItems : []);
      })
      .finally(() => {
        if (alive) setOptionsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  /* ---------- اعمال محتوای پایهٔ مقاله از content-data روی فرم ---------- */
  const applyBaseProfile = useCallback((base: ServiceSeoProfile) => {
    setSlug(base.slug);
    setLongDescription(base.longDescription ?? '');
    setMetaTitle(base.metaTitle ?? '');
    setMetaDescription(base.metaDescription ?? '');
    setPrimaryKeyword(base.primaryKeyword ?? '');
    setSecondaryKeywords(Array.isArray(base.secondaryKeywords) ? [...base.secondaryKeywords] : []);
    setCanonicalUrl(base.canonicalUrl ?? '');
    setHeroImageUrl(base.heroImageUrl ?? '');
    setOgImageUrl(base.ogImageUrl ?? '');
    setTwitterImageUrl(base.twitterImageUrl ?? '');
    setPrimaryCtaText(base.primaryCtaText ?? '');
    setPrimaryCtaLink(base.primaryCtaLink ?? '');
    setVideoPresentationUrl(base.videoPresentationUrl ?? '');
    setStartingPrice(base.startingPrice != null ? String(base.startingPrice) : '');
    setPriceRangeText(base.priceRangeText ?? '');
    setShowInHomePage(!!base.showInHomePage);
    setIsFeatured(!!base.isFeatured);
    setIsActive(true);
    setDisplayOrder(String(base.displayOrder ?? 0));
    setBenefits(
      (base.benefits ?? []).map((b) => ({
        title: b.title ?? '',
        description: b.description ?? '',
        iconName: b.iconName ?? '',
        colorClass: b.colorClass ?? '',
      }))
    );
    setTargetPatients(
      (base.targetPatients ?? []).map((t) => ({
        title: t.title ?? '',
        description: t.description ?? '',
        relatedDiseaseId: t.relatedDiseaseId != null ? String(t.relatedDiseaseId) : '',
      }))
    );
    setCoverageAreas(
      (base.coverageAreas ?? []).map((c) => ({
        areaName: c.areaName ?? '',
        cityId: c.cityId != null ? String(c.cityId) : '',
        district: c.district ?? '',
        notes: c.notes ?? '',
        has24HourService: !!c.has24HourService,
        additionalCost: c.additionalCost != null ? String(c.additionalCost) : '',
      }))
    );
    setTestimonials(
      (base.testimonials ?? []).map((t) => ({
        clientFullName: t.clientFullName ?? '',
        clientRole: t.clientRole ?? '',
        rating: t.rating ?? 5,
        content: t.content ?? '',
        highlight: t.highlight ?? '',
        profileImageUrl: t.profileImageUrl ?? '',
        isApproved: !!t.isApproved,
        isFeatured: !!t.isFeatured,
      }))
    );
    setSeoSections(
      (base.seoSections ?? []).map((s) => ({ heading: s.heading ?? '', content: s.content ?? '' }))
    );
    setFaqs((base.faqs ?? []).map((f) => ({ question: f.question ?? '', answer: f.answer ?? '' })));
    setRelatedSlugsText((base.relatedServicesSlugs ?? []).join('\n'));
    setLastUpdatedAt(null);
  }, []);

  /* ---------- بارگذاری بازنویسی ذخیره‌شده (اگر وجود داشته باشد) ---------- */
  const loadOverride = useCallback(
    async (targetSlug: string, base: ServiceSeoProfile | null) => {
      setLoadingDetail(true);
      setLoadError(null);
      if (base) applyBaseProfile(base);
      try {
        const d = await adminContentApi.getServiceLandingOverride(targetSlug);
        if (!aliveRef.current || !d) return;
        setLongDescription(d.longDescription ?? '');
        setMetaTitle(d.metaTitle ?? '');
        setMetaDescription(d.metaDescription ?? '');
        setPrimaryKeyword(d.primaryKeyword ?? '');
        setSecondaryKeywords(Array.isArray(d.secondaryKeywords) ? [...d.secondaryKeywords] : []);
        setCanonicalUrl(d.canonicalUrl ?? '');
        setHeroImageUrl(d.heroImageUrl ?? '');
        setOgImageUrl(d.ogImageUrl ?? '');
        setTwitterImageUrl(d.twitterImageUrl ?? '');
        setPrimaryCtaText(d.primaryCtaText ?? '');
        setPrimaryCtaLink(d.primaryCtaLink ?? '');
        setVideoPresentationUrl(d.videoPresentationUrl ?? '');
        setStartingPrice(d.startingPrice != null ? String(d.startingPrice) : '');
        setPriceRangeText(d.priceRangeText ?? '');
        setShowInHomePage(!!d.showInHomePage);
        setIsFeatured(!!d.isFeatured);
        setIsActive(!!d.isActive);
        setDisplayOrder(String(d.displayOrder ?? 0));
        setBenefits(
          (d.benefits ?? []).map((b) => ({
            title: b.title ?? '',
            description: b.description ?? '',
            iconName: b.iconName ?? '',
            colorClass: b.colorClass ?? '',
          }))
        );
        setTargetPatients(
          (d.targetPatients ?? []).map((t) => ({
            title: t.title ?? '',
            description: t.description ?? '',
            relatedDiseaseId: t.relatedDiseaseId != null ? String(t.relatedDiseaseId) : '',
          }))
        );
        setCoverageAreas(
          (d.coverageAreas ?? []).map((c) => ({
            areaName: c.areaName ?? '',
            cityId: c.cityId != null ? String(c.cityId) : '',
            district: c.district ?? '',
            notes: c.notes ?? '',
            has24HourService: !!c.has24HourService,
            additionalCost: c.additionalCost != null ? String(c.additionalCost) : '',
          }))
        );
        setTestimonials(
          (d.testimonials ?? []).map((t) => ({
            clientFullName: t.clientFullName ?? '',
            clientRole: t.clientRole ?? '',
            rating: t.rating ?? 5,
            content: t.content ?? '',
            highlight: t.highlight ?? '',
            profileImageUrl: t.profileImageUrl ?? '',
            isApproved: !!t.isApproved,
            isFeatured: !!t.isFeatured,
          }))
        );
        setSeoSections(
          (d.seoSections ?? []).map((s) => ({ heading: s.heading ?? '', content: s.content ?? '' }))
        );
        setFaqs((d.faqs ?? []).map((f) => ({ question: f.question ?? '', answer: f.answer ?? '' })));
        setRelatedSlugsText((d.relatedServicesSlugs ?? []).join('\n'));
        setLastUpdatedAt(d.updatedAt ?? null);
      } catch (err: unknown) {
        const e = err as ApiErrorShape;
        if (e?.response?.status !== 404) {
          setLoadError(e?.response?.data?.message ?? e?.message ?? 'خطا در بارگذاری اطلاعات لندینگ');
        }
      } finally {
        if (aliveRef.current) setLoadingDetail(false);
      }
    },
    [applyBaseProfile]
  );

  useEffect(() => {
    if (editSlug) void loadOverride(editSlug, baseProfile);
  }, [editSlug, baseProfile, loadOverride]);

  const captureSnapshot = useCallback(
    () =>
      JSON.stringify({
        slug, longDescription, metaTitle, metaDescription, primaryKeyword,
        secondaryKeywords, canonicalUrl, heroImageUrl, ogImageUrl, twitterImageUrl,
        primaryCtaText, primaryCtaLink, videoPresentationUrl, startingPrice, priceRangeText,
        showInHomePage, isFeatured, isActive, displayOrder, benefits, targetPatients, coverageAreas,
        testimonials, seoSections, faqs, relatedSlugsText,
      }),
    [
      slug, longDescription, metaTitle, metaDescription, primaryKeyword,
      secondaryKeywords, canonicalUrl, heroImageUrl, ogImageUrl, twitterImageUrl,
      primaryCtaText, primaryCtaLink, videoPresentationUrl, startingPrice, priceRangeText,
      showInHomePage, isFeatured, isActive, displayOrder, benefits, targetPatients, coverageAreas,
      testimonials, seoSections, faqs, relatedSlugsText,
    ]
  );

  useEffect(() => {
    if (initialSnapshotRef.current === null && !loadingDetail) {
      initialSnapshotRef.current = captureSnapshot();
    }
  }, [captureSnapshot, loadingDetail]);

  useEffect(() => {
    if (loadingDetail) return;
    const snap = captureSnapshot();
    if (initialSnapshotRef.current && snap !== initialSnapshotRef.current) {
      setHasUnsavedChanges(true);
    }
  }, [captureSnapshot, loadingDetail]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges && saveStatus !== 'saving') {
        e.preventDefault();
        e.returnValue = 'تغییرات ذخیره نشده‌اند.';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges, saveStatus]);

  const [seoScore, seoSuggestions] = useMemo(() => {
    let score = 20;
    const suggestions: { text: string; ok: boolean }[] = [];

    const push = (ok: boolean, okText: string, badText: string, weight: number) => {
      if (ok) score += weight;
      suggestions.push({ ok, text: ok ? okText : badText });
    };

    push(!!slug, 'نامک (Slug) تعریف شده است', 'نامک (Slug) الزامی است', 8);
    push(
      metaTitle.trim().length >= 30 && metaTitle.trim().length <= 60,
      'طول عنوان متا در محدوده ایده‌آل (۳۰ تا ۶۰)',
      'عنوان متا را بین ۳۰ تا ۶۰ کاراکتر بنویسید',
      12
    );
    push(
      metaDescription.trim().length >= 70 && metaDescription.trim().length <= 160,
      'طول توضیحات متا در محدوده ایده‌آل (۷۰ تا ۱۶۰)',
      'توضیحات متا را بین ۷۰ تا ۱۶۰ کاراکتر بنویسید',
      12
    );
    push(primaryKeyword.trim().length >= 3, 'کلمه کلیدی اصلی تعریف شده', 'کلمه کلیدی اصلی را مشخص کنید', 8);
    push(secondaryKeywords.length >= 3, 'کلمات کلیدی فرعی کافی است', 'حداقل ۳ کلمه کلیدی فرعی اضافه کنید', 6);
    push(longDescription.trim().length >= 120, 'توضیحات بلند جامع است', 'یک توضیح بلند حداقل ۱۲۰ کاراکتری بنویسید', 10);
    push(!!heroImageUrl, 'تصویر شاخص (Hero) انتخاب شده', 'تصویر شاخص (Hero) را بارگذاری کنید', 12);
    push(!!ogImageUrl, 'تصویر OG برای اشتراک‌گذاری تنظیم شده', 'تصویر OG را تنظیم کنید', 6);
    push(benefits.filter((b) => b.title.trim()).length >= 3, 'حداقل ۳ مزیت ثبت شده', 'حداقل ۳ مزیت اضافه کنید', 8);
    push(targetPatients.filter((t) => t.title.trim()).length >= 1, 'بیماران هدف مشخص شده‌اند', 'بیماران هدف را مشخص کنید', 5);
    push(coverageAreas.filter((c) => c.areaName.trim()).length >= 1, 'مناطق تحت پوشش ثبت شده', 'مناطق تحت پوشش را اضافه کنید', 5);
    push(testimonials.filter((t) => t.clientFullName.trim()).length >= 1, 'نظر مشتری ثبت شده', 'حداقل یک نظر مشتری اضافه کنید', 4);
    push(
      seoSections.filter((s) => s.heading.trim() && s.content.trim()).length >= 4,
      'محتوای آموزشی ۴ بخشی کامل است',
      'محتوای تخصصی و آموزشی را در ۴ بخش تکمیل کنید',
      8
    );
    push(faqs.filter((f) => f.question.trim() && f.answer.trim()).length >= 3, 'پرسش‌های متداول ثبت شده', 'حداقل ۳ پرسش متداول اضافه کنید', 4);
    push(!!canonicalUrl, 'آدرس کانونیکال تنظیم شده', 'آدرس کانونیکال را تنظیم کنید', 3);

    score = Math.min(100, score);
    return [score, suggestions] as const;
  }, [
    slug, metaTitle, metaDescription, primaryKeyword, secondaryKeywords.length,
    longDescription, heroImageUrl, ogImageUrl, benefits, targetPatients, coverageAreas,
    testimonials, seoSections, faqs, canonicalUrl,
  ]);

  /* ---------- Handlers ---------- */
  const handleAddKeyword = () => {
    const kw = keywordDraft.trim();
    if (!kw) return;
    if (!secondaryKeywords.includes(kw)) {
      setSecondaryKeywords((prev) => [...prev, kw]);
    }
    setKeywordDraft('');
  };

  const buildPayload = (): UpsertServiceLandingOverridePayload => ({
    longDescription: longDescription.trim() || null,
    heroImageUrl: heroImageUrl || null,
    ogImageUrl: ogImageUrl || null,
    twitterImageUrl: twitterImageUrl || null,
    metaTitle: metaTitle.trim() || null,
    metaDescription: metaDescription.trim() || null,
    primaryKeyword: primaryKeyword.trim() || null,
    secondaryKeywords,
    canonicalUrl: canonicalUrl.trim() || null,
    videoPresentationUrl: videoPresentationUrl.trim() || null,
    primaryCtaText: primaryCtaText.trim() || null,
    primaryCtaLink: primaryCtaLink.trim() || null,
    startingPrice: startingPrice.trim() === '' ? null : Number(startingPrice),
    priceRangeText: priceRangeText.trim() || null,
    showInHomePage,
    isFeatured,
    isActive,
    displayOrder: safeNumber(displayOrder, 0),
    benefits: benefits
      .filter((b) => b.title.trim())
      .map((b, i) => ({
        title: b.title.trim(),
        description: b.description.trim() || null,
        iconName: b.iconName.trim() || null,
        colorClass: b.colorClass.trim() || null,
        displayOrder: i,
      })),
    targetPatients: targetPatients
      .filter((t) => t.title.trim())
      .map((t, i) => ({
        title: t.title.trim(),
        description: t.description.trim() || null,
        relatedDiseaseId: t.relatedDiseaseId ? safeNumber(t.relatedDiseaseId, 0) || null : null,
        displayOrder: i,
      })),
    coverageAreas: coverageAreas
      .filter((c) => c.areaName.trim())
      .map((c, i) => ({
        areaName: c.areaName.trim(),
        cityId: c.cityId ? safeNumber(c.cityId, 0) || null : null,
        district: c.district.trim() || null,
        notes: c.notes.trim() || null,
        has24HourService: c.has24HourService,
        additionalCost: c.additionalCost.trim() === '' ? null : Number(c.additionalCost),
        displayOrder: i,
      })),
    testimonials: testimonials
      .filter((t) => t.clientFullName.trim() && t.content.trim())
      .map((t, i) => ({
        clientFullName: t.clientFullName.trim(),
        content: t.content.trim(),
        clientRole: t.clientRole.trim() || null,
        profileImageUrl: t.profileImageUrl || null,
        rating: t.rating,
        highlight: t.highlight.trim() || null,
        displayOrder: i,
        isApproved: t.isApproved,
        isFeatured: t.isFeatured,
      })),
    seoSections: seoSections
      .filter((s) => s.heading.trim())
      .map((s, i) => ({ heading: s.heading.trim(), content: s.content.trim() || null, displayOrder: i })),
    faqs: faqs
      .filter((f) => f.question.trim() && f.answer.trim())
      .map((f, i) => ({ question: f.question.trim(), answer: f.answer.trim(), displayOrder: i })),
    relatedServicesSlugs: relatedSlugsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
  });

  const validate = (): string | null => {
    if (!editSlug) return 'مقاله لندینگ انتخاب نشده است';
    if (metaTitle.trim().length > 200) return 'عنوان متا نباید بیشتر از ۲۰۰ کاراکتر باشد';
    if (metaDescription.trim().length > 1000) return 'توضیحات متا نباید بیشتر از ۱۰۰۰ کاراکتر باشد';
    const price = startingPrice.trim() === '' ? null : Number(startingPrice);
    if (price != null && (Number.isNaN(price) || price < 0)) return 'قیمت شروع باید عددی و بزرگ‌تر از صفر باشد';
    const badTestimonial = testimonials.find((t) => t.rating < 1 || t.rating > 5);
    if (badTestimonial) return 'امتیاز هر نظر باید بین ۱ تا ۵ باشد';
    const dup = benefits.filter((b) => b.title.trim()).map((b) => b.title.trim());
    if (new Set(dup).size !== dup.length) return 'عناوین مزایا نباید تکراری باشند';
    const badSection = seoSections.find((s) => !s.heading.trim() && s.content.trim());
    if (badSection) return 'برای هر بخش مقاله، عنوان الزامی است';
    const badFaq = faqs.find((f) => (f.question.trim() && !f.answer.trim()) || (!f.question.trim() && f.answer.trim()));
    if (badFaq) return 'پرسش و پاسخ هر سؤال متداول باید کامل باشد';
    return null;
  };

  const handleSubmit = async () => {
    if (submitting) return;
    const error = validate();
    if (error) {
      toast.error(error);
      return;
    }
    setSubmitting(true);
    setSaveStatus('saving');
    try {
      const payload = buildPayload();
      const res = (await adminContentApi.upsertServiceLandingOverride(editSlug, payload)) as
        | { message?: string }
        | undefined;
      toast.success(res?.message || 'محتوای مقاله لندینگ با موفقیت ذخیره شد');
      setSaveStatus('saved');
      initialSnapshotRef.current = captureSnapshot();
      setHasUnsavedChanges(false);
      const target = returnTo === 'landings' || isSitePage
        ? '/dashboard/admin/content/landings'
        : '/dashboard/admin/content/services';
      window.setTimeout(() => router.push(target), 800);
    } catch (err: unknown) {
      const e = err as ApiErrorShape;
      const msg = e?.response?.data?.message ?? e?.message ?? 'خطا در ذخیره مقاله لندینگ';
      toast.error(msg);
      setSaveStatus('error');
    } finally {
      if (aliveRef.current) setSubmitting(false);
    }
  };

  const handleDiscard = () => {
    if (!confirm('تغییرات ذخیره نشده کنار گذاشته شوند؟')) return;
    if (editSlug) {
      void loadOverride(editSlug, baseProfile);
    }
    window.setTimeout(() => {
      initialSnapshotRef.current = captureSnapshot();
      setHasUnsavedChanges(false);
    }, 0);
  };

  const handlePreview = () => {
    const target = normalizeSlug(slug);
    if (!target) {
      toast('ابتدا نامک را تعیین کنید', { icon: '📝' });
      return;
    }
    const path = isSitePage ? `/${target}` : `/services/${target}`;
    window.open(path, '_blank', 'noopener,noreferrer');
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
    <div className="space-y-6 p-4 sm:p-6 lg:p-8" dir="rtl">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <Link
            href="/dashboard/admin/content/services"
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-teal-600 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            بازگشت به لیست لندینگ خدمات
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-black text-gray-900">
              {baseProfile ? 'ویرایش مقاله لندینگ' : 'مقاله لندینگ یافت نشد'}
            </h1>
            {renderSaveStatusBadge()}
            {editSlug && lastUpdatedAt && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-1 text-[11px] font-black text-slate-600">
                <History className="h-3 w-3" />
                آخرین ویرایش: {formatJalaliDateTime(String(lastUpdatedAt))}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500">
            تصاویر، متن کامل مقاله، مزایا، بیماران هدف، مناطق تحت پوشش، نظرات و سئو را ویرایش کنید. این مقاله مستقل از مدیریت خدمات است.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleDiscard} disabled={submitting || loadingDetail}>
            <RotateCcw className="ml-2 h-4 w-4" />
            بازنشانی
          </Button>
          <Button variant="ghost" size="sm" onClick={handlePreview} disabled={submitting || loadingDetail}>
            <Eye className="ml-2 h-4 w-4" />
            پیش‌نمایش
            {editSlug && <ExternalLink className="mr-1 h-3 w-3" />}
          </Button>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={submitting || loadingDetail || optionsLoading}
            className="bg-gradient-to-l from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 shadow-lg shadow-teal-600/20"
          >
            {submitting ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Save className="ml-2 h-4 w-4" />}
            {editSlug ? 'ذخیره تغییرات' : 'ذخیره'}
          </Button>
        </div>
      </div>

      {loadingDetail ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 flex flex-col items-center justify-center gap-3 shadow-sm">
          <Loader2 className="h-10 w-10 text-teal-600 animate-spin" />
          <div className="text-sm font-bold text-slate-700">در حال بارگذاری اطلاعات لندینگ...</div>
        </div>
      ) : !baseProfile ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-100 flex items-center justify-center flex-shrink-0">
            <AlertCircle className="h-5 w-5 text-amber-600" />
          </div>
          <div className="flex-1">
            <div className="text-base font-black text-amber-800">مقاله لندینگ یافت نشد</div>
            <div className="mt-1 text-sm font-bold text-amber-700/80">
              مقاله‌ای با نامک «{editSlug || '—'}» پیدا نشد. از لیست لندینگ‌ها یک مقاله را برای ویرایش انتخاب کنید.
            </div>
          </div>
          <Link href="/dashboard/admin/content/services">
            <Button size="sm" variant="outline">
              <ArrowLeft className="ml-2 h-4 w-4" />
              بازگشت به لیست
            </Button>
          </Link>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 shadow-sm flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center flex-shrink-0">
            <AlertCircle className="h-5 w-5 text-rose-600" />
          </div>
          <div className="flex-1">
            <div className="text-base font-black text-rose-800">خطا در بارگذاری لندینگ</div>
            <div className="mt-1 text-sm font-bold text-rose-600/80">{loadError}</div>
          </div>
          <Button size="sm" variant="outline" onClick={() => editSlug && loadOverride(editSlug, baseProfile)}>
            <RotateCcw className="ml-2 h-4 w-4" />
            تلاش مجدد
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* ============ Main column ============ */}
          <div className="lg:col-span-8 space-y-6">
            <Card title="اطلاعات اصلی" icon={<FileText className="h-4 w-4 text-teal-600" />}>
              <div className="space-y-5">
                <div className="rounded-2xl bg-slate-50/70 border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-slate-800">
                      {baseProfile.serviceDefinition?.title ?? baseProfile.slug}
                    </span>
                    {baseProfile.serviceDefinition?.code && (
                      <span className="text-[11px] font-mono font-bold text-slate-500 bg-white border border-slate-200 rounded-full px-2 py-0.5">
                        {baseProfile.serviceDefinition.code}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-bold text-slate-400 leading-relaxed">
                    این مقاله لندینگ مستقل از «مدیریت خدمات» است و ویرایش‌های شما روی همان مقالهٔ صفحه عمومی اعمال می‌شود.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 block">نامک URL (Slug) — غیرقابل تغییر</label>
                  <div className="flex items-stretch overflow-hidden rounded-2xl border border-gray-200 bg-slate-50">
                    <div className="px-3.5 bg-slate-100 text-xs font-mono text-slate-500 flex items-center border-l border-gray-200">
                      /services/
                    </div>
                    <div dir="ltr" className="flex-1 px-3 py-3 text-sm font-mono text-slate-600 truncate">
                      {slug}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-slate-700">توضیحات بلند لندینگ</label>
                    <span className={`text-xs font-bold ${longDescription.length > 500 ? 'text-rose-600' : 'text-slate-400'}`}>
                      {longDescription.length}/۵۰۰
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={longDescription}
                    onChange={(e) => setLongDescription(e.target.value)}
                    maxLength={500}
                    placeholder="توضیح جامع و جذاب درباره این خدمت که در ابتدای صفحه لندینگ نمایش داده می‌شود..."
                    className="w-full resize-none rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>
              </div>
            </Card>

            <Card title="سئو و متادیتا" icon={<SearchIcon className="h-4 w-4 text-amber-500" />}>
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-slate-700">عنوان متا (Meta Title)</label>
                    <span className={`text-xs font-bold ${metaTitle.length > 60 ? 'text-rose-600' : 'text-slate-400'}`}>
                      {metaTitle.length}/۶۰
                    </span>
                  </div>
                  <input
                    type="text"
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    maxLength={100}
                    placeholder="عنوان صفحه در نتایج گوگل..."
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-slate-700">توضیحات متا (Meta Description)</label>
                    <span className={`text-xs font-bold ${metaDescription.length > 160 ? 'text-rose-600' : 'text-slate-400'}`}>
                      {metaDescription.length}/۱۶۰
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    maxLength={500}
                    placeholder="توضیح کوتاه برای نمایش در نتایج موتورهای جستجو..."
                    className="w-full resize-none rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 block">کلمه کلیدی اصلی</label>
                  <input
                    type="text"
                    value={primaryKeyword}
                    onChange={(e) => setPrimaryKeyword(e.target.value)}
                    maxLength={200}
                    placeholder="مانند: پرستاری در منزل"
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
                        {kw}
                        <button
                          type="button"
                          onClick={() => setSecondaryKeywords((prev) => prev.filter((k) => k !== kw))}
                          className="mr-1 p-0.5 rounded-full hover:bg-teal-100 text-teal-500 hover:text-teal-700 transition-colors"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <div className="flex items-center flex-1 min-w-[180px] gap-2">
                      <input
                        type="text"
                        value={keywordDraft}
                        onChange={(e) => setKeywordDraft(e.target.value)}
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
                  <label className="text-sm font-bold text-slate-700 block inline-flex items-center gap-1">
                    <Link2 className="h-3.5 w-3.5 text-slate-400" />
                    آدرس کانونیکال (Canonical URL)
                  </label>
                  <input
                    type="text"
                    value={canonicalUrl}
                    onChange={(e) => setCanonicalUrl(e.target.value)}
                    dir="ltr"
                    maxLength={500}
                    placeholder="https://example.com/services/home-nursing"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all font-mono"
                  />
                </div>
              </div>
            </Card>

            <Card title="مزایای خدمت (Benefits)" icon={<Award className="h-4 w-4 text-amber-600" />}>
              <RepeaterList
                rows={benefits}
                onChange={setBenefits}
                onAdd={() => setBenefits((prev) => [...prev, emptyBenefit()])}
                addLabel="افزودن مزیت"
                emptyText="هنوز مزیتی اضافه نشده است."
                render={(row, updateRow) => (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="عنوان مزیت *">
                      <input
                        value={row.title}
                        onChange={(e) => updateRow({ title: e.target.value })}
                        maxLength={200}
                        placeholder="مانند: کاهش استرس خانواده"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <Field label="نام آیکن (اختیاری)">
                      <input
                        value={row.iconName}
                        onChange={(e) => updateRow({ iconName: e.target.value })}
                        dir="ltr"
                        maxLength={100}
                        placeholder="HeartHandshake"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500 font-mono"
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="توضیح (اختیاری)">
                        <textarea
                          rows={2}
                          value={row.description}
                          onChange={(e) => updateRow({ description: e.target.value })}
                          maxLength={1000}
                          className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-2">
                      <Field label="کلاس رنگ (اختیاری)">
                        <input
                          value={row.colorClass}
                          onChange={(e) => updateRow({ colorClass: e.target.value })}
                          dir="ltr"
                          maxLength={100}
                          placeholder="bg-emerald-50 text-emerald-600"
                          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500 font-mono"
                        />
                      </Field>
                    </div>
                  </div>
                )}
              />
            </Card>

            <Card title="بیماران هدف (Target Patients)" icon={<Target className="h-4 w-4 text-rose-600" />}>
              <RepeaterList
                rows={targetPatients}
                onChange={setTargetPatients}
                onAdd={() => setTargetPatients((prev) => [...prev, emptyTarget()])}
                addLabel="افزودن بیمار هدف"
                emptyText="هنوز گروهی از بیماران هدف تعیین نشده است."
                render={(row, updateRow) => (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="عنوان *">
                      <input
                        value={row.title}
                        onChange={(e) => updateRow({ title: e.target.value })}
                        maxLength={200}
                        placeholder="مانند: سالمندان دارای زخم بستر"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <Field label="بیماری مرتبط (اختیاری)">
                      <select
                        value={row.relatedDiseaseId}
                        onChange={(e) => updateRow({ relatedDiseaseId: e.target.value })}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500 bg-white"
                      >
                        <option value="">بدون ارتباط</option>
                        {diseases.map((d) => (
                          <option key={d.id} value={String(d.id)}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="توضیح (اختیاری)">
                        <textarea
                          rows={2}
                          value={row.description}
                          onChange={(e) => updateRow({ description: e.target.value })}
                          maxLength={500}
                          className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                        />
                      </Field>
                    </div>
                  </div>
                )}
              />
            </Card>

            <Card title="مناطق تحت پوشش (Coverage Areas)" icon={<MapPin className="h-4 w-4 text-blue-600" />}>
              <RepeaterList
                rows={coverageAreas}
                onChange={setCoverageAreas}
                onAdd={() => setCoverageAreas((prev) => [...prev, emptyCoverage()])}
                addLabel="افزودن منطقه"
                emptyText="هنوز منطقه‌ای ثبت نشده است."
                render={(row, updateRow) => (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="نام منطقه *">
                      <input
                        value={row.areaName}
                        onChange={(e) => updateRow({ areaName: e.target.value })}
                        maxLength={200}
                        placeholder="مانند: شمال تهران"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <Field label="شهر (اختیاری)">
                      <select
                        value={row.cityId}
                        onChange={(e) => updateRow({ cityId: e.target.value })}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500 bg-white"
                      >
                        <option value="">بدون شهر</option>
                        {cities.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="ناحیه (اختیاری)">
                      <input
                        value={row.district}
                        onChange={(e) => updateRow({ district: e.target.value })}
                        maxLength={100}
                        placeholder="مانند: منطقه ۳"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <Field label="هزینه اضافه (اختیاری)">
                      <input
                        type="number"
                        min={0}
                        value={row.additionalCost}
                        onChange={(e) => updateRow({ additionalCost: e.target.value })}
                        dir="ltr"
                        placeholder="0"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="توضیحات (اختیاری)">
                        <textarea
                          rows={2}
                          value={row.notes}
                          onChange={(e) => updateRow({ notes: e.target.value })}
                          maxLength={500}
                          className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-blue-50/50 border border-blue-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.has24HourService}
                          onChange={(e) => updateRow({ has24HourService: e.target.checked })}
                          className="w-4 h-4 rounded border-blue-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm font-bold text-blue-800">خدمات ۲۴ ساعته در این منطقه</span>
                      </label>
                    </div>
                  </div>
                )}
              />
            </Card>

            <Card title="نظرات مشتریان (Testimonials)" icon={<MessageSquareQuote className="h-4 w-4 text-emerald-600" />}>
              <RepeaterList
                rows={testimonials}
                onChange={setTestimonials}
                onAdd={() => setTestimonials((prev) => [...prev, emptyTestimonial()])}
                addLabel="افزودن نظر"
                emptyText="هنوز نظری ثبت نشده است."
                render={(row, updateRow) => (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="نام مشتری *">
                      <input
                        value={row.clientFullName}
                        onChange={(e) => updateRow({ clientFullName: e.target.value })}
                        maxLength={200}
                        placeholder="مانند: خانم رضایی"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <Field label="سمت / نسبت (اختیاری)">
                      <input
                        value={row.clientRole}
                        onChange={(e) => updateRow({ clientRole: e.target.value })}
                        maxLength={200}
                        placeholder="مانند: دختر سالمند"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <Field label="امتیاز (۱ تا ۵)">
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => updateRow({ rating: n })}
                            className={`p-1.5 rounded-lg transition-colors ${
                              n <= row.rating ? 'text-amber-500' : 'text-slate-300 hover:text-amber-300'
                            }`}
                            aria-label={`امتیاز ${n}`}
                          >
                            <Star className={`h-5 w-5 ${n <= row.rating ? 'fill-amber-400' : ''}`} />
                          </button>
                        ))}
                        <span className="text-xs font-bold text-slate-500 mr-1">
                          {row.rating.toLocaleString('fa-IR')} از ۵
                        </span>
                      </div>
                    </Field>
                    <Field label="نکته برجسته (اختیاری)">
                      <input
                        value={row.highlight}
                        onChange={(e) => updateRow({ highlight: e.target.value })}
                        maxLength={200}
                        placeholder="مانند: رضایت کامل از پرستار"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="متن نظر *">
                        <textarea
                          rows={3}
                          value={row.content}
                          onChange={(e) => updateRow({ content: e.target.value })}
                          maxLength={2000}
                          className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-2">
                      <TestimonialImageField
                        value={row.profileImageUrl}
                        onChange={(url) => updateRow({ profileImageUrl: url })}
                      />
                    </div>
                    <div className="sm:col-span-2 flex flex-wrap gap-2">
                      <label className="flex items-center gap-2 rounded-xl bg-emerald-50/50 border border-emerald-100 px-3 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.isApproved}
                          onChange={(e) => updateRow({ isApproved: e.target.checked })}
                          className="w-4 h-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="text-xs font-bold text-emerald-800">تأیید شده</span>
                      </label>
                      <label className="flex items-center gap-2 rounded-xl bg-amber-50/50 border border-amber-100 px-3 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.isFeatured}
                          onChange={(e) => updateRow({ isFeatured: e.target.checked })}
                          className="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                        />
                        <span className="text-xs font-bold text-amber-800">نظر ویژه</span>
                      </label>
                    </div>
                  </div>
                )}
              />
            </Card>

            <Card title="محتوای تخصصی و آموزشی (۴ بخش مقاله)" icon={<FileText className="h-4 w-4 text-teal-600" />}>
              <RepeaterList
                rows={seoSections}
                onChange={setSeoSections}
                onAdd={() => setSeoSections((prev) => [...prev, emptySeoSection()])}
                addLabel="افزودن بخش"
                emptyText="هنوز بخشی از محتوای تخصصی مقاله اضافه نشده است."
                render={(row, updateRow) => (
                  <div className="space-y-3">
                    <Field label="عنوان بخش *">
                      <input
                        value={row.heading}
                        onChange={(e) => updateRow({ heading: e.target.value })}
                        maxLength={300}
                        placeholder="مانند: چرا پایش ۲۴ ساعته حیاتی است؟"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <Field label={`متن کامل بخش (${row.content.length.toLocaleString('fa-IR')} کاراکتر)`}>
                      <textarea
                        rows={8}
                        value={row.content}
                        onChange={(e) => updateRow({ content: e.target.value })}
                        placeholder="متن کامل و ساختاریافتهٔ این بخش از مقاله را وارد کنید..."
                        className="w-full resize-y rounded-xl border border-gray-200 px-3 py-2 text-sm leading-relaxed outline-none focus:border-teal-500"
                      />
                    </Field>
                  </div>
                )}
              />
            </Card>

            <Card title="پرسش‌های متداول (FAQ)" icon={<MessageSquareQuote className="h-4 w-4 text-indigo-600" />}>
              <RepeaterList
                rows={faqs}
                onChange={setFaqs}
                onAdd={() => setFaqs((prev) => [...prev, emptyFaq()])}
                addLabel="افزودن پرسش"
                emptyText="هنوز پرسش متداولی اضافه نشده است."
                render={(row, updateRow) => (
                  <div className="space-y-3">
                    <Field label="پرسش *">
                      <input
                        value={row.question}
                        onChange={(e) => updateRow({ question: e.target.value })}
                        maxLength={500}
                        placeholder="مانند: هزینه پایش ۲۴ ساعته چقدر است؟"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </Field>
                    <Field label="پاسخ *">
                      <textarea
                        rows={4}
                        value={row.answer}
                        onChange={(e) => updateRow({ answer: e.target.value })}
                        maxLength={4000}
                        className="w-full resize-y rounded-xl border border-gray-200 px-3 py-2 text-sm leading-relaxed outline-none focus:border-teal-500"
                      />
                    </Field>
                  </div>
                )}
              />
            </Card>

            <Card title="خدمات مرتبط" icon={<Link2 className="h-4 w-4 text-blue-600" />}>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 block">نامک خدمات مرتبط (هر خط یک نامک)</label>
                <textarea
                  rows={5}
                  value={relatedSlugsText}
                  onChange={(e) => setRelatedSlugsText(e.target.value)}
                  dir="ltr"
                  placeholder={'home-nursing\nelderly-care-at-home'}
                  className="w-full resize-y rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 font-mono"
                />
                <p className="text-[11px] font-bold text-slate-400 leading-relaxed">
                  این نامک‌ها در بخش «خدمات مرتبط» انتهای مقاله نمایش داده می‌شوند.
                </p>
              </div>
            </Card>
          </div>
          <div className="lg:col-span-4 space-y-6">
            <Card title="امتیاز سئو" icon={<Sparkles className="h-4 w-4 text-teal-600" />}>
              <div className="space-y-4">
                <div className="rounded-2xl border border-teal-100 bg-gradient-to-l from-teal-50 via-emerald-50 to-teal-50 p-4 flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <div className="text-xs font-bold text-slate-500">امتیاز سئو</div>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="text-3xl font-black text-teal-700">{seoScore}</span>
                      <span className="text-sm font-bold text-slate-400">/۱۰۰</span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-[140px]">
                    <Progress value={seoScore} className="h-2.5 bg-white border border-teal-100" />
                    <div className="mt-2 text-xs font-bold text-teal-700 text-left">
                      {seoScore >= 85 ? 'عالی ✨' : seoScore >= 65 ? 'خوب 👍' : seoScore >= 45 ? 'متوسط 📊' : 'نیاز به بهبود ⚠️'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-[320px] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-3">
                  {seoSuggestions.map((s, i) => (
                    <div
                      key={i}
                      className={`flex items-start gap-2 rounded-lg px-2.5 py-1.5 ${s.ok ? 'bg-emerald-50/60' : 'bg-amber-50/50'}`}
                    >
                      {s.ok ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
                      )}
                      <span className={`text-xs font-bold leading-relaxed ${s.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {s.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <Card title="تصاویر لندینگ" icon={<ImageIcon className="h-4 w-4 text-rose-500" />}>
              <div className="space-y-5">
                <ImageUploadField
                  label="تصویر شاخص (Hero)"
                  hint="نسبت پیشنهادی ۱۶:۹ · فرمت JPG/PNG/WEBP"
                  value={heroImageUrl}
                  onChange={setHeroImageUrl}
                />
                <ImageUploadField
                  label="تصویر OG (اشتراک‌گذاری)"
                  hint="نسبت پیشنهادی ۱.۹۱:۱ · برای شبکه‌های اجتماعی"
                  value={ogImageUrl}
                  onChange={setOgImageUrl}
                />
                <ImageUploadField
                  label="تصویر Twitter"
                  hint="نسبت پیشنهادی ۲:۱ · برای کارت توییتر"
                  value={twitterImageUrl}
                  onChange={setTwitterImageUrl}
                />
              </div>
            </Card>

            <Card title="فراخوان و ویدیو" icon={<Video className="h-4 w-4 text-indigo-500" />}>
              <div className="space-y-4">
                <Field label="متن دکمه فراخوان (CTA)">
                  <input
                    value={primaryCtaText}
                    onChange={(e) => setPrimaryCtaText(e.target.value)}
                    maxLength={200}
                    placeholder="مانند: درخواست فوری پرستار"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </Field>
                <Field label="لینک دکمه فراخوان">
                  <input
                    value={primaryCtaLink}
                    onChange={(e) => setPrimaryCtaLink(e.target.value)}
                    dir="ltr"
                    maxLength={500}
                    placeholder="/portal/home-care/request"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 font-mono"
                  />
                </Field>
                <Field label="ویدیوی معرفی (اختیاری)">
                  <input
                    value={videoPresentationUrl}
                    onChange={(e) => setVideoPresentationUrl(e.target.value)}
                    dir="ltr"
                    maxLength={1000}
                    placeholder="https://..."
                    className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 font-mono"
                  />
                </Field>
              </div>
            </Card>

            <Card title="قیمت‌گذاری" icon={<Wallet className="h-4 w-4 text-emerald-600" />}>
              <div className="space-y-4">
                <Field label="قیمت شروع (تومان)">
                  <input
                    type="number"
                    min={0}
                    value={startingPrice}
                    onChange={(e) => setStartingPrice(e.target.value)}
                    dir="ltr"
                    placeholder="مثلاً 250000"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </Field>
                <Field label="متن بازه قیمت">
                  <input
                    value={priceRangeText}
                    onChange={(e) => setPriceRangeText(e.target.value)}
                    maxLength={100}
                    placeholder="مانند: از ۲۵۰,۰۰۰ تومان به ازای هر شیفت"
                    className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </Field>
              </div>
            </Card>

            <Card title="نمایش و ترتیب" icon={<LayoutGrid className="h-4 w-4 text-violet-600" />}>
              <div className="space-y-4">
                <Field label="ترتیب نمایش">
                  <input
                    type="number"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                    dir="ltr"
                    min={0}
                    className="w-full rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </Field>
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-teal-50/50 border border-teal-100 cursor-pointer hover:bg-teal-50 transition-colors">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-teal-300 text-teal-600 focus:ring-teal-500"
                  />
                  <div>
                    <div className="text-sm font-black text-teal-800">لندینگ ویژه (Featured)</div>
                    <div className="text-xs font-bold text-teal-600/70 mt-0.5">نمایش با نشان ویژه در لیست خدمات</div>
                  </div>
                </label>
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-indigo-50/50 border border-indigo-100 cursor-pointer hover:bg-indigo-50 transition-colors">
                  <input
                    type="checkbox"
                    checked={showInHomePage}
                    onChange={(e) => setShowInHomePage(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <div className="text-sm font-black text-indigo-800">نمایش در صفحه اصلی</div>
                    <div className="text-xs font-bold text-indigo-600/70 mt-0.5">این خدمت در بخش خدمات صفحه اصلی نمایش داده شود</div>
                  </div>
                </label>
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/50 border border-emerald-100 cursor-pointer hover:bg-emerald-50 transition-colors">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <div className="text-sm font-black text-emerald-800">مقاله فعال</div>
                    <div className="text-xs font-bold text-emerald-600/70 mt-0.5">در صورت غیرفعال بودن، مقاله در صفحه عمومی نمایش داده نمی‌شود</div>
                  </div>
                </label>
              </div>
            </Card>
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2 lg:hidden">
        <Button variant="ghost" size="sm" onClick={handleDiscard} disabled={submitting || loadingDetail}>
          <RotateCcw className="ml-2 h-4 w-4" />
          بازنشانی
        </Button>
        <Button size="sm" onClick={handleSubmit} disabled={submitting || loadingDetail || optionsLoading}>
          {submitting ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Save className="ml-2 h-4 w-4" />}
          {editSlug ? 'ذخیره تغییرات' : 'ذخیره'}
        </Button>
      </div>
    </div>
  );
}

/* ==================== Sub-components ==================== */

function Card({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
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
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-slate-600 block">{label}</label>
      {children}
    </div>
  );
}

function RepeaterList<T>({
  rows,
  onChange,
  onAdd,
  addLabel,
  emptyText,
  render,
}: {
  rows: T[];
  onChange: (rows: T[]) => void;
  onAdd: () => void;
  addLabel: string;
  emptyText: string;
  render: (row: T, updateRow: (patch: Partial<T>) => void) => React.ReactNode;
}) {
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-4">
      {rows.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center text-xs font-bold text-slate-400">
          {emptyText}
        </div>
      ) : (
        rows.map((row, index) => {
          const updateRow = (patch: Partial<T>) =>
            onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
          return (
            <div key={index} className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-slate-500">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[10px] text-slate-700">
                    {(index + 1).toLocaleString('fa-IR')}
                  </span>
                  ردیف
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-teal-600 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                    title="انتقال به بالا"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === rows.length - 1}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-teal-600 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                    title="انتقال به پایین"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(rows.filter((_, i) => i !== index))}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    title="حذف"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {render(row, updateRow)}
            </div>
          );
        })
      )}
      <button
        type="button"
        onClick={onAdd}
        className="w-full rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50/40 px-4 py-2.5 text-xs font-black text-teal-700 hover:bg-teal-50 hover:border-teal-300 transition-colors inline-flex items-center justify-center gap-1.5"
      >
        <Plus className="h-4 w-4" />
        {addLabel}
      </button>
    </div>
  );
}

function ImageUploadField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const handleLibrarySelect = (items: MediaFileItem[]) => {
    const item = items[0];
    const url = item?.displayUrl ?? item?.publicUrl ?? null;
    if (!item || !url) {
      toast.error('آدرس تصویر یافت نشد');
      return;
    }
    onChange(url);
    toast.success('تصویر از کتابخانه انتخاب شد');
  };

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('فایل انتخاب شده تصویر نیست');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('حجم تصویر نباید بیشتر از ۸ مگابایت باشد');
      return;
    }
    setUploading(true);
    const toastId = toast.loading('در حال آپلود تصویر...');
    try {
      const result = await adminContentApi.uploadImage(file, 'featured');
      onChange(result.url);
      toast.success('تصویر با موفقیت آپلود شد', { id: toastId });
    } catch (err: unknown) {
      const e2 = err as ApiErrorShape;
      toast.error(e2?.response?.data?.message ?? e2?.message ?? 'خطا در آپلود تصویر', { id: toastId });
    } finally {
      setUploading(false);
    }
  };

  const hasImage = !!value;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-600 inline-flex items-center gap-1">
          <ImageIcon className="h-3.5 w-3.5 text-rose-500" />
          {label}
        </span>
      </div>

      {hasImage ? (
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 group shadow-sm">
          {uploading && (
            <div className="absolute inset-0 bg-white/85 backdrop-blur-sm z-10 flex flex-col items-center justify-center gap-2">
              <Loader2 className="h-7 w-7 text-teal-600 animate-spin" />
              <span className="text-xs font-bold text-slate-700">در حال آپلود...</span>
            </div>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={resolveApiUrl(value)} alt={label} className="w-full aspect-video object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-wrap gap-2 justify-end">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white text-slate-800 px-3 py-1.5 text-xs font-black shadow-sm hover:bg-slate-100 transition-colors disabled:opacity-50"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              از کتابخانه
            </button>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white text-slate-800 px-3 py-1.5 text-xs font-black shadow-sm hover:bg-slate-100 transition-colors disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              جایگزین
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm('تصویر حذف شود؟')) onChange('');
              }}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 text-white px-3 py-1.5 text-xs font-black shadow-sm hover:bg-rose-700 transition-colors disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              حذف
            </button>
          </div>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex flex-col items-center justify-center w-full aspect-video rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 hover:border-teal-400 hover:bg-teal-50/40 transition-all group"
          >
            {uploading ? (
              <>
                <Loader2 className="h-9 w-9 text-teal-600 animate-spin" />
                <span className="mt-2 text-xs font-black text-slate-700">در حال آپلود...</span>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mb-2 shadow-sm group-hover:scale-105 transition-transform">
                  <Upload className="h-5 w-5 text-teal-500" />
                </div>
                <span className="text-xs font-black text-slate-700">آپلود تصویر</span>
                <span className="mt-1 text-[11px] text-slate-400 text-center px-4">{hint}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            disabled={uploading}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-black text-teal-700 hover:bg-teal-100 transition-colors disabled:opacity-50"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            انتخاب از کتابخانه رسانه
          </button>
        </>
      )}

      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept="image/jpeg,image/png,image/webp,image/gif,image/bmp"
        onChange={handleSelect}
        disabled={uploading}
      />

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleLibrarySelect}
        imagesOnly
        title="انتخاب تصویر از کتابخانه رسانه"
      />
    </div>
  );
}

function TestimonialImageField({
  value,
  onChange,
}: {
  value: string;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const handleLibrarySelect = (items: MediaFileItem[]) => {
    const item = items[0];
    const url = item?.displayUrl ?? item?.publicUrl ?? null;
    if (!item || !url) {
      toast.error('آدرس تصویر یافت نشد');
      return;
    }
    onChange(url);
    toast.success('تصویر از کتابخانه انتخاب شد');
  };

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('فایل انتخاب شده تصویر نیست');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('حجم تصویر نباید بیشتر از ۸ مگابایت باشد');
      return;
    }
    setUploading(true);
    const toastId = toast.loading('در حال آپلود تصویر...');
    try {
      const result = await adminContentApi.uploadImage(file, 'featured');
      onChange(result.url);
      toast.success('تصویر با موفقیت آپلود شد', { id: toastId });
    } catch (err: unknown) {
      const e2 = err as ApiErrorShape;
      toast.error(e2?.response?.data?.message ?? e2?.message ?? 'خطا در آپلود تصویر', { id: toastId });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={resolveApiUrl(value)} alt="تصویر مشتری" className="h-12 w-12 rounded-full object-cover border border-slate-200" />
      ) : (
        <div className="h-12 w-12 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center">
          <ImageIcon className="h-5 w-5 text-slate-400" />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {value ? 'تغییر تصویر' : 'افزودن تصویر'}
        </button>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700 hover:bg-teal-100 transition-colors disabled:opacity-50"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          انتخاب از کتابخانه
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition-colors disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            حذف
          </button>
        )}
        <span className="text-[11px] font-bold text-slate-400">تصویر پروفایل مشتری (اختیاری)</span>
      </div>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept="image/jpeg,image/png,image/webp,image/gif,image/bmp"
        onChange={handleSelect}
        disabled={uploading}
      />

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleLibrarySelect}
        imagesOnly
        title="انتخاب تصویر از کتابخانه رسانه"
      />
    </div>
  );
}
