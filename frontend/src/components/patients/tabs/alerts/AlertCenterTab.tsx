'use client';

import { useState } from 'react';
import {
  LayoutDashboard,
  Layers,
  SlidersHorizontal,
  Users,
  MessagesSquare,
  Send,
  History,
  BellRing,
  ClipboardList,
  HeartPulse,
  Pill,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import OverviewSection from './OverviewSection';
import TemplatesSection from './TemplatesSection';
import RulesSection from './RulesSection';
import RecipientsSection from './RecipientsSection';
import MessageBankSection from './MessageBankSection';
import FamilyMessageSection from './FamilyMessageSection';
import HistorySection from './HistorySection';
import ServicesSection from './ServicesSection';
import VitalSignsSection from './VitalSignsSection';
import MedicationNotificationsSection from './MedicationNotificationsSection';

type SectionId =
  | 'overview'
  | 'services'
  | 'vitalSigns'
  | 'medications'
  | 'templates'
  | 'rules'
  | 'recipients'
  | 'messages'
  | 'family'
  | 'history';

const sections: { id: SectionId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'نمای کلی', icon: LayoutDashboard },
  { id: 'services', label: 'اعلان خدمات', icon: ClipboardList },
  { id: 'vitalSigns', label: 'اعلان علائم حیاتی', icon: HeartPulse },
  { id: 'medications', label: 'اعلان داروها', icon: Pill },
  { id: 'templates', label: 'الگوهای بیمار', icon: Layers },
  { id: 'rules', label: 'تنظیم قوانین', icon: SlidersHorizontal },
  { id: 'recipients', label: 'مدیریت گیرندگان', icon: Users },
  { id: 'messages', label: 'بانک پیام‌ها', icon: MessagesSquare },
  { id: 'family', label: 'ارسال پیام به خانواده', icon: Send },
  { id: 'history', label: 'تاریخچه اعلان‌ها', icon: History },
];

export default function AlertCenterTab({ patientId }: { patientId: number }) {
  const [active, setActive] = useState<SectionId>('overview');

  return (
    <div className="space-y-4">
      {/* هدر ماژول */}
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-teal-50 p-2.5 text-teal-600">
            <BellRing className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-gray-800">مرکز مدیریت هشدار و ارتباطات بیمار</h2>
            <p className="text-xs font-medium text-gray-500">قوانین هشدار، گیرندگان، الگوهای پیام و تاریخچه‌ی اعلان‌ها</p>
          </div>
        </div>
      </div>

      {/* ناوبری داخلی — موبایل‌محور */}
      <div className="rounded-2xl border border-gray-100 bg-white p-2 shadow-sm">
        <nav className="-mx-1 flex gap-1 overflow-x-auto whitespace-nowrap scrollbar-hide" aria-label="بخش‌های مرکز هشدار">
          {sections.map((section) => {
            const Icon = section.icon;
            const isActive = active === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setActive(section.id)}
                className={cn(
                  'flex flex-shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors',
                  isActive ? 'bg-teal-50 text-teal-700' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                )}
              >
                <Icon className={cn('h-4 w-4', isActive ? 'text-teal-600' : 'text-gray-400')} />
                {section.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* محتوای بخش انتخاب‌شده */}
      <div className="animate-in fade-in duration-300">
        {active === 'overview' && <OverviewSection patientId={patientId} onNavigate={(s) => setActive(s as SectionId)} />}
        {active === 'services' && <ServicesSection patientId={patientId} />}
        {active === 'vitalSigns' && <VitalSignsSection patientId={patientId} />}
        {active === 'medications' && <MedicationNotificationsSection patientId={patientId} />}
        {active === 'templates' && <TemplatesSection patientId={patientId} />}
        {active === 'rules' && <RulesSection patientId={patientId} />}
        {active === 'recipients' && <RecipientsSection patientId={patientId} />}
        {active === 'messages' && <MessageBankSection patientId={patientId} />}
        {active === 'family' && <FamilyMessageSection patientId={patientId} />}
        {active === 'history' && <HistorySection patientId={patientId} />}
      </div>
    </div>
  );
}
