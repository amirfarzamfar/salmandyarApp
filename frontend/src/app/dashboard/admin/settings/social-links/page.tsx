'use client';

import type { AxiosError } from 'axios';
import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { ExternalLink, Link2, Save, ShieldCheck, Share2 } from 'lucide-react';
import {
  socialLinksSettingsService,
  SocialLinksSettings,
} from '@/services/social-links-settings.service';
import {
  InstagramIcon,
  YoutubeIcon,
  BaleIcon,
  TelegramIcon,
  WhatsappIcon,
  AparatIcon,
} from '@/components/icons/SocialBrandIcons';

type FieldKey = keyof SocialLinksSettings;

interface SocialField {
  key: FieldKey;
  label: string;
  hint: string;
  placeholder: string;
  Icon: (props: { className?: string }) => React.ReactElement;
  iconClass: string;
}

const FIELDS: SocialField[] = [
  {
    key: 'instagramUrl',
    label: 'اینستاگرام',
    hint: 'آدرس صفحه رسمی اینستاگرام',
    placeholder: 'https://instagram.com/username',
    Icon: InstagramIcon,
    iconClass: 'bg-gradient-to-br from-pink-500/15 to-fuchsia-500/15 text-pink-500',
  },
  {
    key: 'youtubeUrl',
    label: 'یوتیوب',
    hint: 'آدرس کانال یوتیوب',
    placeholder: 'https://youtube.com/@channel',
    Icon: YoutubeIcon,
    iconClass: 'bg-gradient-to-br from-red-500/15 to-rose-500/15 text-red-500',
  },
  {
    key: 'baleUrl',
    label: 'بله',
    hint: 'آدرس کانال یا پروفایل پیام‌رسان بله',
    placeholder: 'https://ble.ir/username',
    Icon: BaleIcon,
    iconClass: 'bg-gradient-to-br from-emerald-500/15 to-teal-500/15 text-emerald-600',
  },
  {
    key: 'telegramUrl',
    label: 'تلگرام',
    hint: 'آدرس کانال یا پروفایل تلگرام',
    placeholder: 'https://t.me/username',
    Icon: TelegramIcon,
    iconClass: 'bg-gradient-to-br from-sky-500/15 to-blue-500/15 text-sky-500',
  },
  {
    key: 'whatsappUrl',
    label: 'واتساپ',
    hint: 'آدرس واتساپ (شماره یا لینک)',
    placeholder: 'https://wa.me/98xxxxxxxxxx',
    Icon: WhatsappIcon,
    iconClass: 'bg-gradient-to-br from-green-500/15 to-emerald-500/15 text-green-600',
  },
  {
    key: 'aparatUrl',
    label: 'آپارات',
    hint: 'آدرس کانال آپارات',
    placeholder: 'https://aparat.com/username',
    Icon: AparatIcon,
    iconClass: 'bg-gradient-to-br from-rose-500/15 to-pink-500/15 text-rose-600',
  },
];

const emptySettings: SocialLinksSettings = {
  instagramUrl: '',
  youtubeUrl: '',
  baleUrl: '',
  telegramUrl: '',
  whatsappUrl: '',
  aparatUrl: '',
};

const getApiErrorMessage = (error: unknown, fallbackMessage: string) => {
  const axiosError = error as AxiosError<{ error?: string; message?: string }>;
  return axiosError.response?.data?.error || axiosError.response?.data?.message || fallbackMessage;
};

export default function SocialLinksSettingsPage() {
  const [settings, setSettings] = useState<SocialLinksSettings>(emptySettings);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await socialLinksSettingsService.get();
        setSettings({ ...emptySettings, ...data });
      } catch (error) {
        console.error(error);
        await Swal.fire('خطا', getApiErrorMessage(error, 'دریافت تنظیمات شبکه‌های اجتماعی با مشکل مواجه شد.'), 'error');
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, []);

  const configuredCount = useMemo(
    () => FIELDS.filter((field) => (settings[field.key] || '').trim().length > 0).length,
    [settings]
  );

  const updateField = (key: FieldKey, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const payload: SocialLinksSettings = {
        instagramUrl: (settings.instagramUrl || '').trim(),
        youtubeUrl: (settings.youtubeUrl || '').trim(),
        baleUrl: (settings.baleUrl || '').trim(),
        telegramUrl: (settings.telegramUrl || '').trim(),
        whatsappUrl: (settings.whatsappUrl || '').trim(),
        aparatUrl: (settings.aparatUrl || '').trim(),
      };
      const updated = await socialLinksSettingsService.update(payload);
      setSettings({ ...emptySettings, ...updated });
      await Swal.fire({
        title: 'ذخیره شد',
        text: 'لینک‌های شبکه‌های اجتماعی با موفقیت به‌روزرسانی شد.',
        icon: 'success',
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error(error);
      await Swal.fire('خطا', getApiErrorMessage(error, 'ذخیره تنظیمات انجام نشد.'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-gray-500">در حال بارگذاری تنظیمات شبکه‌های اجتماعی...</div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white shadow-lg shadow-indigo-200">
            <Share2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">شبکه‌های اجتماعی</h1>
            <p className="mt-1 text-sm text-gray-500">
              لینک شبکه‌های اجتماعی را مدیریت کنید؛ این لینک‌ها در فوتر سایت نمایش داده می‌شوند.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 active:scale-95 disabled:opacity-60"
        >
          <Save className="h-5 w-5" />
          {isSaving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}
        </button>
      </div>

      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-5 py-3">
        <div className="inline-flex items-center gap-2 text-sm text-indigo-700">
          <ShieldCheck className="h-4 w-4" />
          دسترسی این بخش برای <span className="font-bold">سوپرادمین</span> و <span className="font-bold">ادمین</span> فعال است.
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-indigo-600 shadow-sm">
          {configuredCount} از {FIELDS.length} شبکه فعال
        </span>
      </div>

      {/* Fields */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {FIELDS.map((field) => {
          const value = settings[field.key] || '';
          const hasValue = value.trim().length > 0;
          return (
            <div
              key={field.key}
              className="group rounded-3xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${field.iconClass}`}>
                    <field.Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-800">{field.label}</p>
                    <p className="text-xs text-gray-400">{field.hint}</p>
                  </div>
                </div>
                {hasValue && (
                  <a
                    href={value}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-indigo-600 hover:text-white"
                    title="مشاهده لینک"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>

              <div className="relative">
                <Link2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-300" />
                <input
                  type="url"
                  dir="ltr"
                  value={value}
                  onChange={(event) => updateField(field.key, event.target.value)}
                  placeholder={field.placeholder}
                  className="w-full rounded-2xl border border-gray-300 bg-gray-50 px-4 py-3 pl-3 pr-10 text-left text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200"
                />
              </div>

              {hasValue && (
                <div className="mt-3 flex items-center gap-1.5 text-xs text-emerald-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  در فوتر نمایش داده می‌شود
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        فیلدهای خالی در فوتر نمایش داده نمی‌شوند. برای حذف یک شبکه از فوتر کافی است لینک آن را پاک کنید و ذخیره نمایید.
      </div>
    </div>
  );
}
