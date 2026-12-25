'use client';

import { usePathname } from 'next/navigation';
import GuestRequestWizard from '@/components/requests/GuestRequestWizard';
import ArticleCallbackForm from './ArticleCallbackForm';

/** انواع فرم قابل هیدراته‌شدن داخل محتوای مقاله (هم‌راستا با اکستنشن ویرایشگر). */
export type ArticleFormKind = 'urgent-request' | 'callback';

/**
 * برای هر نشانگر درج‌شده در HTML مقاله، کامپوننت فرم واقعی و ریسپانسیو را رندر می‌کند.
 * محتوای مقاله در صفحهٔ عمومی/پیش‌نمایش با هیدراته‌کردن این کامپوننت به فرم تعاملی تبدیل می‌شود.
 */
export default function EmbeddedArticleForm({ kind }: { kind: ArticleFormKind }) {
  const pathname = usePathname();

  if (kind === 'callback') {
    return <ArticleCallbackForm />;
  }

  return (
    <div className="rt-form-embed rt-form-embed--urgent" aria-label="فرم درخواست فوری پرستاری">
      <GuestRequestWizard source="referral" landingPage={pathname || undefined} />
    </div>
  );
}
