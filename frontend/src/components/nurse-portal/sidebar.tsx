"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useUser } from "@/components/auth/UserContext";
import {
  CaregiverEmploymentApprovalStatus,
  caregiverProfileService,
} from "@/services/caregiver-profile.service";
import { cn } from "@/lib/utils";
import { useMarketplaceVisibility } from "@/components/marketplace/use-marketplace-visibility";
import {
  NURSE_NAV_GROUPS,
  filterNurseNavGroups,
  isNurseNavActive,
} from "./workspace-nav";

const caregiverRoles = new Set([
  "Nurse",
  "AssistantNurse",
  "ElderlyCareAssistant",
  "Physiotherapist",
]);

export function NurseSidebar() {
  const pathname = usePathname();
  const { user, logout } = useUser();

  const isCaregiver = !!user?.role && caregiverRoles.has(user.role);
  const { data: profileStatus } = useQuery({
    queryKey: ["caregiver-profile-status"],
    queryFn: caregiverProfileService.getMyStatus,
    enabled: isCaregiver,
    retry: false,
  });

  // پس از تایید نهایی مدارک، پروفایل استخدامی از منو حذف می‌شود؛
  // اگر ادمین آن را برای ویرایش بازگشایی کند (isReopenedForEdit) دوباره نمایش داده می‌شود.
  const hideEmploymentProfile =
    !!profileStatus &&
    profileStatus.employmentStatus === CaregiverEmploymentApprovalStatus.Approved &&
    !profileStatus.isReopenedForEdit;

  const { isHidden: hideMarketplace } = useMarketplaceVisibility();

  const groups = filterNurseNavGroups(NURSE_NAV_GROUPS, hideEmploymentProfile, hideMarketplace);

  return (
    <aside className="fixed top-0 right-0 z-50 hidden h-screen w-64 flex-col border-s border-clinical-line bg-white md:flex">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-medical-500 to-medical-600 text-white shadow-glow-medical">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className="h-6 w-6"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
        </div>
        <div>
          <h1 className="text-lg font-black tracking-tight text-clinical-ink">
            سالمندیار
          </h1>
          <p className="text-[11px] font-bold text-clinical-muted">پنل پرستار</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4 scrollbar-hide">
        {groups.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-2 text-[11px] font-black tracking-tight text-clinical-muted-soft">
              {group.label}
            </p>
            {group.items.map((item) => {
              const isActive = isNurseNavActive(pathname, item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors group",
                    isActive
                      ? "bg-medical-50 font-bold text-medical-700"
                      : "font-medium text-clinical-muted hover:bg-clinical-surface-muted hover:text-clinical-ink"
                  )}
                >
                  <span
                    className={cn(
                      "grid h-8 w-8 shrink-0 place-items-center rounded-xl transition-colors",
                      isActive
                        ? "bg-white text-medical-600 shadow-sm"
                        : "bg-clinical-surface-muted text-clinical-muted-soft group-hover:text-clinical-muted"
                    )}
                  >
                    <Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
                  </span>
                  <span className="flex-1 truncate text-sm">{item.label}</span>
                  {isActive ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-medical-500 shadow-glow-medical" />
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-clinical-line p-3">
        <button
          type="button"
          onClick={logout}
          className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 py-2.5 font-medium text-rose-600 transition-colors hover:bg-rose-50 group"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-500">
            <LogOut size={18} strokeWidth={2} />
          </span>
          <span className="text-sm">خروج از حساب</span>
        </button>
      </div>
    </aside>
  );
}
