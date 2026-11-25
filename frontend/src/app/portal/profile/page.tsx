'use client';

import { useRouter } from 'next/navigation';
import { useUser } from '@/components/auth/UserContext';
import { Edit, Loader2 } from 'lucide-react';
import PatientProfileTab from '@/components/patients/tabs/PatientProfileTab';
import Link from 'next/link';

export default function MyProfilePage() {
  const router = useRouter();
  const { user, loading } = useUser();

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Loader2 className="w-10 h-10 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!user) {
    router.push('/login');
    return null;
  }

  return (
    <div
      className="mx-auto max-w-6xl px-4 pb-8 sm:px-6"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">پرونده پزشکی من</h1>
          <p className="text-sm text-gray-500 mt-1">مشاهده اطلاعات جامع درمانی شما</p>
        </div>
        <Link href="/portal/profile-wizard" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-50 px-4 py-2 text-sm font-bold text-teal-700 transition-colors hover:bg-teal-100">
            <Edit className="w-4 h-4" />
            ویرایش
        </Link>
      </div>

      <PatientProfileTab userId={user.id} />
    </div>
  );
}
