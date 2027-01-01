"use client";

import { Activity, FileText, HeartPulse, LayoutDashboard, ListChecks } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Mobile clinical quick-bar. Five one-tap destinations cover the shift's core
 * jobs: the dashboard, the patient list, today's care tasks, writing a report,
 * and recording vital signs.
 */
export function NurseBottomNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isDashboard = pathname === "/nurse-portal";
  const isTasks = pathname.startsWith("/nurse-portal/care-tasks");
  const isReports =
    pathname === "/nurse-portal/reports" ||
    pathname.startsWith("/nurse-portal/reports/");
  const isVitalQuick =
    pathname.startsWith("/nurse-portal/patient-management") &&
    searchParams.get("openVitals") === "1";
  const isMyPatients =
    (pathname.startsWith("/nurse-portal/patient-management") && !isVitalQuick) ||
    pathname.startsWith("/nurse-portal/patient/") ||
    pathname.startsWith("/nurse-portal/vital-signs");

  return (
    <nav className="fixed inset-x-0 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-40 px-3 md:hidden">
      <div className="mx-auto max-w-md rounded-[1.75rem] border border-white/50 bg-white/85 px-2 py-1.5 shadow-soft-lg backdrop-blur-2xl dark:border-gray-700/60">
        <div className="grid grid-cols-5 gap-0.5">
          <NavItem icon={LayoutDashboard} label="داشبورد" href="/nurse-portal" active={isDashboard} />
          <NavItem icon={Activity} label="بیماران" href="/nurse-portal/patient-management" active={isMyPatients} />
          <NavItem icon={ListChecks} label="وظایف" href="/nurse-portal/care-tasks" active={isTasks} />
          <NavItem icon={FileText} label="گزارش" href="/nurse-portal/reports?new=1" active={isReports} />
          <NavItem icon={HeartPulse} label="علائم" href="/nurse-portal/patient-management?openVitals=1" active={isVitalQuick} />
        </div>
      </div>
    </nav>
  );
}

function NavItem({
  icon: Icon,
  label,
  href,
  active = false,
}: {
  icon: typeof LayoutDashboard;
  label: string;
  href: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="group flex min-h-14 flex-col items-center justify-center gap-1 rounded-[1.25rem] px-0.5 py-1.5 transition-transform active:scale-95"
    >
      <span
        className={[
          "grid h-9 w-9 place-items-center rounded-[1.1rem] transition-colors",
          active
            ? "bg-gradient-to-br from-medical-500 to-medical-600 text-white shadow-glow-medical"
            : "bg-transparent text-clinical-muted-soft group-hover:text-medical-600",
        ].join(" ")}
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.5 : 2} />
      </span>
      <span
        className={[
          "text-[10px] font-black tracking-tight transition-colors",
          active ? "text-medical-700" : "text-clinical-muted-soft group-hover:text-clinical-muted",
        ].join(" ")}
      >
        {label}
      </span>
    </Link>
  );
}
