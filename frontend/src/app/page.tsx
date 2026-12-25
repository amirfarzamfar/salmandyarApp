import type { Metadata } from 'next';
import Navbar from '@/components/landing/Navbar';
import HeroSection from '@/components/landing/HeroSection';
import GuestRequestSection from '@/components/landing/GuestRequestSection';
import DemoSection from '@/components/landing/DemoSection';
import ServicesSection from '@/components/landing/ServicesSection';
import FeaturesSection from '@/components/landing/FeaturesSection';
import ProcessSection from '@/components/landing/ProcessSection';
import RecentArticlesSection from '@/components/landing/RecentArticlesSection';
import Footer from '@/components/landing/Footer';
import HomeActionBar from '@/components/landing/HomeActionBar';
import HomeReviews from '@/components/landing/HomeReviews';
import './home.css';

// Canonical اختصاصی صفحهٔ اصلی؛ سایر صفحات Canonical خودشان را تعریف می‌کنند.
export const metadata: Metadata = {
  title: 'سالمندیار | پرستار و مراقبت از سالمند در منزل',
  description:
    'درخواست پرستار در منزل، مراقبت از سالمند و بیمار، تزریقات و پانسمان در منزل با هماهنگی اعزام پرستار توسط سالمندیار؛ ثبت درخواست آنلاین و پشتیبانی ۲۴ ساعته.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'سالمندیار | پرستار و مراقبت از سالمند در منزل',
    description:
      'خدمات پرستاری و مراقبت در منزل: پرستار سالمند و بیمار، تزریقات، پانسمان و مراقبت پس از ترخیص با هماهنگی سالمندیار.',
    type: 'website',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'سالمندیار | پرستار و مراقبت از سالمند در منزل',
    description: 'پرستار در منزل، مراقبت از سالمند و تزریقات در منزل با هماهنگی سالمندیار.',
  },
};


export default function Home() {
  return (
    <div className="salmandyar-home min-h-screen font-sans text-slate-900">
      <Navbar home />
      <main>
        <HeroSection />
        <GuestRequestSection />
        <DemoSection />
        <ServicesSection />
        <RecentArticlesSection />
        <FeaturesSection />
        <HomeReviews />
        <ProcessSection />
      </main>
      <Footer home />
      <HomeActionBar />
    </div>
  );
}
