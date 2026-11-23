"use client";

import { Suspense } from "react";
import { CarePlanBoardClient } from "@/components/admin/care-plans/care-plan-board-client";

export default function CarePlanBoardPage() {
  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-5">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
        <CarePlanBoardClient />
      </Suspense>
    </div>
  );
}
