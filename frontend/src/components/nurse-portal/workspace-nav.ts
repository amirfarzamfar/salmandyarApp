import {
  Activity,
  BookOpen,
  BriefcaseBusiness,
  Calendar,
  ClipboardCheck,
  FileText,
  FlaskConical,
  GraduationCap,
  HandCoins,
  LayoutDashboard,
  ListChecks,
  Store,
  UserCircle,
  type LucideIcon,
} from "lucide-react";

export type NurseNavItem = {
  icon: LucideIcon;
  label: string;
  href: string;
};

export type NurseNavGroup = {
  label: string;
  items: NurseNavItem[];
};

/**
 * The single source of truth for nurse-panel navigation.
 * Both the desktop sidebar and the mobile drawer render from this so the two
 * navigation surfaces can never drift apart.
 */
export const NURSE_NAV_GROUPS: NurseNavGroup[] = [
  {
    label: "بالینی",
    items: [
      { icon: LayoutDashboard, label: "داشبورد", href: "/nurse-portal" },
      { icon: Activity, label: "مدیریت بیماران", href: "/nurse-portal/patient-management" },
      { icon: ListChecks, label: "وظایف مراقبتی", href: "/nurse-portal/care-tasks" },
      { icon: FileText, label: "گزارش‌ها", href: "/nurse-portal/reports" },
      { icon: FlaskConical, label: "آزمایش‌ها", href: "/nurse-portal/patient-management?tab=labs-overview" },
      { icon: Calendar, label: "خدمات", href: "/nurse-portal/services" },
    ],
  },
  {
    label: "آموزش و ارزیابی",
    items: [
      { icon: ClipboardCheck, label: "ارزیابی‌ها", href: "/nurse-portal/assessments" },
      { icon: BookOpen, label: "آموزش‌های من", href: "/nurse-portal/academy" },
      { icon: GraduationCap, label: "آزمون‌ها", href: "/nurse-portal/exams" },
    ],
  },
  {
    label: "حساب کاربری",
    items: [
      { icon: BriefcaseBusiness, label: "پروفایل استخدامی", href: "/nurse-portal/employment-profile" },
      { icon: HandCoins, label: "قرارداد همکاری", href: "/nurse-portal/contract" },
      { icon: Store, label: "بازار خدمات", href: "/nurse-portal/marketplace" },
      { icon: ClipboardCheck, label: "تخصیص‌های مراقبتی", href: "/nurse-portal/marketplace/assignments" },
      { icon: HandCoins, label: "درآمد و تسویه", href: "/nurse-portal/marketplace/business" },
      { icon: UserCircle, label: "پروفایل", href: "/nurse-portal/profile" },
    ],
  },
];

/**
 * After final document approval the employment-profile entry is hidden; if an
 * admin reopens it for editing (isReopenedForEdit) it becomes visible again.
 */
export function filterNurseNavGroups(
  groups: NurseNavGroup[],
  hideEmploymentProfile: boolean
): NurseNavGroup[] {
  if (!hideEmploymentProfile) return groups;

  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => item.href !== "/nurse-portal/employment-profile"
      ),
    }))
    .filter((group) => group.items.length > 0);
}

/** Preserves the existing active-route semantics of the nurse panel. */
export function isNurseNavActive(pathname: string, href: string) {
  if (href === "/nurse-portal") return pathname === "/nurse-portal";
  return pathname === href || pathname.startsWith(href);
}
