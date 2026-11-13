import type { Metadata } from "next";
import { PortalSectionPage } from "@/components/portal/portal-section-page";

export const metadata: Metadata = {
  title: "علائم حیاتی | پورتال بیمار | سالمندیار",
  description: "مشاهده تاریخچه و روند علائم حیاتی ثبت‌شده",
};

export default function PortalVitalsPage() {
  return <PortalSectionPage section="vitals" />;
}
