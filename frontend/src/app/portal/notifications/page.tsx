import type { Metadata } from "next";
import { PortalNotificationsPage } from "@/components/portal/portal-notifications-page";

export const metadata: Metadata = {
  title: "اعلان‌ها | پورتال بیمار | سالمندیار",
  description: "مشاهده و مدیریت اعلان‌ها و یادآوری‌های مراقبتی",
};

export default function PortalNotificationsRoute() {
  return <PortalNotificationsPage />;
}
