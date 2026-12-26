import { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, Phone, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import CitiesExplorer, { type CityCardData } from '@/components/cities/CitiesExplorer';
import { ItemListSchema } from '@/lib/seo/structured-data';
import { listCities, listServicesWithSeo } from '@/lib/content-api';
import { stripHtml } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'شهرهای تحت پوشش | پرستار در منزل سراسر کشور | سالمندیار',
  description: 'خدمات پرستاری و سالمندیار در منزل تهران، کرج، اصفهان و شهرهای بزرگ کشور. پرستار مجرب، دارای مجوز وزارت بهداشت با پشتیبانی ۲۴ ساعته.',
  keywords: ['پرستار در منزل', 'سالمندیار تهران', 'پرستار کرج', 'خدمات پرستاری سراسر کشور', 'شهرهای تحت پوشش'],
  alternates: { canonical: '/cities' },
  openGraph: {
    title: 'شهرهای تحت پوشش سالمندیار',
    description: 'خدمات پرستاری و مراقبت در منزل در شهرهای بزرگ ایران',
    type: 'website',
    url: '/cities',
  },
};

export default async function CitiesListPage() {
  const [citiesResult, servicesResult] = await Promise.all([listCities(), listServicesWithSeo()]);
  const cities = citiesResult || [];
  const serviceSeoProfiles = servicesResult || [];
  const sorted = [...cities].sort((a, b) => a.displayOrder - b.displayOrder);
  const totalAreas = sorted.reduce((sum, c) => sum + (c.coveredAreas || []).length, 0);
  const cityCards: CityCardData[] = sorted.map((city) => {
    const relatedServices = serviceSeoProfiles.filter((s) =>
      (s.coverageAreas || []).some((ca) => ca.areaName.includes(city.name))
    ).length;
    return {
      id: city.id,
      slug: city.slug,
      name: city.name,
      province: city.province,
      coverImageUrl: city.coverImageUrl,
      shortDescription: city.shortDescription || stripHtml(city.aboutRegion),
      phoneNumber: city.phoneNumber,
      areasCount: (city.coveredAreas || []).length,
      servicesCount: relatedServices || serviceSeoProfiles.length,
    };
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <ItemListSchema
        id="schema-cities-list"
        name="شهرهای تحت پوشش خدمات پرستاری سالمندیار"
        description="فهرست شهرهای تحت پوشش خدمات پرستاری و مراقبت در منزل سالمندیار."
        pagePath="/cities"
        itemType="Place"
        items={sorted
          .map(c => ({
            name: `سالمندیار ${c.name}`,
            url: `/cities/${c.slug}`,
            description: c.shortDescription || stripHtml(c.aboutRegion),
          }))
          .filter(it => it.name)}
      />
      <Navbar />
      <main className="pt-28 pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumb items={[{ name: 'شهرهای تحت پوشش', href: '/cities' }]} />

          <div className="mb-10 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold mb-4 border border-blue-100">
              <MapPin size={14} />
              {sorted.length} شهر تحت پوشش فعال
            </div>
            <h1 className="text-4xl sm:text-5xl font-black text-gray-900 mb-4 leading-tight">
              پرستار و سالمندیار <span className="text-teal-600">در شهرهای ایران</span>
            </h1>
            <p className="text-gray-600 max-w-2xl mx-auto leading-relaxed">
              انتخاب شهر خودتان را کنید و در کمتر از ۲ ساعت پرستار مجرب در منزل خودتان داشته باشید
            </p>
          </div>

          <div className="mb-16">
            <CitiesExplorer cities={cityCards} />
          </div>

          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-gray-100 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold mb-4 border border-amber-100">
                  <ShieldCheck size={14} /> شهر شما در لیست نیست؟
                </div>
                <h2 className="text-3xl font-black text-gray-900 mb-4 leading-tight">
                  خدمات پرستاری را در شهر خودتان درخواست دهید
                </h2>
                <p className="text-gray-600 leading-relaxed mb-6">
                  حتی اگر شهر شما در لیست بالا نباشد، با تیم پشتیبانی سالمندیار تماس بگیرید تا امکان ارائه خدمات در منطقه شما بررسی شود.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <a
                    href="tel:09128718237"
                    className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-gradient-to-l from-teal-500 to-teal-600 text-white font-bold hover:shadow-lg hover:shadow-teal-500/20 transition gap-2"
                  >
                    <Phone size={18} /> تماس با پشتیبانی
                  </a>
                  <Link
                    href="/portal/home-care/request"
                    className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-gray-50 text-gray-800 font-bold border border-gray-200 hover:bg-gray-100 transition"
                  >
                    ثبت درخواست خدمات
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-teal-50 border border-teal-100 text-center">
                  <div className="text-3xl font-black text-teal-700 mb-1">{serviceSeoProfiles.length}</div>
                  <div className="text-xs font-bold text-teal-600">خدمت پرستاری</div>
                </div>
                <div className="p-5 rounded-2xl bg-blue-50 border border-blue-100 text-center">
                  <div className="text-3xl font-black text-blue-700 mb-1">{sorted.length}+</div>
                  <div className="text-xs font-bold text-blue-600">شهر فعال</div>
                </div>
                <div className="p-5 rounded-2xl bg-amber-50 border border-amber-100 text-center col-span-2 sm:col-span-1">
                  <div className="text-3xl font-black text-amber-700 mb-1">24/7</div>
                  <div className="text-xs font-bold text-amber-600">پشتیبانی</div>
                </div>
                <div className="p-5 rounded-2xl bg-purple-50 border border-purple-100 text-center col-span-2 sm:col-span-1">
                  <div className="text-3xl font-black text-purple-700 mb-1">{totalAreas}+</div>
                  <div className="text-xs font-bold text-purple-600">منطقه تحت پوشش</div>
                </div>
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-100 text-center col-span-2 sm:col-span-2">
                  <div className="text-2xl font-black text-emerald-700 mb-1">ثبت درخواست آنلاین</div>
                  <div className="text-xs font-bold text-emerald-600">بدون نیاز به ثبت‌نام</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
