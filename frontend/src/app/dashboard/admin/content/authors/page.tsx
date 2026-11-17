'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  UserPen,
  GraduationCap,
  Users,
  ShieldCheck,
  Eye,
  Plus,
  Search,
  Filter,
  Pencil,
  Trash2,
  Award,
  FileText,
  Stethoscope,
  UserCheck,
  X,
  Loader2,
  CheckCircle2,
  Upload,
  RefreshCw,
  FolderOpen
} from 'lucide-react';
import adminContentApi, {
  type AuthorAdminItem,
  type CreateAuthorPayload,
} from '@/lib/content-admin-api';
import { ConfirmDialog, type ConfirmDialogState } from '@/components/admin/content/ConfirmDialog';
import { getApiOrigin } from '@/lib/network';
import MediaPicker from '@/components/media/MediaPicker';
import type { MediaFileItem } from '@/lib/media-api';

type ApiErrorShape = { response?: { data?: { message?: string } }; message?: string };

type AuthorFormState = {
  firstName: string;
  lastName: string;
  title: string;
  specialization: string;
  biography: string;
  experienceSummary: string;
  yearsOfExperience: string;
  profileImageUrl: string;
  medicalLicenseNumber: string;
  email: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  isMedicalReviewer: boolean;
  isActive: boolean;
};

const emptyForm: AuthorFormState = {
  firstName: '',
  lastName: '',
  title: '',
  specialization: '',
  biography: '',
  experienceSummary: '',
  yearsOfExperience: '',
  profileImageUrl: '',
  medicalLicenseNumber: '',
  email: '',
  slug: '',
  metaTitle: '',
  metaDescription: '',
  isMedicalReviewer: false,
  isActive: true,
};

function resolveImageSrc(url: string | null | undefined): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  const trimmed = url.startsWith('/') ? url : `/${url}`;
  const base = getApiOrigin() || '';
  if (!base) return trimmed;
  try {
    return new URL(trimmed, base).toString();
  } catch {
    return trimmed;
  }
}

const autoSlug = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[\s\u200c]+/g, '-')
    .replace(/[^a-z0-9\-آ-ی]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

export default function AuthorsAdminPage() {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [specFilter, setSpecFilter] = useState('');

  const [authors, setAuthors] = useState<AuthorAdminItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<AuthorFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: number; name: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const loadAuthors = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminContentApi.listContentAuthors();
      setAuthors(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      const e = err as ApiErrorShape;
      setAuthors([]);
      toast.error(e?.response?.data?.message ?? e?.message ?? 'خطا در دریافت اعضای تیم');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAuthors();
  }, [loadAuthors]);

  const specOptions = useMemo(() => {
    const set = new Set<string>();
    authors.forEach((a) => {
      if (a.specialization) set.add(a.specialization);
    });
    return Array.from(set);
  }, [authors]);

  const metrics = useMemo(() => {
    const total = authors.length;
    const reviewers = authors.filter((a) => a.isMedicalReviewer).length;
    const writers = authors.filter((a) => (a.articleCount ?? 0) > 0).length;
    const totalArticles = authors.reduce((s, a) => s + (a.articleCount ?? 0), 0);
    return { total, reviewers, writers, totalArticles };
  }, [authors]);

  const getRoleBadge = (author: AuthorAdminItem) => {
    const isWriter = (author.articleCount ?? 0) > 0;
    const isReviewer = author.isMedicalReviewer;
    if (isWriter && isReviewer) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-violet-100 to-blue-100 px-2.5 py-1 text-xs font-bold text-violet-700">
          <ShieldCheck className="h-3 w-3" />
          هردو
        </span>
      );
    }
    if (isReviewer) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-700">
          <Stethoscope className="h-3 w-3" />
          بررسی‌کننده پزشکی
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
        <UserPen className="h-3 w-3" />
        نویسنده
      </span>
    );
  };

  const filteredAuthors = useMemo(() => {
    return authors.filter((author) => {
      if (search) {
        const s = search.toLowerCase();
        const full = `${author.firstName} ${author.lastName} ${author.fullName ?? ''} ${author.specialization ?? ''} ${author.medicalLicenseNumber ?? ''}`.toLowerCase();
        if (!full.includes(s)) return false;
      }
      if (roleFilter) {
        const isWriter = (author.articleCount ?? 0) > 0;
        const isReviewer = author.isMedicalReviewer;
        if (roleFilter === 'writer' && !isWriter) return false;
        if (roleFilter === 'reviewer' && !isReviewer) return false;
        if (roleFilter === 'both' && !(isWriter && isReviewer)) return false;
      }
      if (specFilter && author.specialization !== specFilter) return false;
      return true;
    });
  }, [authors, search, roleFilter, specFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (author: AuthorAdminItem) => {
    setEditingId(author.id);
    setForm({
      firstName: author.firstName ?? '',
      lastName: author.lastName ?? '',
      title: author.title ?? '',
      specialization: author.specialization ?? '',
      biography: author.biography ?? '',
      experienceSummary: author.experienceSummary ?? '',
      yearsOfExperience: author.yearsOfExperience != null ? String(author.yearsOfExperience) : '',
      profileImageUrl: author.profileImageUrl ?? '',
      medicalLicenseNumber: author.medicalLicenseNumber ?? '',
      email: author.email ?? '',
      slug: author.slug ?? '',
      metaTitle: author.metaTitle ?? '',
      metaDescription: author.metaDescription ?? '',
      isMedicalReviewer: author.isMedicalReviewer,
      isActive: author.isActive,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalOpen(false);
    setEditingId(null);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      toast.error('فایل انتخاب شده تصویر نیست');
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      toast.error('حجم تصویر نباید بیشتر از ۸ مگابایت باشد');
      return;
    }
    setUploading(true);
    const toastId = toast.loading('در حال آپلود تصویر...');
    try {
      const result = await adminContentApi.uploadImage(f, 'featured');
      setForm((p) => ({ ...p, profileImageUrl: result.url }));
      toast.success('تصویر با موفقیت آپلود شد', { id: toastId });
    } catch (err: unknown) {
      const e2 = err as ApiErrorShape;
      toast.error(e2?.response?.data?.message ?? e2?.message ?? 'خطا در آپلود تصویر', { id: toastId });
    } finally {
      setUploading(false);
    }
  };

  const handleLibrarySelect = (items: MediaFileItem[]) => {
    const item = items[0];
    const url = item?.displayUrl ?? item?.publicUrl ?? null;
    if (!item || !url) {
      toast.error('آدرس تصویر یافت نشد');
      return;
    }
    setForm((p) => ({ ...p, profileImageUrl: url }));
    toast.success('تصویر از کتابخانه انتخاب شد');
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast.error('نام و نام خانوادگی الزامی است');
      return;
    }
    const payload: CreateAuthorPayload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      title: form.title.trim() || null,
      specialization: form.specialization.trim() || null,
      biography: form.biography.trim() || null,
      experienceSummary: form.experienceSummary.trim() || null,
      yearsOfExperience: form.yearsOfExperience.trim() ? Number(form.yearsOfExperience) : null,
      profileImageUrl: form.profileImageUrl.trim() || null,
      medicalLicenseNumber: form.medicalLicenseNumber.trim() || null,
      email: form.email.trim() || null,
      slug: form.slug.trim() || null,
      metaTitle: form.metaTitle.trim() || null,
      metaDescription: form.metaDescription.trim() || null,
      isMedicalReviewer: form.isMedicalReviewer,
      isActive: form.isActive,
    };
    setSubmitting(true);
    try {
      const res = await (editingId
        ? adminContentApi.updateAuthor(editingId, payload)
        : adminContentApi.createAuthor(payload)) as { message?: string } | undefined;
      toast.success(res?.message || (editingId ? 'عضو تیم با موفقیت به‌روزرسانی شد' : 'عضو تیم با موفقیت ایجاد شد'));
      setModalOpen(false);
      setEditingId(null);
      await loadAuthors();
    } catch (err: unknown) {
      const e2 = err as ApiErrorShape;
      toast.error(e2?.response?.data?.message ?? e2?.message ?? 'خطا در ذخیره عضو تیم');
    } finally {
      setSubmitting(false);
    }
  };

  const requestDelete = (author: AuthorAdminItem) => {
    setConfirmState({
      title: 'حذف عضو تیم',
      message: `آیا از حذف «${author.fullName || `${author.firstName} ${author.lastName}`}» اطمینان دارید؟ این عملیات قابل بازگشت نیست.`,
      confirmLabel: 'حذف کن',
      danger: true,
    });
    setPendingDelete({ id: author.id, name: author.fullName });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeletingId(pendingDelete.id);
    try {
      const res = await adminContentApi.deleteAuthor(pendingDelete.id) as { message?: string } | undefined;
      toast.success(res?.message || 'عضو تیم با موفقیت حذف شد');
      setConfirmState(null);
      setPendingDelete(null);
      await loadAuthors();
    } catch (err: unknown) {
      const e2 = err as ApiErrorShape;
      toast.error(e2?.response?.data?.message ?? e2?.message ?? 'خطا در حذف عضو تیم');
      setConfirmState(null);
      setPendingDelete(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8" dir="rtl">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-7 w-7 text-teal-600" />
            تیم محتوا و پزشکی
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            نویسندگان، پرستاران متخصص و بررسی‌کنندگان پزشکی (E-E-A-T)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadAuthors}
            disabled={loading}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 inline-flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            بازخوانی
          </button>
          <Link
            href="/authors"
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 inline-flex items-center gap-2"
          >
            <Eye className="h-4 w-4" />
            پیش‌نمایش /authors
          </Link>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-xl bg-gradient-to-l from-teal-600 to-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-teal-600/20 transition hover:from-teal-700 hover:to-emerald-700 inline-flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            افزودن عضو تیم
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">کل اعضای تیم</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{metrics.total.toLocaleString('fa-IR')}</div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">بررسی‌کنندگان پزشکی</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{metrics.reviewers.toLocaleString('fa-IR')}</div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <UserPen className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">نویسندگان محتوا</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{metrics.writers.toLocaleString('fa-IR')}</div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">کل مقالات منتشرشده</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{metrics.totalArticles.toLocaleString('fa-IR')}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">جستجو در تیم</label>
            <div className="relative">
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="نام، تخصص یا شماره نظام پزشکی..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-4 pr-10 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" />
              نقش
            </label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            >
              <option value="">همه</option>
              <option value="writer">فقط نویسنده</option>
              <option value="reviewer">فقط بررسی‌کننده پزشکی</option>
              <option value="both">نویسنده + بررسی‌کننده</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">تخصص</label>
            <select
              value={specFilter}
              onChange={(e) => setSpecFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            >
              <option value="">همه تخصص‌ها</option>
              {specOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 p-16 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
            <span className="text-sm">در حال بارگذاری اعضای تیم...</span>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="table-grid w-full text-right text-sm">
                <thead className="border-b border-slate-200 bg-gradient-to-l from-slate-50 to-teal-50/40 text-slate-600">
                  <tr>
                    <th className="px-5 py-4 font-semibold">ردیف</th>
                    <th className="px-5 py-4 font-semibold">عضو تیم</th>
                    <th className="px-5 py-4 font-semibold">تخصص</th>
                    <th className="px-5 py-4 font-semibold">شماره نظام پزشکی</th>
                    <th className="px-5 py-4 font-semibold">نقش</th>
                    <th className="px-5 py-4 font-semibold">مقالات منتشرشده</th>
                    <th className="px-5 py-4 font-semibold">مقالات بررسی‌شده</th>
                    <th className="px-5 py-4 font-semibold">وضعیت</th>
                    <th className="px-5 py-4 font-semibold">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAuthors.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-5 py-16 text-center">
                        <div className="flex flex-col items-center gap-3 text-slate-500">
                          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
                            <Users className="h-7 w-7 text-slate-400" />
                          </div>
                          <div className="font-medium">عضوی در تیم یافت نشد</div>
                          <div className="text-xs">عبارت دیگری را جستجو کنید یا فیلترها را تغییر دهید.</div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredAuthors.map((author, idx) => (
                      <tr key={author.id} className="transition hover:bg-slate-50/80">
                        <td className="px-5 py-4 text-slate-500">{(idx + 1).toLocaleString('fa-IR')}</td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {author.profileImageUrl ? (
                              <img
                                src={resolveImageSrc(author.profileImageUrl)}
                                alt={author.fullName}
                                className="h-9 w-9 rounded-full object-cover ring-2 ring-slate-100"
                              />
                            ) : (
                              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 text-sm font-bold text-white ring-2 ring-slate-100">
                                {author.firstName?.[0]}
                              </div>
                            )}
                            <div>
                              <div className="font-semibold text-slate-900">
                                {author.firstName} {author.lastName}
                              </div>
                              <div className="text-xs text-slate-500">{author.title ?? 'کارشناس سلامت'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-start gap-1.5">
                            <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                            <span className="text-xs leading-relaxed text-slate-700">
                              {author.specialization ?? '—'}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          {author.medicalLicenseNumber ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-700" dir="ltr">
                              <Award className="h-3 w-3 text-teal-600" />
                              {author.medicalLicenseNumber}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4">{getRoleBadge(author)}</td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                              <FileText className="h-4 w-4" />
                            </div>
                            <span className="text-sm font-bold text-slate-800">
                              {(author.articleCount ?? 0).toLocaleString('fa-IR')}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                              <ShieldCheck className="h-4 w-4" />
                            </div>
                            <span className="text-sm font-bold text-slate-800">
                              {(author.reviewedCount ?? 0).toLocaleString('fa-IR')}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          {author.isActive ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                              <UserCheck className="h-3 w-3" />
                              فعال
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700">
                              غیرفعال
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {author.slug && (
                              <Link
                                href={`/authors/${author.slug}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                پیش‌نمایش
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => openEdit(author)}
                              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-medium text-teal-700 transition hover:bg-teal-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              ویرایش
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDelete(author)}
                              disabled={deletingId === author.id}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                            >
                              {deletingId === author.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                              حذف
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-200 lg:hidden">
              {filteredAuthors.length === 0 ? (
                <div className="px-4 py-16 text-center text-slate-500">عضوی یافت نشد.</div>
              ) : (
                filteredAuthors.map((author) => (
                  <div key={author.id} className="space-y-4 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {author.profileImageUrl ? (
                          <img
                            src={resolveImageSrc(author.profileImageUrl)}
                            alt={author.fullName}
                            className="h-9 w-9 rounded-full object-cover ring-2 ring-slate-100"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 text-sm font-bold text-white ring-2 ring-slate-100">
                            {author.firstName?.[0]}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-slate-900">
                            {author.firstName} {author.lastName}
                          </div>
                          <div className="text-xs text-slate-500">{author.title ?? 'کارشناس سلامت'}</div>
                        </div>
                      </div>
                      {author.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-700">
                          <UserCheck className="h-3 w-3" />
                          فعال
                        </span>
                      ) : (
                        <span className="rounded-full bg-rose-100 px-2 py-1 text-xs font-bold text-rose-700">غیرفعال</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">{getRoleBadge(author)}</div>
                    <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                      <span className="text-slate-500">تخصص: </span>
                      {author.specialization ?? '—'}
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-xl bg-emerald-50 p-3">
                        <div className="text-xs text-emerald-700">مقالات منتشرشده</div>
                        <div className="mt-1 text-lg font-bold text-emerald-800">
                          {(author.articleCount ?? 0).toLocaleString('fa-IR')}
                        </div>
                      </div>
                      <div className="rounded-xl bg-blue-50 p-3">
                        <div className="text-xs text-blue-700">مقالات بررسی‌شده</div>
                        <div className="mt-1 text-lg font-bold text-blue-800">
                          {(author.reviewedCount ?? 0).toLocaleString('fa-IR')}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {author.slug && (
                        <Link
                          href={`/authors/${author.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          پیش‌نمایش
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(author)}
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        ویرایش
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(author)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        حذف
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
              <span>نمایش {filteredAuthors.length} نفر از {authors.length}</span>
              <div className="inline-flex items-center gap-1 text-slate-500">
                <Award className="h-3.5 w-3.5 text-teal-600" />
                اعتبار E-E-A-T: تایید شده
              </div>
            </div>
          </>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" dir="rtl">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-l from-teal-50/60 to-slate-50 p-5">
              <h3 className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
                {editingId ? <Pencil className="h-5 w-5 text-teal-600" /> : <Plus className="h-5 w-5 text-teal-600" />}
                {editingId ? 'ویرایش عضو تیم' : 'افزودن عضو تیم'}
              </h3>
              <button type="button" onClick={closeModal} disabled={submitting} className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-50">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={submitForm} className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center">
                {form.profileImageUrl ? (
                  <img
                    src={resolveImageSrc(form.profileImageUrl)}
                    alt="پیش‌نمایش"
                    className="h-20 w-20 rounded-2xl object-cover ring-2 ring-white"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-2xl font-bold text-white">
                    {form.firstName?.[0] ?? '؟'}
                  </div>
                )}
                <div className="flex-1">
                  <div className="text-xs font-semibold text-slate-600">تصویر پروفایل</div>
                  <div className="mt-1 text-[11px] text-slate-500">JPG/PNG، حداکثر ۸ مگابایت</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700 transition hover:bg-teal-100 disabled:opacity-50"
                    >
                      {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      {uploading ? 'در حال آپلود...' : 'آپلود تصویر'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickerOpen(true)}
                      disabled={uploading}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700 transition hover:bg-teal-100 disabled:opacity-50"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      انتخاب از کتابخانه
                    </button>
                    {form.profileImageUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, profileImageUrl: '' }))}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        حذف تصویر
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">نام *</label>
                  <input
                    type="text"
                    required
                    value={form.firstName}
                    onChange={(e) => setForm((p) => ({ ...p, firstName: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">نام خانوادگی *</label>
                  <input
                    type="text"
                    required
                    value={form.lastName}
                    onChange={(e) => setForm((p) => ({ ...p, lastName: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">سمت</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="مثلاً کارشناس تغذیه"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">تخصص</label>
                  <input
                    type="text"
                    value={form.specialization}
                    onChange={(e) => setForm((p) => ({ ...p, specialization: e.target.value }))}
                    placeholder="مثلاً پزشکی داخلی"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">شماره نظام پزشکی</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.medicalLicenseNumber}
                    onChange={(e) => setForm((p) => ({ ...p, medicalLicenseNumber: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">سابقه (سال)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.yearsOfExperience}
                    onChange={(e) => setForm((p) => ({ ...p, yearsOfExperience: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">ایمیل</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">خلاصه سابقه</label>
                <input
                  type="text"
                  value={form.experienceSummary}
                  onChange={(e) => setForm((p) => ({ ...p, experienceSummary: e.target.value }))}
                  placeholder="یک جمله کوتاه درباره سابقه"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">بیوگرافی</label>
                <textarea
                  rows={3}
                  value={form.biography}
                  onChange={(e) => setForm((p) => ({ ...p, biography: e.target.value }))}
                  placeholder="بیوگرافی کامل عضو تیم..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">نامک (Slug)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={form.slug}
                  onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                  onFocus={() => {
                    if (!form.slug && (form.firstName || form.lastName)) {
                      setForm((p) => ({ ...p, slug: autoSlug(`${p.firstName} ${p.lastName}`) }));
                    }
                  }}
                  placeholder="به صورت خودکار از نام ساخته می‌شود"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                />
                <p className="mt-1 text-[11px] text-slate-400">در صورت خالی بودن، نامک یکتا از نام و نام خانوادگی ساخته می‌شود.</p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Meta Title</label>
                  <input
                    type="text"
                    value={form.metaTitle}
                    onChange={(e) => setForm((p) => ({ ...p, metaTitle: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Meta Description</label>
                  <input
                    type="text"
                    value={form.metaDescription}
                    onChange={(e) => setForm((p) => ({ ...p, metaDescription: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isMedicalReviewer}
                    onChange={(e) => setForm((p) => ({ ...p, isMedicalReviewer: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  بررسی‌کننده پزشکی (E-E-A-T)
                </label>
                <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  فعال است
                </label>
              </div>

              <div className="-mx-5 -mb-5 flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-teal-600 to-emerald-600 px-5 py-2 text-sm font-bold text-white shadow-md shadow-teal-600/20 transition hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {editingId ? 'به‌روزرسانی عضو تیم' : 'ذخیره عضو تیم'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        state={confirmState}
        busy={deletingId != null}
        onCancel={() => {
          if (deletingId != null) return;
          setConfirmState(null);
          setPendingDelete(null);
        }}
        onConfirm={confirmDelete}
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
