'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { reportConfigService } from '@/services/report-config.service';
import { nursingReportService } from '@/services/nursing-report.service';
import { NursingReportCatalog, ReportItem, SubmitNursingReportDto } from '@/types/report';
import { toast } from 'react-hot-toast';
import {
  buildItemText,
  buildItemWithSubItems,
  buildReportContent,
  SelectedEntry,
  shouldPrefillValue,
} from '@/lib/nursing-report';

interface Props {
  patientId: number;
  onSuccess: () => void;
  onCancel: () => void;
  reportId?: number; // When provided, the form operates in edit mode
}

export default function NursingReportForm({ patientId, onSuccess, onCancel, reportId }: Props) {
  const isEditMode = typeof reportId === 'number';
  const [catalog, setCatalog] = useState<NursingReportCatalog | null>(null);
  const [selectedScenarioIds, setSelectedScenarioIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [itemValues, setItemValues] = useState<Record<number, string>>({});
  const [generatedReport, setGeneratedReport] = useState('');
  const [isLoadingExisting, setIsLoadingExisting] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, watch, setValue } = useForm<SubmitNursingReportDto>({
    defaultValues: {
      careRecipientId: patientId,
      shift: 'Morning',
      content: ''
    }
  });

  useEffect(() => {
    const loadConfig = async () => {
      const data = await reportConfigService.getCatalog();
      setCatalog(data);

      // Initialize values (فیلدهای اندازه‌گیری پیش‌پر نمی‌شوند)
      const initialValues: Record<number, string> = {};
      data.groups.forEach(group => {
        group.scenarios.forEach(scenario => {
          scenario.items.forEach(item => {
            initialValues[item.id] = shouldPrefillValue(item.inputType) ? (item.defaultValue ?? '') : '';
            item.subItems.forEach(sub => {
              initialValues[sub.id] = shouldPrefillValue(sub.inputType) ? (sub.defaultValue ?? '') : '';
            });
          });
        });
      });
      setItemValues(initialValues);
    };
    loadConfig();
  }, []);

  // In edit mode, load the existing report and populate the form.
  useEffect(() => {
    if (!isEditMode || !reportId || !catalog) return;

    const loadExisting = async () => {
      try {
        setIsLoadingExisting(true);
        const existing = await nursingReportService.getReportById(reportId);

        setValue('shift', existing.shift);
        setValue('content', existing.content);

        const checked: Record<number, boolean> = {};
        const values: Record<number, string> = {};
        existing.items.forEach(it => {
          checked[it.itemId] = it.isChecked;
          values[it.itemId] = it.value;
        });
        setCheckedItems(checked);
        setItemValues(prev => ({ ...prev, ...values }));

        // سناریوهایی که آیتم‌های انتخاب‌شده به آن‌ها تعلق دارند را فعال کن
        const checkedIds = new Set(existing.items.filter(it => it.isChecked).map(it => it.itemId));
        const scenarioIds: number[] = [];
        catalog.groups.forEach(group => {
          group.scenarios.forEach(scenario => {
            const hasChecked = scenario.items.some(item =>
              checkedIds.has(item.id) || item.subItems.some(sub => checkedIds.has(sub.id))
            );
            if (hasChecked) scenarioIds.push(scenario.id);
          });
        });
        setSelectedScenarioIds(scenarioIds);
      } catch (err) {
        console.error('Failed to load report for edit', err);
        toast.error('خطا در بارگذاری گزارش برای ویرایش');
      } finally {
        setIsLoadingExisting(false);
      }
    };
    loadExisting();
  }, [isEditMode, reportId, setValue, catalog]);

  const scenariosFlat = useMemo(
    () => catalog?.groups.flatMap(g => g.scenarios) ?? [],
    [catalog]
  );

  // عناوین آیتم‌های سناریوهای انتخاب‌شده؛ در صورت نبود انتخاب، همه آیتم‌های دسته‌ها نمایش داده می‌شوند.
  const allowedTitles = useMemo(() => {
    if (selectedScenarioIds.length === 0) return null;
    const titles = new Set<string>();
    for (const scenario of scenariosFlat) {
      if (!selectedScenarioIds.includes(scenario.id)) continue;
      for (const item of scenario.items) {
        titles.add((item.title ?? '').trim());
      }
    }
    return titles;
  }, [scenariosFlat, selectedScenarioIds]);

  const itemsByCategory = useMemo(() => {
    const map: Record<number, ReportItem[]> = {};
    for (const category of catalog?.categories ?? []) {
      map[category.id] = (category.items ?? []).filter(
        item => !allowedTitles || allowedTitles.has((item.title ?? '').trim())
      );
    }
    return map;
  }, [catalog, allowedTitles]);

  const filteredGroups = useMemo(() => {
    if (!catalog) return [];
    const q = searchQuery.trim();
    if (!q) return catalog.groups;
    return catalog.groups
      .map(group => ({
        ...group,
        scenarios: group.scenarios.filter(s => s.title.includes(q) || group.title.includes(q)),
      }))
      .filter(group => group.scenarios.length > 0);
  }, [catalog, searchQuery]);

  // Watch for changes to regenerate report
  useEffect(() => {
    generateReport();
  }, [checkedItems, itemValues, selectedScenarioIds, catalog]);

  const generateReport = () => {
    if (!catalog) {
      setGeneratedReport('');
      setValue('content', '');
      return;
    }

    const selected: SelectedEntry[] = [];

    for (const category of catalog.categories) {
      const items = itemsByCategory[category.id] ?? [];
      for (const item of items) {
        if (!checkedItems[item.id]) continue;

        const subTexts = (item.subItems ?? [])
          .filter(sub => checkedItems[sub.id])
          .map(sub => buildItemText(sub, itemValues[sub.id] ?? ''));

        selected.push({
          categoryId: category.id,
          text: buildItemWithSubItems(item, itemValues[item.id] ?? '', subTexts),
        });
      }
    }

    const reportText = buildReportContent(catalog.categories, selected);
    setGeneratedReport(reportText);
    setValue('content', reportText);
  };

  const toggleScenario = (id: number) => {
    setSelectedScenarioIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleItemCheck = (itemId: number, checked: boolean) => {
    setCheckedItems(prev => ({ ...prev, [itemId]: checked }));
  };

  const handleItemValueChange = (itemId: number, value: string) => {
    setItemValues(prev => ({ ...prev, [itemId]: value }));
  };

  const renderValueField = (item: ReportItem, value: string) => {
    const type = (item.inputType || 'text').toLowerCase();
    const className = 'w-full mt-1 text-sm border p-1 rounded';

    if (type === 'textarea') {
      return (
        <textarea
          className={className}
          rows={2}
          value={value}
          onChange={(e) => handleItemValueChange(item.id, e.target.value)}
        />
      );
    }

    const htmlType = type === 'number' ? 'number' : type === 'date' ? 'date' : type === 'time' ? 'time' : type === 'datetime' ? 'datetime-local' : 'text';
    return (
      <input
        type={htmlType}
        className={className}
        value={value}
        onChange={(e) => handleItemValueChange(item.id, e.target.value)}
      />
    );
  };

  const onSubmit = async (data: SubmitNursingReportDto) => {
    const items = Object.keys(checkedItems)
      .filter(key => checkedItems[Number(key)])
      .map(key => ({
        itemId: Number(key),
        isChecked: true,
        value: itemValues[Number(key)] ?? '',
      }));

    const payload: SubmitNursingReportDto = {
      ...data,
      careRecipientId: patientId,
      items
    };

    setIsSubmitting(true);
    try {
      if (isEditMode && reportId) {
        await nursingReportService.updateReport(reportId, payload);
        toast.success('گزارش پرستاری با موفقیت ویرایش شد');
      } else {
        await nursingReportService.createReport(payload);
        toast.success('گزارش پرستاری با موفقیت ثبت شد');
      }
      onSuccess();
    } catch (err: any) {
      const message = err?.response?.data?.error || 'خطا در ذخیره گزارش';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingExisting) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-lg max-w-4xl mx-auto my-4 border flex items-center justify-center min-h-[200px]">
        <p className="text-gray-500">در حال بارگذاری گزارش...</p>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-lg shadow-lg max-w-4xl mx-auto my-4 border">
      <h2 className="text-xl font-bold mb-4">
        {isEditMode ? 'ویرایش گزارش پرستاری' : 'ثبت گزارش پرستاری جدید'}
      </h2>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="flex gap-4 mb-4">
          <div className="w-1/3">
            <label className="block text-sm font-bold mb-1">شیفت</label>
            <select {...register('shift')} className="w-full border p-2 rounded">
              <option value="Morning">صبح</option>
              <option value="Evening">عصر</option>
              <option value="Night">شب</option>
            </select>
          </div>
          <div className="w-2/3">
            <label className="block text-sm font-bold mb-1">جستجوی سناریو</label>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="نام سناریو یا گروه..."
              className="w-full border p-2 rounded"
            />
          </div>
        </div>

        {/* Scenario multi-selector */}
        <div className="mb-4 border rounded p-3 bg-gray-50 max-h-56 overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-bold text-sm">فیلتر اختیاری بر اساس سناریوی مراقبتی</h3>
            {selectedScenarioIds.length > 0 && (
              <span className="text-[11px] bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full font-bold">
                {selectedScenarioIds.length} سناریو
              </span>
            )}
          </div>
          {filteredGroups.map(group => (
            <div key={group.key} className="mb-3">
              <div className="text-[11px] font-bold text-gray-400 mb-1">{group.title}</div>
              <div className="flex flex-wrap gap-2">
                {group.scenarios.map(scenario => {
                  const active = selectedScenarioIds.includes(scenario.id);
                  return (
                    <button
                      type="button"
                      key={scenario.id}
                      onClick={() => toggleScenario(scenario.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                        active
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      {scenario.title}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Checklist */}
          <div className="border rounded p-4 h-96 overflow-y-auto bg-gray-50">
            <h3 className="font-bold mb-2 sticky top-0 bg-gray-50 pb-2 border-b">چک‌لیست مراقبت‌ها</h3>

            {catalog?.categories.map(cat => {
              const items = itemsByCategory[cat.id] ?? [];
              if (items.length === 0) return null;

              return (
                <div key={cat.id} className="mb-4">
                  <h4 className="font-bold text-blue-700 mb-2">{cat.title}</h4>
                  <div className="space-y-2">
                    {items.map(item => (
                      <div key={item.id} className="ml-2">
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            id={`item-${item.id}`}
                            checked={!!checkedItems[item.id]}
                            onChange={(e) => handleItemCheck(item.id, e.target.checked)}
                            className="mt-1.5"
                          />
                          <div className="flex-1">
                            <label htmlFor={`item-${item.id}`} className="font-medium cursor-pointer">{item.title}</label>
                            {checkedItems[item.id] && renderValueField(item, itemValues[item.id] ?? '')}
                          </div>
                        </div>

                        {/* SubItems */}
                        {item.subItems && item.subItems.length > 0 && checkedItems[item.id] && (
                          <div className="ml-6 mt-2 border-r-2 border-gray-300 pr-2 space-y-2">
                            {item.subItems.map(sub => (
                              <div key={sub.id} className="flex items-start gap-2">
                                <input
                                  type="checkbox"
                                  id={`sub-${sub.id}`}
                                  checked={!!checkedItems[sub.id]}
                                  onChange={(e) => handleItemCheck(sub.id, e.target.checked)}
                                  className="mt-1.5"
                                />
                                <div className="flex-1">
                                  <label htmlFor={`sub-${sub.id}`} className="text-sm cursor-pointer">
                                    {sub.title}
                                    {sub.unit ? <span className="text-[10px] text-gray-400"> ({sub.unit})</span> : null}
                                  </label>
                                  {checkedItems[sub.id] && renderValueField(sub, itemValues[sub.id] ?? '')}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Preview */}
          <div className="flex flex-col">
            <h3 className="font-bold mb-2">پیش‌نمایش گزارش</h3>
            <div className="flex-1">
                <textarea
                    {...register('content')}
                    className="w-full h-full border p-4 rounded font-iransans leading-7"
                    placeholder="متن گزارش اینجا تولید می‌شود..."
                />
            </div>
            <p className="text-xs text-gray-500 mt-2">متن بالا به صورت خودکار از گزینه‌های انتخاب‌شده تولید شده و قابل ویرایش است.</p>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onCancel} className="px-6 py-2 border rounded hover:bg-gray-100" disabled={isSubmitting}>انصراف</button>
          <button type="submit" className="px-6 py-2 bg-teal-600 text-white rounded hover:bg-teal-700 font-bold disabled:opacity-60" disabled={isSubmitting}>
            {isSubmitting ? 'در حال ذخیره...' : isEditMode ? 'ذخیره تغییرات' : 'ثبت نهایی گزارش'}
          </button>
        </div>
      </form>
    </div>
  );
}
