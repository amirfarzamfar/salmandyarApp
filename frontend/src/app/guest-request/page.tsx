import { Metadata } from 'next';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import GuestRequestWizardStandalone from '@/components/requests/GuestRequestWizardStandalone';
import type { GuestRequestAttributionSource } from '@/components/requests/GuestRequestWizard';

export const metadata: Metadata = {
  title: 'درخواست فوری پرستار و مراقبت در منزل | سالمندیار',
  description: 'ثبت درخواست خدمات پرستاری، مراقبت از سالمند و بیمار در منزل بدون نیاز به ثبت نام. پاسخگویی ۲۴ ساعته و اعزام نیروی مجرب در کمتر از ۲ ساعت.',
  keywords: [
    'درخواست فوری پرستار',
    'پرستار در منزل',
    'مراقبت در منزل',
    'درخواست پرستار',
    'خدمات پرستاری منزل',
    'سالمندیار درخواست',
    'بدون ثبت نام درخواست پرستار',
    'فوری پرستار',
  ],
  alternates: { canonical: '/guest-request' },
  openGraph: {
    title: 'درخواست فوری پرستار | سالمندیار',
    description: 'ثبت درخواست خدمات پرستاری در منزل بدون نیاز به ثبت نام',
    type: 'website',
    url: '/guest-request',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'درخواست فوری پرستار | سالمندیار',
    description: 'ثبت درخواست خدمات پرستاری در منزل بدون نیاز به ثبت نام',
  },
};

type PageProps = {
  params: Promise<Record<string, never>>;
  searchParams: Promise<{
    source?: string;
    disease?: string;
    service?: string;
    serviceDefinitionId?: string;
    option?: string;
  }>;
};

const KNOWN_SOURCES: GuestRequestAttributionSource[] = [
  'organic',
  'direct',
  'referral',
  'landing_form',
  'google_ads',
  'social',
];

function resolveSource(raw?: string): GuestRequestAttributionSource {
  if (!raw) return 'organic';
  if ((KNOWN_SOURCES as string[]).includes(raw)) return raw as GuestRequestAttributionSource;
  return 'landing_form';
}

export default async function GuestRequestPage(props: PageProps) {
  const sp = await props.searchParams;
  const source = resolveSource(sp.source);
  const disease = sp.disease?.trim() || undefined;
  const serviceSlug = sp.service?.trim() || undefined;
  const serviceDefinitionId = sp.serviceDefinitionId ? Number(sp.serviceDefinitionId) : undefined;
  const preselectedServiceOptionId = sp.option ? Number(sp.option) : undefined;

  const landingPage =
    '/guest-request' +
    (disease ? `?disease=${encodeURIComponent(disease)}` : '');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main className="pt-28 pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumb items={[{ name: 'درخواست فوری پرستار', href: '/guest-request' }]} />

          <div className="max-w-3xl mx-auto mb-10 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-50 text-teal-700 text-xs font-bold mb-4 border border-teal-100">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              پاسخگویی ۲۴ ساعته
            </div>
            <h1 className="text-4xl sm:text-5xl font-black text-gray-900 mb-4 leading-tight">
              درخواست <span className="text-teal-600">فوری پرستار</span> و مراقبت در منزل
            </h1>
            <p className="text-gray-600 max-w-2xl mx-auto leading-relaxed">
              بدون نیاز به ثبت‌نام و وارد کردن اطلاعات اضافی، چند سؤال ضروری را پاسخ دهید و درخواست شما با کد پیگیری ثبت می‌شود.
              {disease ? (
                <span className="block mt-2 text-sm text-teal-700 font-bold bg-teal-50/70 border border-teal-100 rounded-xl px-4 py-2 inline-block">
                  درخواست مرتبط با بیماری: <span className="text-base">{disease}</span>
                </span>
              ) : null}
            </p>
          </div>

          <div className="max-w-4xl mx-auto">
            <GuestRequestWizardStandalone
              source={source}
              landingPage={landingPage}
              serviceSlug={serviceSlug}
              serviceDefinitionId={Number.isFinite(serviceDefinitionId) ? serviceDefinitionId : undefined}
              preselectedServiceOptionId={Number.isFinite(preselectedServiceOptionId) ? preselectedServiceOptionId : undefined}
            />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
