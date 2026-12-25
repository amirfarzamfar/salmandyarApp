'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adMarketplaceAdminService } from '@/services/ad-marketplace-admin.service';
import { formatFaDateTime } from '@/lib/ads';
import type { AdMarketplaceChatSettingsDto } from '@/types/ad-marketplace';

export default function AdMarketplaceSettingsPage() {
  const [settings, setSettings] = useState<AdMarketplaceChatSettingsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [chatEnabled, setChatEnabled] = useState(true);
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [allowAttachments, setAllowAttachments] = useState(true);
  const [maxMessageLength, setMaxMessageLength] = useState(2000);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const result = await adMarketplaceAdminService.getSettings();
        setSettings(result);
        setChatEnabled(result.chatEnabled);
        setSmsEnabled(result.smsNotificationsEnabled);
        setAllowAttachments(result.allowAttachments);
        setMaxMessageLength(result.maxMessageLength);
      } catch {
        toast.error('دریافت تنظیمات انجام نشد');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const result = await adMarketplaceAdminService.updateSettings({
        chatEnabled,
        smsNotificationsEnabled: smsEnabled,
        allowAttachments,
        maxMessageLength,
      });
      setSettings(result);
      toast.success('تنظیمات ذخیره شد');
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'ذخیرهٔ تنظیمات انجام نشد');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5" dir="rtl">
      <div className="flex items-center gap-2">
        <Settings2 className="h-6 w-6 text-teal-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">تنظیمات گفت‌وگوی آگهی</h1>
          <p className="mt-1 text-sm text-slate-500">پیکربندی سراسری سیستم درخواست و چت داخلی آگهی</p>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-slate-700">فعال‌بودن چت</span>
          <input type="checkbox" className="h-5 w-5 accent-teal-600" checked={chatEnabled} onChange={(e) => setChatEnabled(e.target.checked)} />
        </label>

        <div className="border-t border-slate-100 pt-4">
          <label className="flex items-center justify-between gap-3">
            <div>
              <span className="text-sm font-bold text-slate-700">اعلان پیامکی پیام‌های چت</span>
              <p className="mt-1 text-xs text-slate-400">به‌صورت پیش‌فرض غیرفعال است؛ با فعال‌سازی، اعلان پیامکی ارسال می‌شود.</p>
            </div>
            <input
              type="checkbox"
              className="h-5 w-5 accent-teal-600"
              checked={smsEnabled}
              onChange={(e) => setSmsEnabled(e.target.checked)}
            />
          </label>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <label className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-700">اجازهٔ ارسال پیوست</span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-teal-600"
              checked={allowAttachments}
              onChange={(e) => setAllowAttachments(e.target.checked)}
            />
          </label>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold text-slate-700">حداکثر طول پیام</span>
            <input
              type="number"
              min={100}
              max={10000}
              value={maxMessageLength}
              onChange={(e) => setMaxMessageLength(Number(e.target.value) || 0)}
              className="w-40 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="flex items-center justify-between">
        {settings && <span className="text-xs text-slate-400">آخرین به‌روزرسانی: {formatFaDateTime(settings.updatedAt)}</span>}
        <Button onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'ذخیرهٔ تنظیمات'}
        </Button>
      </div>
    </div>
  );
}
