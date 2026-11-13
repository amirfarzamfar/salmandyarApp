import type { Metadata } from "next";
import { PortalSectionPage } from "@/components/portal/portal-section-page";

export const metadata: Metadata = {
  title: "برنامه مراقبتی | پورتال بیمار | سالمندیار",
  description: "برنامه خدمات مراقبتی و دارویی بیمار",
};

export default function PortalCarePlanPage() {
  return <PortalSectionPage section="care-plan" />;
}
