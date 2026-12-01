'use client';

import { useState } from 'react';
import ReportConfigManager from './ReportConfigManager';
import ScenarioManager from './ScenarioManager';

type TabKey = 'categories' | 'scenarios';

export default function ReportConfigTabs() {
  const [tab, setTab] = useState<TabKey>('scenarios');

  return (
    <div className="p-4">
      <div className="flex gap-2 mb-4 border-b">
        <button
          onClick={() => setTab('scenarios')}
          className={`px-4 py-2 text-sm font-bold border-b-2 transition-all ${
            tab === 'scenarios' ? 'border-teal-600 text-teal-700' : 'border-transparent text-gray-500'
          }`}
        >
          سناریوهای مراقبتی
        </button>
        <button
          onClick={() => setTab('categories')}
          className={`px-4 py-2 text-sm font-bold border-b-2 transition-all ${
            tab === 'categories' ? 'border-teal-600 text-teal-700' : 'border-transparent text-gray-500'
          }`}
        >
          دسته‌بندی‌ها و آیتم‌ها
        </button>
      </div>

      {tab === 'scenarios' ? <ScenarioManager /> : <ReportConfigManager />}
    </div>
  );
}
