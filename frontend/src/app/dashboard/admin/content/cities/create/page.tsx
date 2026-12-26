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
  LayoutDashboard,
  Megaphone,
  Share2,
  ShieldCheck,
  Rocket,
  TrendingUp,
  Search,
  Image as ImageIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/progress';
import adminContentApi, { type CityDetail, type CityAreaDetail, type CityServiceDetail } from '@/lib/content-admin-api';
import { serviceCatalogService } from '@/services/service-catalog.service';
import RichTextEditor from '@/components/admin/content/RichTextEditor';
import FeaturedImageUploader from '@/components/admin/content/FeaturedImageUploader';
import { safeNumber, formatJalaliDateTime } from '@/lib/utils';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
type ApiErrorShape = { response?: { data?: { message?: string } }; message?: string };

type ServiceOption = { id: number; code: string; title: string; category: number };

type ServiceSetting = {
  isActive: boolean;
  minPrice: string;
  maxPrice: string;
  priceUnit: string;
  pricingNotes: string;
  estimatedResponseMinutes: string;
  has24HourService: boolean;
  cityTitle: string;
  cityDescription: string;
  showPricePublicly: boolean;
  isFeatured: boolean;
  displayOrder: string;
  coveredAreas: string;
  requestUrl: string;
  landingUrl: string;
};

type FaqRow = { question: string; answer: string };

type CityAreaRow = {
  id?: number;
  name: string;
  neighborhood: string;
  slug: string;
  description: string;
  isCovered: boolean;
  supportsDispatch: boolean;
  displayOrder: string;
  isActive: boolean;
};

type TabId =
  | 'main'
  | 'content'
  | 'hero'
  | 'market'
  | 'services'
  | 'areas'
  | 'seo'
  | 'faq'
  | 'publish'
  | 'readiness';

const MARKET_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'Planning', label: 'در حال برنامه‌ریزی' },
  { value: 'Recruiting', label: 'در حال جذب نیرو' },
  { value: 'ReadyForRequests', label: 'آماده دریافت درخواست' },
  { value: 'LimitedOperation', label: 'فعالیت محدود' },
  { value: 'FullyOperational', label: 'فعالیت کامل' },
  { value: 'TemporarilyInactive', label: 'موقتاً غیرفعال' },
];

const PUBLISH_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'Draft', label: 'پیش‌نویس' },
  { value: 'NeedsCompletion', label: 'نیازمند تکمیل' },
  { value: 'ReadyToPublish', label: 'آماده انتشار' },
  { value: 'Published', label: 'منتشرشده' },
  { value: 'PublishedNoIndex', label: 'منتشرشده (Noindex)' },
  { value: 'Inactive', label: 'غیرفعال' },
];

const PRICE_UNIT_OPTIONS: { value: string; label: string }[] = [
  { value: 'hourly', label: 'ساعتی' },
  { value: 'shift', label: 'شیفتی' },
  { value: 'daily', label: 'روزانه' },
  { value: 'monthly', label: 'ماهانه' },
  { value: 'session', label: 'هر نوبت' },
  { value: 'negotiable', label: 'توافقی' },
];

const READINESS_LABELS: Record<string, string> = {
  Excellent: 'عالی',
  Good: 'خوب',
  Fair: 'متوسط',
  Weak: 'ضعیف',
};

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'main', label: 'اطلاعات اصلی', icon: <FileEdit className="h-4 w-4" /> },
  { id: 'content', label: 'محتوای شهر', icon: <FileText className="h-4 w-4" /> },
  { id: 'hero', label: 'بخش هیرو', icon: <ImageIcon className="h-4 w-4" /> },
  { id: 'market', label: 'بازار و آگهی‌ها', icon: <Megaphone className="h-4 w-4" /> },
  { id: 'services', label: 'خدمات شهری', icon: <Layers className="h-4 w-4" /> },
  { id: 'areas', label: 'مناطق تحت پوشش', icon: <MapPin className="h-4 w-4" /> },
  { id: 'seo', label: 'سئو و شبکه‌های اجتماعی', icon: <Search className="h-4 w-4" /> },
  { id: 'faq', label: 'سوالات متداول', icon: <HelpCircle className="h-4 w-4" /> },
  { id: 'publish', label: 'انتشار و ایندکس', icon: <Rocket className="h-4 w-4" /> },
  { id: 'readiness', label: 'آمادگی و آمار', icon: <TrendingUp className="h-4 w-4" /> },
];

function defaultServiceSetting(): ServiceSetting {
  return {
    isActive: true,
    minPrice: '',
    maxPrice: '',
    priceUnit: '',
    pricingNotes: '',
    estimatedResponseMinutes: '60',
    has24HourService: false,
    cityTitle: '',
    cityDescription: '',
    showPricePublicly: true,
    isFeatured: false,
    displayOrder: '',
    coveredAreas: '',
    requestUrl: '',
    landingUrl: '',
  };
}

function defaultAreaRow(): CityAreaRow {
  return {
    name: '',
    neighborhood: '',
    slug: '',
    description: '',
    isCovered: true,
    supportsDispatch: true,
    displayOrder: '',
    isActive: true,
  };
}

function mapServiceToSetting(s: CityServiceDetail): ServiceSetting {
  return {
    isActive: s.isActive ?? true,
    minPrice: s.minPrice != null ? String(s.minPrice) : (s.startingPrice != null ? String(s.startingPrice) : ''),
    maxPrice: s.maxPrice != null ? String(s.maxPrice) : '',
    priceUnit: s.priceUnit ?? '',
    pricingNotes: s.pricingNotes ?? '',
    estimatedResponseMinutes: s.estimatedResponseMinutes != null ? String(s.estimatedResponseMinutes) : '60',
    has24HourService: !!s.has24HourService,
    cityTitle: s.cityTitle ?? '',
    cityDescription: s.cityDescription ?? '',
    showPricePublicly: s.showPricePublicly ?? true,
    isFeatured: !!s.isFeatured,
    displayOrder: s.displayOrder != null ? String(s.displayOrder) : '',
    coveredAreas: (s.coveredAreaNames ?? []).join('، '),
    requestUrl: s.requestUrl ?? '',
    landingUrl: s.landingUrl ?? '',
  };
}

function mapAreaToRow(a: CityAreaDetail): CityAreaRow {
  return {
    id: a.id,
    name: a.name ?? '',
    neighborhood: a.neighborhood ?? '',
    slug: a.slug ?? '',
    description: a.description ?? '',
    isCovered: a.isCovered ?? true,
    supportsDispatch: a.supportsDispatch ?? true,
    displayOrder: a.displayOrder != null ? String(a.displayOrder) : '',
    isActive: a.isActive ?? true,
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
    services[s.serviceDefinitionId] = mapServiceToSetting(s);
  });

  const faqs: FaqRow[] = (data.localFAQs ?? []).map((f) => ({
    question: f.question ?? '',
    answer: f.answer ?? '',
  }));

  const areas: CityAreaRow[] = (data.areas ?? []).map(mapAreaToRow);

  return {
    name: resolveString('name'),
    slug: resolveString('slug'),
    englishSlug: resolveString('englishSlug'),
    province: resolveString('province'),
    shortDescription: resolveString('shortDescription'),
    aboutRegion: resolveString('aboutRegion'),
    coveredAreas: (data.coveredAreas ?? []).filter(Boolean).map(String),
    faqs,
    areas,
    phoneNumber: resolveString('phoneNumber'),
    metaTitle: resolveString('metaTitle'),
    metaDescription: resolveString('metaDescription'),
    primaryKeyword: resolveString('primaryKeyword'),
    secondaryKeywords: (data.secondaryKeywords ?? []).filter(Boolean).map(String),
    canonicalUrl: resolveString('canonicalUrl'),
    coverImageUrl: resolveString('coverImageUrl'),
    ogImageUrl: resolveString('ogImageUrl'),
    ogTitle: resolveString('ogTitle'),
    ogDescription: resolveString('ogDescription'),
    twitterImageUrl: resolveString('twitterImageUrl'),
    twitterCardType: resolveString('twitterCardType'),
    latitude: data.latitude != null ? String(data.latitude) : '',
    longitude: data.longitude != null ? String(data.longitude) : '',
    isActive: data.isActive ?? true,
    displayOrder: data.displayOrder != null ? String(data.displayOrder) : '0',
    population: data.population != null ? String(data.population) : '',
    marketStatus: resolveString('marketStatus') || 'Planning',
    publishStatus: resolveString('publishStatus') || 'Draft',
    acceptsServiceRequests: data.acceptsServiceRequests ?? true,
    acceptsAdListings: data.acceptsAdListings ?? true,
    acceptsNurseRecruitment: data.acceptsNurseRecruitment ?? true,
    providesDispatchedServices: data.providesDispatchedServices ?? true,
    adOnlyMarket: data.adOnlyMarket ?? false,
    showInPublicList: data.showInPublicList ?? true,
    isNoIndex: data.isNoIndex ?? false,
    isNoFollow: data.isNoFollow ?? false,
    heroTitle: resolveString('heroTitle'),
    heroSubtitle: resolveString('heroSubtitle'),
    heroDescription: resolveString('heroDescription'),
    heroPrimaryButtonText: resolveString('heroPrimaryButtonText'),
    heroPrimaryButtonUrl: resolveString('heroPrimaryButtonUrl'),
    heroSecondaryButtonText: resolveString('heroSecondaryButtonText'),
    heroSecondaryButtonUrl: resolveString('heroSecondaryButtonUrl'),
    showHeroPrimaryButton: data.showHeroPrimaryButton ?? true,
    showHeroSecondaryButton: data.showHeroSecondaryButton ?? true,
    showHeroStats: data.showHeroStats ?? true,
    showCityServices: data.showCityServices ?? true,
    showCityAds: data.showCityAds ?? true,
    services,
    lastUpdatedAt: data.updatedAt ?? null,
    publishedAt: data.publishedAt ?? null,
    viewCount: data.viewCount ?? null,
    readiness: data.readiness ?? null,
    stats: data.stats ?? null,
  };
}

export default function CreateCityPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editIdRaw = searchParams.get('edit');
  const editId = safeNumber(editIdRaw, 0) || null;

  const [activeTab, setActiveTab] = useState<TabId>('main');

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [englishSlug, setEnglishSlug] = useState('');
  const [province, setProvince] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [aboutRegion, setAboutRegion] = useState('');

  const [coveredAreas, setCoveredAreas] = useState<string[]>([]);
  const [coveredAreaInput, setCoveredAreaInput] = useState('');
  const [areas, setAreas] = useState<CityAreaRow[]>([]);

  const [faqs, setFaqs] = useState<FaqRow[]>([]);

  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [primaryKeyword, setPrimaryKeyword] = useState('');
  const [secondaryKeywords, setSecondaryKeywords] = useState<string[]>([]);
  const [secondaryKeywordInput, setSecondaryKeywordInput] = useState('');
  const [canonicalUrl, setCanonicalUrl] = useState('');
  const [ogImageUrl, setOgImageUrl] = useState('');
  const [ogTitle, setOgTitle] = useState('');
  const [ogDescription, setOgDescription] = useState('');
  const [twitterImageUrl, setTwitterImageUrl] = useState('');
  const [twitterCardType, setTwitterCardType] = useState('summary_large_image');

  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');

  const [phoneNumber, setPhoneNumber] = useState('');
  const [population, setPopulation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);

  // وضعیت بازار
  const [marketStatus, setMarketStatus] = useState('Planning');
  const [acceptsServiceRequests, setAcceptsServiceRequests] = useState(true);
  const [acceptsAdListings, setAcceptsAdListings] = useState(true);
  const [acceptsNurseRecruitment, setAcceptsNurseRecruitment] = useState(true);
  const [providesDispatchedServices, setProvidesDispatchedServices] = useState(true);
  const [adOnlyMarket, setAdOnlyMarket] = useState(false);
  const [showInPublicList, setShowInPublicList] = useState(true);

  // انتشار و ایندکس
  const [publishStatus, setPublishStatus] = useState('Draft');
  const [isNoIndex, setIsNoIndex] = useState(false);
  const [isNoFollow, setIsNoFollow] = useState(false);
  const [publishedAt, setPublishedAt] = useState<string | null>(null);

  // Hero
  const [heroTitle, setHeroTitle] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');
  const [heroDescription, setHeroDescription] = useState('');
  const [heroPrimaryButtonText, setHeroPrimaryButtonText] = useState('');
  const [heroPrimaryButtonUrl, setHeroPrimaryButtonUrl] = useState('');
  const [heroSecondaryButtonText, setHeroSecondaryButtonText] = useState('');
  const [heroSecondaryButtonUrl, setHeroSecondaryButtonUrl] = useState('');
  const [showHeroPrimaryButton, setShowHeroPrimaryButton] = useState(true);
  const [showHeroSecondaryButton, setShowHeroSecondaryButton] = useState(true);
  const [showHeroStats, setShowHeroStats] = useState(true);
  const [showCityServices, setShowCityServices] = useState(true);
  const [showCityAds, setShowCityAds] = useState(true);

  const [serviceSettings, setServiceSettings] = useState<Record<number, ServiceSetting>>({});
  const [serviceOptions, setServiceOptions] = useState<ServiceOption[]>([]);
  const [serviceSearch, setServiceSearch] = useState('');

  const [readiness, setReadiness] = useState<CityDetail['readiness'] | null>(null);
  const [stats, setStats] = useState<CityDetail['stats'] | null>(null);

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
      coveredAreas, faqs, areas, metaTitle, metaDescription, primaryKeyword,
      secondaryKeywords, canonicalUrl, ogImageUrl, ogTitle, ogDescription,
      twitterImageUrl, twitterCardType, coverImageUrl,
      phoneNumber, population, latitude, longitude, displayOrder, isActive,
      marketStatus, acceptsServiceRequests, acceptsAdListings, acceptsNurseRecruitment,
      providesDispatchedServices, adOnlyMarket, showInPublicList,
      publishStatus, isNoIndex, isNoFollow,
      heroTitle, heroSubtitle, heroDescription, heroPrimaryButtonText, heroPrimaryButtonUrl,
      heroSecondaryButtonText, heroSecondaryButtonUrl, showHeroPrimaryButton,
      showHeroSecondaryButton, showHeroStats, showCityServices, showCityAds,
      serviceSettings,
    });
  }, [name, slug, englishSlug, province, shortDescription, aboutRegion,
      coveredAreas, faqs, areas, metaTitle, metaDescription, primaryKeyword,
      secondaryKeywords, canonicalUrl, ogImageUrl, ogTitle, ogDescription,
      twitterImageUrl, twitterCardType, coverImageUrl,
      phoneNumber, population, latitude, longitude, displayOrder, isActive,
      marketStatus, acceptsServiceRequests, acceptsAdListings, acceptsNurseRecruitment,
      providesDispatchedServices, adOnlyMarket, showInPublicList,
      publishStatus, isNoIndex, isNoFollow,
      heroTitle, heroSubtitle, heroDescription, heroPrimaryButtonText, heroPrimaryButtonUrl,
      heroSecondaryButtonText, heroSecondaryButtonUrl, showHeroPrimaryButton,
      showHeroSecondaryButton, showHeroStats, showCityServices, showCityAds,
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
      setAreas(form.areas);
      setFaqs(form.faqs);
      setPhoneNumber(form.phoneNumber);
      setMetaTitle(form.metaTitle);
      setMetaDescription(form.metaDescription);
      setPrimaryKeyword(form.primaryKeyword);
      setSecondaryKeywords(form.secondaryKeywords);
      setCanonicalUrl(form.canonicalUrl);
      setCoverImageUrl(form.coverImageUrl);
      setOgImageUrl(form.ogImageUrl);
      setOgTitle(form.ogTitle);
      setOgDescription(form.ogDescription);
      setTwitterImageUrl(form.twitterImageUrl);
      setTwitterCardType(form.twitterCardType || 'summary_large_image');
      setLatitude(form.latitude);
      setLongitude(form.longitude);
      setIsActive(form.isActive);
      setDisplayOrder(form.displayOrder);
      setPopulation(form.population);
      setMarketStatus(form.marketStatus);
      setAcceptsServiceRequests(form.acceptsServiceRequests);
      setAcceptsAdListings(form.acceptsAdListings);
      setAcceptsNurseRecruitment(form.acceptsNurseRecruitment);
      setProvidesDispatchedServices(form.providesDispatchedServices);
      setAdOnlyMarket(form.adOnlyMarket);
      setShowInPublicList(form.showInPublicList);
      setPublishStatus(form.publishStatus);
      setIsNoIndex(form.isNoIndex);
      setIsNoFollow(form.isNoFollow);
      setPublishedAt(form.publishedAt);
      setHeroTitle(form.heroTitle);
      setHeroSubtitle(form.heroSubtitle);
      setHeroDescription(form.heroDescription);
      setHeroPrimaryButtonText(form.heroPrimaryButtonText);
      setHeroPrimaryButtonUrl(form.heroPrimaryButtonUrl);
      setHeroSecondaryButtonText(form.heroSecondaryButtonText);
      setHeroSecondaryButtonUrl(form.heroSecondaryButtonUrl);
      setShowHeroPrimaryButton(form.showHeroPrimaryButton);
      setShowHeroSecondaryButton(form.showHeroSecondaryButton);
      setShowHeroStats(form.showHeroStats);
      setShowCityServices(form.showCityServices);
      setShowCityAds(form.showCityAds);
      setServiceSettings(form.services);
      setReadiness(form.readiness);
      setStats(form.stats);
      setLastUpdatedAt(form.lastUpdatedAt);
      if (!silent) toast.success('اطلاعات شهر برای ویرایش بارگذاری شد');
      didLoadRef.current = true;
      window.setTimeout(() => {
        if (!aliveRef.current) return;
        initialSnapshotRef.current = JSON.stringify({
          name: form.name, slug: form.slug, englishSlug: form.englishSlug,
          province: form.province, shortDescription: form.shortDescription,
          aboutRegion: form.aboutRegion, coveredAreas: form.coveredAreas, faqs: form.faqs,
          areas: form.areas,
          metaTitle: form.metaTitle, metaDescription: form.metaDescription,
          primaryKeyword: form.primaryKeyword, secondaryKeywords: form.secondaryKeywords,
          canonicalUrl: form.canonicalUrl, ogImageUrl: form.ogImageUrl,
          ogTitle: form.ogTitle, ogDescription: form.ogDescription,
          twitterImageUrl: form.twitterImageUrl, twitterCardType: form.twitterCardType,
          coverImageUrl: form.coverImageUrl, phoneNumber: form.phoneNumber,
          population: form.population, latitude: form.latitude, longitude: form.longitude,
          displayOrder: form.displayOrder, isActive: form.isActive,
          marketStatus: form.marketStatus, acceptsServiceRequests: form.acceptsServiceRequests,
          acceptsAdListings: form.acceptsAdListings, acceptsNurseRecruitment: form.acceptsNurseRecruitment,
          providesDispatchedServices: form.providesDispatchedServices,
          adOnlyMarket: form.adOnlyMarket, showInPublicList: form.showInPublicList,
          publishStatus: form.publishStatus, isNoIndex: form.isNoIndex, isNoFollow: form.isNoFollow,
          heroTitle: form.heroTitle, heroSubtitle: form.heroSubtitle, heroDescription: form.heroDescription,
          heroPrimaryButtonText: form.heroPrimaryButtonText, heroPrimaryButtonUrl: form.heroPrimaryButtonUrl,
          heroSecondaryButtonText: form.heroSecondaryButtonText, heroSecondaryButtonUrl: form.heroSecondaryButtonUrl,
          showHeroPrimaryButton: form.showHeroPrimaryButton, showHeroSecondaryButton: form.showHeroSecondaryButton,
          showHeroStats: form.showHeroStats, showCityServices: form.showCityServices, showCityAds: form.showCityAds,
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

    const titleSource = metaTitle.trim() || heroTitle.trim() || name.trim();
    if (titleSource.length >= 15 && titleSource.length <= 70) {
      score += 10;
      suggestions.push({ text: 'عنوان سئو در محدوده مناسب است', ok: true });
    } else {
      suggestions.push({ text: 'عنوان سئو (Meta/هیرو/نام) باید بین ۱۵ تا ۷۰ کاراکتر باشد', ok: false });
    }

    const slugOk = slug.trim().length >= 3 && slug.trim().length <= 80;
    if (slugOk) {
      score += 8;
      suggestions.push({ text: 'نامک (Slug) مناسب و خوانا تعریف شده است', ok: true });
    } else {
      suggestions.push({ text: 'نامک کوتاه یا طولانی است و بهینه نیست', ok: false });
    }

    const descSource = metaDescription.trim() || shortDescription.trim();
    if (descSource.length >= 40 && descSource.length <= 160) {
      score += 10;
      suggestions.push({ text: 'توضیح متا در محدوده ایده‌آل است', ok: true });
    } else {
      suggestions.push({ text: 'توضیحات متا باید بین ۴۰ تا ۱۶۰ کاراکتر باشد', ok: false });
    }

    const contentOk = wordCount >= 300;
    if (contentOk) {
      score += wordCount >= 800 ? 16 : 10;
      suggestions.push({
        text: wordCount >= 800 ? 'متن «محتوای شهر» طولانی و جامع است' : 'طول متن «محتوای شهر» قابل قبول است',
        ok: true,
      });
    } else {
      suggestions.push({ text: 'متن «محتوای شهر» باید حداقل ۳۰۰ کلمه باشد', ok: false });
    }

    if (/<h2[^>]*>[\s\S]*?<\/h2>/i.test(aboutRegion)) {
      score += 6;
      suggestions.push({ text: 'ساختار H2 در محتوا استفاده شده است', ok: true });
    } else {
      suggestions.push({ text: 'حداقل یک عنوان H2 در محتوا قرار دهید', ok: false });
    }

    if (coverImageUrl) {
      score += 8;
      suggestions.push({ text: 'تصویر اصلی تعریف شده است', ok: true });
    } else {
      suggestions.push({ text: 'تصویر اصلی شهر را انتخاب کنید', ok: false });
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

    if (areas.length > 0 || coveredAreas.length > 0) {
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

    if (canonicalUrl.trim()) {
      score += 4;
      suggestions.push({ text: 'آدرس کنونیکال تعریف شده است', ok: true });
    }

    score = Math.min(100, score);
    return [score, suggestions] as const;
  }, [name, slug, shortDescription, metaTitle, heroTitle, metaDescription, wordCount,
      aboutRegion, coverImageUrl, primaryKeyword, secondaryKeywords.length,
      areas.length, coveredAreas.length, faqs.length, canonicalUrl]);

  const googlePreviewTitle = metaTitle.trim() || heroTitle.trim() || name || 'نام شهر';
  const googlePreviewDesc = metaDescription.trim() || shortDescription.trim() || 'توضیحات صفحه در نتایج گوگل نمایش داده می‌شود.';
  const googlePreviewUrl = `https://salmandyar.ir/cities/${(slug || 'slug').trim()}`;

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

  const addAreaRow = () => setAreas((prev) => [...prev, defaultAreaRow()]);
  const updateAreaRow = (index: number, patch: Partial<CityAreaRow>) =>
    setAreas((prev) => prev.map((a, i) => (i === index ? { ...a, ...patch } : a)));
  const removeAreaRow = (index: number) => setAreas((prev) => prev.filter((_, i) => i !== index));
  const moveAreaRow = (index: number, dir: -1 | 1) => {
    setAreas((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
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

  const resolvePayload = (overrideActive?: boolean, overridePublish?: string) => {
    const effectiveSlug = ((slug.trim() || name.trim())
      .trim()
      .toLowerCase()
      .replace(/[\s\u200c]+/g, '-')
      .replace(/[^a-z0-9\-آ-ی]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    ) || `city-${Date.now()}`;

    const nowIso = new Date().toISOString();

    const servicesPayload = Object.entries(serviceSettings).map(([id, s]) => {
      const minPrice = s.minPrice.trim() ? Number(s.minPrice) : null;
      const maxPrice = s.maxPrice.trim() ? Number(s.maxPrice) : null;
      return {
        serviceDefinitionId: Number(id),
        isActive: s.isActive,
        startingPrice: minPrice,
        minPrice,
        maxPrice,
        priceUnit: s.priceUnit.trim() || null,
        pricingNotes: s.pricingNotes.trim() || null,
        priceUpdatedAt: minPrice != null || maxPrice != null ? nowIso : null,
        estimatedResponseMinutes: s.estimatedResponseMinutes.trim() ? Number(s.estimatedResponseMinutes) : 60,
        has24HourService: s.has24HourService,
        cityTitle: s.cityTitle.trim() || null,
        cityDescription: s.cityDescription.trim() || null,
        showPricePublicly: s.showPricePublicly,
        isFeatured: s.isFeatured,
        displayOrder: s.displayOrder.trim() ? Number(s.displayOrder) : null,
        coveredAreas: s.coveredAreas
          .split(/[،,]/)
          .map((a) => a.trim())
          .filter(Boolean),
        requestUrl: s.requestUrl.trim() || null,
        landingUrl: s.landingUrl.trim() || null,
      };
    });

    const faqsPayload = faqs
      .filter((f) => f.question.trim())
      .map((f, i) => ({
        question: f.question.trim(),
        answer: f.answer.trim() || null,
        displayOrder: i + 1,
      }));

    const areasPayload = areas
      .filter((a) => a.name.trim())
      .map((a, i) => ({
        id: a.id ?? 0,
        name: a.name.trim(),
        neighborhood: a.neighborhood.trim() || null,
        slug: a.slug.trim() || null,
        description: a.description.trim() || null,
        isCovered: a.isCovered,
        supportsDispatch: a.supportsDispatch,
        displayOrder: a.displayOrder.trim() ? Number(a.displayOrder) : i + 1,
        isActive: a.isActive,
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
      // وضعیت بازار
      marketStatus,
      acceptsServiceRequests,
      acceptsAdListings,
      acceptsNurseRecruitment,
      providesDispatchedServices,
      adOnlyMarket,
      showInPublicList,
      // انتشار و ایندکس
      publishStatus: overridePublish ?? publishStatus,
      isNoIndex,
      isNoFollow,
      // Hero
      heroTitle: heroTitle.trim() || null,
      heroSubtitle: heroSubtitle.trim() || null,
      heroDescription: heroDescription.trim() || null,
      heroPrimaryButtonText: heroPrimaryButtonText.trim() || null,
      heroPrimaryButtonUrl: heroPrimaryButtonUrl.trim() || null,
      heroSecondaryButtonText: heroSecondaryButtonText.trim() || null,
      heroSecondaryButtonUrl: heroSecondaryButtonUrl.trim() || null,
      showHeroPrimaryButton,
      showHeroSecondaryButton,
      showHeroStats,
      showCityServices,
      showCityAds,
      // OG/Twitter
      ogTitle: ogTitle.trim() || null,
      ogDescription: ogDescription.trim() || null,
      twitterImageUrl: twitterImageUrl.trim() || null,
      twitterCardType: twitterCardType.trim() || null,
      // مناطق
      areas: areasPayload,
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

  const handleSave = async (activate?: boolean, publish?: string) => {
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
      if (publish !== undefined) setPublishStatus(publish);
      const payload = resolvePayload(activate, publish);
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
      setAboutRegion(''); setCoveredAreas([]); setAreas([]); setFaqs([]);
      setMetaTitle(''); setMetaDescription('');
      setPrimaryKeyword(''); setSecondaryKeywords([]); setCanonicalUrl(''); setOgImageUrl('');
      setOgTitle(''); setOgDescription(''); setTwitterImageUrl(''); setTwitterCardType('summary_large_image');
      setCoverImageUrl(''); setImageAlt(''); setPhoneNumber(''); setPopulation('');
      setLatitude(''); setLongitude(''); setDisplayOrder('0'); setIsActive(true);
      setMarketStatus('Planning'); setAcceptsServiceRequests(true); setAcceptsAdListings(true);
      setAcceptsNurseRecruitment(true); setProvidesDispatchedServices(true);
      setAdOnlyMarket(false); setShowInPublicList(true);
      setPublishStatus('Draft'); setIsNoIndex(false); setIsNoFollow(false);
      setHeroTitle(''); setHeroSubtitle(''); setHeroDescription('');
      setHeroPrimaryButtonText(''); setHeroPrimaryButtonUrl('');
      setHeroSecondaryButtonText(''); setHeroSecondaryButtonUrl('');
      setShowHeroPrimaryButton(true); setShowHeroSecondaryButton(true); setShowHeroStats(true);
      setShowCityServices(true); setShowCityAds(true);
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

  const readinessLevelLabel = readiness?.level ? (READINESS_LABELS[readiness.level] ?? readiness.level) : '—';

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
              مدیریت کامل بازار محلی شهر: اطلاعات پایه، محتوا، هیرو، وضعیت بازار، خدمات، مناطق، سئو، سوالات متداول و انتشار.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleDiscardChanges} disabled={submitting || loadingCity}>
            <RotateCcw className="ml-2 h-4 w-4" />
            بازنشانی
          </Button>
          <Button variant="ghost" size="sm" onClick={handlePreview} disabled={submitting || loadingCity}>
            <Eye className="ml-2 h-4 w-4" />
            پیش‌نمایش
            {editId && <ExternalLink className="mr-1 h-3 w-3" />}
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleSave()} disabled={submitting || loadingCity}>
            {submitting ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Save className="ml-2 h-4 w-4" />}
            ذخیره پیش‌نویس
          </Button>
          <Button
            size="sm"
            onClick={() => handleSave(true, 'Published')}
            disabled={submitting || loadingCity}
            className="bg-gradient-to-l from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 shadow-lg shadow-teal-600/20"
          >
            {submitting ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Rocket className="ml-2 h-4 w-4" />}
            ذخیره و انتشار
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

      {!loadingCity && !loadCityError && (
        <>
          {/* نوار تب‌ها */}
          <div className="sticky top-0 z-20 -mx-1 px-1 py-2 bg-slate-50/95 backdrop-blur supports-[backdrop-filter]:bg-slate-50/80">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-selected={active}
                    className={`inline-flex items-center gap-2 whitespace-nowrap rounded-2xl px-4 py-2.5 text-sm font-black border transition-all ${
                      active
                        ? 'bg-gradient-to-l from-teal-600 to-emerald-500 text-white border-transparent shadow-md shadow-teal-600/20'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300 hover:text-teal-700'
                    }`}
                  >
                    {tab.icon}
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className={activeTab === 'readiness' ? 'lg:col-span-12 space-y-6' : 'lg:col-span-8 space-y-6'}>
              {activeTab === 'main' && (
                <>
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
                        <p className="text-[11px] font-bold text-slate-400 leading-relaxed">
                          در صورت تغییر نامک شهر، ریدایرکت ۳۰۱ از آدرس قبلی به آدرس جدید به‌صورت خودکار ثبت می‌شود.
                        </p>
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

                  <Card title="تماس، جمعیت و موقعیت" icon={<MapPin className="h-4 w-4 text-blue-600" />}>
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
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
                      <div className="grid gap-4 sm:grid-cols-2">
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
                        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 cursor-pointer hover:bg-emerald-50 transition-colors self-start">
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
                      </div>
                    </div>
                  </Card>
                </>
              )}

              {activeTab === 'content' && (
                <Card title={`محتوای اختصاصی ${name || 'شهر'}`} icon={<FileText className="h-4 w-4 text-blue-600" />}>
                  <div className="space-y-4">
                    <RichTextEditor
                      value={aboutRegion}
                      onChange={setAboutRegion}
                      minHeight={480}
                      placeholder="متن کامل «محتوای شهر»، مناطق سرویس‌دهی و توضیحات محلی را اینجا بنویسید..."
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
              )}

              {activeTab === 'hero' && (
                <Card title="بخش هیرو (Header)" icon={<ImageIcon className="h-4 w-4 text-indigo-500" />}>
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 block">عنوان اصلی (H1)</label>
                      <input
                        type="text"
                        value={heroTitle}
                        onChange={(e) => setHeroTitle(e.target.value)}
                        placeholder={`خدمات پرستاری و مراقبت از سالمند در ${name || 'شهر'}`}
                        className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 block">زیرعنوان</label>
                      <input
                        type="text"
                        value={heroSubtitle}
                        onChange={(e) => setHeroSubtitle(e.target.value)}
                        placeholder={`درخواست پرستار، مراقب سالمند و مشاهده آگهی‌های مراقبتی در ${name || 'شهر'}`}
                        className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 block">توضیحات کوتاه هیرو</label>
                      <textarea
                        rows={2}
                        value={heroDescription}
                        onChange={(e) => setHeroDescription(e.target.value)}
                        placeholder="توضیح کوتاه زیر عنوان هیرو..."
                        className="w-full resize-none rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                      />
                    </div>

                    <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-black text-slate-700">دکمه اصلی</div>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showHeroPrimaryButton}
                            onChange={(e) => setShowHeroPrimaryButton(e.target.checked)}
                            className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                          />
                          <span className="text-[11px] font-bold text-slate-600">نمایش</span>
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={heroPrimaryButtonText}
                          onChange={(e) => setHeroPrimaryButtonText(e.target.value)}
                          placeholder="متن دکمه (مثلاً: ثبت درخواست خدمات)"
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 transition-all"
                        />
                        <input
                          type="text"
                          value={heroPrimaryButtonUrl}
                          onChange={(e) => setHeroPrimaryButtonUrl(e.target.value)}
                          dir="ltr"
                          placeholder="/portal/home-care/request"
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 transition-all"
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-black text-slate-700">دکمه دوم</div>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showHeroSecondaryButton}
                            onChange={(e) => setShowHeroSecondaryButton(e.target.checked)}
                            className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                          />
                          <span className="text-[11px] font-bold text-slate-600">نمایش</span>
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={heroSecondaryButtonText}
                          onChange={(e) => setHeroSecondaryButtonText(e.target.value)}
                          placeholder="متن دکمه (مثلاً: مشاهده آگهی‌ها)"
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 transition-all"
                        />
                        <input
                          type="text"
                          value={heroSecondaryButtonUrl}
                          onChange={(e) => setHeroSecondaryButtonUrl(e.target.value)}
                          dir="ltr"
                          placeholder="/ads?city=..."
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 transition-all"
                        />
                      </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <ToggleRow label="نمایش آمار واقعی" checked={showHeroStats} onChange={setShowHeroStats} />
                      <ToggleRow label="نمایش بخش خدمات" checked={showCityServices} onChange={setShowCityServices} />
                      <ToggleRow label="نمایش آگهی‌ها" checked={showCityAds} onChange={setShowCityAds} />
                    </div>
                  </div>
                </Card>
              )}

              {activeTab === 'market' && (
                <Card title="وضعیت بازار محلی" icon={<Megaphone className="h-4 w-4 text-orange-500" />}>
                  <div className="space-y-5">
                    <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-3 text-xs font-bold text-blue-700 leading-relaxed">
                      وضعیت بازار مستقل از وضعیت انتشار صفحه و سئو است. مثلاً می‌توانید در شهری فقط امکان ثبت آگهی و جذب پرستار را فعال کنید، بدون ادعای ارائه خدمات مستقیم.
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 block">وضعیت بازار شهر</label>
                      <select
                        value={marketStatus}
                        onChange={(e) => setMarketStatus(e.target.value)}
                        className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                      >
                        {MARKET_STATUS_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <ToggleRow label="ثبت درخواست خدمات فعال باشد" checked={acceptsServiceRequests} onChange={setAcceptsServiceRequests} />
                      <ToggleRow label="ثبت آگهی فعال باشد" checked={acceptsAdListings} onChange={setAcceptsAdListings} />
                      <ToggleRow label="جذب پرستار/مراقب فعال باشد" checked={acceptsNurseRecruitment} onChange={setAcceptsNurseRecruitment} />
                      <ToggleRow label="خدمات اعزامی ارائه شود" checked={providesDispatchedServices} onChange={setProvidesDispatchedServices} />
                      <ToggleRow label="فقط بازار آگهی فعال باشد" checked={adOnlyMarket} onChange={setAdOnlyMarket} />
                      <ToggleRow label="در لیست عمومی شهرها نمایش داده شود" checked={showInPublicList} onChange={setShowInPublicList} />
                    </div>

                    <div className="rounded-2xl border border-amber-100 bg-amber-50/40 p-3 text-[11px] font-bold text-amber-700 leading-relaxed flex items-start gap-2">
                      <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                      ادعای ارائه خدمات مستقیم فقط زمانی روی صفحه شهر نمایش داده می‌شود که «خدمات اعزامی» فعال و وضعیت بازار مناسب باشد.
                    </div>
                  </div>
                </Card>
              )}

              {activeTab === 'services' && (
                <Card
                  title="خدمات شهری"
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
                            <div key={id} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-sm font-black text-slate-700 truncate">
                                  {opt?.title || `خدمت #${id}`}
                                </div>
                                <div className="flex items-center gap-2">
                                  <ToggleChip label="ویژه" checked={setting.isFeatured} onChange={(v) => updateServiceSetting(id, { isFeatured: v })} />
                                  <ToggleChip label="فعال" checked={setting.isActive} onChange={(v) => updateServiceSetting(id, { isActive: v })} />
                                  <button
                                    type="button"
                                    onClick={() => toggleService(id)}
                                    title="حذف خدمت"
                                    className="p-1 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-500 block">عنوان اختصاصی شهری</label>
                                <input
                                  type="text"
                                  value={setting.cityTitle}
                                  onChange={(e) => updateServiceSetting(id, { cityTitle: e.target.value })}
                                  placeholder={`مثلاً: ${opt?.title || 'خدمت'} در ${name || 'شهر'}`}
                                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-500 block">توضیحات اختصاصی</label>
                                <textarea
                                  rows={2}
                                  value={setting.cityDescription}
                                  onChange={(e) => updateServiceSetting(id, { cityDescription: e.target.value })}
                                  placeholder="توضیح مختص این خدمت در این شهر..."
                                  className="w-full resize-none rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                                />
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                <div className="space-y-1">
                                  <label className="text-[11px] font-bold text-slate-500 block">حداقل قیمت</label>
                                  <input
                                    type="number"
                                    value={setting.minPrice}
                                    onChange={(e) => updateServiceSetting(id, { minPrice: e.target.value })}
                                    min={0}
                                    placeholder="اختیاری"
                                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[11px] font-bold text-slate-500 block">حداکثر قیمت</label>
                                  <input
                                    type="number"
                                    value={setting.maxPrice}
                                    onChange={(e) => updateServiceSetting(id, { maxPrice: e.target.value })}
                                    min={0}
                                    placeholder="اختیاری"
                                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[11px] font-bold text-slate-500 block">واحد قیمت</label>
                                  <select
                                    value={setting.priceUnit}
                                    onChange={(e) => updateServiceSetting(id, { priceUnit: e.target.value })}
                                    className="w-full rounded-xl border border-gray-200 bg-white px-2 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                                  >
                                    <option value="">—</option>
                                    {PRICE_UNIT_OPTIONS.map((u) => (
                                      <option key={u.value} value={u.value}>{u.label}</option>
                                    ))}
                                  </select>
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

                              <div className="grid gap-2 sm:grid-cols-2">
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
                                <div className="space-y-1">
                                  <label className="text-[11px] font-bold text-slate-500 block">مناطق قابل ارائه (با کاما جدا کنید)</label>
                                  <input
                                    type="text"
                                    value={setting.coveredAreas}
                                    onChange={(e) => updateServiceSetting(id, { coveredAreas: e.target.value })}
                                    placeholder="مثلاً: سعادت‌آباد، ونک"
                                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[11px] font-bold text-slate-500 block">لینک ثبت درخواست</label>
                                  <input
                                    type="text"
                                    value={setting.requestUrl}
                                    onChange={(e) => updateServiceSetting(id, { requestUrl: e.target.value })}
                                    dir="ltr"
                                    placeholder="/portal/home-care/request?..."
                                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none font-mono text-slate-700 focus:border-teal-500 transition-all"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[11px] font-bold text-slate-500 block">لینک صفحه اختصاصی خدمت</label>
                                  <input
                                    type="text"
                                    value={setting.landingUrl}
                                    onChange={(e) => updateServiceSetting(id, { landingUrl: e.target.value })}
                                    dir="ltr"
                                    placeholder="/services/..."
                                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none font-mono text-slate-700 focus:border-teal-500 transition-all"
                                  />
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-4">
                                <ToggleChip label="نمایش عمومی قیمت" checked={setting.showPricePublicly} onChange={(v) => updateServiceSetting(id, { showPricePublicly: v })} />
                                <ToggleChip label="خدمات ۲۴ ساعته" checked={setting.has24HourService} onChange={(v) => updateServiceSetting(id, { has24HourService: v })} />
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-bold text-slate-500">ترتیب:</span>
                                  <input
                                    type="number"
                                    value={setting.displayOrder}
                                    onChange={(e) => updateServiceSetting(id, { displayOrder: e.target.value })}
                                    min={0}
                                    placeholder="—"
                                    className="w-20 rounded-xl border border-gray-200 bg-white px-2 py-1 text-xs outline-none focus:border-teal-500 transition-all"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </Card>
              )}

              {activeTab === 'areas' && (
                <Card
                  title="مناطق و محله‌های تحت پوشش"
                  icon={<MapPin className="h-4 w-4 text-indigo-500" />}
                  action={
                    <button
                      type="button"
                      onClick={addAreaRow}
                      className="text-xs font-bold text-teal-600 hover:text-teal-700 transition-colors inline-flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      افزودن منطقه
                    </button>
                  }
                >
                  <div className="space-y-4">
                    {areas.length === 0 ? (
                      <div className="text-center py-6 text-xs font-bold text-slate-400">
                        هنوز منطقه‌ای ثبت نشده است. با دکمه «افزودن منطقه» شروع کنید.
                      </div>
                    ) : (
                      areas.map((area, index) => (
                        <div key={index} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 shrink-0 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center text-[11px] font-black">
                              {(index + 1).toLocaleString('fa-IR')}
                            </span>
                            <input
                              type="text"
                              value={area.name}
                              onChange={(e) => updateAreaRow(index, { name: e.target.value })}
                              placeholder="نام منطقه (مثلاً: سعادت‌آباد)"
                              className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-teal-500 transition-all"
                            />
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveAreaRow(index, -1)}
                                disabled={index === 0}
                                title="بالا"
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveAreaRow(index, 1)}
                                disabled={index === areas.length - 1}
                                title="پایین"
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeAreaRow(index)}
                                title="حذف"
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-3">
                            <input
                              type="text"
                              value={area.neighborhood}
                              onChange={(e) => updateAreaRow(index, { neighborhood: e.target.value })}
                              placeholder="نام محله (اختیاری)"
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                            />
                            <input
                              type="text"
                              value={area.slug}
                              onChange={(e) => updateAreaRow(index, { slug: e.target.value })}
                              dir="ltr"
                              placeholder="saadatabad"
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none font-mono text-slate-700 focus:border-teal-500 transition-all"
                            />
                            <input
                              type="number"
                              value={area.displayOrder}
                              onChange={(e) => updateAreaRow(index, { displayOrder: e.target.value })}
                              min={0}
                              placeholder="ترتیب"
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={area.description}
                            onChange={(e) => updateAreaRow(index, { description: e.target.value })}
                            placeholder="توضیحات منطقه (اختیاری)"
                            className="w-full resize-none rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 transition-all"
                          />
                          <div className="flex flex-wrap items-center gap-4">
                            <ToggleChip label="تحت پوشش" checked={area.isCovered} onChange={(v) => updateAreaRow(index, { isCovered: v })} />
                            <ToggleChip label="امکان اعزام" checked={area.supportsDispatch} onChange={(v) => updateAreaRow(index, { supportsDispatch: v })} />
                            <ToggleChip label="فعال" checked={area.isActive} onChange={(v) => updateAreaRow(index, { isActive: v })} />
                          </div>
                        </div>
                      ))
                    )}

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                      <div className="text-xs font-black text-slate-600">لیست ساده مناطق (نمایش سریع در هیرو/لیست)</div>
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
                        <div className="text-xs text-slate-400 py-1">هنوز منطقه‌ای در لیست ساده ثبت نشده است.</div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {coveredAreas.map((area, index) => (
                            <span
                              key={`${area}-${index}`}
                              className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-blue-700"
                            >
                              <MapPin className="h-3 w-3" />
                              {area}
                              <button
                                type="button"
                                onClick={() => handleRemoveCoveredArea(index)}
                                className="mr-0.5 p-0.5 rounded-full hover:bg-blue-100 transition-colors"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              )}

              {activeTab === 'seo' && (
                <Card title="سئو و شبکه‌های اجتماعی" icon={<Search className="h-4 w-4 text-amber-500" />}>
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

                    <div className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="text-[11px] font-black text-slate-400 mb-2">پیش‌نمایش نتیجه گوگل</div>
                      <div className="rounded-xl border border-slate-100 p-3 bg-slate-50/50">
                        <div className="text-xs text-emerald-700 truncate" dir="ltr">{googlePreviewUrl}</div>
                        <div className="text-base font-bold text-blue-800 truncate">{googlePreviewTitle}</div>
                        <div className="text-xs text-slate-600 line-clamp-2">{googlePreviewDesc}</div>
                      </div>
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
                        placeholder={name || 'عنوان صفحه در نتایج گوگل'}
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
                        placeholder="توضیح کوتاه برای نمایش در نتایج موتورهای جستجو..."
                        className="w-full resize-none rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 block">کلمه کلیدی اصلی (Focus Keyword)</label>
                      <input
                        type="text"
                        value={primaryKeyword}
                        onChange={(e) => setPrimaryKeyword(e.target.value)}
                        placeholder={`مثلاً: پرستار در منزل ${name || 'شهر'}`}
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

                    <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                      <div className="text-sm font-black text-slate-700 flex items-center gap-2">
                        <Share2 className="h-4 w-4 text-blue-500" />
                        Open Graph و Twitter Card
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={ogTitle}
                          onChange={(e) => setOgTitle(e.target.value)}
                          placeholder="OG Title"
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 transition-all"
                        />
                        <input
                          type="text"
                          value={twitterCardType}
                          onChange={(e) => setTwitterCardType(e.target.value)}
                          dir="ltr"
                          placeholder="summary_large_image"
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 transition-all"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={ogDescription}
                        onChange={(e) => setOgDescription(e.target.value)}
                        placeholder="OG Description"
                        className="w-full resize-none rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 transition-all"
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={ogImageUrl}
                          onChange={(e) => setOgImageUrl(e.target.value)}
                          dir="ltr"
                          placeholder="OG Image URL"
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 transition-all"
                        />
                        <input
                          type="text"
                          value={twitterImageUrl}
                          onChange={(e) => setTwitterImageUrl(e.target.value)}
                          dir="ltr"
                          placeholder="Twitter Image URL"
                          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none font-mono text-slate-700 focus:border-teal-500 transition-all"
                        />
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {activeTab === 'faq' && (
                <Card
                  title="سوالات متداول شهر"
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
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-[11px] font-bold text-slate-500 leading-relaxed">
                      فقط سوالاتی که پاسخ دارند به‌عنوان FAQ Schema در صفحه عمومی تولید می‌شوند.
                    </div>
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
              )}

              {activeTab === 'publish' && (
                <Card title="انتشار و ایندکس" icon={<Rocket className="h-4 w-4 text-teal-600" />}>
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 block">وضعیت انتشار</label>
                      <select
                        value={publishStatus}
                        onChange={(e) => setPublishStatus(e.target.value)}
                        className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition-all"
                      >
                        {PUBLISH_STATUS_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                      <p className="text-[11px] font-bold text-slate-400 leading-relaxed">
                        شهرهای «پیش‌نویس»، «غیرفعال» و «Noindex» در Sitemap عمومی قرار نمی‌گیرند.
                      </p>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <ToggleRow label="Noindex (عدم ایندکس در گوگل)" checked={isNoIndex} onChange={setIsNoIndex} />
                      <ToggleRow label="Nofollow (عدم دنبال‌کردن لینک‌ها)" checked={isNoFollow} onChange={setIsNoFollow} />
                    </div>

                    {publishedAt && (
                      <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs font-bold text-emerald-700 inline-flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4" />
                        تاریخ انتشار: {formatJalaliDateTime(String(publishedAt))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => handleSave(undefined, 'Draft')} disabled={submitting}>
                        <Save className="ml-2 h-4 w-4" />
                        ذخیره به‌عنوان پیش‌نویس
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleSave(undefined, 'ReadyToPublish')} disabled={submitting}>
                        <ListChecks className="ml-2 h-4 w-4" />
                        علامت‌گذاری آماده انتشار
                      </Button>
                      <Button size="sm" onClick={() => handleSave(true, 'Published')} disabled={submitting}
                        className="bg-gradient-to-l from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600">
                        <Rocket className="ml-2 h-4 w-4" />
                        انتشار عمومی
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleSave(false, 'Inactive')} disabled={submitting} className="text-rose-600">
                        <AlertCircle className="ml-2 h-4 w-4" />
                        غیرفعال‌سازی
                      </Button>
                    </div>

                    <div className="rounded-2xl border border-amber-100 bg-amber-50/40 p-3 text-[11px] font-bold text-amber-700 leading-relaxed flex items-start gap-2">
                      <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                      امتیاز آمادگی به‌تنهایی باعث انتشار خودکار نمی‌شود؛ انتشار و ایندکس نهایی در کنترل ادمین است.
                    </div>
                  </div>
                </Card>
              )}

              {activeTab === 'readiness' && (
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <Card title="چک‌لیست آمادگی انتشار" icon={<ShieldCheck className="h-4 w-4 text-teal-600" />}>
                      {readiness ? (
                        <div className="space-y-4">
                          <div className="rounded-2xl border border-teal-100 bg-gradient-to-l from-teal-50 to-emerald-50 p-4 flex items-center justify-between flex-wrap gap-4">
                            <div>
                              <div className="text-xs font-bold text-slate-500">امتیاز آمادگی</div>
                              <div className="mt-1 flex items-baseline gap-1">
                                <span className="text-3xl font-black text-teal-700">{readiness.score}</span>
                                <span className="text-sm font-bold text-slate-400">/۱۰۰</span>
                              </div>
                              <div className="text-xs font-black text-teal-700 mt-1">وضعیت: {readinessLevelLabel}</div>
                            </div>
                            <div className="flex-1 min-w-[160px]">
                              <Progress value={readiness.score} className="h-2.5 bg-white border border-teal-100" />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            {(readiness.checklist ?? []).map((item) => (
                              <div key={item.key} className={`flex items-center gap-2 rounded-lg px-3 py-2 ${item.passed ? 'bg-emerald-50/60' : 'bg-slate-50'}`}>
                                {item.passed
                                  ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                                  : <AlertCircle className="h-4 w-4 text-slate-400 shrink-0" />}
                                <span className={`text-xs font-bold ${item.passed ? 'text-emerald-700' : 'text-slate-500'}`}>
                                  {item.label}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs font-bold text-slate-400 py-4 text-center">
                          برای مشاهده امتیاز آمادگی، ابتدا شهر را ذخیره کنید و سپس این صفحه را باز کنید.
                        </div>
                      )}
                    </Card>
                  </div>
                  <div className="lg:col-span-5">
                    <Card title="آمار عملکرد شهر" icon={<BarChart3 className="h-4 w-4 text-indigo-500" />}>
                      {stats ? (
                        <div className="grid grid-cols-2 gap-3">
                          <StatBox label="خدمات فعال" value={stats.activeServices} icon={<Layers className="h-4 w-4" />} />
                          <StatBox label="آگهی فعال" value={stats.activeAds} icon={<Megaphone className="h-4 w-4" />} />
                          <StatBox label="ارائه‌دهنده تأییدشده" value={stats.verifiedProviders} icon={<Users className="h-4 w-4" />} />
                          <StatBox label="درخواست خدمات" value={stats.serviceRequests} icon={<ListChecks className="h-4 w-4" />} />
                          <StatBox label="مناطق تحت پوشش" value={stats.areasCount} icon={<MapPin className="h-4 w-4" />} />
                          <StatBox label="بازدید صفحه" value={0} icon={<Eye className="h-4 w-4" />} muted />
                        </div>
                      ) : (
                        <div className="text-xs font-bold text-slate-400 py-4 text-center">
                          داده آماری موجود نیست.
                        </div>
                      )}
                      <div className="mt-3 text-[11px] font-bold text-slate-400 leading-relaxed">
                        آمار از دیتابیس واقعی استخراج می‌شود. بازدید صفحه پس از راه‌اندازی زیرساخت تحلیل نمایش داده خواهد شد.
                      </div>
                    </Card>
                  </div>
                </div>
              )}
            </div>

            {activeTab !== 'readiness' && (
              <div className="lg:col-span-4 space-y-6">
                <Card title="تصویر شاخص و سئوی تصویر" icon={<ImageIcon className="h-4 w-4 text-rose-500" />}>
                  <FeaturedImageUploader
                    imageUrl={coverImageUrl || null}
                    imageAlt={imageAlt}
                    onImageChange={(url) => setCoverImageUrl(url || '')}
                    onAltChange={setImageAlt}
                    title="تصویر شاخص شهر"
                  />
                  <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-500 leading-relaxed">
                    تصویر شاخص در هیرو، کارت شهر و اشتراک‌گذاری استفاده می‌شود.
                  </div>
                </Card>

                <Card title="خلاصه وضعیت" icon={<ListChecks className="h-4 w-4 text-teal-600" />}>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-500">وضعیت بازار</span>
                      <span className="text-slate-800">{MARKET_STATUS_OPTIONS.find((o) => o.value === marketStatus)?.label ?? marketStatus}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-500">وضعیت انتشار</span>
                      <span className="text-slate-800">{PUBLISH_STATUS_OPTIONS.find((o) => o.value === publishStatus)?.label ?? publishStatus}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-500">امتیاز سئو</span>
                      <span className="text-teal-700">{seoScore}/۱۰۰</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-500">خدمات فعال</span>
                      <span className="text-slate-800">{selectedServiceIds.filter((id) => serviceSettings[id]?.isActive).length.toLocaleString('fa-IR')}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-500">مناطق ثبت‌شده</span>
                      <span className="text-slate-800">{areas.length.toLocaleString('fa-IR')}</span>
                    </div>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </>
      )}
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

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${checked ? 'bg-emerald-50/50 border-emerald-200 hover:bg-emerald-50' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
      />
      <span className={`text-xs font-bold ${checked ? 'text-emerald-800' : 'text-slate-600'}`}>{label}</span>
    </label>
  );
}

function ToggleChip({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer border transition-colors ${checked ? 'bg-teal-50 border-teal-200 text-teal-700' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-3.5 h-3.5 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
      />
      {label}
    </label>
  );
}

function StatBox({ label, value, icon, muted }: { label: string; value: number; icon: React.ReactNode; muted?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${muted ? 'border-slate-100 bg-slate-50' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-center gap-2 text-slate-400 mb-1">
        {icon}
        <span className="text-[11px] font-bold">{label}</span>
      </div>
      <div className="text-2xl font-black text-slate-800">{value.toLocaleString('fa-IR')}</div>
    </div>
  );
}
