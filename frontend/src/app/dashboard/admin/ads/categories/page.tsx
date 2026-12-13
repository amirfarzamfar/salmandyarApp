'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  ExternalLink,
  FolderTree,
  ListTree,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adAdminService } from '@/services/ad-admin.service';
import AdLandingBlockEditor, { isBlockEmpty } from '@/components/admin/ads/AdLandingBlockEditor';
import RichTextEditor from '@/components/admin/content/RichTextEditor';
import {
  AdCategoryDto,
  AdCategoryFaqDto,
  AdCategoryOptionDto,
  AdLandingBlockDto,
  AdType,
  AdTypeLabels,
  CreateAdCategoryPayload,
} from '@/types/ad';
import { formatFaNumber } from '@/lib/ads';

const AD_TYPES = Object.values(AdType).filter((v) => typeof v === 'number') as AdType[];

interface CityOption {
  id: number;
  name: string;
  slug: string;
  province?: string | null;
  isActive: boolean;
}

interface FormState {
  title: string;
  slug: string;
  description: string;
  iconName: string;
  parentId: string;
  adType: string;
  isPrimary: boolean;
  isActive: boolean;
  displayOrder: number;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  nameEn: string;
  coverImageUrl: string;
  coverImageAlt: string;
  canonicalUrl: string;
  primaryKeyword: string;
  secondaryKeywords: string;
  schemaType: string;
  isIndexable: boolean;
  isPublished: boolean;
  reviewerName: string;
  lastReviewedAt: string;
  showInSitemap: boolean;
  cityIds: number[];
  /* -------- محتوای اختصاصی صفحه و تنظیمات نمایش (Category CMS) -------- */
  introHtml: string;
  contentHtml: string;
  outroHtml: string;
  faqSectionTitle: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  colorHex: string;
  isFeatured: boolean;
  showInMenu: boolean;
  showSubCategories: boolean;
  showListingCount: boolean;
  showFilters: boolean;
  pageTemplate: string;
}

const EMPTY_FORM: FormState = {
  title: '',
  slug: '',
  description: '',
  iconName: '',
  parentId: '',
  adType: '',
  isPrimary: false,
  isActive: true,
  displayOrder: 0,
  metaTitle: '',
  metaDescription: '',
  h1: '',
  nameEn: '',
  coverImageUrl: '',
  coverImageAlt: '',
  canonicalUrl: '',
  primaryKeyword: '',
  secondaryKeywords: '',
  schemaType: '',
  isIndexable: true,
  isPublished: true,
  reviewerName: '',
  lastReviewedAt: '',
  showInSitemap: true,
  cityIds: [],
  introHtml: '',
  contentHtml: '',
  outroHtml: '',
  faqSectionTitle: '',
  ogTitle: '',
  ogDescription: '',
  ogImageUrl: '',
  colorHex: '',
  isFeatured: false,
  showInMenu: true,
  showSubCategories: true,
  showListingCount: true,
  showFilters: true,
  pageTemplate: '',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

const SECTION_CLASS = 'mt-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4';
const SECTION_TITLE_CLASS = 'mb-3 text-sm font-bold text-slate-700';

const toDateInput = (value?: string | null) => (value ? value.slice(0, 10) : '');

export default function AdCategoriesPage() {
  const [categories, setCategories] = useState<AdCategoryDto[]>([]);
  const [options, setOptions] = useState<AdCategoryOptionDto[]>([]);
  const [cities, setCities] = useState<CityOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlyActive, setOnlyActive] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdCategoryDto | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [faqs, setFaqs] = useState<AdCategoryFaqDto[]>([]);
  const [faqsLoading, setFaqsLoading] = useState(false);
  const [blocks, setBlocks] = useState<AdLandingBlockDto[]>([]);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, opts, cityList] = await Promise.all([
        adAdminService.getCategories({ includeInactive: true }),
        adAdminService.getCategoryOptions(),
        adAdminService.getCityOptions().catch(() => [] as CityOption[]),
      ]);
      setCategories(cats);
      setOptions(opts);
      setCities(cityList.filter((c) => c.isActive));
    } catch (e) {
      console.error(e);
      toast.error('دریافت دسته‌بندی‌ها انجام نشد');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const primaries = useMemo(
    () => categories.filter((c) => c.isPrimary && (!onlyActive || c.isActive)),
    [categories, onlyActive],
  );

  const parentOptions = useMemo(() => options.filter((o) => o.parentId == null), [options]);

  // آمار داشبورد از همان درخت بارگذاری‌شده محاسبه می‌شود (بدون درخواست اضافه).
  const stats = useMemo(() => {
    const primariesCount = categories.filter((c) => c.isPrimary).length;
    const all = [...categories, ...categories.flatMap((c) => c.children ?? [])];
    const childrenCount = all.length - primariesCount;
    const activeCount = all.filter((c) => c.isActive).length;
    const inactiveCount = all.length - activeCount;
    const withSeoCount = all.filter(
      (c) => (c.metaTitle?.trim() || c.h1?.trim() || c.introHtml?.trim() || c.contentHtml?.trim()),
    ).length;
    const withoutMetaCount = all.filter((c) => !c.metaDescription?.trim()).length;
    const listingsCount = all.reduce((sum, c) => sum + (c.activeListingCount || 0), 0);
    return { primariesCount, childrenCount, activeCount, inactiveCount, withSeoCount, withoutMetaCount, listingsCount };
  }, [categories]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFaqs([]);
    setBlocks([]);
    setModalOpen(true);
  };

  const openEdit = (cat: AdCategoryDto) => {
    setEditing(cat);
    setForm({
      title: cat.title,
      slug: cat.slug,
      description: cat.description ?? '',
      iconName: cat.iconName ?? '',
      parentId: cat.parentId != null ? String(cat.parentId) : '',
      adType: cat.adType != null ? String(cat.adType) : '',
      isPrimary: cat.isPrimary,
      isActive: cat.isActive,
      displayOrder: cat.displayOrder,
      metaTitle: cat.metaTitle ?? '',
      metaDescription: cat.metaDescription ?? '',
      h1: cat.h1 ?? '',
      nameEn: cat.nameEn ?? '',
      coverImageUrl: cat.coverImageUrl ?? '',
      coverImageAlt: cat.coverImageAlt ?? '',
      canonicalUrl: cat.canonicalUrl ?? '',
      primaryKeyword: cat.primaryKeyword ?? '',
      secondaryKeywords: (cat.secondaryKeywords ?? []).join('، '),
      schemaType: cat.schemaType ?? '',
      isIndexable: cat.isIndexable ?? true,
      isPublished: cat.isPublished ?? true,
      reviewerName: cat.reviewerName ?? '',
      lastReviewedAt: toDateInput(cat.lastReviewedAt),
      showInSitemap: cat.showInSitemap ?? true,
      cityIds: (cat.cities ?? []).map((c) => c.cityId),
      introHtml: cat.introHtml ?? '',
      contentHtml: cat.contentHtml ?? '',
      outroHtml: cat.outroHtml ?? '',
      faqSectionTitle: cat.faqSectionTitle ?? '',
      ogTitle: cat.ogTitle ?? '',
      ogDescription: cat.ogDescription ?? '',
      ogImageUrl: cat.ogImageUrl ?? '',
      colorHex: cat.colorHex ?? '',
      isFeatured: cat.isFeatured ?? false,
      showInMenu: cat.showInMenu ?? true,
      showSubCategories: cat.showSubCategories ?? true,
      showListingCount: cat.showListingCount ?? true,
      showFilters: cat.showFilters ?? true,
      pageTemplate: cat.pageTemplate ?? '',
    });
    setFaqs([]);
    setBlocks(cat.landingBlocks ?? []);
    setModalOpen(true);
    setFaqsLoading(true);
    adAdminService
      .getCategoryFaqs(cat.id)
      .then((items) => setFaqs(items))
      .catch(() => setFaqs([]))
      .finally(() => setFaqsLoading(false));
  };

  const toggleCity = (cityId: number) => {
    setForm((prev) => ({
      ...prev,
      cityIds: prev.cityIds.includes(cityId)
        ? prev.cityIds.filter((id) => id !== cityId)
        : [...prev.cityIds, cityId],
    }));
  };

  const addFaq = () => {
    setFaqs((prev) => [
      ...prev,
      { question: '', answer: '', displayOrder: prev.length, isActive: true },
    ]);
  };

  const updateFaq = (index: number, patch: Partial<AdCategoryFaqDto>) => {
    setFaqs((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const removeFaq = (index: number) => {
    setFaqs((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      toast.error('عنوان الزامی است');
      return;
    }
    if (!form.slug.trim()) {
      toast.error('نامک (slug) الزامی است');
      return;
    }
    const payload: CreateAdCategoryPayload = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      description: form.description.trim() || null,
      iconName: form.iconName.trim() || null,
      parentId: form.parentId === '' ? null : Number(form.parentId),
      adType: form.adType === '' ? null : (Number(form.adType) as AdType),
      isPrimary: form.isPrimary,
      isActive: form.isActive,
      displayOrder: Number(form.displayOrder) || 0,
      metaTitle: form.metaTitle.trim() || null,
      metaDescription: form.metaDescription.trim() || null,
      h1: form.h1.trim() || null,
      nameEn: form.nameEn.trim() || null,
      coverImageUrl: form.coverImageUrl.trim() || null,
      coverImageAlt: form.coverImageAlt.trim() || null,
      canonicalUrl: form.canonicalUrl.trim() || null,
      primaryKeyword: form.primaryKeyword.trim() || null,
      secondaryKeywords: form.secondaryKeywords
        .split(/[،,\n]/)
        .map((k) => k.trim())
        .filter(Boolean),
      schemaType: form.schemaType.trim() || null,
      isIndexable: form.isIndexable,
      isPublished: form.isPublished,
      reviewerName: form.reviewerName.trim() || null,
      lastReviewedAt: form.lastReviewedAt ? new Date(form.lastReviewedAt).toISOString() : null,
      showInSitemap: form.showInSitemap,
      cityIds: form.cityIds,
      landingBlocks: blocks.filter((b) => !isBlockEmpty(b)),
      introHtml: form.introHtml.trim() || null,
      contentHtml: form.contentHtml.trim() || null,
      outroHtml: form.outroHtml.trim() || null,
      faqSectionTitle: form.faqSectionTitle.trim() || null,
      ogTitle: form.ogTitle.trim() || null,
      ogDescription: form.ogDescription.trim() || null,
      ogImageUrl: form.ogImageUrl.trim() || null,
      colorHex: form.colorHex.trim() || null,
      isFeatured: form.isFeatured,
      showInMenu: form.showInMenu,
      showSubCategories: form.showSubCategories,
      showListingCount: form.showListingCount,
      showFilters: form.showFilters,
      pageTemplate: form.pageTemplate.trim() || null,
    };
    setSaving(true);
    try {
      let saved: AdCategoryDto;
      if (editing) {
        saved = await adAdminService.updateCategory(editing.id, payload);
        toast.success('دسته‌بندی ویرایش شد');
      } else {
        saved = await adAdminService.createCategory(payload);
        toast.success('دسته‌بندی ایجاد شد');
      }
      const cleanFaqs = faqs
        .filter((f) => f.question.trim())
        .map((f, index) => ({
          question: f.question.trim(),
          answer: f.answer ?? '',
          displayOrder: index,
          isActive: f.isActive,
        }));
      if (cleanFaqs.length > 0 || editing) {
        await adAdminService.saveCategoryFaqs(saved.id, cleanFaqs);
      }
      setModalOpen(false);
      await loadData();
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'عملیات انجام نشد');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: AdCategoryDto) => {
    if (!window.confirm(`دسته‌بندی «${cat.title}» حذف شود؟`)) return;
    setBusyId(cat.id);
    try {
      await adAdminService.deleteCategory(cat.id);
      toast.success('دسته‌بندی حذف شد');
      await loadData();
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'عملیات انجام نشد');
    } finally {
      setBusyId(null);
    }
  };

  const renderActions = (cat: AdCategoryDto, parentSlug?: string) => (
    <div className="flex items-center gap-1">
      <Link
        href={parentSlug ? `/ads/${parentSlug}/${cat.slug}` : `/ads/${cat.slug}`}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-600"
        title="مشاهده پیش‌نمایش صفحه"
      >
        <ExternalLink className="h-4 w-4" />
      </Link>
      <button
        disabled={busyId === cat.id}
        onClick={() => openEdit(cat)}
        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-600"
        title="ویرایش"
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        disabled={busyId === cat.id}
        onClick={() => handleDelete(cat)}
        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
        title="حذف"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">دسته‌بندی‌های نیازمندی‌ها</h1>
          <p className="mt-1 text-sm text-slate-500">مدیریت درخت دو سطحی دسته‌بندی‌های آگهی</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            فقط فعال‌ها
          </label>
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            دسته جدید
          </Button>
        </div>
      </div>

      {!loading && categories.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'دسته اصلی', value: stats.primariesCount, tone: 'text-slate-800' },
            { label: 'زیردسته', value: stats.childrenCount, tone: 'text-slate-800' },
            { label: 'آگهی فعال', value: stats.listingsCount, tone: 'text-teal-700' },
            { label: 'فعال', value: stats.activeCount, tone: 'text-teal-700' },
            { label: 'غیرفعال', value: stats.inactiveCount, tone: 'text-rose-600' },
            { label: 'دارای محتوای سئو', value: stats.withSeoCount, tone: 'text-indigo-700' },
            { label: 'فاقد Meta Description', value: stats.withoutMetaCount, tone: 'text-amber-700' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm"
            >
              <div className={`text-xl font-black ${item.tone}`}>{formatFaNumber(item.value)}</div>
              <div className="mt-1 text-xs text-slate-500">{item.label}</div>
            </div>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : primaries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          دسته‌بندی‌ای یافت نشد.
        </div>
      ) : (
        <div className="space-y-4">
          {primaries.map((primary) => {
            const children = (primary.children ?? []).filter((c) => !onlyActive || c.isActive);
            return (
              <div key={primary.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <FolderTree className="h-5 w-5 text-teal-600" />
                    <span className="font-bold text-slate-800">{primary.title}</span>
                    <span className="font-mono text-xs text-slate-400">{primary.slug}</span>
                    {primary.adType != null ? (
                      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600">
                        {AdTypeLabels[primary.adType]}
                      </span>
                    ) : null}
                    {!primary.isActive ? (
                      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs text-rose-600">
                        غیرفعال
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700">
                      {formatFaNumber(primary.activeListingCount)} آگهی
                    </span>
                    {renderActions(primary)}
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {children.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-slate-400">زیردسته‌ای وجود ندارد.</p>
                  ) : (
                    children.map((child) => (
                      <div
                        key={child.id}
                        className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <ListTree className="h-4 w-4 text-slate-400" />
                          <span className="text-sm text-slate-700">{child.title}</span>
                          <span className="font-mono text-xs text-slate-400">{child.slug}</span>
                          {!child.isActive ? (
                            <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs text-rose-600">
                              غیرفعال
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-slate-500">
                            {formatFaNumber(child.activeListingCount)} آگهی
                          </span>
                          {renderActions(child, primary.slug)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-8 w-full max-w-3xl rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold text-slate-800">{editing ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}</h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                title="بستن"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm text-slate-600">عنوان *</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="عنوان دسته‌بندی"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">نامک (Slug) *</label>
                <input
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="category-slug"
                  dir="ltr"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm text-slate-600">توضیحات</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  className={INPUT_CLASS}
                  placeholder="توضیح اختیاری..."
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">نام آیکن</label>
                <input
                  value={form.iconName}
                  onChange={(e) => setForm({ ...form, iconName: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="مثلاً heart"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">دسته والد</label>
                <select
                  value={form.parentId}
                  onChange={(e) => setForm({ ...form, parentId: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="">بدون والد</option>
                  {parentOptions.map((o) => (
                    <option key={o.id} value={o.id} disabled={editing?.id === o.id}>
                      {o.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">نوع آگهی</label>
                <select
                  value={form.adType}
                  onChange={(e) => setForm({ ...form, adType: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="">بدون نوع</option>
                  {AD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {AdTypeLabels[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">ترتیب نمایش</label>
                <input
                  type="number"
                  value={form.displayOrder}
                  onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                  className={INPUT_CLASS}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">عنوان متا (SEO)</label>
                <input
                  value={form.metaTitle}
                  onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="عنوان متا..."
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">توضیحات متا (SEO)</label>
                <input
                  value={form.metaDescription}
                  onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="توضیح متا..."
                />
              </div>
              <div className="flex items-center gap-6 sm:col-span-2">
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.isPrimary}
                    onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  دسته اصلی
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  فعال
                </label>
              </div>
            </div>

            <div className={SECTION_CLASS}>
              <h4 className={SECTION_TITLE_CLASS}>سئو و صفحه فرود</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm text-slate-600">نام انگلیسی</label>
                  <input
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="nurse-hiring"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">عنوان H1 صفحه</label>
                  <input
                    value={form.h1}
                    onChange={(e) => setForm({ ...form, h1: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="در صورت خالی بودن، عنوان دسته استفاده می‌شود"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">کلمه کلیدی اصلی</label>
                  <input
                    value={form.primaryKeyword}
                    onChange={(e) => setForm({ ...form, primaryKeyword: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="استخدام پرستار"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">نوع Schema</label>
                  <input
                    value={form.schemaType}
                    onChange={(e) => setForm({ ...form, schemaType: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="CollectionPage"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">Canonical URL</label>
                  <input
                    value={form.canonicalUrl}
                    onChange={(e) => setForm({ ...form, canonicalUrl: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="/ads/دسته یا https://salmandyarapp.ir/ads/دسته"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">تصویر کاور (URL)</label>
                  <input
                    value={form.coverImageUrl}
                    onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="https://..."
                    dir="ltr"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm text-slate-600">Alt تصویر کاور</label>
                  <input
                    value={form.coverImageAlt}
                    onChange={(e) => setForm({ ...form, coverImageAlt: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="توضیح تصویر برای دسترس‌پذیری"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm text-slate-600">کلمات کلیدی مرتبط</label>
                  <textarea
                    value={form.secondaryKeywords}
                    onChange={(e) => setForm({ ...form, secondaryKeywords: e.target.value })}
                    rows={2}
                    className={INPUT_CLASS}
                    placeholder="با کاما یا خط جدید جدا کنید"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">عنوان Open Graph</label>
                  <input
                    value={form.ogTitle}
                    onChange={(e) => setForm({ ...form, ogTitle: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="در صورت خالی بودن، عنوان متا استفاده می‌شود"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">رنگ اختصاصی دسته</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.colorHex || '#0d9488'}
                      onChange={(e) => setForm({ ...form, colorHex: e.target.value })}
                      className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200"
                      dir="ltr"
                    />
                    <input
                      value={form.colorHex}
                      onChange={(e) => setForm({ ...form, colorHex: e.target.value })}
                      className={INPUT_CLASS}
                      placeholder="#0d9488"
                      dir="ltr"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm text-slate-600">توضیح Open Graph</label>
                  <input
                    value={form.ogDescription}
                    onChange={(e) => setForm({ ...form, ogDescription: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="توضیح اشتراک‌گذاری در شبکه‌های اجتماعی"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm text-slate-600">تصویر Open Graph (URL)</label>
                  <input
                    value={form.ogImageUrl}
                    onChange={(e) => setForm({ ...form, ogImageUrl: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="https://..."
                    dir="ltr"
                  />
                </div>
              </div>
            </div>

            <div className={SECTION_CLASS}>
              <h4 className={SECTION_TITLE_CLASS}>محتوای اختصاصی صفحه</h4>
              <p className="mb-3 text-xs text-slate-400">
                این محتوا در سرور رندر می‌شود و پیش از نمایش در فرانت‌اند امن‌سازی (Sanitize) می‌شود.
              </p>
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm text-slate-600">متن معرفی (بالای فهرست آگهی‌ها)</label>
                  <RichTextEditor
                    value={form.introHtml}
                    onChange={(html) => setForm((prev) => ({ ...prev, introHtml: html }))}
                    minHeight={160}
                    placeholder="یک پاراگراف معرفی کوتاه برای بالای فهرست آگهی‌ها…"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">محتوای اصلی صفحه</label>
                  <RichTextEditor
                    value={form.contentHtml}
                    onChange={(html) => setForm((prev) => ({ ...prev, contentHtml: html }))}
                    minHeight={280}
                    placeholder="محتوای جامع صفحه دسته با ساختار H2 و H3…"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">محتوای تکمیلی (پایین فهرست)</label>
                  <RichTextEditor
                    value={form.outroHtml}
                    onChange={(html) => setForm((prev) => ({ ...prev, outroHtml: html }))}
                    minHeight={160}
                    placeholder="محتوای تکمیلی انتهای صفحه…"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">عنوان بخش سؤالات متداول</label>
                  <input
                    value={form.faqSectionTitle}
                    onChange={(e) => setForm({ ...form, faqSectionTitle: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="پیش‌فرض: سوالات متداول"
                  />
                </div>
              </div>
            </div>

            <div className={SECTION_CLASS}>
              <h4 className={SECTION_TITLE_CLASS}>تنظیمات نمایش</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm text-slate-600">قالب نمایش صفحه</label>
                  <select
                    value={form.pageTemplate}
                    onChange={(e) => setForm({ ...form, pageTemplate: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    <option value="">پیش‌فرض (standard)</option>
                    <option value="standard">استاندارد</option>
                    <option value="compact">فشرده</option>
                    <option value="featured">ویژه</option>
                  </select>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  دسته ویژه (Featured)
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.showInMenu}
                    onChange={(e) => setForm({ ...form, showInMenu: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  نمایش در منو
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.showSubCategories}
                    onChange={(e) => setForm({ ...form, showSubCategories: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  نمایش زیردسته‌ها
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.showListingCount}
                    onChange={(e) => setForm({ ...form, showListingCount: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  نمایش تعداد آگهی‌ها
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.showFilters}
                    onChange={(e) => setForm({ ...form, showFilters: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  نمایش فیلترهای اختصاصی
                </label>
              </div>
            </div>

            <div className={SECTION_CLASS}>
              <h4 className={SECTION_TITLE_CLASS}>وضعیت انتشار و ایندکس</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm text-slate-600">بازبین محتوا</label>
                  <input
                    value={form.reviewerName}
                    onChange={(e) => setForm({ ...form, reviewerName: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="نام بازبین"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-600">تاریخ آخرین بازبینی</label>
                  <input
                    type="date"
                    value={form.lastReviewedAt}
                    onChange={(e) => setForm({ ...form, lastReviewedAt: e.target.value })}
                    className={INPUT_CLASS}
                    dir="ltr"
                  />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  صفحه فرود منتشر شود
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.isIndexable}
                    onChange={(e) => setForm({ ...form, isIndexable: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  اجازه ایندکس در گوگل
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.showInSitemap}
                    onChange={(e) => setForm({ ...form, showInSitemap: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  نمایش در Sitemap
                </label>
              </div>
            </div>

            <div className={SECTION_CLASS}>
              <h4 className={SECTION_TITLE_CLASS}>شهرهای هدف</h4>
              {cities.length === 0 ? (
                <p className="text-sm text-slate-400">شهری برای انتخاب موجود نیست.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {cities.map((city) => {
                    const active = form.cityIds.includes(city.id);
                    return (
                      <button
                        key={city.id}
                        type="button"
                        onClick={() => toggleCity(city.id)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
                        }`}
                      >
                        {city.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className={SECTION_CLASS}>
              <AdLandingBlockEditor blocks={blocks} onChange={setBlocks} />
            </div>

            <div className={SECTION_CLASS}>
              <div className="mb-3 flex items-center justify-between">
                <h4 className={`${SECTION_TITLE_CLASS} mb-0`}>سوالات متداول صفحه</h4>
                <Button variant="ghost" size="sm" onClick={addFaq} type="button">
                  <Plus className="h-4 w-4" />
                  افزودن سوال
                </Button>
              </div>
              {faqsLoading ? (
                <div className="flex items-center justify-center py-4 text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : faqs.length === 0 ? (
                <p className="text-sm text-slate-400">سوالی ثبت نشده است.</p>
              ) : (
                <div className="space-y-3">
                  {faqs.map((faq, index) => (
                    <div key={index} className="rounded-xl border border-slate-200 bg-white p-3">
                      <div className="flex items-start gap-2">
                        <div className="flex-1 space-y-2">
                          <input
                            value={faq.question}
                            onChange={(e) => updateFaq(index, { question: e.target.value })}
                            className={INPUT_CLASS}
                            placeholder="سوال"
                          />
                          <textarea
                            value={faq.answer}
                            onChange={(e) => updateFaq(index, { answer: e.target.value })}
                            rows={2}
                            className={INPUT_CLASS}
                            placeholder="پاسخ"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFaq(index)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="حذف سوال"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <label className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                        <input
                          type="checkbox"
                          checked={faq.isActive}
                          onChange={(e) => updateFaq(index, { isActive: e.target.checked })}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                        فعال
                      </label>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" disabled={saving} onClick={handleSubmit}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                ذخیره
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
