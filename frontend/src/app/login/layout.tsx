import type { ReactNode } from 'react';
import AuthPageLayout from '@/components/auth/AuthPageLayout';

export const metadata = {
  title: 'ورود به حساب کاربری | سالمندیار',
  description: 'ورود به حساب کاربری سالمندیار؛ پلتفرم خدمات پرستاری و مراقبت در منزل.',
  robots: { index: false, follow: false, nocache: true },
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return <AuthPageLayout>{children}</AuthPageLayout>;
}
