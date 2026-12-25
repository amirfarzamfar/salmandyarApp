'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Users, UserCog, FileText, Settings, LogOut, ClipboardList,
  ChevronDown, ChevronLeft, Bell, Clock, List, Brain, UserCheck, BarChart2, X,
  ShieldCheck, MessageSquareMore, Sparkles, BookOpen, Stethoscope, MapPin,
  GraduationCap, Calculator, UserPen, Tag, Layers, Plus, HandHeart, FlaskConical,
  HandCoins, KeyRound, Menu, MessageSquareText, LayoutTemplate, Image as ImageIcon, Share2,
  Megaphone, Send, HeartPulse, HeartHandshake, Building2, Palette, Boxes, ReceiptText, Activity, Store,
  CalendarCheck, Star, MessageSquareWarning, LifeBuoy, Repeat
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { authService } from '@/services/auth.service';
import { organizationSidebarService } from '@/services/multi-tenancy';
import { useUser } from '@/components/auth/UserContext';

type NavItem = {
  name: string;
  href: string;
  icon: typeof LayoutDashboard;
  /** کلید آیتم در رجیستری ماژول‌های سازمان (SidebarItems) برای کنترل فعال/غیرفعال. */
  key?: string;
  subItems?: { name: string; href: string; icon?: typeof LayoutDashboard; key?: string }[];
};

const navigation: NavItem[] = [
  { key: 'dashboard', name: 'داشبورد', href: '/dashboard', icon: LayoutDashboard },
  { key: 'patients', name: 'مدیریت بیماران', href: '/dashboard/patients', icon: Users },
  { key: 'services', name: 'مدیریت خدمات', href: '/dashboard/services', icon: ClipboardList },
  { key: 'home-care-requests', name: 'درخواست‌های Home Care', href: '/dashboard/admin/home-care-requests', icon: MessageSquareMore },
  { key: 'guest-requests', name: 'درخواست‌های بدون ثبت‌نام', href: '/dashboard/admin/guest-requests', icon: Sparkles },
  { key: 'users', name: 'مدیریت کاربران', href: '/dashboard/admin/users', icon: Users },
  { key: 'self-service-access', name: 'دسترسی ثبت اطلاعات', href: '/dashboard/admin/users?selfService=1', icon: ShieldCheck },
  { key: 'shifts', name: 'مدیریت شیفت‌ها', href: '/dashboard/admin/shifts', icon: Clock },
  { key: 'lab-catalog', name: 'مدیریت آزمایش‌ها', href: '/dashboard/admin/lab-catalog', icon: FlaskConical },
  { key: 'patient-services', name: 'مدیریت خدمات بیماران', href: '/dashboard/admin/patient-services', icon: HandHeart },
  { key: 'medication-administration', name: 'پایش مصرف دارو', href: '/dashboard/admin/medication-administration', icon: BarChart2 },
  {
    key: 'care-plans',
    name: 'برنامه مراقبتی',
    href: '/dashboard/admin/care-plans',
    icon: HeartPulse,
    subItems: [
      { key: 'care-plans.list', name: 'لیست برنامه‌ها', href: '/dashboard/admin/care-plans', icon: List },
      { key: 'care-plans.new', name: 'ایجاد برنامه جدید', href: '/dashboard/admin/care-plans/new', icon: Plus },
      { key: 'care-plans.board', name: 'داشبورد اجرای روز', href: '/dashboard/admin/care-plans/board', icon: HeartHandshake },
      { key: 'care-plans.action-bank', name: 'بانک اقدامات', href: '/dashboard/admin/care-plans/action-bank', icon: Layers },
      { key: 'care-plans.templates', name: 'کتابخانه تمپلیت‌ها', href: '/dashboard/admin/care-plans/templates', icon: BookOpen }
    ]
  },
  { key: 'report-config', name: 'پیکربندی گزارشات', href: '/dashboard/admin/report-config', icon: Settings },
  {
    key: 'assessments',
    name: 'مدیریت آزمون‌ها',
    href: '#',
    icon: ClipboardList,
    subItems: [
      { key: 'assessments.list', name: 'لیست آزمون‌ها', href: '/dashboard/admin/assessments', icon: List },
      { key: 'assessments.user-assignments', name: 'مدیریت آزمون کاربران', href: '/dashboard/admin/assessments/user-assignments', icon: UserCheck },
      { key: 'assessments.create', name: 'ایجاد آزمون', href: '/dashboard/admin/assessments/create', icon: FileText },
      { key: 'assessments.matching', name: 'تطبیق هوشمند', href: '/dashboard/admin/matching', icon: Brain },
      { key: 'assessments.reports', name: 'گزارش آزمون‌ها', href: '/dashboard/admin/assessments/reports', icon: BarChart2 }
    ]
  },
  {
    key: 'user-evaluations',
    name: 'مدیریت ارزیابی کاربران',
    href: '/dashboard/admin/user-evaluations',
    icon: UserCheck,
    subItems: [
      { key: 'user-evaluations.list', name: 'لیست فرم‌های ارزیابی', href: '/dashboard/admin/user-evaluations', icon: List },
      { key: 'user-evaluations.user-assignments', name: 'مدیریت ارزیابی کاربران', href: '/dashboard/admin/user-evaluations/user-assignments', icon: UserCheck },
      { key: 'user-evaluations.create', name: 'ایجاد فرم ارزیابی', href: '/dashboard/admin/user-evaluations/create', icon: FileText }
    ]
  },
  {
    key: 'contracts',
    name: 'مدیریت قراردادها',
    href: '/dashboard/admin/contracts',
    icon: HandCoins,
    subItems: [
      { key: 'contracts.list', name: 'لیست شابلون‌ها', href: '/dashboard/admin/contracts', icon: List },
      { key: 'contracts.assignments', name: 'تخصیص‌های قرارداد', href: '/dashboard/admin/contracts/assignments', icon: UserCheck },
      { key: 'contracts.templates-create', name: 'ایجاد شابلون قرارداد', href: '/dashboard/admin/contracts/templates/create', icon: FileText }
    ]
  },
  { key: 'personnel', name: 'مدیریت پرسنل', href: '/dashboard/personnel', icon: UserCog },
  {
    key: 'academy',
    name: 'آکادمی سالمندیار',
    href: '/dashboard/admin/academy',
    icon: GraduationCap,
    subItems: [
      { key: 'academy.list', name: 'لیست آموزش‌ها', href: '/dashboard/admin/academy', icon: List },
      { key: 'academy.create', name: 'ایجاد آموزش جدید', href: '/dashboard/admin/academy/create', icon: Plus },
      { key: 'academy.categories', name: 'دسته‌بندی‌ها', href: '/dashboard/admin/academy/categories', icon: Tag },
      { key: 'academy.reports', name: 'گزارش‌ها و آمار', href: '/dashboard/admin/academy/reports', icon: BarChart2 }
    ]
  },
  {
    key: 'cms',
    name: 'مدیریت محتوا (CMS)',
    href: '#',
    icon: BookOpen,
    subItems: [
      { key: 'cms.articles', name: 'مقالات', href: '/dashboard/admin/content/articles', icon: FileText },
      { key: 'cms.articles-create', name: 'نوشتن مقاله جدید', href: '/dashboard/admin/content/articles/create', icon: Plus },
      { key: 'cms.diseases', name: 'بیماری‌ها', href: '/dashboard/admin/content/diseases', icon: Stethoscope },
      { key: 'cms.cities', name: 'شهرها', href: '/dashboard/admin/content/cities', icon: MapPin },
      { key: 'cms.guides', name: 'راهنماها', href: '/dashboard/admin/content/guides', icon: GraduationCap },
      { key: 'cms.tools', name: 'ابزارهای سلامت', href: '/dashboard/admin/content/tools', icon: Calculator },
      { key: 'cms.authors', name: 'نویسندگان و پزشکان', href: '/dashboard/admin/content/authors', icon: UserPen },
      { key: 'cms.services', name: 'لندینگ خدمات (SEO)', href: '/dashboard/admin/content/services', icon: Layers },
      { key: 'cms.landings', name: 'لندینگ', href: '/dashboard/admin/content/landings', icon: LayoutTemplate },
      { key: 'cms.taxonomy', name: 'دسته‌بندی‌ها و تگ‌ها', href: '/dashboard/admin/content/taxonomy', icon: Tag },
      { key: 'cms.media', name: 'مدیریت رسانه‌ها', href: '/dashboard/admin/content/media', icon: ImageIcon },
    ]
  },
  { key: 'sms-notifications', name: 'مدیریت اعلان‌های پیامکی', href: '/dashboard/admin/sms-notifications', icon: MessageSquareText },
  {
    key: 'ads',
    name: 'نیازمندی‌ها',
    href: '/dashboard/admin/ads',
    icon: Megaphone,
    subItems: [
      { key: 'ads.dashboard', name: 'داشبورد و آمار', href: '/dashboard/admin/ads', icon: BarChart2 },
      { key: 'ads.listings', name: 'لیست آگهی‌ها', href: '/dashboard/admin/ads/listings', icon: List },
      { key: 'ads.listings-create', name: 'ثبت آگهی جدید', href: '/dashboard/admin/ads/listings/create', icon: Plus },
      { key: 'ads.categories', name: 'دسته‌بندی‌ها', href: '/dashboard/admin/ads/categories', icon: Tag },
      { key: 'ads.redirects', name: 'ریدایرکت‌های داخلی', href: '/dashboard/admin/ads/redirects', icon: Repeat },
      { key: 'ads.contact-requests', name: 'درخواست‌های ارتباط', href: '/dashboard/admin/ads/contact-requests', icon: MessageSquareMore },
      { key: 'ads.marketplace-inbox', name: 'صندوق درخواست‌ها و گفت‌وگو', href: '/dashboard/admin/ads/marketplace', icon: MessageSquareMore },
      { key: 'ads.marketplace-reports', name: 'گزارش‌های گفت‌وگو', href: '/dashboard/admin/ads/marketplace/reports', icon: MessageSquareWarning },
      { key: 'ads.marketplace-monitor', name: 'نظارت گفت‌وگو (سوپرادمین)', href: '/dashboard/admin/ads/marketplace/monitor', icon: ShieldCheck },
      { key: 'ads.marketplace-settings', name: 'تنظیمات گفت‌وگو', href: '/dashboard/admin/ads/marketplace/settings', icon: Settings },
      { key: 'ads.publications', name: 'انتشار بله', href: '/dashboard/admin/ads/publications', icon: Send },
      { key: 'ads.settings', name: 'تنظیمات و قالب‌ها', href: '/dashboard/admin/ads/settings', icon: Settings },
    ]
  },
  { key: 'menus', name: 'مدیریت منوها', href: '/dashboard/admin/menus', icon: Menu },
  {
    key: 'marketplace',
    name: 'یار بازار',
    href: '/dashboard/admin/marketplace',
    icon: Store,
    subItems: [
      { key: 'marketplace.categories', name: 'دسته‌بندی‌ها', href: '/dashboard/admin/marketplace', icon: Tag },
      { key: 'marketplace.providers', name: 'ارائه‌دهندگان و اعتبارسنجی', href: '/dashboard/admin/marketplace/providers', icon: ShieldCheck },
      { key: 'marketplace.listings', name: 'بازبینی خدمات', href: '/dashboard/admin/marketplace/listings', icon: Layers },
      { key: 'marketplace.requests', name: 'درخواست‌ها', href: '/dashboard/admin/marketplace/requests', icon: ClipboardList },
      { key: 'marketplace.proposals', name: 'پیشنهادها', href: '/dashboard/admin/marketplace/proposals', icon: ClipboardList },
      { key: 'marketplace.bookings', name: 'رزروها', href: '/dashboard/admin/marketplace/bookings', icon: CalendarCheck },
      { key: 'marketplace.reviews', name: 'نظرات', href: '/dashboard/admin/marketplace/reviews', icon: Star },
      { key: 'marketplace.complaints', name: 'شکایت‌ها', href: '/dashboard/admin/marketplace/complaints', icon: MessageSquareWarning },
      { key: 'marketplace.support', name: 'پشتیبانی', href: '/dashboard/admin/marketplace/support', icon: LifeBuoy },
      { key: 'marketplace.replacements', name: 'جایگزینی نیرو', href: '/dashboard/admin/marketplace/replacements', icon: Repeat },
      { key: 'marketplace.care-integration', name: 'یکپارچگی مراقبتی', href: '/dashboard/admin/marketplace/care-integration', icon: HeartHandshake },
      { key: 'marketplace.business.commission', name: 'کمیسیون پلتفرم', href: '/dashboard/admin/marketplace/business/commission-rules', icon: HandCoins },
      { key: 'marketplace.business.payments', name: 'پرداخت‌ها', href: '/dashboard/admin/marketplace/business/payments', icon: ReceiptText },
      { key: 'marketplace.business.settlements', name: 'تسویه‌ها', href: '/dashboard/admin/marketplace/business/settlements', icon: HandCoins },
      { key: 'marketplace.business.plans', name: 'پلن‌های اشتراک', href: '/dashboard/admin/marketplace/business/plans', icon: Layers },
      { key: 'marketplace.business.subscriptions', name: 'اشتراک ارائه‌دهندگان', href: '/dashboard/admin/marketplace/business/subscriptions', icon: ReceiptText },
      { key: 'marketplace.business.contracts', name: 'قراردادها', href: '/dashboard/admin/marketplace/business/contracts', icon: HandCoins },
      { key: 'marketplace.business.reports', name: 'گزارش تجاری', href: '/dashboard/admin/marketplace/business/reports', icon: BarChart2 },
      { key: 'marketplace.intelligence.demand', name: 'تحلیل تقاضای جغرافیایی', href: '/dashboard/admin/marketplace/intelligence', icon: Brain },
      { key: 'marketplace.intelligence.performance', name: 'عملکرد ارائه‌دهندگان', href: '/dashboard/admin/marketplace/intelligence/performance', icon: BarChart2 },
      { key: 'marketplace.intelligence.growth', name: 'گسترش و پوشش', href: '/dashboard/admin/marketplace/intelligence/growth', icon: Activity },
      { key: 'marketplace.intelligence.pricing', name: 'قیمت‌گذاری و ظرفیت', href: '/dashboard/admin/marketplace/intelligence/pricing', icon: Calculator }
    ]
  },
  {
    key: 'settings',
    name: 'تنظیمات',
    href: '#',
    icon: Settings,
    subItems: [
      { key: 'settings.notifications', name: 'تنظیمات پیام', href: '/dashboard/admin/settings/notifications', icon: Bell },
      { key: 'settings.auth-otp', name: 'ورود با رمز یکبار مصرف', href: '/dashboard/admin/settings/auth-otp', icon: ShieldCheck },
      { key: 'settings.password-reset', name: 'بازیابی رمز عبور', href: '/dashboard/admin/settings/password-reset', icon: KeyRound },
      { key: 'settings.medication-alerts', name: 'تنظیم پیام هشدار دارو', href: '/dashboard/admin/settings/medication-alerts', icon: Bell },
      { key: 'settings.social-links', name: 'شبکه‌های اجتماعی', href: '/dashboard/admin/settings/social-links', icon: Share2 }
    ]
  },
];

// منوی مدیریت اکوسیستم — فقط برای Super Admin
const platformNavigation: NavItem[] = [
  { name: 'داشبورد پلتفرم', href: '/dashboard/platform', icon: BarChart2 },
  { name: 'مدیریت سازمان‌ها', href: '/dashboard/platform/organizations', icon: Building2 },
  { name: 'مدیران سازمان‌ها', href: '/dashboard/platform/managers', icon: ShieldCheck },
  { name: 'پلن‌های اشتراک', href: '/dashboard/platform/subscription-plans', icon: Layers },
  { name: 'درخواست‌های اشتراک', href: '/dashboard/platform/subscription-requests', icon: ClipboardList },
  { name: 'همه بیماران', href: '/dashboard/platform/patients', icon: Users },
  { name: 'همه پرسنل', href: '/dashboard/platform/employees', icon: UserCog },
  { name: 'مالی و کمیسیون', href: '/dashboard/platform/finance', icon: HandCoins },
  { name: 'نمایش یار بازار', href: '/dashboard/platform/marketplace-settings', icon: Store },
  { name: 'فعالیت‌های پلتفرم', href: '/dashboard/platform/audit', icon: Activity },
];

// نقش‌های هویتی مالک/مدیر سازمان: فقط پنل سازمان + ماژول‌های عملیاتی خودِ سازمان.
const organizationPanelRoles = new Set(['OrganizationOwner', 'OrganizationAdmin']);

// ماژول‌های سطح پلتفرم که برای مالک/مدیر سازمان نمایش داده نمی‌شوند
// (مدیریت محتوا، آکادمی، نیازمندی‌ها، منوها و تنظیمات پلتفرم).
const platformModuleKeys = new Set(['academy', 'cms', 'ads', 'menus', 'settings', 'marketplace']);

// منوی مدیریت سازمان — برای مدیران سازمان
const organizationNavigation: NavItem[] = [
  { name: 'پنل سازمان', href: '/dashboard/organization', icon: Building2 },
  { name: 'ماژول‌ها', href: '/dashboard/organization/modules', icon: Boxes },
  { name: 'اشتراک و ظرفیت', href: '/dashboard/organization/subscription', icon: ReceiptText },
  { name: 'پلن‌های اشتراک', href: '/dashboard/organization/plans', icon: Layers },
  { name: 'برندینگ سازمان', href: '/dashboard/organization/branding', icon: Palette },
  {
    name: 'یار بازار',
    href: '/dashboard/organization/marketplace',
    icon: Store,
    subItems: [
      { name: 'بررسی بازار', href: '/dashboard/organization/marketplace', icon: Store },
      { name: 'رزروها', href: '/dashboard/organization/marketplace/bookings', icon: CalendarCheck },
      { name: 'پیشنهادها', href: '/dashboard/organization/marketplace/proposals', icon: ClipboardList }
    ]
  },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useUser();
  const [openSubMenus, setOpenSubMenus] = useState<Record<string, boolean>>({});

  const isSuperAdmin = user?.role === 'SuperAdmin';
  const isOrganizationPanelRole = !!user?.role && organizationPanelRoles.has(user.role);
  const hasOrganization = Boolean(user?.organizationId);

  // آیتم‌های نوار ابزار فعال برای سازمان جاری (کنترل‌شده توسط Super Admin).
  const sidebarQuery = useQuery({
    queryKey: ['tenant', 'sidebar'],
    queryFn: () => organizationSidebarService.getMySidebar(),
    enabled: !isSuperAdmin,
    staleTime: 5 * 60 * 1000,
  });

  // اگر فهرست کلیدهای فعال دریافت شده باشد، فقط همان‌ها نمایش داده می‌شوند.
  // در صورت خطا یا نبود داده، آیتم‌ها مخفی می‌شوند (Fail-closed) تا اعضای سازمان
  // به‌صورت ناخواسته به ماژول‌های غیرمجاز دسترسی پیدا نکنند.
  const enabledKeys = sidebarQuery.data;
  const hasEntitlement = !isSuperAdmin && Array.isArray(enabledKeys);
  const isKeyEnabled = (key?: string) => {
    if (!key || isSuperAdmin) return true;
    if (!hasEntitlement) return false;
    return (enabledKeys as string[]).includes(key);
  };

  const visibleNavigation = navigation
    .filter((item) => isKeyEnabled(item.key))
    .filter((item) => !(isOrganizationPanelRole && !!item.key && platformModuleKeys.has(item.key)))
    .map((item) => {
      if (!item.subItems) return item;
      const subItems = item.subItems.filter((sub) => isKeyEnabled(sub.key));
      // اگر همه زیرمنوها غیرفعال شده‌اند: آیتم‌های گروهی (بدون مسیر مستقیم) پنهان می‌شوند،
      // و آیتم‌های دارای مسیر مستقیم به‌صورت لینک ساده نمایش داده می‌شوند.
      if (subItems.length > 0) return { ...item, subItems };
      return item.href === '#' ? null : { ...item, subItems: undefined };
    })
    .filter((item): item is NavItem => item !== null);

  const toggleSubMenu = (name: string) => {
    setOpenSubMenus(prev => ({ ...prev, [name]: !prev[name] }));
  };
  const handleLogout = async () => {
    await authService.logout();
    onClose();
    router.push('/login');
  };

  const handleNavigate = () => {
    onClose();
  };

  const renderNavItem = (item: NavItem) => {
    const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
    const normalizedHref = item.href.split('?')[0];
    const isSubItemActive = hasSubItems && item.subItems?.some((sub) => {
      const normalizedSubHref = sub.href.split('?')[0];
      return pathname === normalizedSubHref || pathname.startsWith(`${normalizedSubHref}/`);
    });
    const isActive = !hasSubItems && (pathname === normalizedHref || pathname.startsWith(`${normalizedHref}/`));
    const isOpen = openSubMenus[item.name] || isSubItemActive;

    return (
      <div key={item.name}>
        {hasSubItems ? (
          <button
            onClick={() => toggleSubMenu(item.name)}
            className={`w-full group flex items-center justify-between px-2 py-2 text-sm font-medium rounded-md transition-colors ${
              isSubItemActive || isOpen
                ? 'bg-slate-800 text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <div className="flex items-center">
              <item.icon
                className={`ml-3 flex-shrink-0 h-6 w-6 ${
                  isSubItemActive || isOpen ? 'text-teal-400' : 'text-slate-400 group-hover:text-white'
                }`}
              />
              {item.name}
            </div>
            {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        ) : (
          <Link
            href={item.href}
            onClick={handleNavigate}
            className={`group flex items-center px-2 py-2 text-sm font-medium rounded-md transition-colors ${
              isActive
                ? 'bg-slate-800 text-teal-400'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <item.icon
              className={`ml-3 flex-shrink-0 h-6 w-6 ${
                isActive ? 'text-teal-400' : 'text-slate-400 group-hover:text-white'
              }`}
            />
            {item.name}
          </Link>
        )}

        {hasSubItems && isOpen && (
          <div className="mt-1 space-y-1 pr-11">
            {item.subItems?.map(sub => {
              const normalizedSubHref = sub.href.split('?')[0];
              const isSubActive = pathname === normalizedSubHref || pathname.startsWith(`${normalizedSubHref}/`);
              return (
                <Link
                  key={sub.name}
                  href={sub.href}
                  onClick={handleNavigate}
                  className={`group flex items-center px-2 py-2 text-xs font-medium rounded-md transition-colors ${
                    isSubActive
                      ? 'text-teal-400 bg-slate-800/50'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                  }`}
                >
                  {sub.name}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${
          isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
      />

      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-[88vw] max-w-64 flex-col bg-slate-900 text-white shadow-2xl transition-transform duration-300 lg:w-64 ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        } lg:translate-x-0`}
      >
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
        <span className="text-xl font-bold text-teal-400">سالمندیار</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="بستن منو"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex flex-1 flex-col overflow-y-auto">
        <nav className="flex-1 space-y-1 px-2 py-4">
          {isSuperAdmin && (
            <>
              <p className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                مدیریت پلتفرم
              </p>
              {platformNavigation.map(renderNavItem)}
              <p className="px-2 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                مدیریت اکوسیستم
              </p>
            </>
          )}

          {hasOrganization && !isSuperAdmin && (
            <>
              <p className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                مدیریت سازمان
              </p>
              {organizationNavigation.map(renderNavItem)}
              <p className="px-2 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                عملیات
              </p>
            </>
          )}

          {visibleNavigation.map(renderNavItem)}
        </nav>
      </div>
      <div className="p-4 border-t border-slate-800">
        <button
          onClick={handleLogout}
          className="flex items-center w-full px-2 py-2 text-sm font-medium text-red-400 rounded-md hover:bg-slate-800 hover:text-red-300 transition-colors"
        >
          <LogOut className="ml-3 h-6 w-6" />
          خروج از حساب
        </button>
      </div>
      </aside>
    </>
  );
}
