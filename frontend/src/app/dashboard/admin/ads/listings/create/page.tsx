'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowRight } from 'lucide-react';
import AdListingForm from '@/components/admin/ads/AdListingForm';
import { Button } from '@/components/ui/Button';
import { adAdminService } from '@/services/ad-admin.service';
import type { CreateAdListingPayload } from '@/types/ad';

export default function CreateAdListingPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (payload: CreateAdListingPayload) => {
    setSubmitting(true);
    try {
      await adAdminService.createListing(payload);
      toast.success('آگهی با موفقیت ثبت شد');
      router.push('/dashboard/admin/ads/listings');
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'ثبت آگهی انجام نشد');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ثبت آگهی جدید</h1>
          <p className="mt-1 text-sm text-slate-500">ایجاد آگهی در چند مرحله</p>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/admin/ads/listings">
            <ArrowRight className="h-4 w-4" />
            بازگشت به فهرست
          </Link>
        </Button>
      </div>

      <AdListingForm
        submitting={submitting}
        onSubmit={handleSubmit}
        onCancel={() => router.push('/dashboard/admin/ads/listings')}
      />
    </div>
  );
}
