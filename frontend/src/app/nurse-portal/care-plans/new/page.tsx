"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { CarePlanWizard } from "@/components/admin/care-plans/care-plan-wizard";
import { useUser } from "@/components/auth/UserContext";

function NewCarePlanContent() {
  const searchParams = useSearchParams();
  const { user } = useUser();
  const patientId = Number(searchParams.get("patientId")) || undefined;

  return (
    <CarePlanWizard
      initialPatientId={patientId}
      defaultCaregiverId={user?.id}
      basePath="/nurse-portal/care-plans"
    />
  );
}

export default function NurseNewCarePlanPage() {
  return (
    <div className="mx-auto max-w-4xl p-3 sm:p-5">
      <Suspense
        fallback={
          <div className="flex items-center justify-center gap-2 p-12 text-sm font-bold text-gray-400">
            <Loader2 className="h-5 w-5 animate-spin" /> در حال بارگذاری...
          </div>
        }
      >
        <NewCarePlanContent />
      </Suspense>
    </div>
  );
}
