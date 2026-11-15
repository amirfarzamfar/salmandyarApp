'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowRight, Loader2 } from 'lucide-react';
import AdListingForm from '@/components/admin/ads/AdListingForm';
import { Button } from '@/components/ui/Button';
import { adAdminService } from '@/services/ad-admin.service';
import type { AdListingDetailsDto, CreateAdListingPayload } from '@/types/ad';

export default function EditAdListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [listing, setListing] = useState<AdListingDetailsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await adAdminService.getListing(id);
        setListing(res);
      } catch (e) {
        console.error(e);
        toast.error('دریافت اطلاعات آگهی انجام نشد');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id]);

  const handleSubmit = async (payload: CreateAdListingPayload) => {
    setSubmitting(true);
    try {
      await adAdminService.updateListing(id, payload);
      toast.success('آگهی با موفقیت ویرایش شد');
      router.push('/dashboard/admin/ads/listings');
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'ویرایش آگهی انجام نشد');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ویرایش آگهی</h1>
          <p className="mt-1 text-sm text-slate-500">به‌روزرسانی اطلاعات آگهی</p>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/admin/ads/listings">
            <ArrowRight className="h-4 w-4" />
            بازگشت به فهرست
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-24 text-slate-500 shadow-sm">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : !listing ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-slate-500">آگهی مورد نظر یافت نشد یا دسترسی امکان‌پذیر نیست.</p>
          <div className="mt-4">
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/admin/ads/listings">بازگشت به فهرست</Link>
            </Button>
          </div>
        </div>
      ) : (
        <AdListingForm
          initial={listing}
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={() => router.push('/dashboard/admin/ads/listings')}
        />
      )}
    </div>
  );
}
