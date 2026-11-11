'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Tag, Trash2, Loader2, Search } from 'lucide-react';
import mediaApi from '@/lib/media-api';
import { useMediaConfirm } from '@/components/media/MediaConfirm';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

interface TagRow { id: string; name: string; slug: string; color: string | null; usageCount: number }

export default function MediaTagsPage() {
  const confirm = useMediaConfirm();
  const [tags, setTags] = useState<TagRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(() => {
    return Promise.resolve()
      .then(() => { setLoading(true); return mediaApi.tags(); })
      .then((data) => { setTags(Array.isArray(data) ? data : []); })
      .catch((e) => { toast.error(errMsg(e, 'خطا در دریافت برچسب‌ها')); setTags([]); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    if (!search) return tags;
    const q = search.toLowerCase();
    return tags.filter((t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q));
  }, [tags, search]);

  const remove = async (t: TagRow) => {
    const ok = await confirm({
      title: 'حذف برچسب؟',
      description: `برچسب «${t.name}» حذف می‌شود.`,
      confirmText: 'حذف',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await mediaApi.deleteTag(t.id);
      toast.success('حذف شد');
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'خطا در حذف'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-teal-50 via-white to-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-md shadow-teal-600/20">
              <Tag className="h-6 w-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard/admin/content/media" className="text-xs font-medium text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-lg font-black text-slate-900 sm:text-xl">برچسب‌ها</h1>
              </div>
              <p className="mt-1 text-xs text-slate-500">{tags.length.toLocaleString('fa-IR')} برچسب</p>
            </div>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی برچسب..."
              className="w-full rounded-xl border border-gray-200 py-2.5 pr-9 pl-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 sm:w-64" />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-24 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 py-24 text-slate-400">
          <Tag className="mb-2 h-10 w-10" /><p className="text-sm">برچسبی یافت نشد</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
              <div className="flex items-center gap-2 overflow-hidden">
                <span className="h-3 w-3 flex-shrink-0 rounded-full" style={{ background: t.color || '#14b8a6' }} />
                <span className="truncate text-sm font-medium text-slate-700">{t.name}</span>
                <span className="flex-shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">{t.usageCount}</span>
              </div>
              <button title="حذف" onClick={() => remove(t)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
