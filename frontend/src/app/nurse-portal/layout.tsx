import type { Metadata } from "next";
import "../portal/portal.css"; // Reuse the premium portal theme + clinical workspace layer
import { NurseBottomNav } from "@/components/nurse-portal/bottom-nav";
import { NurseSidebar } from "@/components/nurse-portal/sidebar";
import { NurseDrawerProvider } from "@/components/nurse-portal/mobile-drawer";
import { NurseWorkspaceHeader } from "@/components/nurse-portal/workspace-header";
import { MedicationAlertBanner } from "@/components/portal/medication-alert-banner";
import { CaregiverProfileGuard } from "@/components/caregiver-profile/CaregiverProfileGuard";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PanelPageNav } from "@/components/navigation/PanelPageNav";
import { MarketplaceHiddenGuard } from "@/components/marketplace/marketplace-hidden-guard";

export const metadata: Metadata = {
  title: "پنل پرستار | سالمندیار",
  description: "مدیریت بیماران و خدمات پرستاری در منزل",
  // پنل پرستار خصوصی است و نباید در نتایج جستجو ایندکس شود.
  robots: { index: false, follow: false, nocache: true },
};

const caregiverRoles = ["Nurse", "AssistantNurse", "ElderlyCareAssistant", "Physiotherapist"];

export default function NursePortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ProtectedRoute allowedRoles={caregiverRoles}>
      <NurseDrawerProvider>
        <div className="clinical-workspace min-h-screen font-sans md:pr-64">
          <NurseSidebar />
          <NurseWorkspaceHeader />

          <main className="mx-auto w-full max-w-md px-4 py-4 transition-all duration-300 md:max-w-none md:px-8 md:py-8">
            <div className="mb-4">
              <CaregiverProfileGuard />
            </div>

            <div className="mb-4">
              <MedicationAlertBanner />
            </div>

            <PanelPageNav panel="nurse" className="mt-2" />

            <MarketplaceHiddenGuard
              marketplacePrefix="/nurse-portal/marketplace"
              homeHref="/nurse-portal"
            >
              {children}
            </MarketplaceHiddenGuard>
          </main>

          <NurseBottomNav />
        </div>
      </NurseDrawerProvider>
    </ProtectedRoute>
  );
}
