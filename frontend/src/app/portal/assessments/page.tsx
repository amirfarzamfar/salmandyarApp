'use client';

import { useEffect, useState } from 'react';
import { assessmentService } from '@/services/assessment.service';
import { AssessmentForm, AssessmentType } from '@/types/assessment';
import { ClipboardCheck, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function PatientAssessmentsPage() {
  const [forms, setForms] = useState<AssessmentForm[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    assessmentService.getAvailableExams(AssessmentType.SeniorAssessment)
      .then(setForms)
      .catch((error) => console.error('Failed to load assessments:', error))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-8 sm:px-6">
      <header className="rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
        <h1 className="text-xl font-bold text-gray-800">ارزیابی‌های سلامت</h1>
        <p className="text-gray-500 text-sm mt-1">لیست پرسشنامه‌های فعال برای شما</p>
      </header>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
        </div>
      ) : forms.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-gray-300">
          <p className="text-gray-500">در حال حاضر آزمونی برای شما تعریف نشده است.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {forms.map((form) => (
            <Link 
              key={form.id} 
              href={`/portal/assessments/${form.id}`}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-teal-300 sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                   <ClipboardCheck size={24} />
                </div>
                <div className="min-w-0">
                    <h3 className="font-bold text-gray-800 text-lg group-hover:text-teal-700 transition-colors">
                    {form.title}
                    </h3>
                    <p className="text-sm text-gray-500 line-clamp-1 max-w-[200px] md:max-w-none">
                    {form.description || 'بدون توضیحات'}
                    </p>
                </div>
              </div>
              <ArrowLeft size={20} className="shrink-0 text-gray-400 group-hover:text-teal-700 transition-colors" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
