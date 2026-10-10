"use client";

import { use } from "react";
import { AcademyTrainingForm } from "@/components/admin/academy/AcademyTrainingForm";

type Props = { params: Promise<{ id: string | number }> };

export default function AdminAcademyEditPage({ params }: Props) {
  const { id } = use(params);
  const numericId = typeof id === "string" ? parseInt(id, 10) : id;
  return <AcademyTrainingForm mode="edit" initialId={Number(numericId)} />;
}
