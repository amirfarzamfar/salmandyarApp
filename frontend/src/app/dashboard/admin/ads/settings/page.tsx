'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FileText, Loader2, Pencil, Plus, Save, Trash2, Wifi } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AdTypeBadge } from '@/components/admin/ads/AdBadges';
import { adAdminService } from '@/services/ad-admin.service';
import {
  AdBaleSettingsDto,
  AdBaleTemplateDto,
  AdCategoryDto,
  AdType,
  AdTypeLabels,
  UpdateAdBaleSettingsPayload,
} from '@/types/ad';
import { formatFaDateTime } from '@/lib/ads';

const AD_TYPES = Object.values(AdType).filter((v) => typeof v === 'number') as AdType[];

const PLACEHOLDERS = [
  '{{title}}',
  '{{code}}',
  '{{type}}',
  '{{category}}',
  '{{subCategory}}',
  '{{subCategoryOrType}}',
  '{{location}}',
  '{{province}}',
  '{{city}}',
  '{{region}}',
  '{{neighborhood}}',
  '{{salary}}',
  '{{salaryLine}}',
  '{{price}}',
  '{{careBlock}}',
  '{{careDetails}}',
  '{{cooperationBlock}}',
  '{{cooperationDetails}}',
  '{{dutiesBlock}}',
  '{{dutiesList}}',
  '{{phone}}',
  '{{phoneLine}}',
  '{{baleUsername}}',
  '{{baleIdLine}}',
  '{{summary}}',
  '{{description}}',
  '{{link}}',
  '{{siteUrl}}',
  '{{siteLine}}',
  '{{signature}}',
];

function flattenCategories(nodes: AdCategoryDto[]): AdCategoryDto[] {
  const out: AdCategoryDto[] = [];
  const walk = (list: AdCategoryDto[]) => {
    list.forEach((n) => {
      out.push(n);
      if (n.children?.length) walk(n.children);
    });
  };
  walk(nodes);
  return out;
}

interface TemplateFormState {
  title: string;
  categoryId: number | 'none';
  adType: AdType | 'none';
  body: string;
  isDefault: boolean;
  isActive: boolean;
}

const emptyTemplateForm: TemplateFormState = {
  title: '',
  categoryId: 'none',
  adType: 'none',
  body: '',
  isDefault: false,
  isActive: true,
};

export default function AdsSettingsPage() {
  const showError = (e: unknown) => {
    const msg = (e as { response?: { data?: string } })?.response?.data;
    toast.error(typeof msg === 'string' && msg.trim() ? msg : 'عملیات انجام نشد');
  };

  /* ---------------------------- Settings ---------------------------- */
  const [settings, setSettings] = useState<AdBaleSettingsDto | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [testing, setTesting] = useState(false);

  const [botToken, setBotToken] = useState('');
  const [clearBotToken, setClearBotToken] = useState(false);
  const [channelId, setChannelId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [channelEnabled, setChannelEnabled] = useState(false);
  const [groupEnabled, setGroupEnabled] = useState(false);
  const [signature, setSignature] = useState('');
  const [showPhoneNumber, setShowPhoneNumber] = useState(true);
  const [showAdCode, setShowAdCode] = useState(true);
  const [showDetailsLink, setShowDetailsLink] = useState(true);
  const [sendFeaturedImage, setSendFeaturedImage] = useState(false);
  const [publicSiteBaseUrl, setPublicSiteBaseUrl] = useState('');
  const [dryRun, setDryRun] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const res = await adAdminService.getBaleSettings();
      setSettings(res);
      setBotToken('');
      setClearBotToken(false);
      setChannelId(res.channelId ?? '');
      setGroupId(res.groupId ?? '');
      setChannelEnabled(res.channelEnabled);
      setGroupEnabled(res.groupEnabled);
      setSignature(res.signature ?? '');
      setShowPhoneNumber(res.showPhoneNumber);
      setShowAdCode(res.showAdCode);
      setShowDetailsLink(res.showDetailsLink);
      setSendFeaturedImage(res.sendFeaturedImage);
      setPublicSiteBaseUrl(res.publicSiteBaseUrl ?? '');
      setDryRun(res.dryRun);
    } catch (e) {
      console.error(e);
      toast.error('دریافت تنظیمات بله انجام نشد');
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const saveSettings = async () => {
    const payload: UpdateAdBaleSettingsPayload = {
      channelId: channelId.trim() || null,
      groupId: groupId.trim() || null,
      channelEnabled,
      groupEnabled,
      signature: signature.trim() || null,
      showPhoneNumber,
      showAdCode,
      showDetailsLink,
      sendFeaturedImage,
      publicSiteBaseUrl: publicSiteBaseUrl.trim() || null,
      dryRun,
    };
    if (clearBotToken) payload.clearBotToken = true;
    else if (botToken.trim()) payload.botToken = botToken.trim();

    setSavingSettings(true);
    try {
      await adAdminService.updateBaleSettings(payload);
      toast.success('تنظیمات ذخیره شد');
      await loadSettings();
    } catch (e) {
      console.error(e);
      showError(e);
    } finally {
      setSavingSettings(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      const res = await adAdminService.testBaleConnection();
      if (res.success) {
        const name = [res.botName, res.botUsername ? `(${res.botUsername})` : ''].filter(Boolean).join(' ');
        toast.success(name ? `اتصال برقرار شد: ${name}` : 'اتصال برقرار شد');
      } else {
        toast.error(res.error || 'اتصال برقرار نشد');
      }
    } catch (e) {
      console.error(e);
      showError(e);
    } finally {
      setTesting(false);
    }
  };

  /* ---------------------------- Templates ---------------------------- */
  const [templates, setTemplates] = useState<AdBaleTemplateDto[]>([]);
  const [categories, setCategories] = useState<AdCategoryDto[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);

  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(null);
  const [form, setForm] = useState<TemplateFormState>(emptyTemplateForm);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const res = await adAdminService.getBaleTemplates();
      setTemplates(res);
    } catch (e) {
      console.error(e);
      toast.error('دریافت قالب‌ها انجام نشد');
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await adAdminService.getCategories({ includeInactive: true });
        setCategories(flattenCategories(res));
      } catch (e) {
        console.error(e);
      }
    };
    void load();
  }, []);

  const categoryOptions = useMemo(() => categories, [categories]);

  const openCreateTemplate = () => {
    setEditingTemplateId(null);
    setForm(emptyTemplateForm);
    setTemplateModalOpen(true);
  };

  const openEditTemplate = (t: AdBaleTemplateDto) => {
    setEditingTemplateId(t.id);
    setForm({
      title: t.title,
      categoryId: t.categoryId ?? 'none',
      adType: t.adType ?? 'none',
      body: t.body,
      isDefault: t.isDefault,
      isActive: t.isActive,
    });
    setTemplateModalOpen(true);
  };

  const submitTemplate = async () => {
    if (!form.title.trim()) {
      toast.error('عنوان قالب الزامی است');
      return;
    }
    if (!form.body.trim()) {
      toast.error('متن قالب الزامی است');
      return;
    }
    const payload = {
      title: form.title.trim(),
      categoryId: form.categoryId === 'none' ? null : form.categoryId,
      adType: form.adType === 'none' ? null : form.adType,
      body: form.body,
      isDefault: form.isDefault,
      isActive: form.isActive,
    };
    setSavingTemplate(true);
    try {
      if (editingTemplateId !== null) {
        await adAdminService.updateBaleTemplate(editingTemplateId, payload);
        toast.success('قالب به‌روزرسانی شد');
      } else {
        await adAdminService.createBaleTemplate(payload);
        toast.success('قالب ایجاد شد');
      }
      setTemplateModalOpen(false);
      await loadTemplates();
    } catch (e) {
      console.error(e);
      showError(e);
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (t: AdBaleTemplateDto) => {
    if (!window.confirm(`قالب «${t.title}» حذف شود؟`)) return;
    setDeletingId(t.id);
    try {
      await adAdminService.deleteBaleTemplate(t.id);
      toast.success('قالب حذف شد');
      await loadTemplates();
    } catch (e) {
      console.error(e);
      showError(e);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">تنظیمات و قالب‌های بله</h1>
        <p className="mt-1 text-sm text-slate-500">پیکربندی اتصال ربات بله و مدیریت قالب‌های پیام انتشار</p>
      </div>

      {/* ---------------------------- Settings section ---------------------------- */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-slate-500">
          <Save className="h-4 w-4" />
          <span className="text-sm font-medium">تنظیمات اتصال بله</span>
        </div>

        {loadingSettings ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm text-slate-600">توکن ربات بله</label>
              <input
                type="password"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                disabled={clearBotToken}
                placeholder={settings?.botTokenMasked ? `توکن فعلی: ${settings.botTokenMasked}` : 'توکن ربات بله را وارد کنید...'}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none disabled:bg-slate-50"
              />
              <label className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={clearBotToken}
                  onChange={(e) => setClearBotToken(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                حذف توکن ذخیره‌شده
              </label>
              {settings?.hasBotToken ? (
                <p className="mt-1 text-xs text-emerald-600">توکن ذخیره شده است.</p>
              ) : (
                <p className="mt-1 text-xs text-amber-600">هیچ توکنی ذخیره نشده است.</p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm text-slate-600">شناسه کانال</label>
                <input
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  placeholder="@channel"
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">شناسه گروه</label>
                <input
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  placeholder="@group"
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm text-slate-600">امضای پیام</label>
              <input
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder="متن امضای پایین پیام‌ها..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm text-slate-600">آدرس پایه سایت</label>
              <input
                value={publicSiteBaseUrl}
                onChange={(e) => setPublicSiteBaseUrl(e.target.value)}
                placeholder="https://example.com"
                dir="ltr"
                className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={channelEnabled}
                  onChange={(e) => setChannelEnabled(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                انتشار در کانال فعال باشد
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={groupEnabled}
                  onChange={(e) => setGroupEnabled(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                انتشار در گروه فعال باشد
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={showPhoneNumber}
                  onChange={(e) => setShowPhoneNumber(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                نمایش شماره تلفن
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={showAdCode}
                  onChange={(e) => setShowAdCode(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                نمایش کد آگهی
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={showDetailsLink}
                  onChange={(e) => setShowDetailsLink(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                نمایش لینک جزئیات
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={sendFeaturedImage}
                  onChange={(e) => setSendFeaturedImage(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                ارسال تصویر شاخص
              </label>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={dryRun}
                  onChange={(e) => setDryRun(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                حالت آزمایشی (DryRun)
              </label>
              <p className="mt-1 pr-6 text-xs text-slate-500">
                در حالت DryRun ارسال بدون توکن واقعی ربات شبیه‌سازی می‌شود و پیامی به بله فرستاده نمی‌شود.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {settings?.updatedAt ? (
                <span className="text-xs text-slate-400">آخرین به‌روزرسانی: {formatFaDateTime(settings.updatedAt)}</span>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={testConnection} disabled={testing}>
                  {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}
                  تست اتصال
                </Button>
                <Button variant="primary" size="sm" onClick={saveSettings} disabled={savingSettings}>
                  {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  ذخیره تنظیمات
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ---------------------------- Templates section ---------------------------- */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-slate-500">
            <FileText className="h-4 w-4" />
            <span className="text-sm font-medium">قالب‌های پیام</span>
          </div>
          <Button variant="primary" size="sm" onClick={openCreateTemplate}>
            <Plus className="h-4 w-4" />
            قالب جدید
          </Button>
        </div>

        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
          متن قالب می‌تواند شامل متغیرهای پویا باشد، برای مثال: {PLACEHOLDERS.map((p) => (
            <code key={p} className="mx-0.5 rounded bg-white px-1.5 py-0.5 font-mono text-slate-700">{p}</code>
          ))}
        </div>

        {loadingTemplates ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : templates.length === 0 ? (
          <div className="py-16 text-center text-slate-500">قالبی ثبت نشده است.</div>
        ) : (
          <div className="space-y-3">
            {templates.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-800">{t.title}</span>
                    {t.categoryTitle ? (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-500">
                        {t.categoryTitle}
                      </span>
                    ) : null}
                    {t.adType !== null && t.adType !== undefined ? <AdTypeBadge type={t.adType} /> : null}
                    {t.isDefault ? (
                      <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700">
                        پیش‌فرض
                      </span>
                    ) : null}
                    {t.isActive ? (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                        فعال
                      </span>
                    ) : (
                      <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">
                        غیرفعال
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditTemplate(t)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-600"
                      title="ویرایش"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      disabled={deletingId === t.id}
                      onClick={() => handleDeleteTemplate(t)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      title="حذف"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-slate-600">{t.body}</p>
                {t.updatedAt ? (
                  <p className="mt-1 text-xs text-slate-400">آخرین به‌روزرسانی: {formatFaDateTime(t.updatedAt)}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {templateModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <h3 className="mb-3 font-bold text-slate-800">
              {editingTemplateId !== null ? 'ویرایش قالب' : 'قالب جدید'}
            </h3>

            <label className="mb-1 block text-sm text-slate-600">عنوان</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="عنوان قالب..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm text-slate-600">دسته‌بندی</label>
                <select
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm({ ...form, categoryId: e.target.value === 'none' ? 'none' : Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
                >
                  <option value="none">بدون دسته</option>
                  {categoryOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">نوع آگهی</label>
                <select
                  value={form.adType}
                  onChange={(e) =>
                    setForm({ ...form, adType: e.target.value === 'none' ? 'none' : (Number(e.target.value) as AdType) })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
                >
                  <option value="none">بدون نوع</option>
                  {AD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {AdTypeLabels[t]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="mb-1 mt-3 block text-sm text-slate-600">متن قالب</label>
            <textarea
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              rows={8}
              placeholder="{{title}}\n{{code}}\n..."
              className="w-full rounded-xl border border-slate-200 p-3 font-mono text-sm focus:border-teal-400 focus:outline-none"
            />
            <p className="mt-1 text-xs text-slate-500">
              می‌توانید از متغیرها استفاده کنید: {PLACEHOLDERS.map((p) => (
                <code key={p} className="mx-0.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">{p}</code>
              ))}
            </p>

            <div className="mt-3 flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                  className="h-4 w-4 accent-teal-600"
                />
                قالب پیش‌فرض
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="h-4 w-4 accent-teal-600"
                />
                فعال
              </label>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setTemplateModalOpen(false)} disabled={savingTemplate}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" onClick={submitTemplate} disabled={savingTemplate}>
                {savingTemplate ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                ذخیره
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
