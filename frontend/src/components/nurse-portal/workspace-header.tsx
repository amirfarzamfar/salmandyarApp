"use client";

import Link from "next/link";
import { UserCircle } from "lucide-react";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { PublicSiteLink } from "@/components/navigation/PublicSiteLink";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { useUser } from "@/components/auth/UserContext";
import { useNurseDrawer } from "./drawer-context";

const ROLE_LABELS: Record<string, string> = {
  Nurse: "پرستار",
  AssistantNurse: "بهیار",
  ElderlyCareAssistant: "مراقب سالمند",
  Physiotherapist: "فیزیوتراپیست",
};

/**
 * The clinical workspace header: identity, a personalised greeting, live
 * notifications and quick access to the profile.
 */
export function NurseWorkspaceHeader() {
  const { user } = useUser();
  const { open } = useNurseDrawer();

  const fullName = [user?.firstName, user?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  const roleLabel = user?.role ? ROLE_LABELS[user.role] ?? "مراقب" : undefined;

  return (
    <header className="sticky top-0 z-40 border-b border-clinical-line bg-white/85 backdrop-blur-xl">
      <div className="flex items-center gap-3 px-4 py-3 md:px-8">
        <button
          type="button"
          onClick={open}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-clinical-line bg-white text-clinical-ink transition-colors hover:bg-clinical-surface-muted md:hidden"
          aria-label="باز کردن منو"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
        </button>

        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-medical-500 to-medical-600 text-white shadow-glow-medical">
            <span className="text-base font-black leading-none">س</span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-black leading-tight text-clinical-ink">
              سالمندیار
            </p>
            <p className="truncate text-[11px] font-bold text-clinical-muted">
              پنل پرستار
            </p>
          </div>
        </div>

        {fullName ? (
          <div className="ms-6 hidden min-w-0 border-s border-clinical-line ps-6 md:block">
            <p className="truncate text-sm font-black text-clinical-ink">
              سلام، {fullName}
            </p>
            {roleLabel ? (
              <p className="text-[11px] font-bold text-clinical-muted">{roleLabel}</p>
            ) : null}
          </div>
        ) : null}

        <div className="ms-auto flex shrink-0 items-center gap-2">
          <ThemeSwitcher />
          <PublicSiteLink />
          <NotificationCenter appearance="dashboard" />
          <Link
            href="/nurse-portal/profile"
            className="grid h-10 w-10 place-items-center rounded-xl border border-clinical-line bg-white text-clinical-muted transition-colors hover:bg-clinical-surface-muted hover:text-clinical-ink"
            aria-label="پروفایل من"
            title="پروفایل من"
          >
            <UserCircle className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
