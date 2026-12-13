'use client';

import type { AxiosError } from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Bell,
  Bot,
  CheckCircle2,
  Clock,
  History,
  Loader2,
  MessageSquare,
  Plus,
  Radar,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  Wifi,
  XCircle,
} from 'lucide-react';
import RecipientPicker, { RecipientValue } from '@/components/admin/sms-notifications/RecipientPicker';
import PersianDatePicker from '@/components/admin/content/PersianDatePicker';
import { formatJalaliDateTime } from '@/lib/utils';
import {
  BaleDestinationType,
  BaleDiscoveredChat,
  BaleNotificationSettings,
  BaleTestSendResult,
  SmsDeliveryLog,
  SmsDeliveryStatus,
  SmsNotificationMetadata,
  SmsNotificationRule,
  UpdateBaleNotificationDestination,
  UpdateBaleNotificationSettings,
  UpdateSmsNotificationRule,
  smsNotificationsService,
} from '@/services/sms-notifications.service';

const emptyRecipientValue: RecipientValue = {
  recipientUserIds: [],
  manualRecipients: [],
};

const statusMeta: Record<SmsDeliveryStatus, { label: string; className: string }> = {
  0: { label: 'ارسال موفق', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  1: { label: 'ناموفق', className: 'bg-red-50 text-red-700 ring-red-200' },
  2: { label: 'نادیده‌گرفته‌شده', className: 'bg-gray-100 text-gray-600 ring-gray-200' },
  3: { label: 'در انتظار ارسال', className: 'bg-amber-50 text-amber-700 ring-amber-200' },
};

const getApiErrorMessage = (error: unknown, fallbackMessage: string) => {
  const axiosError = error as AxiosError<{ error?: string; message?: string }>;
  return axiosError.response?.data?.error || axiosError.response?.data?.message || fallbackMessage;
};

const renderTemplate = (
  template: string,
  values: Record<string, string>,
): string => template.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);

export default function SmsNotificationsPage() {
  const [loading, setLoading] = useState(true);
  const [metadata, setMetadata] = useState<SmsNotificationMetadata | null>(null);
  const [rules, setRules] = useState<SmsNotificationRule[]>([]);
  const [activeEventKey, setActiveEventKey] = useState<string>('');
  const [saving, setSaving] = useState(false);

  // گزارش تاریخچه
  const [logs, setLogs] = useState<SmsDeliveryLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logFilter, setLogFilter] = useState({
    eventKey: '',
    mobile: '',
    status: '' as '' | SmsDeliveryStatus,
    from: '',
    to: '',
  });
  const [logPage, setLogPage] = useState(1);
  const pageSize = 20;

  // تنظیمات ربات بله
  const [baleSettings, setBaleSettings] = useState<BaleNotificationSettings | null>(null);
  const [loadingBale, setLoadingBale] = useState(true);
  const [savingBale, setSavingBale] = useState(false);
  const [testingBale, setTestingBale] = useState(false);
  const [botToken, setBotToken] = useState('');
  const [clearBotToken, setClearBotToken] = useState(false);
  const [baleDryRun, setBaleDryRun] = useState(false);
  const [destinations, setDestinations] = useState<UpdateBaleNotificationDestination[]>([]);
  const [sendingBaleTest, setSendingBaleTest] = useState(false);
  const [baleTestResult, setBaleTestResult] = useState<BaleTestSendResult | null>(null);
  const [discoveringBale, setDiscoveringBale] = useState(false);
  const [baleDiscoveredChats, setBaleDiscoveredChats] = useState<BaleDiscoveredChat[] | null>(null);
  const [baleDiscoverError, setBaleDiscoverError] = useState<string | null>(null);

  // گزارش جداگانه ارسال به بله
  const [baleLogs, setBaleLogs] = useState<SmsDeliveryLog[]>([]);
  const [baleLogsLoading, setBaleLogsLoading] = useState(false);
  const [baleLogsTotal, setBaleLogsTotal] = useState(0);
  const [baleLogFilter, setBaleLogFilter] = useState({
    eventKey: '',
    status: '' as '' | SmsDeliveryStatus,
    from: '',
    to: '',
  });
  const [baleLogPage, setBaleLogPage] = useState(1);

  const templateRef = useRef<HTMLTextAreaElement | null>(null);

  const activeRule = useMemo(
    () => rules.find((rule) => rule.eventKey === activeEventKey) ?? null,
    [rules, activeEventKey],
  );

  const sampleValues = useMemo(() => {
    const map: Record<string, string> = {};
    activeRule?.variables.forEach((variable) => {
      map[variable.key] = variable.sampleValue;
    });
    return map;
  }, [activeRule]);

  const loadModule = useCallback(async () => {
    const [meta, ruleList] = await Promise.all([
      smsNotificationsService.getMetadata(),
      smsNotificationsService.getRules(),
    ]);
    const validRoleKeys = new Set(meta.recipientRoleOptions.map((option) => option.key));
    const sanitizedRules = ruleList.map((rule) => ({
      ...rule,
      recipientRoles: rule.recipientRoles.filter((role) => validRoleKeys.has(role)),
    }));

    setMetadata(meta);
    setRules(sanitizedRules);
    setActiveEventKey((prev) => prev || sanitizedRules[0]?.eventKey || '');
  }, []);

  const loadLogs = useCallback(async (page = logPage, filter = logFilter) => {
    setLogsLoading(true);
    try {
      let toIso: string | undefined;
      if (filter.to) {
        const endOfDay = new Date(filter.to);
        if (!isNaN(endOfDay.getTime())) {
          endOfDay.setUTCHours(23, 59, 59, 999);
          toIso = endOfDay.toISOString();
        }
      }
      const result = await smsNotificationsService.getLogs({
        eventKey: filter.eventKey || undefined,
        mobile: filter.mobile || undefined,
        status: filter.status === '' ? undefined : filter.status,
        from: filter.from || undefined,
        to: toIso,
        pageNumber: page,
        pageSize,
      });
      setLogs(result.items ?? []);
      setLogsTotal(result.totalCount ?? 0);
      setLogPage(result.pageNumber ?? page);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'بارگذاری گزارش ارسال انجام نشد.'));
    } finally {
      setLogsLoading(false);
    }
  }, [logPage, logFilter, pageSize]);

  const applyBaleSettings = useCallback((settings: BaleNotificationSettings) => {
    setBaleSettings(settings);
    setBotToken('');
    setClearBotToken(false);
    setBaleDryRun(settings.dryRun);
    setDestinations(
      (settings.destinations ?? []).map((destination) => ({
        id: destination.id,
        title: destination.title,
        chatId: destination.chatId,
        type: destination.type,
        isEnabled: destination.isEnabled,
      })),
    );
  }, []);

  const loadBaleSettings = useCallback(async () => {
    setLoadingBale(true);
    try {
      const settings = await smsNotificationsService.getBaleSettings();
      applyBaleSettings(settings);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'دریافت تنظیمات ربات بله انجام نشد.'));
    } finally {
      setLoadingBale(false);
    }
  }, [applyBaleSettings]);

  const loadBaleLogs = useCallback(async (page = baleLogPage, filter = baleLogFilter) => {
    setBaleLogsLoading(true);
    try {
      let toIso: string | undefined;
      if (filter.to) {
        const endOfDay = new Date(filter.to);
        if (!isNaN(endOfDay.getTime())) {
          endOfDay.setUTCHours(23, 59, 59, 999);
          toIso = endOfDay.toISOString();
        }
      }
      const result = await smsNotificationsService.getBaleLogs({
        eventKey: filter.eventKey || undefined,
        status: filter.status === '' ? undefined : filter.status,
        from: filter.from || undefined,
        to: toIso,
        pageNumber: page,
        pageSize,
      });
      setBaleLogs(result.items ?? []);
      setBaleLogsTotal(result.totalCount ?? 0);
      setBaleLogPage(result.pageNumber ?? page);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'بارگذاری گزارش بله انجام نشد.'));
    } finally {
      setBaleLogsLoading(false);
    }
  }, [baleLogPage, baleLogFilter, pageSize]);

  useEffect(() => {
    (async () => {
      try {
        await loadModule();
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'بارگذاری تنظیمات اعلان‌های پیامکی انجام نشد.'));
      } finally {
        setLoading(false);
      }
    })();
  }, [loadModule]);

  useEffect(() => {
    (async () => {
      await loadLogs(1, logFilter);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    (async () => {
      await loadBaleSettings();
    })();
  }, [loadBaleSettings]);

  useEffect(() => {
    (async () => {
      await loadBaleLogs(1, baleLogFilter);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const patchActiveRule = (patch: Partial<SmsNotificationRule>) => {
    setRules((prev) =>
      prev.map((rule) => (rule.eventKey === activeEventKey ? { ...rule, ...patch } : rule)),
    );
  };

  const handleRecipientChange = (patch: Partial<RecipientValue>) => {
    patchActiveRule(patch as Partial<SmsNotificationRule>);
  };

  const toggleTriggerRole = (key: string) => {
    if (!activeRule) return;
    const has = activeRule.triggerRoles.includes(key);
    patchActiveRule({
      triggerRoles: has
        ? activeRule.triggerRoles.filter((r) => r !== key)
        : [...activeRule.triggerRoles, key],
    });
  };

  const insertVariable = (key: string) => {
    if (!activeRule) return;
    const token = `{${key}}`;
    const textarea = templateRef.current;
    if (!textarea) {
      patchActiveRule({ smsTemplate: `${activeRule.smsTemplate}${token}` });
      return;
    }
    const start = textarea.selectionStart ?? activeRule.smsTemplate.length;
    const end = textarea.selectionEnd ?? activeRule.smsTemplate.length;
    const next = activeRule.smsTemplate.slice(0, start) + token + activeRule.smsTemplate.slice(end);
    patchActiveRule({ smsTemplate: next });
    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + token.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  const handleSave = async () => {
    if (!activeRule) return;
    setSaving(true);
    try {
      const payload: UpdateSmsNotificationRule = {
        isEnabled: activeRule.isEnabled,
        smsTemplate: activeRule.smsTemplate,
        // نقش‌ها دیگر به‌عنوان «همه اعضای نقش» گیرنده نیستند؛ فقط برای بازکردن فهرست افراد استفاده می‌شوند.
        recipientRoles: [],
        recipientUserIds: activeRule.recipientUserIds,
        manualRecipients: activeRule.manualRecipients,
        triggerRoles: activeRule.triggerRoles,
        maxRecipients: activeRule.maxRecipients,
        sendToBale: activeRule.sendToBale,
      };
      const updated = await smsNotificationsService.updateRule(activeRule.eventKey, payload);
      setRules((prev) => prev.map((rule) => (rule.eventKey === updated.eventKey ? updated : rule)));
      toast.success('تنظیمات اعلان با موفقیت ذخیره شد.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'ذخیره تنظیمات اعلان انجام نشد.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshLogs = () => {
    void loadLogs(logPage, logFilter);
  };

  const applyLogFilter = () => {
    void loadLogs(1, logFilter);
  };

  const handleRefreshBaleLogs = () => {
    void loadBaleLogs(baleLogPage, baleLogFilter);
  };

  const applyBaleLogFilter = () => {
    void loadBaleLogs(1, baleLogFilter);
  };

  const addDestination = () => {
    setDestinations((prev) => [...prev, { id: 0, title: '', chatId: '', type: 0, isEnabled: true }]);
  };

  const updateDestination = (index: number, patch: Partial<UpdateBaleNotificationDestination>) => {
    setDestinations((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const removeDestination = (index: number) => {
    setDestinations((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveBale = async () => {
    setSavingBale(true);
    try {
      const payload: UpdateBaleNotificationSettings = {
        botToken: botToken.trim() ? botToken.trim() : undefined,
        clearBotToken,
        dryRun: baleDryRun,
        destinations: destinations.map((destination) => ({
          id: destination.id,
          title: destination.title.trim(),
          chatId: destination.chatId.trim(),
          type: destination.type,
          isEnabled: destination.isEnabled,
        })),
      };
      const updated = await smsNotificationsService.updateBaleSettings(payload);
      applyBaleSettings(updated);
      toast.success('تنظیمات ربات بله ذخیره شد.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'ذخیره تنظیمات ربات بله انجام نشد.'));
    } finally {
      setSavingBale(false);
    }
  };

  const handleTestBale = async () => {
    setTestingBale(true);
    try {
      const result = await smsNotificationsService.testBaleConnection();
      if (result.success) {
        toast.success(`اتصال بله برقرار شد${result.botName ? ` — ${result.botName}` : ''}`);
      } else {
        toast.error(result.error || 'اتصال به ربات بله برقرار نشد.');
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'تست اتصال بله انجام نشد.'));
    } finally {
      setTestingBale(false);
    }
  };

  const handleSendBaleTest = async () => {
    setSendingBaleTest(true);
    try {
      const result = await smsNotificationsService.sendBaleTest();
      setBaleTestResult(result);
      if (result.error) {
        toast.error(result.error);
      } else if (result.successCount > 0 && result.failureCount === 0) {
        toast.success(`پیام آزمایشی به ${result.successCount} مقصد ارسال شد.`);
      } else if (result.successCount > 0) {
        toast.error(`${result.successCount} مقصد موفق و ${result.failureCount} مقصد ناموفق بود.`);
      } else {
        toast.error('ارسال پیام آزمایشی به هیچ مقصدی موفق نبود.');
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'ارسال پیام آزمایشی بله انجام نشد.'));
    } finally {
      setSendingBaleTest(false);
    }
  };

  const handleDiscoverBaleChats = async () => {
    setDiscoveringBale(true);
    setBaleDiscoverError(null);
    try {
      const result = await smsNotificationsService.discoverBaleChats();
      if (!result.success) {
        setBaleDiscoveredChats([]);
        setBaleDiscoverError(result.error || 'دریافت مقاصد بله ناموفق بود.');
        toast.error(result.error || 'دریافت مقاصد بله ناموفق بود.');
        return;
      }
      setBaleDiscoveredChats(result.chats);
      if (result.chats.length === 0) {
        toast('مقصدی یافت نشد. ربات را به گروه/کانال اضافه کنید و یک پیام بفرستید.', { icon: 'ℹ️' });
      } else {
        toast.success(`${result.chats.length} مقصد یافت شد.`);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'دریافت مقاصد بله انجام نشد.'));
    } finally {
      setDiscoveringBale(false);
    }
  };

  const handleUseDiscoveredChat = (chat: BaleDiscoveredChat) => {
    setDestinations((prev) => [
      ...prev,
      {
        id: 0,
        title: (chat.title || '').trim() || chat.username || chat.chatId,
        chatId: chat.chatId,
        type: chat.type === 'channel' ? 0 : 1,
        isEnabled: true,
      },
    ]);
    toast.success('مقصد افزوده شد؛ برای اعمال، تنظیمات را ذخیره کنید.');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16 text-gray-500">
        <Loader2 className="ml-2 h-5 w-5 animate-spin" />
        در حال بارگذاری ماژول اعلان‌های پیامکی...
      </div>
    );
  }

  const recipientValue: RecipientValue = activeRule
    ? {
        recipientUserIds: activeRule.recipientUserIds,
        manualRecipients: activeRule.manualRecipients,
      }
    : emptyRecipientValue;

  const previewText = activeRule ? renderTemplate(activeRule.smsTemplate, sampleValues) : '';
  const totalPages = Math.max(1, Math.ceil(logsTotal / pageSize));
  const totalBalePages = Math.max(1, Math.ceil(baleLogsTotal / pageSize));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* سربرگ */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-800">
            <MessageSquare className="h-6 w-6 text-indigo-500" />
            مدیریت اعلان‌های پیامکی
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            تنظیم ارسال پیامک خودکار برای رویدادهای مهم سیستم، تعیین گیرندگان و قالب متن پیامک.
          </p>
        </div>
        {metadata && (
          <div
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-medium ring-1 ${
              metadata.smsConfigured
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : 'bg-amber-50 text-amber-700 ring-amber-200'
            }`}
          >
            {metadata.smsConfigured ? (
              <ShieldCheck className="h-4 w-4" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
            درگاه پیامک: {metadata.smsProvider}
            {!metadata.smsConfigured && ' (غیرفعال — از تنظیمات پیام) '}
          </div>
        )}
      </div>

      {!metadata?.smsConfigured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          درگاه پیامک فعال نیست. فعال‌سازی اعلان‌ها امکان‌پذیر است، اما تا زمان پیکربندی درگاه در
          «تنظیمات ← تنظیمات پیام» پیامکی ارسال نخواهد شد.
        </div>
      )}

      {/* تب‌های رویداد */}
      <div className="flex flex-wrap gap-2">
        {rules.map((rule) => {
          const active = rule.eventKey === activeEventKey;
          const isRuleActive = rule.isEnabled || rule.sendToBale;
          return (
            <button
              key={rule.eventKey}
              type="button"
              onClick={() => setActiveEventKey(rule.eventKey)}
              className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-medium transition ${
                active
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-300'
              }`}
            >
              <Bell className={`h-4 w-4 ${active ? 'text-indigo-500' : 'text-gray-400'}`} />
              {rule.displayName}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  isRuleActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                }`}
              >
                {isRuleActive ? 'فعال' : 'غیرفعال'}
              </span>
            </button>
          );
        })}
      </div>

      {activeRule && (
        <div className="space-y-6">
          {/* کارت تنظیمات رویداد */}
          <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-gray-100 bg-slate-50 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-800">{activeRule.displayName}</h2>
                <p className="mt-0.5 text-sm text-gray-500">{activeRule.description}</p>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={activeRule.isEnabled}
                    onChange={(event) => patchActiveRule({ isEnabled: event.target.checked })}
                    className="h-4 w-4"
                  />
                  {activeRule.isEnabled ? 'ارسال پیامک فعال است' : 'ارسال پیامک غیرفعال است'}
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={activeRule.sendToBale}
                    onChange={(event) => patchActiveRule({ sendToBale: event.target.checked })}
                    className="h-4 w-4"
                  />
                  {activeRule.sendToBale ? 'ارسال به بله فعال است' : 'ارسال به بله غیرفعال است'}
                </label>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  ذخیره تنظیمات این رویداد
                </button>
              </div>
            </div>

            <div className="space-y-6 p-5">
              {/* نقش‌های محرک ثبت‌نام */}
              {activeRule.supportsTriggerRoles && (
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-800">
                      نقش‌هایی که ثبت‌نام آن‌ها باعث ارسال اعلان می‌شود
                    </h3>
                    <span className="text-xs text-gray-500">
                      {activeRule.triggerRoles.length} نقش انتخاب‌شده
                    </span>
                  </div>
                  <p className="mb-3 text-xs text-gray-500">
                    اگر هیچ نقشی انتخاب نشود، ثبت‌نام همه نقش‌ها اعلان را فعال می‌کند.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(metadata?.registrationRoleOptions ?? []).map((role) => {
                      const active = activeRule.triggerRoles.includes(role.key);
                      return (
                        <button
                          key={role.key}
                          type="button"
                          onClick={() => toggleTriggerRole(role.key)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                            active
                              ? 'border-indigo-500 bg-white text-indigo-700'
                              : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-300'
                          }`}
                        >
                          {role.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* گیرندگان */}
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-gray-800">
                  <Users className="h-5 w-5 text-indigo-500" />
                  گیرندگان اعلان
                </h3>
                <RecipientPicker
                  roleOptions={metadata?.recipientRoleOptions ?? []}
                  value={recipientValue}
                  onChange={handleRecipientChange}
                />
              </div>

              {/* محدودیت تعداد */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-gray-700">
                    حداکثر تعداد گیرندگان هر ارسال
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={activeRule.maxRecipients}
                    onChange={(event) =>
                      patchActiveRule({ maxRecipients: Number(event.target.value) || 50 })
                    }
                    className="w-full rounded-2xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                  />
                  <span className="mt-1 block text-xs text-gray-400">
                    برای جلوگیری از ارسال انبوه؛ بازه مجاز ۱ تا ۲۰۰.
                  </span>
                </label>
              </div>

              {/* قالب پیامک */}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <div>
                  <h3 className="mb-3 text-base font-bold text-gray-800">متن پیامک</h3>
                  <textarea
                    ref={templateRef}
                    rows={7}
                    value={activeRule.smsTemplate}
                    onChange={(event) => patchActiveRule({ smsTemplate: event.target.value })}
                    className="w-full rounded-2xl border border-gray-300 px-4 py-3 text-sm leading-7 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                  />
                  <div className="mt-3">
                    <p className="mb-2 text-xs font-medium text-gray-500">
                      متغیرهای قابل استفاده (برای درج، کلیک کنید):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {activeRule.variables.map((variable) => (
                        <button
                          key={variable.key}
                          type="button"
                          title={variable.description}
                          onClick={() => insertVariable(variable.key)}
                          className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-indigo-100 hover:text-indigo-700"
                          dir="ltr"
                        >
                          {`{${variable.key}}`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-slate-50 p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-gray-800">
                    <MessageSquare className="h-4 w-4 text-emerald-500" />
                    پیش‌نمایش پیامک (با اطلاعات نمونه)
                  </h3>
                  <div className="max-w-sm rounded-2xl bg-white p-4 text-sm leading-7 text-gray-800 shadow-sm ring-1 ring-gray-100 whitespace-pre-wrap">
                    {previewText || 'متنی وارد نشده است.'}
                  </div>
                  <p className="mt-2 text-xs text-gray-400">
                    پیش‌نمایش با مقادیر نمونه تولید می‌شود؛ در ارسال واقعی مقادیر واقعی جایگزین می‌شوند.
                  </p>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* گزارش تاریخچه ارسال */}
      <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800">
              <History className="h-5 w-5 text-indigo-500" />
              گزارش تاریخچه ارسال پیامک
            </h2>
            <p className="mt-0.5 text-sm text-gray-500">
              مشاهده و فیلتر پیامک‌های خودکار ارسال‌شده توسط ماژول.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefreshLogs}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${logsLoading ? 'animate-spin' : ''}`} />
            بروزرسانی
          </button>
        </div>

        {/* فیلترها */}
        <div className="grid grid-cols-1 gap-3 border-b border-gray-100 bg-slate-50 px-5 py-4 md:grid-cols-2 xl:grid-cols-5">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-600">نوع رویداد</span>
            <select
              value={logFilter.eventKey}
              onChange={(event) => setLogFilter({ ...logFilter, eventKey: event.target.value })}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">همه رویدادها</option>
              {rules.map((rule) => (
                <option key={rule.eventKey} value={rule.eventKey}>
                  {rule.displayName}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-600">شماره موبایل</span>
            <input
              type="tel"
              dir="ltr"
              value={logFilter.mobile}
              onChange={(event) => setLogFilter({ ...logFilter, mobile: event.target.value })}
              placeholder="09121234567"
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-600">وضعیت</span>
            <select
              value={logFilter.status === '' ? '' : String(logFilter.status)}
              onChange={(event) =>
                setLogFilter({
                  ...logFilter,
                  status: event.target.value === '' ? '' : (Number(event.target.value) as SmsDeliveryStatus),
                })
              }
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">همه وضعیت‌ها</option>
              <option value="0">ارسال موفق</option>
              <option value="1">ناموفق</option>
              <option value="2">نادیده‌گرفته‌شده</option>
              <option value="3">در انتظار ارسال</option>
            </select>
          </label>
          <PersianDatePicker
            label="از تاریخ"
            value={logFilter.from || null}
            onChange={(iso) => setLogFilter({ ...logFilter, from: iso ?? '' })}
            placeholder="انتخاب تاریخ"
          />
          <PersianDatePicker
            label="تا تاریخ"
            value={logFilter.to || null}
            onChange={(iso) => setLogFilter({ ...logFilter, to: iso ?? '' })}
            placeholder="انتخاب تاریخ"
          />
          <div className="flex items-end xl:col-span-5">
            <button
              type="button"
              onClick={applyLogFilter}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white hover:bg-indigo-700"
            >
              اعمال فیلتر
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 text-right">زمان ارسال</th>
                <th className="px-4 py-3 text-right">رویداد</th>
                <th className="px-4 py-3 text-right">گیرنده</th>
                <th className="px-4 py-3 text-right">وضعیت</th>
                <th className="px-4 py-3 text-right">متن پیامک</th>
                <th className="px-4 py-3 text-right">شناسه مرتبط</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => {
                const meta = statusMeta[log.status] ?? statusMeta[3];
                return (
                  <tr key={log.id} className="border-t border-gray-100 align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-gray-400" />
                        {formatJalaliDateTime(log.createdAtUtc)}
                      </span>
                    </td>
                    <td className="px-4 py-3">{log.eventDisplayName}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-800">{log.recipientName || '—'}</div>
                      <div className="text-xs text-gray-400" dir="ltr">
                        {log.recipient}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                      {log.errorMessage && (
                        <div className="mt-1 max-w-xs text-xs text-red-500">{log.errorMessage}</div>
                      )}
                    </td>
                    <td className="max-w-md px-4 py-3">
                      <p className="line-clamp-3 whitespace-pre-wrap text-xs text-gray-600">
                        {log.message}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500" dir="ltr">
                      {log.referenceId || '—'}
                    </td>
                  </tr>
                );
              })}
              {!logsLoading && logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-500">
                    هنوز پیامکی ارسال نشده است.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* صفحه‌بندی */}
        <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3 text-sm text-gray-600">
          <span>
            مجموع {logsTotal} رکورد — صفحه {logPage} از {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={logPage <= 1 || logsLoading}
              onClick={() => void loadLogs(logPage - 1, logFilter)}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
            >
              قبلی
            </button>
            <button
              type="button"
              disabled={logPage >= totalPages || logsLoading}
              onClick={() => void loadLogs(logPage + 1, logFilter)}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
            >
              بعدی
            </button>
          </div>
        </div>
      </div>

      {/* تنظیمات ربات بله */}
      <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 bg-slate-50 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800">
              <Bot className="h-5 w-5 text-sky-500" />
              تنظیمات ربات بله
            </h2>
            <p className="mt-0.5 text-sm text-gray-500">
              ارسال اعلان‌های فعال به گروه‌ها و کانال‌های بله. توکن ربات فقط در سرور نگه‌داری می‌شود.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestBale}
              disabled={testingBale}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60"
            >
              {testingBale ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}
              تست اتصال
            </button>
            <button
              type="button"
              onClick={handleSendBaleTest}
              disabled={sendingBaleTest}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
            >
              {sendingBaleTest ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              ارسال تست
            </button>
            <button
              type="button"
              onClick={handleSaveBale}
              disabled={savingBale}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-60"
            >
              {savingBale ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              ذخیره تنظیمات بله
            </button>
          </div>
        </div>

        <div className="space-y-6 p-5">
          {loadingBale ? (
            <div className="flex items-center justify-center py-8 text-gray-500">
              <Loader2 className="ml-2 h-5 w-5 animate-spin" />
              در حال بارگذاری تنظیمات بله...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-gray-700">توکن ربات بله</span>
                  <input
                    type="password"
                    dir="ltr"
                    value={botToken}
                    onChange={(event) => setBotToken(event.target.value)}
                    placeholder={
                      baleSettings?.hasBotToken
                        ? baleSettings.botTokenMasked ?? 'تنظیم شده'
                        : 'توکن ربات را وارد کنید'
                    }
                    className="w-full rounded-2xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
                  />
                  <span className="mt-1 block text-xs text-gray-400">
                    {baleSettings?.hasBotToken
                      ? 'توکن فعلی ذخیره شده است؛ برای تغییر، مقدار جدید را وارد کنید.'
                      : 'توکن ربات ساخته‌شده در بله را وارد کنید.'}
                  </span>
                </label>
                <div className="flex flex-col justify-center gap-3 rounded-2xl border border-gray-200 bg-slate-50 p-4">
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700">
                    <input
                      type="checkbox"
                      checked={clearBotToken}
                      onChange={(event) => setClearBotToken(event.target.checked)}
                      className="h-4 w-4"
                    />
                    حذف توکن ذخیره‌شده
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700">
                    <input
                      type="checkbox"
                      checked={baleDryRun}
                      onChange={(event) => setBaleDryRun(event.target.checked)}
                      className="h-4 w-4"
                    />
                    حالت آزمایشی (بدون ارسال واقعی، فقط ثبت لاگ)
                  </label>
                </div>
              </div>

              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-gray-800">گروه‌ها و کانال‌های بله</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDiscoverBaleChats}
                      disabled={discoveringBale}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60"
                    >
                      {discoveringBale ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
                      کشف مقاصد بله
                    </button>
                    <button
                      type="button"
                      onClick={addDestination}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-sm font-medium text-sky-700 hover:bg-sky-100"
                    >
                      <Plus className="h-4 w-4" />
                      افزودن مقصد
                    </button>
                  </div>
                </div>

                <p className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
                  برای ارسال، حتماً <span className="font-bold">شناسه عددی</span> چت را وارد کنید (مثل <span dir="ltr">-100123456789</span>)؛
                  بله <span dir="ltr">@username</span> را رد می‌کند و خطای <span dir="ltr">no such group or user</span> می‌دهد.
                  کانال‌ها و گروه‌های <span className="font-bold">خصوصی</span> یوزرنیم ندارند؛ ربات را <span className="font-bold">ادمین</span> کنید،
                  سپس <span className="font-bold">حداقل یک پیام</span> در آن بفرستید (بدون پیام هیچ به‌روزرسانی از بله نمی‌رسد) و روی «کشف مقاصد بله» بزنید.
                  اگر شناسه مثبت باشد، سامانه شکل‌های <span dir="ltr">-100&lt;id&gt;</span> و <span dir="ltr">-&lt;id&gt;</span> را هم خودکار آزمایش می‌کند.
                </p>

                {baleDiscoveredChats !== null && (
                  <div className="mb-3 rounded-2xl border border-sky-200 bg-sky-50/60 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-sm font-bold text-sky-800">مقاصد یافت‌شده</span>
                      <button
                        type="button"
                        onClick={() => {
                          setBaleDiscoveredChats(null);
                          setBaleDiscoverError(null);
                        }}
                        className="text-xs font-medium text-sky-700 hover:underline"
                      >
                        بستن
                      </button>
                    </div>
                    {baleDiscoverError ? (
                      <p className="text-xs text-red-600">{baleDiscoverError}</p>
                    ) : baleDiscoveredChats.length === 0 ? (
                      <p className="text-xs text-gray-600">
                        مقصدی یافت نشد. مطمئن شوید ربات را به گروه/کانال اضافه کرده و در آن پیامی فرستاده‌اید.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {baleDiscoveredChats.map((chat) => (
                          <button
                            key={chat.chatId}
                            type="button"
                            onClick={() => handleUseDiscoveredChat(chat)}
                            className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs text-gray-700 hover:border-sky-400 hover:bg-sky-50"
                            title={chat.chatId}
                          >
                            <Plus className="h-3.5 w-3.5 text-sky-600" />
                            <span className="font-medium">{chat.title || chat.username || chat.chatId}</span>
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                              {chat.type === 'channel' ? 'کانال' : chat.type === 'private' ? 'شخصی' : 'گروه'}
                            </span>
                            <span dir="ltr" className="text-[10px] text-slate-400">{chat.chatId}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {destinations.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-gray-300 px-4 py-6 text-center text-sm text-gray-500">
                    هنوز مقصدی اضافه نشده است. با «افزودن مقصد» گروه یا کانال بله را مشخص کنید.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {destinations.map((destination, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 p-3 lg:grid-cols-12"
                      >
                        <label className="block lg:col-span-4">
                          <span className="mb-1 block text-xs font-medium text-gray-600">عنوان</span>
                          <input
                            type="text"
                            value={destination.title}
                            onChange={(event) => updateDestination(index, { title: event.target.value })}
                            placeholder="مثلاً گروه مدیران"
                            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-sky-500"
                          />
                        </label>
                        <label className="block lg:col-span-4">
                          <span className="mb-1 block text-xs font-medium text-gray-600">شناسه (ChatId)</span>
                          <input
                            type="text"
                            dir="ltr"
                            value={destination.chatId}
                            onChange={(event) => updateDestination(index, { chatId: event.target.value })}
                            placeholder="@channel یا -100123456789"
                            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-sky-500"
                          />
                        </label>
                        <label className="block lg:col-span-2">
                          <span className="mb-1 block text-xs font-medium text-gray-600">نوع</span>
                          <select
                            value={String(destination.type)}
                            onChange={(event) =>
                              updateDestination(index, {
                                type: Number(event.target.value) as BaleDestinationType,
                              })
                            }
                            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500"
                          >
                            <option value="0">کانال</option>
                            <option value="1">گروه</option>
                          </select>
                        </label>
                        <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:flex-col lg:items-start lg:justify-center">
                          <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700">
                            <input
                              type="checkbox"
                              checked={destination.isEnabled}
                              onChange={(event) => updateDestination(index, { isEnabled: event.target.checked })}
                              className="h-4 w-4"
                            />
                            فعال
                          </label>
                          <button
                            type="button"
                            onClick={() => removeDestination(index)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            حذف
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {baleTestResult && (
                <div className="rounded-2xl border border-gray-200 bg-slate-50/70 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-gray-800">
                      <Send className="h-4 w-4 text-emerald-600" />
                      نتیجه ارسال پیام آزمایشی
                    </h3>
                    <button
                      type="button"
                      onClick={() => setBaleTestResult(null)}
                      className="text-xs font-medium text-slate-500 hover:underline"
                    >
                      پاک کردن
                    </button>
                  </div>
                  {baleTestResult.error ? (
                    <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{baleTestResult.error}</p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-gray-500">
                        متن ارسالی: <span className="text-gray-700">{baleTestResult.message}</span>
                      </p>
                      {baleTestResult.results.map((item, index) => (
                        <div
                          key={`${item.chatId}-${index}`}
                          className="flex items-start justify-between gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-gray-100"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-700">{item.title || item.chatId}</p>
                            <p dir="ltr" className="truncate text-[11px] text-gray-400">{item.chatId}</p>
                            {!item.success && item.error && (
                              <p className="mt-0.5 text-[11px] text-red-600">{item.error}</p>
                            )}
                          </div>
                          {item.success ? (
                            <span className="inline-flex flex-shrink-0 items-center gap-1 text-xs font-medium text-emerald-600">
                              <CheckCircle2 className="h-4 w-4" />
                              موفق
                            </span>
                          ) : (
                            <span className="inline-flex flex-shrink-0 items-center gap-1 text-xs font-medium text-red-600">
                              <XCircle className="h-4 w-4" />
                              ناموفق
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* گزارش جداگانه ارسال به بله */}
      <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800">
              <Bot className="h-5 w-5 text-sky-500" />
              گزارش ارسال به بله
            </h2>
            <p className="mt-0.5 text-sm text-gray-500">
              لاگ جداگانه ارسال اعلان‌ها به گروه‌ها و کانال‌های بله.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefreshBaleLogs}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${baleLogsLoading ? 'animate-spin' : ''}`} />
            بروزرسانی
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-b border-gray-100 bg-slate-50 px-5 py-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-600">نوع رویداد</span>
            <select
              value={baleLogFilter.eventKey}
              onChange={(event) => setBaleLogFilter({ ...baleLogFilter, eventKey: event.target.value })}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500"
            >
              <option value="">همه رویدادها</option>
              {rules.map((rule) => (
                <option key={rule.eventKey} value={rule.eventKey}>
                  {rule.displayName}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-600">وضعیت</span>
            <select
              value={baleLogFilter.status === '' ? '' : String(baleLogFilter.status)}
              onChange={(event) =>
                setBaleLogFilter({
                  ...baleLogFilter,
                  status: event.target.value === '' ? '' : (Number(event.target.value) as SmsDeliveryStatus),
                })
              }
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500"
            >
              <option value="">همه وضعیت‌ها</option>
              <option value="0">ارسال موفق</option>
              <option value="1">ناموفق</option>
              <option value="2">نادیده‌گرفته‌شده</option>
              <option value="3">در انتظار ارسال</option>
            </select>
          </label>
          <PersianDatePicker
            label="از تاریخ"
            value={baleLogFilter.from || null}
            onChange={(iso) => setBaleLogFilter({ ...baleLogFilter, from: iso ?? '' })}
            placeholder="انتخاب تاریخ"
          />
          <PersianDatePicker
            label="تا تاریخ"
            value={baleLogFilter.to || null}
            onChange={(iso) => setBaleLogFilter({ ...baleLogFilter, to: iso ?? '' })}
            placeholder="انتخاب تاریخ"
          />
          <div className="flex items-end xl:col-span-4">
            <button
              type="button"
              onClick={applyBaleLogFilter}
              className="rounded-xl bg-sky-600 px-5 py-2 text-sm font-bold text-white hover:bg-sky-700"
            >
              اعمال فیلتر
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 text-right">زمان ارسال</th>
                <th className="px-4 py-3 text-right">رویداد</th>
                <th className="px-4 py-3 text-right">مقصد</th>
                <th className="px-4 py-3 text-right">وضعیت</th>
                <th className="px-4 py-3 text-right">متن پیام</th>
                <th className="px-4 py-3 text-right">شناسه مرتبط</th>
              </tr>
            </thead>
            <tbody>
              {baleLogs.map((log) => {
                const meta = statusMeta[log.status] ?? statusMeta[3];
                return (
                  <tr key={log.id} className="border-t border-gray-100 align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-gray-400" />
                        {formatJalaliDateTime(log.createdAtUtc)}
                      </span>
                    </td>
                    <td className="px-4 py-3">{log.eventDisplayName}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-800">{log.recipientName || '—'}</div>
                      <div className="text-xs text-gray-400" dir="ltr">
                        {log.recipient}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                      {log.errorMessage && (
                        <div className="mt-1 max-w-xs text-xs text-red-500">{log.errorMessage}</div>
                      )}
                    </td>
                    <td className="max-w-md px-4 py-3">
                      <p className="line-clamp-3 whitespace-pre-wrap text-xs text-gray-600">{log.message}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500" dir="ltr">
                      {log.referenceId || '—'}
                    </td>
                  </tr>
                );
              })}
              {!baleLogsLoading && baleLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-500">
                    هنوز اعلانی به بله ارسال نشده است.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3 text-sm text-gray-600">
          <span>
            مجموع {baleLogsTotal} رکورد — صفحه {baleLogPage} از {totalBalePages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={baleLogPage <= 1 || baleLogsLoading}
              onClick={() => void loadBaleLogs(baleLogPage - 1, baleLogFilter)}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
            >
              قبلی
            </button>
            <button
              type="button"
              disabled={baleLogPage >= totalBalePages || baleLogsLoading}
              onClick={() => void loadBaleLogs(baleLogPage + 1, baleLogFilter)}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
            >
              بعدی
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
