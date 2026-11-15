import { Suspense } from 'react';
import { Metadata } from 'next';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import AdsPageClient from './AdsPageClient';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyar.com';

export const metadata: Metadata = {
  title: 'آگهی‌های استخدام، مراقبت و خدمات سالمندان | سالمندیار',
  description:
    'جدیدترین آگهی‌های استخدام پرستار و مراقب سالمند، درخواست مراقبت، خدمات پزشکی و پرستاری، تجهیزات پزشکی و فرصت‌های همکاری. ارتباط مستقیم و بدون واسطه با ثبت‌کننده آگهی.',
  keywords: [
    'آگهی سالمند',
    'استخدام پرستار سالمند',
    'مراقب سالمند',
    'آگهی مراقبت از سالمند',
    'خدمات پرستاری در منزل',
    'تجهیزات پزشکی سالمندان',
    'آگهی همکاری پزشکی',
    'سالمندیار آگهی',
  ],
  alternates: { canonical: '/ads' },
  openGraph: {
    title: 'آگهی‌های سالمندیار | استخدام، مراقبت و خدمات سالمندان',
    description:
      'آگهی‌های استخدام، مراقبت، خدمات درمانی و تجهیزات سالمندان — با ارتباط مستقیم و بدون واسطه با ثبت‌کننده.',
    type: 'website',
    url: '/ads',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'آگهی‌های سالمندیار',
    description: 'آگهی‌های استخدام، مراقبت، خدمات درمانی و تجهیزات سالمندان با ارتباط مستقیم.',
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'آگهی‌های سالمندیار',
  description: 'پلتفرم آگهی‌های استخدام، مراقبت و خدمات سالمندان در سالمندیار',
  url: `${SITE_URL}/ads`,
  isPartOf: {
    '@type': 'WebSite',
    name: 'سالمندیار',
    url: SITE_URL,
  },
};

export default function AdsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar />
      <Suspense fallback={null}>
        <AdsPageClient />
      </Suspense>
      <Footer />
    </>
  );
}
