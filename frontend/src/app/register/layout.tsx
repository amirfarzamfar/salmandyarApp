import type { ReactNode } from 'react';
import AuthPageLayout from '@/components/auth/AuthPageLayout';

export const metadata = {
  title: 'ثبت‌نام | سالمندیار',
  description: 'در چند دقیقه در سالمندیار ثبت‌نام کنید و به خدمات تخصصی پرستاری و مراقبت در منزل دسترسی پیدا کنید.',
  robots: { index: false, follow: false, nocache: true },
};

export default function RegisterLayout({ children }: { children: ReactNode }) {
  return <AuthPageLayout>{children}</AuthPageLayout>;
}
