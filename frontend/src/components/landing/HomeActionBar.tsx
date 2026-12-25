'use client';

import Link from 'next/link';
import { Phone, ArrowLeft, Megaphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePWA } from '@/providers/pwa-provider';

export default function HomeActionBar() {
  const [pastHero, setPastHero] = useState(false);
  const { isInstalled, isInstallable, showInstallPrompt } = usePWA();
  useEffect(() => {
    const hero = document.getElementById('home-hero');
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => {
      setPastHero(entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);
  if (!pastHero || (!isInstalled && isInstallable && showInstallPrompt)) return null;
  return <aside aria-label="دسترسی سریع خدمات" className="home-action-bar md:hidden">
    <Link href="/guest-request?source=landing_form" className="home-action-bar__primary bg-teal-800 text-white">درخواست فوری پرستاری <ArrowLeft size={18} /></Link>
    <Link href="/ads" className="border border-teal-200 text-teal-900"><Megaphone size={18} /> آگهی‌ها</Link>
    <a href="tel:09128718237" className="border border-teal-200 text-teal-900"><Phone size={18} /> تماس</a>
  </aside>;
}
