"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { useUser } from "@/components/auth/UserContext";
import {
  CaregiverEmploymentApprovalStatus,
  caregiverProfileService,
} from "@/services/caregiver-profile.service";
import { NurseDrawerContext } from "./drawer-context";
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

/**
 * Owns the mobile navigation sheet and exposes `open()` to the workspace
 * header, so the header's menu button and the sheet stay in sync without a
 * second floating trigger.
 */
export function NurseDrawerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, logout } = useUser();
  const [open, setOpen] = useState(false);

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

  const groups = useMemo(
    () => filterNurseNavGroups(NURSE_NAV_GROUPS, hideEmploymentProfile, hideMarketplace),
    [hideEmploymentProfile, hideMarketplace]
  );

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
  };

  const topOffset = "calc(0.75rem + env(safe-area-inset-top))";

  return (
    <NurseDrawerContext.Provider value={{ open: () => setOpen(true) }}>
      {children}

      <div
        className={cn(
          "fixed inset-0 z-40 bg-clinical-ink/40 backdrop-blur-sm transition-opacity duration-300 md:hidden",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={() => setOpen(false)}
        aria-hidden={!open}
      />

      <aside
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-[88vw] max-w-80 flex-col border-s border-clinical-line bg-white/95 backdrop-blur-2xl shadow-soft-lg transition-transform duration-300 ease-out md:hidden",
          open ? "translate-x-0" : "translate-x-full"
        )}
        role="dialog"
        aria-modal="true"
        aria-label="منوی پنل پرستار"
        aria-hidden={!open}
      >
        <div
          className="flex items-center justify-between border-b border-clinical-line px-4 py-3"
          style={{ paddingTop: topOffset }}
        >
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-medical-500 to-medical-600 text-white shadow-glow-medical">
              <span className="text-base font-black leading-none">س</span>
            </div>
            <div>
              <div className="text-base font-black tracking-tight text-clinical-ink">
                سالمندیار
              </div>
              <div className="text-[11px] font-bold text-clinical-muted">
                منوی پنل پرستار
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-10 w-10 place-items-center rounded-2xl text-clinical-muted transition-colors hover:bg-clinical-surface-muted hover:text-clinical-ink"
            aria-label="بستن منو"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-4 py-4 scrollbar-hide">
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
                    className={cn(
                      "flex min-h-12 items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors group",
                      isActive
                        ? "bg-medical-50 font-bold text-medical-700"
                        : "font-medium text-clinical-muted hover:bg-clinical-surface-muted hover:text-clinical-ink"
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors",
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

        <div className="border-t border-clinical-line px-4 py-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2.5 font-medium text-rose-600 transition-colors hover:bg-rose-50 group"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-500">
              <LogOut size={18} strokeWidth={2} />
            </span>
            <span className="text-sm">خروج از حساب</span>
          </button>
        </div>
      </aside>
    </NurseDrawerContext.Provider>
  );
}
