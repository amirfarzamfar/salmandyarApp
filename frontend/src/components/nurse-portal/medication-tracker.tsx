"use client";

import { useState } from "react";
import { Pill, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { KardexTimeline } from "@/features/medications/components/kardex/KardexTimeline";
import { MedicationChangeHistoryTimeline } from "@/features/medications/components/history/MedicationChangeHistoryTimeline";
import { PatientMedicationList } from "@/features/medications/components/patient/PatientMedicationList";
import { MedicationWizard } from "@/features/medications/components/wizard/MedicationWizard";
import { useCreateMedication } from "@/features/medications/hooks/useMedications";
import { MedicationFormData } from "@/features/medications/types";

export function MedicationTracker({ patientId }: { patientId: number }) {
  const [activeTab, setActiveTab] = useState<'schedule' | 'list' | 'history'>('schedule');
  const [showWizard, setShowWizard] = useState(false);
  const { mutateAsync: createMedication } = useCreateMedication();

  const handleCreate = async (data: MedicationFormData) => {
    await createMedication(data);
    setShowWizard(false);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col gap-4 px-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-teal-50 p-2 rounded-xl text-teal-600">
             <Pill className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-black text-gray-800 dark:text-gray-100">مدیریت دارویی</h2>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
          <button
            onClick={() => setShowWizard(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-teal-200 transition-all active:scale-95 hover:bg-teal-700 sm:w-auto sm:py-2"
          >
            <Plus size={18} />
            <span>افزودن دارو</span>
          </button>

          <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-gray-200 bg-gray-100 p-1 dark:border-gray-700 dark:bg-gray-800 sm:flex sm:w-auto">
            <button
              onClick={() => setActiveTab('schedule')}
              className={cn(
                "flex items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-bold transition-all sm:px-4 sm:text-xs sm:tracking-wider",
                activeTab === 'schedule' ? "bg-white dark:bg-gray-700 text-teal-600 dark:text-teal-400 shadow-sm" : "text-gray-400 dark:text-gray-500 hover:text-gray-600"
              )}
            >
              کاردکس (زمان‌بندی)
            </button>
            <button
              onClick={() => setActiveTab('list')}
              className={cn(
                "flex items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-bold transition-all sm:px-4 sm:text-xs sm:tracking-wider",
                activeTab === 'list' ? "bg-white dark:bg-gray-700 text-teal-600 dark:text-teal-400 shadow-sm" : "text-gray-400 dark:text-gray-500 hover:text-gray-600"
              )}
            >
              لیست کلی
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={cn(
                "flex items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-bold transition-all sm:px-4 sm:text-xs sm:tracking-wider",
                activeTab === 'history' ? "bg-white dark:bg-gray-700 text-teal-600 dark:text-teal-400 shadow-sm" : "text-gray-400 dark:text-gray-500 hover:text-gray-600"
              )}
            >
              تاریخچه دارویی
            </button>
          </div>
        </div>
      </div>

      <div className="bg-gray-50/50 rounded-3xl p-1 border border-dashed border-gray-200">
          {activeTab === 'schedule' ? (
            <KardexTimeline patientId={patientId} mode="staff" />
          ) : activeTab === 'list' ? (
            <div className="p-4">
                <PatientMedicationList patientId={patientId} />
            </div>
          ) : (
            <div className="p-4">
                <MedicationChangeHistoryTimeline patientId={patientId} mode="staff" />
            </div>
          )}
      </div>

      {/* Wizard Modal */}
      {showWizard && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
           <MedicationWizard 
             patientId={patientId}
             onSuccess={() => setShowWizard(false)}
             onCancel={() => setShowWizard(false)}
             onSubmit={handleCreate}
           />
        </div>
      )}
    </div>
  );
}
