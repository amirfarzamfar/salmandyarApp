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
  Megaphone, Send, HeartPulse, HeartHandshake, Building2, Palette, Boxes, ReceiptText, Activity
} from 'lucide-react';
import { authService } from '@/services/auth.service';
import { useUser } from '@/components/auth/UserContext';

type NavItem = {
  name: string;
  href: string;
  icon: typeof LayoutDashboard;
  subItems?: { name: string; href: string; icon?: typeof LayoutDashboard }[];
};

const navigation: NavItem[] = [
  { name: 'داشبورد', href: '/dashboard', icon: LayoutDashboard },
  { name: 'مدیریت بیماران', href: '/dashboard/patients', icon: Users },
  { name: 'مدیریت خدمات', href: '/dashboard/services', icon: ClipboardList },
  { name: 'درخواست‌های Home Care', href: '/dashboard/admin/home-care-requests', icon: MessageSquareMore },
  { name: 'درخواست‌های بدون ثبت‌نام', href: '/dashboard/admin/guest-requests', icon: Sparkles },
  { name: 'مدیریت کاربران', href: '/dashboard/admin/users', icon: Users },
  { name: 'دسترسی ثبت اطلاعات', href: '/dashboard/admin/users?selfService=1', icon: ShieldCheck },
  { name: 'مدیریت شیفت‌ها', href: '/dashboard/admin/shifts', icon: Clock },
  { name: 'مدیریت آزمایش‌ها', href: '/dashboard/admin/lab-catalog', icon: FlaskConical },
  { name: 'مدیریت خدمات بیماران', href: '/dashboard/admin/patient-services', icon: HandHeart },
  { name: 'پایش مصرف دارو', href: '/dashboard/admin/medication-administration', icon: BarChart2 },
  {
    name: 'برنامه مراقبتی',
    href: '/dashboard/admin/care-plans',
    icon: HeartPulse,
    subItems: [
      { name: 'لیست برنامه‌ها', href: '/dashboard/admin/care-plans', icon: List },
      { name: 'ایجاد برنامه جدید', href: '/dashboard/admin/care-plans/new', icon: Plus },
      { name: 'داشبورد اجرای روز', href: '/dashboard/admin/care-plans/board', icon: HeartHandshake }
    ]
  },
  { name: 'پیکربندی گزارشات', href: '/dashboard/admin/report-config', icon: Settings },
  {
    name: 'مدیریت آزمون‌ها',
    href: '#',
    icon: ClipboardList,
    subItems: [
      { name: 'لیست آزمون‌ها', href: '/dashboard/admin/assessments', icon: List },
      { name: 'مدیریت آزمون کاربران', href: '/dashboard/admin/assessments/user-assignments', icon: UserCheck },
      { name: 'ایجاد آزمون', href: '/dashboard/admin/assessments/create', icon: FileText },
      { name: 'تطبیق هوشمند', href: '/dashboard/admin/matching', icon: Brain },
      { name: 'گزارش آزمون‌ها', href: '/dashboard/admin/assessments/reports', icon: BarChart2 }
    ]
  },
  {
    name: 'مدیریت ارزیابی کاربران',
    href: '/dashboard/admin/user-evaluations',
    icon: UserCheck,
    subItems: [
      { name: 'لیست فرم‌های ارزیابی', href: '/dashboard/admin/user-evaluations', icon: List },
      { name: 'مدیریت ارزیابی کاربران', href: '/dashboard/admin/user-evaluations/user-assignments', icon: UserCheck },
      { name: 'ایجاد فرم ارزیابی', href: '/dashboard/admin/user-evaluations/create', icon: FileText }
    ]
  },
  {
    name: 'مدیریت قراردادها',
    href: '/dashboard/admin/contracts',
    icon: HandCoins,
    subItems: [
      { name: 'لیست شابلون‌ها', href: '/dashboard/admin/contracts', icon: List },
      { name: 'تخصیص‌های قرارداد', href: '/dashboard/admin/contracts/assignments', icon: UserCheck },
      { name: 'ایجاد شابلون قرارداد', href: '/dashboard/admin/contracts/templates/create', icon: FileText }
    ]
  },
  { name: 'مدیریت پرسنل', href: '/dashboard/personnel', icon: UserCog },
  {
    name: 'آکادمی سالمندیار',
    href: '/dashboard/admin/academy',
    icon: GraduationCap,
    subItems: [
      { name: 'لیست آموزش‌ها', href: '/dashboard/admin/academy', icon: List },
      { name: 'ایجاد آموزش جدید', href: '/dashboard/admin/academy/create', icon: Plus },
      { name: 'دسته‌بندی‌ها', href: '/dashboard/admin/academy/categories', icon: Tag },
      { name: 'گزارش‌ها و آمار', href: '/dashboard/admin/academy/reports', icon: BarChart2 }
    ]
  },
  {
    name: 'مدیریت محتوا (CMS)',
    href: '#',
    icon: BookOpen,
    subItems: [
      { name: 'مقالات', href: '/dashboard/admin/content/articles', icon: FileText },
      { name: 'نوشتن مقاله جدید', href: '/dashboard/admin/content/articles/create', icon: Plus },
      { name: 'بیماری‌ها', href: '/dashboard/admin/content/diseases', icon: Stethoscope },
      { name: 'شهرها', href: '/dashboard/admin/content/cities', icon: MapPin },
      { name: 'راهنماها', href: '/dashboard/admin/content/guides', icon: GraduationCap },
      { name: 'ابزارهای سلامت', href: '/dashboard/admin/content/tools', icon: Calculator },
      { name: 'نویسندگان و پزشکان', href: '/dashboard/admin/content/authors', icon: UserPen },
      { name: 'لندینگ خدمات (SEO)', href: '/dashboard/admin/content/services', icon: Layers },
      { name: 'لندینگ', href: '/dashboard/admin/content/landings', icon: LayoutTemplate },
      { name: 'دسته‌بندی‌ها و تگ‌ها', href: '/dashboard/admin/content/taxonomy', icon: Tag },
      { name: 'مدیریت رسانه‌ها', href: '/dashboard/admin/content/media', icon: ImageIcon },
    ]
  },
  { name: 'مدیریت اعلان‌های پیامکی', href: '/dashboard/admin/sms-notifications', icon: MessageSquareText },
  {
    name: 'نیازمندی‌ها',
    href: '/dashboard/admin/ads',
    icon: Megaphone,
    subItems: [
      { name: 'داشبورد و آمار', href: '/dashboard/admin/ads', icon: BarChart2 },
      { name: 'لیست آگهی‌ها', href: '/dashboard/admin/ads/listings', icon: List },
      { name: 'ثبت آگهی جدید', href: '/dashboard/admin/ads/listings/create', icon: Plus },
      { name: 'دسته‌بندی‌ها', href: '/dashboard/admin/ads/categories', icon: Tag },
      { name: 'درخواست‌های ارتباط', href: '/dashboard/admin/ads/contact-requests', icon: MessageSquareMore },
      { name: 'انتشار بله', href: '/dashboard/admin/ads/publications', icon: Send },
      { name: 'تنظیمات و قالب‌ها', href: '/dashboard/admin/ads/settings', icon: Settings },
    ]
  },
  { name: 'مدیریت منوها', href: '/dashboard/admin/menus', icon: Menu },
  {
    name: 'تنظیمات',
    href: '#',
    icon: Settings,
    subItems: [
      { name: 'تنظیمات پیام', href: '/dashboard/admin/settings/notifications', icon: Bell },
      { name: 'ورود با رمز یکبار مصرف', href: '/dashboard/admin/settings/auth-otp', icon: ShieldCheck },
      { name: 'بازیابی رمز عبور', href: '/dashboard/admin/settings/password-reset', icon: KeyRound },
      { name: 'تنظیم پیام هشدار دارو', href: '/dashboard/admin/settings/medication-alerts', icon: Bell },
      { name: 'شبکه‌های اجتماعی', href: '/dashboard/admin/settings/social-links', icon: Share2 }
    ]
  },
];

// منوی مدیریت اکوسیستم — فقط برای Super Admin
const platformNavigation: NavItem[] = [
  { name: 'داشبورد پلتفرم', href: '/dashboard/platform', icon: BarChart2 },
  { name: 'مدیریت سازمان‌ها', href: '/dashboard/platform/organizations', icon: Building2 },
  { name: 'مدیران سازمان‌ها', href: '/dashboard/platform/managers', icon: ShieldCheck },
  { name: 'پلن‌های اشتراک', href: '/dashboard/platform/subscription-plans', icon: Layers },
  { name: 'همه بیماران', href: '/dashboard/platform/patients', icon: Users },
  { name: 'همه پرسنل', href: '/dashboard/platform/employees', icon: UserCog },
  { name: 'مالی و کمیسیون', href: '/dashboard/platform/finance', icon: HandCoins },
  { name: 'فعالیت‌های پلتفرم', href: '/dashboard/platform/audit', icon: Activity },
];

// منوی مدیریت سازمان — برای مدیران سازمان
const organizationNavigation: NavItem[] = [
  { name: 'پنل سازمان', href: '/dashboard/organization', icon: Building2 },
  { name: 'اعضای سازمان', href: '/dashboard/organization/members', icon: Users },
  { name: 'نقش‌ها و دسترسی‌ها', href: '/dashboard/organization/roles', icon: ShieldCheck },
  { name: 'ماژول‌ها', href: '/dashboard/organization/modules', icon: Boxes },
  { name: 'اشتراک و ظرفیت', href: '/dashboard/organization/subscription', icon: ReceiptText },
  { name: 'برندینگ سازمان', href: '/dashboard/organization/branding', icon: Palette },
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
  const hasOrganization = Boolean(user?.organizationId);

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

          {navigation.map(renderNavItem)}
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
