'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { assessmentService } from '@/services/assessment.service';
import { AssessmentForm, SubmitAssessmentDto } from '@/types/assessment';
import AssessmentTaker from '@/components/assessments/AssessmentTaker';
import Swal from 'sweetalert2';

export default function TakeAssignedAssessmentPage() {
  const params = useParams();
  const router = useRouter();
  const [form, setForm] = useState<AssessmentForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (params.id) {
      loadForm(Number(params.id));
    }
  }, [params.id]);

  const loadForm = async (formId: number) => {
    try {
      const data = await assessmentService.getFormById(formId);
      setForm(data);
    } catch (error) {
      console.error('Failed to load assessment form', error);
      Swal.fire('خطا', 'دریافت اطلاعات آزمون با مشکل مواجه شد', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (data: SubmitAssessmentDto) => {
    setSubmitting(true);
    try {
      await assessmentService.submitAssessment(data);
      await Swal.fire({
        icon: 'success',
        title: 'ثبت موفق',
        text: 'پاسخ‌های شما با موفقیت ثبت شد.',
        confirmButtonText: 'بازگشت به آزمون‌های من',
        confirmButtonColor: '#0d9488',
      });
      router.push('/dashboard/my-assessments');
    } catch (error) {
      console.error('Submission failed', error);
      Swal.fire('خطا', 'ثبت پاسخ‌ها با مشکل مواجه شد', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-teal-600"></div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="py-12 text-center">
        <p className="text-slate-500">آزمون مورد نظر یافت نشد.</p>
      </div>
    );
  }

  return (
    <AssessmentTaker form={form} onSubmit={handleSubmit} loading={submitting} />
  );
}
