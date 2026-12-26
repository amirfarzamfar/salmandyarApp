'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Lock, MessageSquareMore, Phone, Send } from 'lucide-react';
import { useUser } from '@/components/auth/UserContext';
import { AdMarketplaceRequestButton } from '@/components/ads/marketplace/AdMarketplaceRequestButton';
import { AuthModal } from '@/components/auth/AuthModal';
import { AdChatModal } from '@/components/ads/ad-detail/AdChatModal';
import { adPublicService } from '@/services/ad-public.service';
import { buildBaleLink } from '@/lib/ads';

interface AdContactInfo {
  baleLink: string | null;
  publicPhone: string | null;
}

/**
 * واکشی اطلاعات تماس واقعی آگهی برای کاربر وارد‌شده.
 * سرور برای کاربر مهمان این فیلدها را پنهان می‌کند؛ بنابراین مقدار واقعی فقط پس از
 * احراز هویت و با همان API عمومی (همراه توکن) گرفته می‌شود.
 */
function useAdContactInfo(adListingId: string, enabled: boolean) {
  const [info, setInfo] = useState<AdContactInfo | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    adPublicService
      .getById(adListingId)
      .then((detail) => {
        if (!active) return;
        setInfo({
          baleLink: buildBaleLink(detail.baleUsername),
          publicPhone:
            detail.isContactPhonePublic && detail.publicPhone ? detail.publicPhone : null,
        });
      })
      .catch(() => {
        if (active) setInfo({ baleLink: null, publicPhone: null });
      });
    return () => {
      active = false;
    };
  }, [adListingId, enabled]);

  return info;
}

const EMPTY_CONTACT_MESSAGE =
  'اطلاعات تماس مستقیم برای این آگهی فعال نیست؛ از گزینهٔ «ثبت درخواست و گفت‌وگوی داخلی» استفاده کنید تا با شما هماهنگ شود.';

interface AdSidebarContactProps {
  adListingId: string;
  hasDirectContact: boolean;
}

/**
 * اطلاعات تماس مستقیم آگهی.
 *
 * برای مهمان، به‌جای ریدایرکت به صفحهٔ ورود/ثبت‌نام، یک پاپ‌آپ احراز هویت باز می‌شود؛
 * پس از ورود موفق کاربر در همان صفحهٔ آگهی می‌ماند و اطلاعات تماس بلافاصله نمایش داده می‌شود.
 */
export function AdSidebarContact({ adListingId, hasDirectContact }: AdSidebarContactProps) {
  const { isAuthenticated } = useUser();
  const info = useAdContactInfo(adListingId, isAuthenticated);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  if (!hasDirectContact) {
    return (
      <p className="rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500">
        {EMPTY_CONTACT_MESSAGE}
      </p>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl border border-dashed border-teal-200 bg-teal-50/50 p-4 text-center">
        <span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-teal-600 shadow-sm">
          <Lock size={18} />
        </span>
        <p className="text-xs leading-6 text-slate-600">
          برای مشاهدهٔ اطلاعات تماس و تماس با ثبت‌کننده، ابتدا وارد حساب کاربری شوید یا ثبت‌نام کنید.
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setAuthOpen(true);
            }}
            className="flex-1 rounded-full bg-teal-600 px-4 py-2.5 text-sm font-black text-white shadow-md shadow-teal-500/25 transition hover:bg-teal-700"
          >
            ورود
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setAuthOpen(true);
            }}
            className="flex-1 rounded-full border-2 border-teal-600 px-4 py-2.5 text-sm font-black text-teal-700 transition hover:bg-teal-50"
          >
            ثبت‌نام
          </button>
        </div>

        <AuthModal
          open={authOpen}
          initialMode={authMode}
          contextMessage="برای مشاهدهٔ اطلاعات تماس، وارد شوید یا ثبت‌نام کنید."
          onClose={() => setAuthOpen(false)}
          onAuthenticated={() => setAuthOpen(false)}
        />
      </div>
    );
  }

  if (!info) {
    return (
      <p className="rounded-2xl bg-slate-50 px-4 py-3 text-center text-xs text-slate-400">
        در حال دریافت اطلاعات تماس…
      </p>
    );
  }

  if (!info.baleLink && !info.publicPhone) {
    return (
      <p className="rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500">
        {EMPTY_CONTACT_MESSAGE}
      </p>
    );
  }

  return (
    <>
      {info.baleLink && (
        <a
          href={info.baleLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-l from-emerald-500 to-green-600 px-4 py-3 text-sm font-black text-white shadow-md shadow-emerald-500/25 transition hover:-translate-y-0.5 hover:shadow-lg"
        >
          <Send size={17} />
          گفت‌وگو در بله با ثبت‌کننده
        </a>
      )}

      {info.publicPhone && (
        <a
          href={`tel:${info.publicPhone}`}
          className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-teal-600 px-4 py-3 text-sm font-black text-teal-700 transition hover:bg-teal-50"
        >
          <Phone size={17} />
          <span dir="ltr">{info.publicPhone}</span>
        </a>
      )}
    </>
  );
}

interface AdMobileActionBarProps {
  adListingId: string;
  adTitle: string;
  hasDirectContact: boolean;
}

/** نوار اقدام پایین صفحه در حالت موبایل: چت، تماس و ثبت درخواست. */
export function AdMobileActionBar({ adListingId, adTitle, hasDirectContact }: AdMobileActionBarProps) {
  const { isAuthenticated } = useUser();
  const info = useAdContactInfo(adListingId, isAuthenticated);

  const [authOpen, setAuthOpen] = useState(false);
  const [authIntent, setAuthIntent] = useState<'chat' | 'contact' | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const dialPhone = (phone: string | null) => {
    if (phone) {
      window.location.href = `tel:${phone}`;
    } else {
      toast.error('شماره تماس مستقیم برای این آگهی ثبت نشده است.');
    }
  };

  // اطلاعات تماس واقعی فقط پس از احراز هویت از API معتبر خوانده می‌شود.
  const resolveAndDial = async () => {
    try {
      const detail = await adPublicService.getById(adListingId);
      const phone =
        detail.isContactPhonePublic && detail.publicPhone ? detail.publicPhone : null;
      dialPhone(phone);
    } catch {
      toast.error('دریافت اطلاعات تماس ناموفق بود.');
    }
  };

  const openAuth = (intent: 'chat' | 'contact') => {
    setAuthIntent(intent);
    setAuthOpen(true);
  };

  const handleChat = () => {
    if (!isAuthenticated) {
      openAuth('chat');
      return;
    }
    setChatOpen(true);
  };

  const handleCall = () => {
    if (!isAuthenticated) {
      openAuth('contact');
      return;
    }
    const phone = info?.publicPhone;
    if (phone) {
      dialPhone(phone);
    } else {
      void resolveAndDial();
    }
  };

  // پس از احراز هویت موفق، عملیات قبلی کاربر (چت یا تماس) بدون کلیک اضافه ادامه می‌یابد.
  const handleAuthenticated = async () => {
    setAuthOpen(false);
    const intent = authIntent;
    setAuthIntent(null);
    if (intent === 'chat') {
      setChatOpen(true);
    } else if (intent === 'contact') {
      await resolveAndDial();
    }
  };

  return (
    <>
      {/* بدون backdrop-blur: این ویژگی یک containing block می‌سازد و باعث می‌شد مودال‌های
          fixed داخل نوار (مثل مودال ثبت درخواست) به‌جای کل صفحه، داخل خودِ نوار بچسبند. */}
      <div data-hide-mobile-bottom-nav className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-slate-200 bg-white/95 p-3 lg:hidden">
        <button
          type="button"
          onClick={handleChat}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-teal-600 py-3 text-sm font-black text-teal-700 transition hover:bg-teal-50"
        >
          <MessageSquareMore size={16} />
          چت
        </button>

        {hasDirectContact && (
          <button
            type="button"
            onClick={handleCall}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-slate-300 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
          >
            <Phone size={16} />
            تماس
          </button>
        )}

        <AdMarketplaceRequestButton
          adListingId={adListingId}
          adTitle={adTitle}
          triggerLabel="ثبت درخواست"
          triggerClassName="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-teal-600 py-3 text-sm font-black text-white shadow-md"
        />
      </div>

      <AuthModal
        open={authOpen}
        initialMode="login"
        contextMessage={
          authIntent === 'chat'
            ? 'برای شروع گفت‌وگو، ابتدا وارد شوید یا ثبت‌نام کنید.'
            : 'برای مشاهدهٔ اطلاعات تماس، ابتدا وارد شوید یا ثبت‌نام کنید.'
        }
        onClose={() => {
          setAuthOpen(false);
          setAuthIntent(null);
        }}
        onAuthenticated={handleAuthenticated}
      />

      <AdChatModal
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        adListingId={adListingId}
      />
    </>
  );
}
