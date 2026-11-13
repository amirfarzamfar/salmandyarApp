import type { Metadata } from "next";
import { PortalSectionPage } from "@/components/portal/portal-section-page";

export const metadata: Metadata = {
  title: "گزارش‌های مراقبت | پورتال بیمار | سالمندیار",
  description: "جست‌وجو و مشاهده گزارش‌های مراقبتی ثبت‌شده",
};

export default function PortalReportsPage() {
  return <PortalSectionPage section="reports" />;
}
