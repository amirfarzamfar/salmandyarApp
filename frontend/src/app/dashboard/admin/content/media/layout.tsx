import type { ReactNode } from 'react';
import { MediaConfirmProvider } from '@/components/media/MediaConfirm';

/** چیدمان بخش مدیریت رسانه: فراهم‌کنندهٔ مودال تأیید مشترک برای همهٔ زیرصفحه‌ها. */
export default function MediaLayout({ children }: { children: ReactNode }) {
  return <MediaConfirmProvider>{children}</MediaConfirmProvider>;
}
