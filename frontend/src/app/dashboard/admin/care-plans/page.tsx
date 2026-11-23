import { CarePlanListClient } from "@/components/admin/care-plans/care-plan-list-client";

export default async function CarePlansPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-5">
      <CarePlanListClient initialPatientId={params?.patientId ?? ""} />
    </div>
  );
}
