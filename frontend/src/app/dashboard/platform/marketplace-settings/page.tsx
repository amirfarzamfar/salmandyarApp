'use client';

import { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { Eye, EyeOff, Loader2, Store, ShieldCheck } from 'lucide-react';
import {
  marketplaceSettingsService,
  MarketplaceSettings,
} from '@/services/marketplace-settings.service';

/**
 * پنل پلتفرم سوپرادمین — کنترل نمایش بخش «یار بازار».
 *
 * تا پیش از تکمیل این بخش، سوپرادمین می‌تواند کل آن را از پنل پرسنل (پرستار)
 * و بیماران مخفی کند. با دکمهٔ «نمایش دادن» ورودی‌های این بخش برای آن دو پنل
 * دوباره ظاهر می‌شوند.
 */
export default function MarketplaceSettingsPage() {
  const [settings, setSettings] = useState<MarketplaceSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await marketplaceSettingsService.get();
        setSettings(data);
      } catch (error) {
        console.error(error);
        await Swal.fire('خطا', 'دریافت تنظیمات یار بازار با مشکل مواجه شد.', 'error');
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, []);

  const applyVisibility = async (isHidden: boolean) => {
    setIsSaving(true);
    try {
      const updated = await marketplaceSettingsService.update({
        isHiddenInNurseAndPatientPanels: isHidden,
      });
      setSettings(updated);
      await Swal.fire({
        title: isHidden ? 'مخفی شد' : 'نمایش داده می‌شود',
        text: isHidden
          ? 'بخش «یار بازار» از پنل پرسنل و بیماران مخفی شد.'
          : 'بخش «یار بازار» برای پنل پرسنل و بیماران نمایش داده می‌شود.',
        icon: 'success',
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error(error);
      await Swal.fire('خطا', 'ذخیره تنظیمات انجام نشد.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  const isHidden = settings?.isHiddenInNurseAndPatientPanels ?? true;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-lg shadow-teal-200">
          <Store className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-800">یار بازار</h1>
          <p className="mt-1 text-sm text-gray-500">
            نمایش یا مخفی‌سازی بخش «یار بازار» در پنل پرسنل و بیماران.
          </p>
        </div>
      </div>

      {/* Status */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 ${
          isHidden
            ? 'border-rose-100 bg-rose-50/70'
            : 'border-emerald-100 bg-emerald-50/70'
        }`}
      >
        <div className="inline-flex items-center gap-2 text-sm">
          <ShieldCheck
            className={`h-4 w-4 ${isHidden ? 'text-rose-500' : 'text-emerald-600'}`}
          />
          <span className={isHidden ? 'text-rose-700' : 'text-emerald-700'}>
            وضعیت فعلی:{' '}
            <span className="font-bold">
              {isHidden
                ? 'مخفی در پنل پرسنل و بیماران'
                : 'نمایش داده می‌شود در پنل پرسنل و بیماران'}
            </span>
          </span>
        </div>
        {settings?.updatedAt && (
          <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-gray-500 shadow-sm">
            آخرین تغییر: {new Date(settings.updatedAt).toLocaleString('fa-IR')}
          </span>
        )}
      </div>

      <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm leading-7 text-gray-600">
          با انتخاب «مخفی کردن»، تمام ورودی‌های بخش «یار بازار» (منوها و مسیرها) از پنل پرسنل
          و بیماران پنهان می‌شود و دسترسی مستقیم به صفحات آن‌ها مسدود می‌گردد. این گزینه بر
          پنل ادمین و سازمان اثری ندارد.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => applyVisibility(true)}
            disabled={isSaving || isHidden}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-6 py-3 font-bold text-white shadow-lg shadow-rose-200 transition hover:bg-rose-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <EyeOff className="h-5 w-5" />
            مخفی کردن
          </button>
          <button
            type="button"
            onClick={() => applyVisibility(false)}
            disabled={isSaving || !isHidden}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 font-bold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Eye className="h-5 w-5" />
            نمایش دادن
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        این بخش هنوز در حال تکمیل است و به‌صورت پیش‌فرض برای پرسنل و بیماران مخفی است. پس از
        تکمیل توسعه، با دکمهٔ «نمایش دادن» می‌توانید آن را برای آنان فعال کنید.
      </div>
    </div>
  );
}
