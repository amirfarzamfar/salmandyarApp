import type { Metadata } from "next";
import { PortalSectionPage } from "@/components/portal/portal-section-page";

export const metadata: Metadata = {
  title: "داروهای من | پورتال بیمار | سالمندیار",
  description: "برنامه مصرف دارو و سوابق ثبت‌شده",
};

export default function PortalMedicationsPage() {
  return <PortalSectionPage section="medications" />;
}
