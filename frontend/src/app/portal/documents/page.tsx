import type { Metadata } from "next";
import { PortalSectionPage } from "@/components/portal/portal-section-page";

export const metadata: Metadata = {
  title: "مدارک پزشکی | پورتال بیمار | سالمندیار",
  description: "مشاهده مدارک پزشکی ثبت‌شده در پرونده",
};

export default function PortalDocumentsPage() {
  return <PortalSectionPage section="documents" />;
}
