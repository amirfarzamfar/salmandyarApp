import type { Metadata } from "next";
import "./portal.css";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PanelPageNav } from "@/components/navigation/PanelPageNav";
import { PortalBottomNav, PortalSectionNav } from "@/components/portal/portal-section-nav";
import { ElderModeProvider } from "@/components/portal/elder-mode-context";
import Navbar from "@/components/landing/Navbar";
import { PortalFrame } from "@/components/portal/portal-frame";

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
        <PortalFrame>
          <Navbar />
          <a href="#patient-portal-content" className="portal-skip-link">رفتن به محتوای پنل</a>
          <div aria-hidden="true" className="h-16" />
          <main id="patient-portal-content" tabIndex={-1} className="portal-content">
            <PanelPageNav panel="portal" className="px-4 sm:px-6" />
            <PortalSectionNav />
            {children}
          </main>
          <PortalBottomNav />
        </PortalFrame>
      </ElderModeProvider>
    </ProtectedRoute>
  );
}
