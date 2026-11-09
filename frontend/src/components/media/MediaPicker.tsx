'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Image as ImageIcon, Search, Upload, X, Loader2, Check, Link2 } from 'lucide-react';
import mediaApi, { mediaUrl, type MediaFileItem } from '@/lib/media-api';
import { Button } from '@/components/ui/Button';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

interface MediaPickerProps {
  open: boolean;
  onClose: () => void;
  onSelect: (items: MediaFileItem[]) => void;
  multiple?: boolean;
  policyCode?: string;
  categoryId?: string;
  imagesOnly?: boolean;
  allowPrivate?: boolean;
  title?: string;
}

/**
 * انتخابگر رسانه (MediaPicker): جستجو و انتخاب از کتابخانه موجود بدون آپلود دوباره،
 * به‌همراه امکان آپلود سریع در همان جریان.
 */
export default function MediaPicker({
  open,
  onClose,
  onSelect,
  multiple = false,
  policyCode,
  categoryId,
  imagesOnly = true,
  allowPrivate = false,
  title = 'انتخاب از کتابخانه رسانه',
}: MediaPickerProps) {
  const [items, setItems] = useState<MediaFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [accessLevel, setAccessLevel] = useState(allowPrivate ? '' : 'Public');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selected, setSelected] = useState<MediaFileItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const res = await mediaApi.picker({
        search: search || undefined,
        accessLevel: accessLevel || undefined,
        imagesOnly,
        page: p,
        pageSize: 24,
      });
      setItems(res.items ?? []);
      setPage(res.page);
      setTotalPages(res.totalPages || 1);
    } catch {
      toast.error('خطا در دریافت کتابخانه رسانه');
    } finally {
      setLoading(false);
    }
  }, [search, accessLevel, imagesOnly]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setSelected([]), 0);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => load(1), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, search, accessLevel]);

  const toggle = (item: MediaFileItem) => {
    if (!multiple) {
      onSelect([item]);
      onClose();
      return;
    }
    setSelected((prev) =>
      prev.some((s) => s.id === item.id) ? prev.filter((s) => s.id !== item.id) : [...prev, item]
    );
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const res = await mediaApi.pickerUpload({ file, policyCode, categoryId, title: file.name });
      toast.success(res.message || 'آپلود شد');
      await load(1);
    } catch (err) {
      toast.error(errMsg(err, 'خطا در آپلود فایل'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" dir="rtl">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-gradient-to-l from-teal-50/60 to-slate-50">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-200/70">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 p-4 border-b border-slate-100 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس نام یا عنوان..."
              className="w-full rounded-xl border border-gray-200 py-2.5 pr-9 pl-3 text-sm outline-none focus:border-teal-500"
            />
          </div>
          <select
            value={accessLevel}
            onChange={(e) => setAccessLevel(e.target.value)}
            className="rounded-xl border border-gray-200 py-2.5 px-3 text-sm outline-none focus:border-teal-500"
          >
            {allowPrivate && <option value="">همه سطوح</option>}
            <option value="Public">عمومی</option>
            {allowPrivate && <option value="Private">خصوصی</option>}
          </select>
          <input
            ref={fileInputRef}
            type="file"
            accept={imagesOnly ? 'image/*' : 'image/*,.pdf'}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
            }}
          />
          <Button size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            آپلود جدید
          </Button>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <ImageIcon className="h-10 w-10 mb-2" />
              <p className="text-sm">موردی یافت نشد</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {items.map((item) => {
                const isSelected = selected.some((s) => s.id === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggle(item)}
                    className={`group relative overflow-hidden rounded-xl border-2 text-right transition-all ${
                      isSelected ? 'border-teal-500 ring-2 ring-teal-200' : 'border-slate-200 hover:border-teal-300'
                    }`}
                  >
                    <div className="aspect-square w-full bg-slate-100">
                      {item.mimeType?.startsWith('image/') ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={mediaUrl(item.thumbnailUrl || item.displayUrl)}
                          alt={item.altText || item.title || item.originalFileName}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <Link2 className="h-8 w-8" />
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <span className="absolute right-1.5 top-1.5 rounded-full bg-teal-600 p-1 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                    {item.accessLevel === 'Private' && (
                      <span className="absolute left-1.5 top-1.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        خصوصی
                      </span>
                    )}
                    <div className="p-2">
                      <p className="truncate text-xs font-medium text-slate-700">
                        {item.title || item.originalFileName}
                      </p>
                      <p className="text-[10px] text-slate-400">{item.sizeKb} KB</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <button
              disabled={page <= 1}
              onClick={() => load(page - 1)}
              className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
            >
              قبلی
            </button>
            <span>
              صفحه {page} از {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => load(page + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
            >
              بعدی
            </button>
          </div>
          {multiple && (
            <Button
              size="sm"
              disabled={selected.length === 0}
              onClick={() => {
                onSelect(selected);
                onClose();
              }}
            >
              افزودن {selected.length > 0 ? `(${selected.length})` : ''}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================ Field wrapper ============================ */

interface MediaFieldProps {
  value?: string | null;
  mediaId?: string | null;
  onChange: (url: string | null, mediaId: string | null) => void;
  policyCode?: string;
  imagesOnly?: boolean;
  allowPrivate?: boolean;
  label?: string;
  hint?: string;
}

/** فیلد انتخاب تصویر/فایل با پیش‌نمایش و دکمه انتخاب از کتابخانه. */
export function MediaField({
  value,
  onChange,
  policyCode,
  imagesOnly = true,
  allowPrivate = false,
  label = 'تصویر',
  hint,
}: MediaFieldProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSelect = (items: MediaFileItem[]) => {
    const item = items[0];
    if (!item) return;
    onChange(item.displayUrl ?? item.publicUrl ?? null, item.id);
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const res = await mediaApi.upload({ file, policyCode, source: 'AdminUpload' });
      toast.success(res.message || 'آپلود شد');
      onChange(res.displayUrl, res.id);
    } catch (err) {
      toast.error(errMsg(err, 'خطا در آپلود فایل'));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      {label && <label className="block text-sm font-medium text-slate-700">{label}</label>}
      <div className="flex items-start gap-3">
        <div className="h-24 w-24 flex-shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(value)} alt="پیش‌نمایش" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-300">
              <ImageIcon className="h-8 w-8" />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setPickerOpen(true)}>
            انتخاب از کتابخانه
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept={imagesOnly ? 'image/*' : 'image/*,.pdf'}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
            }}
          />
          <Button type="button" size="sm" variant="ghost" onClick={() => inputRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            آپلود جدید
          </Button>
          {value && (
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null, null)}>
              <X className="h-4 w-4" />
              حذف
            </Button>
          )}
        </div>
      </div>
      {hint && <p className="text-xs text-slate-400">{hint}</p>}

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleSelect}
        policyCode={policyCode}
        imagesOnly={imagesOnly}
        allowPrivate={allowPrivate}
      />
    </div>
  );
}

export { MediaPicker };
