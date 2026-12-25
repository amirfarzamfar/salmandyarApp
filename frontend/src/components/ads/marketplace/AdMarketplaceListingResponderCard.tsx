'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { userService, type UserListDto } from '@/services/user.service';
import { adMarketplaceAdminService } from '@/services/ad-marketplace-admin.service';

interface AdMarketplaceListingResponderCardProps {
  adListingId: string;
}

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

/**
 * کارت «مسئول پاسخ‌گویی» برای آگهی ادمین.
 * تعیین مسئول پیش‌فرض تعیین می‌کند درخواست‌های جدید مستقیم به او ارجاع شوند؛
 * در غیر این صورت درخواست وارد «صندوق مدیریتی» می‌شود.
 */
export function AdMarketplaceListingResponderCard({ adListingId }: AdMarketplaceListingResponderCardProps) {
  const [users, setUsers] = useState<UserListDto[]>([]);
  const [responderUserId, setResponderUserId] = useState('');
  const [isChatEnabled, setIsChatEnabled] = useState(true);
  const [autoReplyMessage, setAutoReplyMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await userService.getUsers({ pageNumber: 1, pageSize: 200 });
        if (active) setUsers(res.items ?? []);
      } catch {
        // بی‌صدا
      }
      try {
        const setting = await adMarketplaceAdminService.getListingSetting(adListingId);
        if (!active) return;
        setResponderUserId(setting.responderUserId ?? '');
        setIsChatEnabled(setting.isChatEnabled);
        setAutoReplyMessage(setting.autoReplyMessage ?? '');
        setLoaded(true);
      } catch {
        // اگر تنظیمی ثبت نشده باشد (۴۰۴)، فرم با مقادیر پیش‌فرض نمایش داده می‌شود.
        if (active) setLoaded(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [adListingId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await adMarketplaceAdminService.setListingSetting(adListingId, {
        responderUserId: responderUserId || null,
        isChatEnabled,
        autoReplyMessage: autoReplyMessage.trim() || null,
      });
      toast.success('تنظیمات مسئول پاسخ‌گویی ذخیره شد');
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'ذخیرهٔ تنظیمات انجام نشد');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-700">
        <UserCheck className="h-4 w-4 text-teal-600" />
        مسئول پاسخ‌گویی و گفت‌وگوی آگهی
      </h2>

      {loading ? (
        <div className="flex items-center justify-center py-8 text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : (
        <div className="space-y-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-slate-600">مسئول پاسخ‌گویی پیش‌فرض</span>
            <select value={responderUserId} onChange={(e) => setResponderUserId(e.target.value)} className={INPUT_CLASS}>
              <option value="">بدون مسئول (درخواست‌ها به صندوق مدیریتی می‌رود)</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {`${u.firstName} ${u.lastName}`.trim() || u.email || u.phoneNumber}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-600">فعال‌بودن گفت‌وگو برای این آگهی</span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-teal-600"
              checked={isChatEnabled}
              onChange={(e) => setIsChatEnabled(e.target.checked)}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-slate-600">پیام پاسخ خودکار (اختیاری)</span>
            <textarea
              rows={2}
              value={autoReplyMessage}
              onChange={(e) => setAutoReplyMessage(e.target.value)}
              className={INPUT_CLASS}
              placeholder="پس از ثبت درخواست، این پیام به‌صورت خودکار ارسال می‌شود..."
            />
          </label>

          <div className="flex justify-end">
            <Button size="sm" onClick={handleSave} disabled={saving || !loaded}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'ذخیره'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
