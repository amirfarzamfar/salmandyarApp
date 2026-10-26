'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { assessmentService } from '@/services/assessment.service';
import { userEvaluationService } from '@/services/user-evaluation.service';
import { AssessmentForm, SubmitAssessmentDto } from '@/types/assessment';
import AssessmentTaker from '@/components/assessments/AssessmentTaker';
import Swal from 'sweetalert2';
import { PageHeader } from '@/components/navigation/PageHeader';
import { getPanelNavigation } from '@/components/navigation/panel-navigation';

function PatientAssessmentDetailContent() {
  const { id } = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const nav = getPanelNavigation("portal", pathname);
  const searchParams = useSearchParams();
  const source = searchParams.get('source');
  const [form, setForm] = useState<AssessmentForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (id) loadForm(Number(id));
  }, [id]);

  const loadForm = async (formId: number) => {
    try {
      const data = await assessmentService.getFormById(formId);
      setForm(data);
    } catch (error) {
      console.error('Failed to load form:', error);
      Swal.fire('خطا', 'دریافت اطلاعات آزمون با مشکل مواجه شد', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (data: SubmitAssessmentDto) => {
    setSubmitting(true);
    try {
      if (source === 'user-eval') {
          await userEvaluationService.submitEvaluation(data);
      } else {
          await assessmentService.submitAssessment(data);
      }
      
      await Swal.fire({
        icon: 'success',
        title: 'ثبت موفق',
        text: 'پاسخ‌های شما با موفقیت ثبت شد. با تشکر از همکاری شما.',
        confirmButtonText: 'بازگشت به لیست',
        confirmButtonColor: '#4f46e5' // Indigo for patients
      });
      
      router.push('/portal/assessments');
    } catch (error) {
      console.error('Submission failed:', error);
      Swal.fire('خطا', 'ثبت پاسخ‌ها با مشکل مواجه شد', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">آزمون مورد نظر یافت نشد.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={form.title}
        description="پاسخ‌های خود را تکمیل کنید و در پایان نتیجه را ثبت کنید."
        backHref={nav.backHref || "/portal/assessments"}
        backLabel="بازگشت به آزمون‌ها"
        breadcrumbs={nav.breadcrumbs}
        className="hidden sm:flex"
      />
      <AssessmentTaker 
        form={form} 
        onSubmit={handleSubmit} 
        loading={submitting} 
      />
    </div>
  );
}

export default function PatientAssessmentDetailPage() {
  return (
    <Suspense fallback={null}>
      <PatientAssessmentDetailContent />
    </Suspense>
  );
}
