"use client";

import { use } from "react";
import { CarePlanDetailClient } from "@/components/admin/care-plans/care-plan-detail-client";

export default function NurseCarePlanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <div className="mx-auto max-w-5xl p-3 sm:p-5">
      <CarePlanDetailClient planId={Number(id)} basePath="/nurse-portal/care-plans" />
    </div>
  );
}
