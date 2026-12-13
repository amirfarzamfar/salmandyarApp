'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Eye, LayoutTemplate, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adAdminService } from '@/services/ad-admin.service';
import AdLandingBlockEditor, { isBlockEmpty } from '@/components/admin/ads/AdLandingBlockEditor';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import type { AdCategoryDto, AdCategoryFaqDto, AdLandingBlockDto, CreateAdCategoryPayload } from '@/types/ad';

/**
 * مدیریت صفحات فرود دسته‌های آگهی از داخل «مدیریت محتوا → لندینگ‌ها».
 * از همان ویرایشگر بلوکِ بخش آگهی‌ها استفاده می‌کند تا محتوای لندینگ در یک جا متمرکز بماند.
 */

interface Row {
  id: number;
  title: string;
  slug: string;
  parentTitle: string | null;
  isPublished: boolean;
  isIndexable: boolean;
  blocksCount: number;
  previewUrl: string;
}

interface EditorForm {
  h1: string;
  metaTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  primaryKeyword: string;
  schemaType: string;
  coverImageUrl: string;
  coverImageAlt: string;
  reviewerName: string;
  isIndexable: boolean;
  isPublished: boolean;
  showInSitemap: boolean;
}

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

function flatten(categories: AdCategoryDto[]): Row[] {
  const rows: Row[] = [];
  const walk = (list: AdCategoryDto[], parentTitle: string | null, parentSlug: string | null) => {
    list.forEach((cat) => {
      rows.push({
        id: cat.id,
        title: cat.title,
        slug: cat.slug,
        parentTitle,
        isPublished: cat.isPublished !== false,
        isIndexable: cat.isIndexable !== false,
        blocksCount: (cat.landingBlocks ?? []).length,
        previewUrl: parentSlug ? `/ads/${parentSlug}/${cat.slug}` : `/ads/${cat.slug}`,
      });
      if (cat.children?.length) walk(cat.children, cat.title, cat.slug);
    });
  };
  walk(categories, null, null);
  return rows;
}

function buildForm(cat: AdCategoryDto): EditorForm {
  return {
    h1: cat.h1 ?? '',
    metaTitle: cat.metaTitle ?? '',
    metaDescription: cat.metaDescription ?? '',
    canonicalUrl: cat.canonicalUrl ?? '',
    primaryKeyword: cat.primaryKeyword ?? '',
    schemaType: cat.schemaType ?? '',
    coverImageUrl: cat.coverImageUrl ?? '',
    coverImageAlt: cat.coverImageAlt ?? '',
    reviewerName: cat.reviewerName ?? '',
    isIndexable: cat.isIndexable !== false,
    isPublished: cat.isPublished !== false,
    showInSitemap: cat.showInSitemap !== false,
  };
}

export default function AdCategoryLandingsPanel() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [editing, setEditing] = useState<AdCategoryDto | null>(null);
  const [form, setForm] = useState<EditorForm | null>(null);
  const [blocks, setBlocks] = useState<AdLandingBlockDto[]>([]);
  const [faqs, setFaqs] = useState<AdCategoryFaqDto[]>([]);
  const [faqsLoading, setFaqsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const cats = await adAdminService.getCategories({ includeInactive: true });
      setRows(flatten(cats ?? []));
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      const msg = e?.response?.data?.message ?? e?.message ?? 'خطا در بارگذاری لندینگ‌های آگهی';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredRows = useMemo(() => {
    if (!search) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) => `${r.title} ${r.slug}`.toLowerCase().includes(q));
  }, [rows, search]);

  const patch = (p: Partial<EditorForm>) => setForm((prev) => (prev ? { ...prev, ...p } : prev));

  const openEditor = async (row: Row) => {
    try {
      const cat = await adAdminService.getCategory(row.id);
      setEditing(cat);
      setForm(buildForm(cat));
      setBlocks(cat.landingBlocks ?? []);
      setFaqsLoading(true);
      setFaqs([]);
      try {
        const list = await adAdminService.getCategoryFaqs(row.id);
        setFaqs(list ?? []);
      } catch {
        setFaqs([]);
      } finally {
        setFaqsLoading(false);
      }
    } catch {
      toast.error('دریافت اطلاعات لندینگ انجام نشد');
    }
  };

  const closeEditor = () => {
    setEditing(null);
    setForm(null);
    setBlocks([]);
    setFaqs([]);
  };

  const addFaq = () => setFaqs((prev) => [...prev, { question: '', answer: '', displayOrder: prev.length, isActive: true }]);

  const updateFaq = (index: number, p: Partial<AdCategoryFaqDto>) =>
    setFaqs((prev) => prev.map((item, i) => (i === index ? { ...item, ...p } : item)));

  const removeFaq = (index: number) => setFaqs((prev) => prev.filter((_, i) => i !== index));

  const handleSave = async () => {
    if (!editing || !form) return;
    const payload: CreateAdCategoryPayload = {
      title: editing.title,
      slug: editing.slug,
      description: editing.description ?? null,
      iconName: editing.iconName ?? null,
      parentId: editing.parentId ?? null,
      adType: editing.adType ?? null,
      isPrimary: editing.isPrimary,
      isActive: editing.isActive,
      displayOrder: editing.displayOrder,
      metaTitle: form.metaTitle.trim() || null,
      metaDescription: form.metaDescription.trim() || null,
      h1: form.h1.trim() || null,
      nameEn: editing.nameEn ?? null,
      coverImageUrl: form.coverImageUrl.trim() || null,
      coverImageAlt: form.coverImageAlt.trim() || null,
      canonicalUrl: form.canonicalUrl.trim() || null,
      primaryKeyword: form.primaryKeyword.trim() || null,
      secondaryKeywords: editing.secondaryKeywords ?? [],
      schemaType: form.schemaType.trim() || null,
      isIndexable: form.isIndexable,
      isPublished: form.isPublished,
      reviewerName: form.reviewerName.trim() || null,
      lastReviewedAt: editing.lastReviewedAt ?? null,
      showInSitemap: form.showInSitemap,
      cityIds: (editing.cities ?? []).filter((c) => c.isActive).map((c) => c.cityId),
      landingBlocks: blocks.filter((b) => !isBlockEmpty(b)),
      // فیلدهای Category CMS که در این پنل ویرایش نمی‌شوند برای جلوگیری از پاک‌شدن، دست‌نخورده بازفرست می‌شوند.
      introHtml: editing.introHtml ?? null,
      contentHtml: editing.contentHtml ?? null,
      outroHtml: editing.outroHtml ?? null,
      faqSectionTitle: editing.faqSectionTitle ?? null,
      ogTitle: editing.ogTitle ?? null,
      ogDescription: editing.ogDescription ?? null,
      ogImageUrl: editing.ogImageUrl ?? null,
      colorHex: editing.colorHex ?? null,
      isFeatured: editing.isFeatured,
      showInMenu: editing.showInMenu,
      showSubCategories: editing.showSubCategories,
      showListingCount: editing.showListingCount,
      showFilters: editing.showFilters,
      pageTemplate: editing.pageTemplate ?? null,
    };

    setSaving(true);
    try {
      await adAdminService.updateCategory(editing.id, payload);
      const cleanFaqs = faqs
        .filter((f) => f.question.trim())
        .map((f, index) => ({
          question: f.question.trim(),
          answer: f.answer ?? '',
          displayOrder: index,
          isActive: f.isActive,
        }));
      await adAdminService.saveCategoryFaqs(editing.id, cleanFaqs);
      toast.success('لندینگ ذخیره شد');
      closeEditor();
      await load();
    } catch (err: unknown) {
      const e = err as { response?: { data?: string } };
      const msg = e?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'ذخیرهٔ لندینگ انجام نشد');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative lg:w-96">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی دسته یا نامک..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-4 pr-10 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <div className="text-xs text-slate-500">
            {filteredRows.length.toLocaleString('fa-IR')} لندینگ آگهی — ویرایش محتوا، سئو و سوالات متداول
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 px-5 py-20 text-slate-500">
            <Loader2 className="h-8 w-8 text-teal-600 animate-spin" />
            <div className="text-sm font-bold">در حال بارگذاری لندینگ‌های آگهی...</div>
          </div>
        ) : loadError ? (
          <div className="px-5 py-16 text-center text-sm text-rose-600">{loadError}</div>
        ) : filteredRows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-5 py-16 text-slate-500">
            <LayoutTemplate className="h-7 w-7 text-slate-400" />
            <div className="font-medium">لندینگی یافت نشد</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-gradient-to-l from-slate-50 to-teal-50/40 text-slate-600">
                <tr>
                  <th className="px-5 py-4 font-semibold">لندینگ</th>
                  <th className="px-5 py-4 font-semibold">والد</th>
                  <th className="px-5 py-4 font-semibold">بلوک‌ها</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map((row) => (
                  <tr key={row.id} className="transition hover:bg-slate-50/80">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{row.title}</div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500" dir="ltr">
                        {row.previewUrl}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-500">{row.parentTitle ?? '—'}</td>
                    <td className="px-5 py-4 text-slate-700">{row.blocksCount.toLocaleString('fa-IR')}</td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            row.isPublished ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {row.isPublished ? 'منتشرشده' : 'پیش‌نویس'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            row.isIndexable ? 'bg-teal-100 text-teal-700' : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {row.isIndexable ? 'قابل ایندکس' : 'noindex'}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={row.previewUrl}
                          target="_blank"
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                        >
                          <Eye className="h-3.5 w-3.5" /> پیش‌نمایش
                        </Link>
                        <button
                          type="button"
                          onClick={() => void openEditor(row)}
                          className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-700 inline-flex items-center gap-1"
                        >
                          <Pencil className="h-3.5 w-3.5" /> ویرایش محتوا
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={(open) => !open && closeEditor()}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-right">ویرایش لندینگ «{editing?.title}»</DialogTitle>
            <DialogDescription className="text-right">
              محتوا، سئو و سوالات متداول این صفحهٔ فرود را از همین‌جا مدیریت کنید.
            </DialogDescription>
          </DialogHeader>

          {form ? (
            <div className="space-y-5 py-2">
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                <h4 className="mb-3 text-sm font-bold text-slate-700">سئو و متادیتا</h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-600">عنوان H1</span>
                    <input value={form.h1} onChange={(e) => patch({ h1: e.target.value })} className={INPUT_CLASS} />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-600">کلیدواژهٔ اصلی</span>
                    <input
                      value={form.primaryKeyword}
                      onChange={(e) => patch({ primaryKeyword: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="text-sm sm:col-span-2">
                    <span className="mb-1 block text-slate-600">عنوان متا (Meta Title)</span>
                    <input
                      value={form.metaTitle}
                      onChange={(e) => patch({ metaTitle: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="text-sm sm:col-span-2">
                    <span className="mb-1 block text-slate-600">توضیح متا (Meta Description)</span>
                    <textarea
                      value={form.metaDescription}
                      onChange={(e) => patch({ metaDescription: e.target.value })}
                      rows={2}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-600">آدرس کانونیکال (اختیاری)</span>
                    <input
                      value={form.canonicalUrl}
                      onChange={(e) => patch({ canonicalUrl: e.target.value })}
                      className={INPUT_CLASS}
                      dir="ltr"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-600">نوع Schema</span>
                    <input
                      value={form.schemaType}
                      onChange={(e) => patch({ schemaType: e.target.value })}
                      className={INPUT_CLASS}
                      dir="ltr"
                      placeholder="CollectionPage"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-600">تصویر شاخص (URL)</span>
                    <input
                      value={form.coverImageUrl}
                      onChange={(e) => patch({ coverImageUrl: e.target.value })}
                      className={INPUT_CLASS}
                      dir="ltr"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-600">متن جایگزین تصویر</span>
                    <input
                      value={form.coverImageAlt}
                      onChange={(e) => patch({ coverImageAlt: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-600">بازنگر محتوا</span>
                    <input
                      value={form.reviewerName}
                      onChange={(e) => patch({ reviewerName: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) => patch({ isPublished: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    منتشرشده
                  </label>
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={form.isIndexable}
                      onChange={(e) => patch({ isIndexable: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    قابل ایندکس
                  </label>
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={form.showInSitemap}
                      onChange={(e) => patch({ showInSitemap: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    نمایش در نقشه سایت
                  </label>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                <AdLandingBlockEditor blocks={blocks} onChange={setBlocks} />
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-700">سوالات متداول صفحه</h4>
                  <Button variant="ghost" size="sm" type="button" onClick={addFaq}>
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
            </div>
          ) : null}

          <DialogFooter className="gap-2 sm:justify-start">
            <Button variant="primary" size="sm" disabled={saving} onClick={handleSave}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              ذخیره
            </Button>
            <Button variant="ghost" size="sm" type="button" onClick={closeEditor}>
              انصراف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
