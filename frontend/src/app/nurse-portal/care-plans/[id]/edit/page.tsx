"use client";

import { use } from "react";
import { CarePlanWizard } from "@/components/admin/care-plans/care-plan-wizard";

export default function NurseEditCarePlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <div className="mx-auto max-w-4xl p-3 sm:p-5">
      <CarePlanWizard planId={Number(id)} basePath="/nurse-portal/care-plans" />
    </div>
  );
}
