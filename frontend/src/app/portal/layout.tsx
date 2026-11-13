import type { Metadata } from "next";
import "./portal.css";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PanelPageNav } from "@/components/navigation/PanelPageNav";
import { PortalBottomNav, PortalSectionNav } from "@/components/portal/portal-section-nav";
import { ElderModeProvider } from "@/components/portal/elder-mode-context";
import Navbar from "@/components/landing/Navbar";

export const metadata: Metadata = {
  title: "پروفایل سلامت | سالمندیار",
  description: "مدیریت سلامت و مراقبت در منزل",
};

const portalRoles = ["Patient", "Elderly", "PatientFamily"];

export default function PortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ProtectedRoute allowedRoles={portalRoles}>
      <ElderModeProvider>
        <Navbar />
        <div className="min-h-screen bg-[#f6faf8] font-sans text-gray-800 selection:bg-medical-200 selection:text-medical-900 pb-24 md:pb-0">
          <div aria-hidden="true" className="h-16" />
          <main className="max-w-md mx-auto md:max-w-7xl md:px-6 md:py-8 min-h-screen">
            <PanelPageNav panel="portal" />
            <PortalSectionNav />
            {children}
          </main>
          <PortalBottomNav />
        </div>
      </ElderModeProvider>
    </ProtectedRoute>
  );
}
