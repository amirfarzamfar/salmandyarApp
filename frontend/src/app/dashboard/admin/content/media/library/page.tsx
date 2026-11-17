'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  Search, Upload, Loader2, LayoutGrid, List as ListIcon, Trash2, RotateCcw,
  Pencil, Link2, Copy, RefreshCw, X, Check, AlertTriangle, Eye, Image as ImageIcon,
  Globe, Lock, ChevronLeft, ChevronRight, Layers,
} from 'lucide-react';
import mediaApi, {
  type MediaFileItem, type MediaCategoryItem, mediaUrl, type MediaUsageItem,
} from '@/lib/media-api';
import MediaThumb from '@/components/media/MediaThumb';
import { Button } from '@/components/ui/Button';
import { useUser } from '@/components/auth/UserContext';
import { useMediaConfirm } from '@/components/media/MediaConfirm';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, fallback: string) =>
  (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? fallback;

const accessLabels: Record<string, string> = { Public: 'عمومی', Private: 'خصوصی' };
const approvalLabels: Record<string, string> = {
  Approved: 'تأییدشده', Pending: 'در انتظار', Rejected: 'ردشده', Archived: 'آرشیو',
};
const sourceLabels: Record<string, string> = {
  AdminUpload: 'آپلود ادمین', Article: 'مقاله', Landing: 'لندینگ', Profile: 'پروفایل',
  Medical: 'پزشکی', Migration: 'مهاجرت', Other: 'سایر',
};

export default function MediaLibraryPage() {
  const { user } = useUser();
  const confirm = useMediaConfirm();
  const isSuperAdmin = user?.role === 'SuperAdmin';
  const [items, setItems] = useState<MediaFileItem[]>([]);
  const [categories, setCategories] = useState<MediaCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [filters, setFilters] = useState({
    search: '', categoryId: '', accessLevel: '', approvalStatus: '', sort: '',
    unusedOnly: false, duplicatesOnly: false, includeDeleted: false,
  });

  const [editItem, setEditItem] = useState<MediaFileItem | null>(null);
  const [detailItem, setDetailItem] = useState<MediaFileItem | null>(null);
  const [depsItem, setDepsItem] = useState<{ item: MediaFileItem; usages: MediaUsageItem[]; canDelete: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const res = await mediaApi.list({
        page: p, pageSize: 24,
        search: filters.search || undefined,
        categoryId: filters.categoryId || undefined,
        accessLevel: filters.accessLevel || undefined,
        approvalStatus: filters.approvalStatus || undefined,
        sort: filters.sort || undefined,
        unusedOnly: filters.unusedOnly || undefined,
        duplicatesOnly: filters.duplicatesOnly || undefined,
        includeDeleted: filters.includeDeleted || undefined,
      });
      setItems(res.items ?? []);
      setPage(res.page);
      setTotalPages(res.totalPages || 1);
      setTotal(res.total || 0);
      setSelected(new Set());
    } catch (e) {
      toast.error(errMsg(e, 'خطا در دریافت کتابخانه'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    mediaApi.categories().then((c) => setCategories(Array.isArray(c) ? c : [])).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(1), 350);
    return () => clearTimeout(t);
  }, [load]);

  const activeFilterCount = useMemo(
    () => Object.values(filters).filter((v) => v === true || (typeof v === 'string' && v !== '')).length,
    [filters]
  );

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const runUpload = async (file: File) => {
    setBusy(true);
    try {
      const r = await mediaApi.upload({ file, title: file.name });
      toast.success(r.message || 'آپلود شد');
      await load(1);
    } catch (e) {
      toast.error(errMsg(e, 'خطا در آپلود'));
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReplace = async (file: File) => {
    if (!replacingId) return;
    setBusy(true);
    try {
      await mediaApi.replace(replacingId, file);
      toast.success('رسانه جایگزین شد');
      await load(page);
    } catch (e) {
      toast.error(errMsg(e, 'خطا در جایگزینی'));
    } finally {
      setBusy(false);
      setReplacingId(null);
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleDelete = async (item: MediaFileItem, archive = false) => {
    const ok = await confirm({
      title: archive ? 'آرشیو این رسانه؟' : 'انتقال به سبد حذف؟',
      description: archive
        ? 'رسانه آرشیو می‌شود و از دید کاربران سایت پنهان خواهد شد.'
        : 'رسانه به سبد حذف منتقل می‌شود. اگر در جایی استفاده نشده باشد، امکان حذف کامل فراهم است.',
      confirmText: archive ? 'آرشیو کن' : 'به سبد حذف',
      tone: archive ? 'warning' : 'danger',
    });
    if (!ok) return;
    try {
      const r = await mediaApi.remove(item.id, archive);
      toast.success(r?.message || 'انجام شد');
      await load(page);
    } catch (e) {
      toast.error(errMsg(e, 'امکان حذف وجود ندارد'));
    }
  };

  const handleRestore = async (item: MediaFileItem) => {
    try {
      const r = await mediaApi.restore(item.id);
      toast.success(r?.message || 'بازیابی شد');
      await load(page);
    } catch (e) {
      toast.error(errMsg(e, 'خطا در بازیابی'));
    }
  };

  const handlePermanentDelete = async (item: MediaFileItem) => {
    const ok = await confirm({
      title: 'حذف کامل و بازگشت‌ناپذیر؟',
      description: 'فایل به‌طور کامل از سرور پاک می‌شود و امکان بازیابی وجود ندارد.',
      confirmText: 'حذف کامل',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const r = await mediaApi.permanentDelete(item.id);
      toast.success(r?.message || 'حذف شد');
      await load(page);
    } catch (e) {
      toast.error(errMsg(e, 'امکان حذف کامل وجود ندارد'));
    }
  };

  const handleBulkDelete = async () => {
    if (selected.size === 0) return;
    const ok = await confirm({
      title: `حذف ${selected.size} مورد انتخاب‌شده؟`,
      description: 'مواردی که در جایی از سایت در حال استفاده هستند حذف نخواهند شد.',
      confirmText: 'حذف گروهی',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(true);
    let okCount = 0;
    for (const id of Array.from(selected)) {
      try { await mediaApi.remove(id, false); okCount++; } catch { /* رد شدن موارد در استفاده */ }
    }
    setBusy(false);
    toast.success(`${okCount} مورد حذف شد`);
    await load(page);
  };

  const copyUrl = async (item: MediaFileItem) => {
    try {
      let url = item.publicUrl || item.displayUrl || '';
      if (item.accessLevel === 'Private') {
        const r = await mediaApi.createSignedUrl(item.id, 3600);
        url = `${window.location.origin}${mediaUrl(r.url)}`;
      } else {
        url = `${window.location.origin}${mediaUrl(url)}`;
      }
      await navigator.clipboard.writeText(url);
      toast.success('لینک کپی شد');
    } catch {
      toast.error('کپی نشد');
    }
  };

  const openDeps = async (item: MediaFileItem) => {
    try {
      const d = await mediaApi.dependencies(item.id);
      setDepsItem({ item, usages: (d.usages ?? []) as MediaUsageItem[], canDelete: d.canDelete });
    } catch (e) {
      toast.error(errMsg(e, 'خطا در دریافت وابستگی‌ها'));
    }
  };

  const openDetail = async (item: MediaFileItem) => {
    try {
      const full = await mediaApi.detail(item.id);
      setDetailItem(full);
    } catch (e) {
      toast.error(errMsg(e, 'خطا در دریافت جزئیات'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-teal-50 via-white to-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-md shadow-teal-600/20">
              <Layers className="h-6 w-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard/admin/content/media" className="text-xs font-medium text-teal-600 hover:underline">
                  مدیریت رسانه‌ها
                </Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-lg font-black text-slate-900 sm:text-xl">کتابخانه مرکزی</h1>
              </div>
              <p className="mt-1 text-xs text-slate-500">{total.toLocaleString('fa-IR')} فایل</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm">
              <button
                onClick={() => setView('grid')}
                className={`rounded-lg p-2 transition-colors ${view === 'grid' ? 'bg-teal-50 text-teal-600' : 'text-slate-400 hover:text-slate-600'}`}
                aria-label="نمایش شبکه‌ای"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setView('list')}
                className={`rounded-lg p-2 transition-colors ${view === 'list' ? 'bg-teal-50 text-teal-600' : 'text-slate-400 hover:text-slate-600'}`}
                aria-label="نمایش فهرستی"
              >
                <ListIcon className="h-4 w-4" />
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) runUpload(f); }}
            />
            <Button size="sm" onClick={() => fileInputRef.current?.click()} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              آپلود
            </Button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="جستجو بر اساس نام، عنوان یا هش..."
              className="w-full rounded-xl border border-gray-200 py-2.5 pr-9 pl-3 text-sm outline-none focus:border-teal-500"
            />
          </div>
          <select
            value={filters.categoryId}
            onChange={(e) => setFilters((f) => ({ ...f, categoryId: e.target.value }))}
            className="rounded-xl border border-gray-200 py-2.5 px-3 text-sm outline-none focus:border-teal-500"
          >
            <option value="">همه دسته‌ها</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select
            value={filters.accessLevel}
            onChange={(e) => setFilters((f) => ({ ...f, accessLevel: e.target.value }))}
            className="rounded-xl border border-gray-200 py-2.5 px-3 text-sm outline-none focus:border-teal-500"
          >
            <option value="">همه سطوح</option>
            <option value="Public">عمومی</option>
            <option value="Private">خصوصی</option>
          </select>
          <select
            value={filters.approvalStatus}
            onChange={(e) => setFilters((f) => ({ ...f, approvalStatus: e.target.value }))}
            className="rounded-xl border border-gray-200 py-2.5 px-3 text-sm outline-none focus:border-teal-500"
          >
            <option value="">همه وضعیت‌ها</option>
            <option value="Approved">تأییدشده</option>
            <option value="Pending">در انتظار تأیید</option>
            <option value="Rejected">ردشده</option>
            <option value="Archived">آرشیو</option>
          </select>
          <select
            value={filters.sort}
            onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value }))}
            className="rounded-xl border border-gray-200 py-2.5 px-3 text-sm outline-none focus:border-teal-500"
          >
            <option value="">جدیدترین</option>
            <option value="size_desc">بزرگ‌ترین</option>
            <option value="size_asc">کوچک‌ترین</option>
            <option value="name">نام</option>
            <option value="usage">پرمصرف‌ترین</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={filters.unusedOnly}
              onChange={(e) => setFilters((f) => ({ ...f, unusedOnly: e.target.checked }))} />
            بدون استفاده
          </label>
          <label className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={filters.duplicatesOnly}
              onChange={(e) => setFilters((f) => ({ ...f, duplicatesOnly: e.target.checked }))} />
            فقط تکراری‌ها
          </label>
          <label className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={filters.includeDeleted}
              onChange={(e) => setFilters((f) => ({ ...f, includeDeleted: e.target.checked }))} />
            نمایش حذف‌شده‌ها
          </label>
          {activeFilterCount > 0 && (
            <button
              onClick={() => setFilters({ search: '', categoryId: '', accessLevel: '', approvalStatus: '', sort: '', unusedOnly: false, duplicatesOnly: false, includeDeleted: false })}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200"
            >
              <X className="h-3 w-3" /> پاک‌کردن فیلترها ({activeFilterCount})
            </button>
          )}
        </div>
      </div>

      {/* Bulk bar */}
      {selected.size > 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
          <span>{selected.size} مورد انتخاب شده</span>
          <div className="flex items-center gap-2">
            <button onClick={() => setSelected(new Set())} className="rounded-lg px-3 py-1.5 hover:bg-teal-100">لغو</button>
            <button onClick={handleBulkDelete} disabled={busy}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-white hover:bg-rose-700 disabled:opacity-50">
              <Trash2 className="h-4 w-4" /> حذف گروهی
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-24 text-slate-400">
          <ImageIcon className="mb-2 h-10 w-10" />
          <p className="text-sm">فایلی یافت نشد</p>
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((item) => (
            <div key={item.id}
              className={`group overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-200 ${
                selected.has(item.id)
                  ? 'border-teal-500 ring-2 ring-teal-200'
                  : 'border-slate-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-lg hover:shadow-teal-100/50'
              }`}>
              <div className="relative aspect-square bg-slate-100">
                <button type="button" onClick={() => openDetail(item)} className="block h-full w-full">
                  <MediaThumb id={item.id} src={item.thumbnailUrl || item.displayUrl}
                    accessLevel={item.accessLevel}
                    alt={item.altText || item.title || item.originalFileName} />
                </button>
                <button
                  onClick={() => toggleSelect(item.id)}
                  className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                    selected.has(item.id) ? 'border-teal-500 bg-teal-600 text-white' : 'border-white bg-slate-900/30 text-transparent'
                  }`}
                  aria-label="انتخاب"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <span className={`absolute left-2 top-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white ${
                  item.accessLevel === 'Private' ? 'bg-amber-500' : 'bg-emerald-500'
                }`}>
                  {accessLabels[item.accessLevel] ?? item.accessLevel}
                </span>
                {item.isDeleted && (
                  <span className="absolute inset-x-0 bottom-0 bg-rose-600/85 py-0.5 text-center text-[10px] font-bold text-white">
                    حذف‌شده
                  </span>
                )}
              </div>
              <div className="p-2.5">
                <p className="truncate text-xs font-medium text-slate-700">{item.title || item.originalFileName}</p>
                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                  <span>{item.sizeKb} KB</span>
                  <span>{approvalLabels[item.approvalStatus] ?? item.approvalStatus}</span>
                </div>
                <div className="mt-2 flex items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                  <IconBtn title="ویرایش" onClick={() => setEditItem(item)}><Pencil className="h-3.5 w-3.5" /></IconBtn>
                  <IconBtn title="وابستگی‌ها" onClick={() => openDeps(item)}><Link2 className="h-3.5 w-3.5" /></IconBtn>
                  <IconBtn title="کپی لینک" onClick={() => copyUrl(item)}><Copy className="h-3.5 w-3.5" /></IconBtn>
                  {item.isDeleted ? (
                    <IconBtn title="بازیابی" onClick={() => handleRestore(item)}><RotateCcw className="h-3.5 w-3.5" /></IconBtn>
                  ) : (
                    <IconBtn title="حذف" danger onClick={() => handleDelete(item)}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="table-grid w-full min-w-[720px] text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-3"></th>
                <th className="px-3 py-3">نام</th>
                <th className="px-3 py-3">دسته</th>
                <th className="px-3 py-3">حجم</th>
                <th className="px-3 py-3">سطح</th>
                <th className="px-3 py-3">وضعیت</th>
                <th className="px-3 py-3">استفاده</th>
                <th className="px-3 py-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2">
                    <input type="checkbox" checked={selected.has(item.id)} onChange={() => toggleSelect(item.id)} />
                  </td>
                  <td className="px-3 py-2">
                    <button onClick={() => openDetail(item)} className="flex items-center gap-2 text-right">
                      <span className="h-9 w-9 overflow-hidden rounded-lg bg-slate-100">
                        <MediaThumb id={item.id} src={item.thumbnailUrl || item.displayUrl} accessLevel={item.accessLevel} />
                      </span>
                      <span className="truncate text-slate-700">{item.title || item.originalFileName}</span>
                    </button>
                  </td>
                  <td className="px-3 py-2 text-slate-500">{item.categoryName ?? '—'}</td>
                  <td className="px-3 py-2 text-slate-500">{item.sizeKb} KB</td>
                  <td className="px-3 py-2">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${
                      item.accessLevel === 'Private' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
                    }`}>
                      {item.accessLevel === 'Private' ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                      {accessLabels[item.accessLevel] ?? item.accessLevel}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-slate-500">{approvalLabels[item.approvalStatus] ?? item.approvalStatus}</td>
                  <td className="px-3 py-2 text-slate-500">{item.usageCount}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      <IconBtn title="ویرایش" onClick={() => setEditItem(item)}><Pencil className="h-3.5 w-3.5" /></IconBtn>
                      <IconBtn title="جزئیات" onClick={() => openDetail(item)}><Eye className="h-3.5 w-3.5" /></IconBtn>
                      <IconBtn title="جایگزینی" onClick={() => { setReplacingId(item.id); replaceInputRef.current?.click(); }}><RefreshCw className="h-3.5 w-3.5" /></IconBtn>
                      {item.isDeleted ? (
                        <>
                          <IconBtn title="بازیابی" onClick={() => handleRestore(item)}><RotateCcw className="h-3.5 w-3.5" /></IconBtn>
                          {isSuperAdmin && (
                            <IconBtn title="حذف کامل" danger onClick={() => handlePermanentDelete(item)}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
                          )}
                        </>
                      ) : (
                        <IconBtn title="حذف" danger onClick={() => handleDelete(item)}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => load(page - 1)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-600 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:shadow-none">
            <ChevronRight className="h-4 w-4" /> قبلی
          </button>
          <span className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-600">
            صفحه {page} از {totalPages}
          </span>
          <button disabled={page >= totalPages} onClick={() => load(page + 1)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-600 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:shadow-none">
            بعدی <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}

      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleReplace(f); }}
      />

      {editItem && (
        <EditModal
          item={editItem}
          categories={categories}
          onClose={() => setEditItem(null)}
          onSaved={async () => { setEditItem(null); await load(page); }}
        />
      )}

      {detailItem && <DetailModal item={detailItem} onClose={() => setDetailItem(null)} />}

      {depsItem && (
        <div className="animate-in fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" dir="rtl">
          <div className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-600">
                  <Link2 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-black text-slate-800">محل‌های استفاده</h3>
                  <p className="text-xs text-slate-500">{depsItem.item.title || depsItem.item.originalFileName}</p>
                </div>
              </div>
              <button onClick={() => setDepsItem(null)} className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            {depsItem.usages.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">
                <Check className="h-4 w-4" /> این رسانه در هیچ‌جا استفاده نشده و قابل حذف است.
              </div>
            ) : (
              <>
                <div className="mb-2 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
                  <AlertTriangle className="h-4 w-4" /> {depsItem.usages.length} محل استفاده یافت شد.
                </div>
                <ul className="max-h-64 space-y-1.5 overflow-y-auto">
                  {depsItem.usages.map((u, i) => (
                    <li key={u.id ?? i} className="rounded-lg border border-slate-100 px-3 py-2 text-xs">
                      <div className="font-medium text-slate-700">{u.contextLabel || `${u.entityType} #${u.entityId}`}</div>
                      <div className="text-slate-400">{u.fieldName} · {u.contextRoute || u.contextUrl || '—'}</div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function IconBtn({ children, onClick, title, danger }: { children: React.ReactNode; onClick: () => void; title: string; danger?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`rounded-lg p-1.5 transition-colors ${danger ? 'text-rose-500 hover:bg-rose-50' : 'text-slate-500 hover:bg-slate-100'}`}
    >
      {children}
    </button>
  );
}

function EditModal({ item, categories, onClose, onSaved }: {
  item: MediaFileItem; categories: MediaCategoryItem[]; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({
    title: item.title ?? '', altText: item.altText ?? '',
    categoryId: item.categoryId ?? '', clearCategory: false,
    tagNames: (item.tags ?? []).map((t) => t.name).join(', '),
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await mediaApi.update(item.id, {
        title: form.title, altText: form.altText,
        categoryId: form.categoryId || null, clearCategory: form.clearCategory,
        tagNames: form.tagNames,
      });
      toast.success('ذخیره شد');
      onSaved();
    } catch (e) {
      toast.error(errMsg(e, 'خطا در ذخیره'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-in fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" dir="rtl">
      <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-600">
              <Pencil className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-black text-slate-800">ویرایش متادیتا</h3>
              <p className="max-w-[220px] truncate text-xs text-slate-500">{item.title || item.originalFileName}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-3">
          <Field label="عنوان">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20" />
          </Field>
          <Field label="متن جایگزین (Alt)">
            <input value={form.altText} onChange={(e) => setForm({ ...form, altText: e.target.value })}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20" />
          </Field>
          <Field label="دسته‌بندی">
            <select value={form.clearCategory ? '' : form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value, clearCategory: false })}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20">
              <option value="">بدون دسته</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="برچسب‌ها (با کاما جدا کنید)">
            <input value={form.tagNames} onChange={(e) => setForm({ ...form, tagNames: e.target.value })}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20" />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>انصراف</Button>
          <Button size="sm" onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} ذخیره
          </Button>
        </div>
      </div>
    </div>
  );
}

function DetailModal({ item, onClose }: { item: MediaFileItem; onClose: () => void }) {
  return (
    <div className="animate-in fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" dir="rtl">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-teal-600" />
            <h3 className="font-black text-slate-800">جزئیات رسانه</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        <div className="grid flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <MediaThumb id={item.id} src={item.displayUrl} accessLevel={item.accessLevel}
              variant={null} className="h-auto w-full object-contain" alt={item.altText || item.originalFileName} />
          </div>
          <div className="space-y-2 text-sm">
            <Row label="نام فایل" value={item.originalFileName} />
            <Row label="نوع" value={item.mimeType} />
            <Row label="حجم" value={`${item.sizeKb} KB`} />
            <Row label="ابعاد" value={item.width && item.height ? `${item.width}×${item.height}` : '—'} />
            <Row label="سطح دسترسی" value={accessLabels[item.accessLevel] ?? item.accessLevel} />
            <Row label="وضعیت تأیید" value={approvalLabels[item.approvalStatus] ?? item.approvalStatus} />
            <Row label="منبع" value={sourceLabels[item.source] ?? item.source} />
            <Row label="دسته" value={item.categoryName ?? '—'} />
            <Row label="آپلودکننده" value={item.uploadedByName ?? '—'} />
            <Row label="تعداد استفاده" value={String(item.usageCount)} />
            <Row label="نسخه" value={String(item.version ?? 1)} />
            {item.sha256Hash && <Row label="هش SHA-256" value={item.sha256Hash.slice(0, 16) + '…'} />}
            {item.isClinicalSensitive && (
              <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">اطلاعات حساس بالینی</div>
            )}
          </div>

          {(item.tags?.length ?? 0) > 0 && (
            <div className="md:col-span-2">
              <h4 className="mb-2 text-sm font-bold text-slate-700">برچسب‌ها</h4>
              <div className="flex flex-wrap gap-1.5">
                {item.tags.map((t) => (
                  <span key={t.id} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{t.name}</span>
                ))}
              </div>
            </div>
          )}

          {(item.variants?.length ?? 0) > 0 && (
            <div className="md:col-span-2">
              <h4 className="mb-2 text-sm font-bold text-slate-700">نسخه‌های مشتق</h4>
              <div className="space-y-1 text-xs text-slate-500">
                {item.variants!.map((v, i) => (
                  <div key={i} className="flex justify-between rounded-lg border border-slate-100 px-3 py-1.5">
                    <span>{v.type}</span>
                    <span>{v.width}×{v.height} · {(v.sizeBytes / 1024).toFixed(0)} KB</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(item.usages?.length ?? 0) > 0 && (
            <div className="md:col-span-2">
              <h4 className="mb-2 text-sm font-bold text-slate-700">محل‌های استفاده</h4>
              <ul className="space-y-1 text-xs text-slate-500">
                {item.usages!.map((u, i) => (
                  <li key={u.id ?? i} className="rounded-lg border border-slate-100 px-3 py-1.5">
                    {u.contextLabel || `${u.entityType} #${u.entityId}`} — {u.fieldName}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-50 pb-1.5">
      <span className="text-slate-400">{label}</span>
      <span className="truncate font-medium text-slate-700" dir="ltr">{value}</span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      {children}
    </div>
  );
}
