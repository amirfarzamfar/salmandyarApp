'use client';

import { useEffect, useMemo, useState } from 'react';
import { reportConfigService } from '@/services/report-config.service';
import {
  ReportCategory,
  ReportScenario,
  ReportScenarioGroup,
  ReportItem,
} from '@/types/report';

const INPUT_TYPES = [
  { value: 'text', label: 'متن کوتاه' },
  { value: 'textarea', label: 'متن بلند' },
  { value: 'number', label: 'عدد' },
  { value: 'date', label: 'تاریخ' },
  { value: 'time', label: 'ساعت' },
  { value: 'datetime', label: 'تاریخ و ساعت' },
];

export default function ScenarioManager() {
  const [groups, setGroups] = useState<ReportScenarioGroup[]>([]);
  const [categories, setCategories] = useState<ReportCategory[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadScenarios = async () => {
    setLoading(true);
    try {
      const data = await reportConfigService.getScenarios();
      setGroups(data);
    } catch (error: any) {
      alert('خطا در بارگذاری سناریوها: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await reportConfigService.getCategories();
      setCategories(data);
    } catch (error: any) {
      console.error('Error loading categories', error);
    }
  };

  useEffect(() => {
    loadScenarios();
    loadCategories();
  }, []);

  const scenarios = useMemo(
    () => groups.flatMap(g => g.scenarios.map(s => ({ ...s, groupKey: g.key, groupTitle: g.title }))),
    [groups]
  );

  const selected = useMemo(
    () => scenarios.find(s => s.id === selectedId) ?? null,
    [scenarios, selectedId]
  );

  const filteredGroups = useMemo(() => {
    const q = search.trim();
    if (!q) return groups;
    return groups
      .map(g => ({ ...g, scenarios: g.scenarios.filter(s => s.title.includes(q) || g.title.includes(q)) }))
      .filter(g => g.scenarios.length > 0);
  }, [groups, search]);

  const handleCreateScenario = async () => {
    const title = prompt('عنوان سناریوی جدید:');
    if (!title) return;
    const groupKey = prompt('کلید گروه (مثال G1):', 'CUSTOM') || 'CUSTOM';
    const groupTitle = prompt('عنوان گروه:', 'سایر سناریوها') || 'سایر سناریوها';
    const orderStr = prompt('ترتیب نمایش:', '100') || '100';
    try {
      const created = await reportConfigService.createScenario({
        title,
        groupKey,
        groupTitle,
        order: Number(orderStr) || 100,
        isActive: true,
      });
      await loadScenarios();
      setSelectedId(created.id);
    } catch (error: any) {
      alert('خطا در ایجاد سناریو: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleEditScenario = async (scenario: ReportScenario) => {
    const title = prompt('عنوان سناریو:', scenario.title);
    if (title === null) return;
    const groupTitle = prompt('عنوان گروه:', scenario.groupTitle);
    if (groupTitle === null) return;
    const orderStr = prompt('ترتیب نمایش:', String(scenario.order));
    if (orderStr === null) return;
    try {
      await reportConfigService.updateScenario(scenario.id, {
        title,
        groupKey: scenario.groupKey,
        groupTitle,
        order: Number(orderStr) || scenario.order,
        isActive: scenario.isActive,
      });
      await loadScenarios();
    } catch (error: any) {
      alert('خطا در ویرایش سناریو: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleDeleteScenario = async (scenario: ReportScenario) => {
    if (!confirm(`حذف سناریوی «${scenario.title}»؟`)) return;
    try {
      await reportConfigService.deleteScenario(scenario.id);
      if (selectedId === scenario.id) setSelectedId(null);
      await loadScenarios();
    } catch (error: any) {
      alert('خطا در حذف سناریو: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleAddItem = async () => {
    if (!selected) return;
    if (categories.length === 0) {
      alert('ابتدا باید حداقل یک دسته‌بندی گزارش وجود داشته باشد.');
      return;
    }
    const title = prompt('عنوان آیتم:');
    if (!title) return;
    const catStr = prompt(
      `شناسه دسته‌بندی (${categories.map(c => `${c.id}=${c.title}`).join(' ، ')}):`,
      String(categories[0].id)
    );
    if (catStr === null) return;
    const categoryId = Number(catStr) || categories[0].id;
    const defaultValue = prompt('مقدار پیش‌فرض (برای فیلدهای اندازه‌گیری خالی بگذارید):', '') || '';
    const inputType = prompt('نوع ورودی (text/textarea/number/date/time/datetime):', 'text') || 'text';
    const unit = prompt('واحد (اختیاری):', '') || '';
    const orderStr = prompt('ترتیب:', '1') || '1';
    try {
      await reportConfigService.createItem({
        categoryId,
        title,
        defaultValue,
        order: Number(orderStr) || 1,
        scenarioId: selected.id,
        inputType,
        unit: unit || undefined,
      });
      await reloadSelected();
    } catch (error: any) {
      alert('خطا در افزودن آیتم: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleAddSubItem = async (parent: ReportItem) => {
    if (!selected) return;
    const title = prompt('عنوان زیرآیتم:');
    if (!title) return;
    const defaultValue = prompt('مقدار پیش‌فرض:', '') || '';
    const inputType = prompt('نوع ورودی (text/textarea/number/date/time/datetime):', 'text') || 'text';
    const unit = prompt('واحد (اختیاری):', '') || '';
    try {
      await reportConfigService.createItem({
        categoryId: parent.categoryId,
        title,
        defaultValue,
        order: (parent.subItems?.length ?? 0) + 1,
        parentId: parent.id,
        scenarioId: selected.id,
        inputType,
        unit: unit || undefined,
      });
      await reloadSelected();
    } catch (error: any) {
      alert('خطا در افزودن زیرآیتم: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleEditItem = async (item: ReportItem) => {
    const title = prompt('عنوان آیتم:', item.title);
    if (title === null) return;
    const defaultValue = prompt('مقدار پیش‌فرض:', item.defaultValue);
    if (defaultValue === null) return;
    const inputType = prompt('نوع ورودی:', item.inputType || 'text');
    if (inputType === null) return;
    const unit = prompt('واحد:', item.unit || '');
    if (unit === null) return;
    try {
      await reportConfigService.updateItem(item.id, {
        title,
        defaultValue,
        order: item.order,
        isActive: item.isActive,
        inputType,
        unit,
      });
      await reloadSelected();
    } catch (error: any) {
      alert('خطا در ویرایش آیتم: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleDeleteItem = async (item: ReportItem) => {
    if (!confirm(`حذف آیتم «${item.title}»؟`)) return;
    try {
      await reportConfigService.deleteItem(item.id);
      await reloadSelected();
    } catch (error: any) {
      alert('خطا در حذف آیتم: ' + (error.response?.data?.message || error.message));
    }
  };

  const reloadSelected = async () => {
    await loadScenarios();
  };

  const categoryTitle = (id: number) => categories.find(c => c.id === id)?.title ?? `دسته ${id}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Scenario list */}
      <div className="lg:col-span-1 border rounded-lg p-4 bg-white">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-sm">سناریوهای مراقبتی</h2>
          <button
            onClick={handleCreateScenario}
            className="text-xs px-3 py-1 rounded bg-teal-600 text-white font-bold"
          >
            سناریوی جدید
          </button>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجو..."
          className="w-full border p-2 rounded mb-3 text-sm"
        />

        {loading ? (
          <p className="text-sm text-gray-500">در حال بارگذاری...</p>
        ) : (
          <div className="space-y-3 max-h-[65vh] overflow-y-auto">
            {filteredGroups.map(group => (
              <div key={group.key}>
                <div className="text-[11px] font-bold text-gray-400 mb-1">{group.title}</div>
                <div className="space-y-1">
                  {group.scenarios.map(scenario => (
                    <button
                      key={scenario.id}
                      onClick={() => setSelectedId(scenario.id)}
                      className={`w-full text-right px-3 py-2 rounded text-sm border transition-all ${
                        selectedId === scenario.id
                          ? 'bg-teal-50 border-teal-400 text-teal-700 font-bold'
                          : 'bg-white border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {scenario.title}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scenario details */}
      <div className="lg:col-span-2 border rounded-lg p-4 bg-white">
        {!selected ? (
          <p className="text-sm text-gray-500">یک سناریو را از فهرست انتخاب کنید.</p>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-bold text-base">{selected.title}</h2>
                <p className="text-[11px] text-gray-400">{selected.groupTitle} — کد: {selected.code}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleEditScenario(selected)} className="text-xs px-3 py-1 rounded border">ویرایش</button>
                <button onClick={() => handleDeleteScenario(selected)} className="text-xs px-3 py-1 rounded border text-red-600">حذف</button>
              </div>
            </div>

            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-sm">آیتم‌های سناریو</h3>
              <button onClick={handleAddItem} className="text-xs px-3 py-1 rounded bg-teal-600 text-white font-bold">
                افزودن آیتم
              </button>
            </div>

            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
              {categories.map(cat => {
                const catItems = selected.items.filter(i => i.categoryId === cat.id && i.parentId === null);
                if (catItems.length === 0) return null;
                return (
                  <div key={cat.id}>
                    <div className="text-xs font-bold text-blue-700 mb-1">{cat.title}</div>
                    <div className="space-y-2">
                      {catItems.map(item => (
                        <div key={item.id} className="border rounded p-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                              <div className="text-sm font-medium">
                                {item.title}
                                {item.inputType && item.inputType !== 'text' ? (
                                  <span className="text-[10px] text-gray-400 mr-1">[{item.inputType}{item.unit ? ` - ${item.unit}` : ''}]</span>
                                ) : null}
                              </div>
                              {item.defaultValue ? (
                                <div className="text-[11px] text-gray-500 mt-0.5">{item.defaultValue}</div>
                              ) : null}
                            </div>
                            <div className="flex gap-1">
                              <button onClick={() => handleAddSubItem(item)} className="text-[10px] px-2 py-0.5 rounded border">+ زیرآیتم</button>
                              <button onClick={() => handleEditItem(item)} className="text-[10px] px-2 py-0.5 rounded border">ویرایش</button>
                              <button onClick={() => handleDeleteItem(item)} className="text-[10px] px-2 py-0.5 rounded border text-red-600">حذف</button>
                            </div>
                          </div>

                          {item.subItems?.length > 0 && (
                            <div className="mt-2 mr-4 border-r-2 border-gray-200 pr-2 space-y-1">
                              {item.subItems.map(sub => (
                                <div key={sub.id} className="flex items-center justify-between gap-2">
                                  <div className="text-[12px] text-gray-600">
                                    {sub.title}
                                    {sub.unit ? <span className="text-[10px] text-gray-400"> ({sub.unit})</span> : null}
                                  </div>
                                  <div className="flex gap-1">
                                    <button onClick={() => handleEditItem(sub)} className="text-[10px] px-2 py-0.5 rounded border">ویرایش</button>
                                    <button onClick={() => handleDeleteItem(sub)} className="text-[10px] px-2 py-0.5 rounded border text-red-600">حذف</button>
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

              {selected.items.length === 0 && (
                <p className="text-sm text-gray-500">هنوز آیتمی برای این سناریو ثبت نشده است.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
