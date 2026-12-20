import type { ReactNode } from 'react';
import AuthPageLayout from '@/components/auth/AuthPageLayout';

export const metadata = {
  title: 'بازیابی رمز عبور | سالمندیار',
  description: 'بازیابی رمز عبور حساب کاربری سالمندیار با شماره موبایل یا ایمیل.',
  robots: { index: false, follow: false, nocache: true },
};

export default function ForgotPasswordLayout({ children }: { children: ReactNode }) {
  return <AuthPageLayout>{children}</AuthPageLayout>;
}
