'use client';

import Link from 'next/link';
import { Plus, ClipboardList, Activity, Trash2, Edit, Power, Users, UserPlus } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { assessmentService } from '@/services/assessment.service';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import { useState } from 'react';
import { AssignExamToUsersModal } from '@/components/admin/assessments/AssignExamToUsersModal';
import { AssessmentForm, AssessmentFormWorkflow, AssessmentType } from '@/types/assessment';
import { roleTranslations } from '@/utils/role-translation';

const workflowLabels: Record<number, string> = {
  [AssessmentFormWorkflow.Assessment]: 'آزمون / ارزیابی',
  [AssessmentFormWorkflow.UserEvaluation]: 'ارزیابی کاربر',
  [AssessmentFormWorkflow.HomeCareRequest]: 'درخواست خدمت در منزل',
  [AssessmentFormWorkflow.Checklist]: 'چک‌لیست',
  [AssessmentFormWorkflow.SatisfactionSurvey]: 'نظرسنجی رضایت',
  [AssessmentFormWorkflow.GuestServiceRequest]: 'درخواست بدون ثبت‌نام (لندینگ)',
  [AssessmentFormWorkflow.HealthTestPublic]: 'تست سلامت سالمندان (عمومی)',
};

export default function AssessmentsListPage() {
  const queryClient = useQueryClient();
  const [assignModalData, setAssignModalData] = useState<{id: number, title: string} | null>(null);

  const { data: forms, isLoading } = useQuery({
    queryKey: ['assessments'],
    queryFn: assessmentService.getAllForms,
  });

  const deleteMutation = useMutation({
    mutationFn: assessmentService.deleteForm,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessments'] });
      toast.success('آزمون حذف شد');
    },
    onError: () => toast.error('خطا در حذف آزمون')
  });

  const toggleMutation = useMutation({
    mutationFn: assessmentService.toggleForm,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessments'] });
      toast.success('وضعیت تغییر کرد');
    },
    onError: () => toast.error('خطا در تغییر وضعیت')
  });

  const handleDelete = (id: number) => {
    Swal.fire({
      title: 'آیا مطمئن هستید؟',
      text: "این عملیات قابل بازگشت نیست!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'بله، حذف کن',
      cancelButtonText: 'انصراف',
      background: '#1e293b',
      color: '#fff'
    }).then((result) => {
      if (result.isConfirmed) {
        deleteMutation.mutate(id);
      }
    });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <ClipboardList className="text-teal-400" />
          مدیریت آزمون‌ها
        </h1>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link
            href="/dashboard/admin/assessments/user-assignments"
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white transition-colors hover:bg-blue-700"
          >
            <Users size={18} />
            تخصیص به کاربران
          </Link>
          <Link
            href="/dashboard/admin/assessments/create"
            className="flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-white transition-colors hover:bg-teal-600"
          >
            <Plus size={18} />
            آزمون جدید
          </Link>
        </div>
      </div>

      {isLoading ? (
          <div className="text-center text-slate-400 mt-10">در حال بارگذاری...</div>
      ) : forms && forms.length === 0 ? (
          <div className="text-center text-slate-500 mt-10 bg-slate-800 p-10 rounded-xl border border-slate-700">
              هیچ آزمونی یافت نشد. اولین آزمون را ایجاد کنید!
          </div>
      ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {forms?.map((form: AssessmentForm) => (
                <div key={form.id} className="bg-slate-800 p-6 rounded-xl border border-slate-700 hover:border-teal-500/50 transition-all group relative">
                    <div className="flex justify-between items-start mb-4">
                        <div className={`p-3 rounded-lg transition-colors ${
                            form.workflow === AssessmentFormWorkflow.HealthTestPublic 
                                ? 'bg-rose-500/10 text-rose-400' 
                                : form.type === 0 
                                    ? 'bg-blue-500/10 text-blue-400' 
                                    : 'bg-purple-500/10 text-purple-400'
                        }`}>
                            {form.workflow === AssessmentFormWorkflow.HealthTestPublic ? <Activity size={24} /> : form.type === 0 ? <Activity size={24} /> : <ClipboardList size={24} />}
                        </div>
                        <div className="flex items-center gap-2">
                            {form.workflow === AssessmentFormWorkflow.HealthTestPublic && (
                                <span className="text-xs font-bold px-3 py-1 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-500/20">
                                    عمومی
                                </span>
                            )}
                            <button 
                                onClick={() => toggleMutation.mutate(form.id)}
                                className={`text-xs font-medium px-2 py-1 rounded-full border transition-colors ${
                                    form.isActive 
                                    ? 'bg-green-500/10 text-green-400 border-green-500/20 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20' 
                                    : 'bg-slate-700 text-slate-400 border-slate-600 hover:bg-green-500/10 hover:text-green-400'
                                }`}
                            >
                                {form.isActive ? 'فعال' : 'غیرفعال'}
                            </button>
                        </div>
                    </div>
                    
                    <h3 className="text-lg font-bold text-white mb-2">{form.title}</h3>
                    <p className="text-sm text-slate-400 mb-4 line-clamp-2 min-h-[40px]">
                        {form.description || 'بدون توضیحات'}
                    </p>
                    
                    <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-700 pt-4 mb-4">
                        <span>{form.questions?.length || 0} سوال</span>
                        <span>{workflowLabels[form.workflow] || 'بدون workflow'}</span>
                    </div>

                    <div className="mb-4 flex flex-wrap gap-2">
                      {(form.targetTypes?.length ? form.targetTypes : [form.type]).map((type) => (
                        <span key={`${form.id}-${type}`} className="rounded-full bg-slate-700 px-2.5 py-1 text-[11px] text-slate-200">
                          {roleTranslations[AssessmentType[type]] || AssessmentType[type]}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={() => setAssignModalData({ id: form.id, title: form.title })}
                            className="flex-1 min-w-[7rem] rounded-lg bg-blue-600/10 py-2 text-center text-sm text-blue-400 transition-colors hover:bg-blue-600/20 flex items-center justify-center gap-2"
                            title="تخصیص به کاربران"
                        >
                            <UserPlus size={16} /> تخصیص
                        </button>
                        <Link 
                            href={`/dashboard/admin/assessments/${form.id}/edit`}
                            className="flex-1 min-w-[7rem] rounded-lg bg-slate-700 py-2 text-center text-sm text-white transition-colors hover:bg-slate-600 flex items-center justify-center gap-2"
                        >
                            <Edit size={16} /> ویرایش
                        </Link>
                        <button 
                            onClick={() => handleDelete(form.id)}
                            className="px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                        >
                            <Trash2 size={18} />
                        </button>
                    </div>
                </div>
            ))}
          </div>
      )}

      {assignModalData && (
        <AssignExamToUsersModal
            formId={assignModalData.id}
            formTitle={assignModalData.title}
            isOpen={true}
            onClose={() => setAssignModalData(null)}
            onSuccess={() => {
                setAssignModalData(null);
                // Optionally refresh something if needed
            }}
        />
      )}
    </div>
  );
}
