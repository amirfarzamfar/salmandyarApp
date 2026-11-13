"use client";

import { useState } from "react";
import { toast } from "react-hot-toast";
import { PortalCard } from "./ui/portal-card";
import { ArrowUpRight, FileText, FolderOpen } from "lucide-react";
import { UploadedDocumentDto } from "@/services/patient-profile.service";
import { openPrivateDocument } from "@/lib/private-documents";

const documentLabels: Record<string, string> = {
  NationalId: "کارت ملی",
  Insurance: "کارت بیمه",
  Prescription: "نسخه پزشک",
  LabTest: "آزمایش پزشکی",
  CT_MRI: "تصویر سی‌تی یا ام‌آر‌آی",
};

export function DocumentCards({ documents = [] }: { documents?: UploadedDocumentDto[] }) {
  const [openingId, setOpeningId] = useState<number | null>(null);

  const handleOpen = async (document: UploadedDocumentDto) => {
    if (!document.fileUrl) return;
    setOpeningId(document.id ?? null);
    try {
      await openPrivateDocument(document.fileUrl);
    } catch {
      toast.error("باز کردن مدرک انجام نشد. دوباره تلاش کنید.");
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <section className="mb-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-slate-900">مدارک پزشکی</h2>
          <p className="mt-1 text-xs text-slate-500">مدارکی که در پرونده شما ثبت شده‌اند</p>
        </div>
        <FolderOpen className="h-5 w-5 text-teal-700" aria-hidden="true" />
      </div>

      {documents.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-6 text-center text-sm leading-6 text-slate-500">
          هنوز مدرکی در پرونده شما ثبت نشده است.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {documents.map((document, index) => (
            <PortalCard
              key={document.id ?? `${document.documentType}-${index}`}
              className="flex items-center gap-3 border border-slate-100 bg-white p-4 shadow-sm"
              noPadding
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-bold text-slate-800">
                  {documentLabels[document.documentType ?? ""] ?? document.documentType ?? "مدرک پزشکی"}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {document.uploadDate
                    ? new Date(document.uploadDate).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" })
                    : "تاریخ ثبت نامشخص"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleOpen(document)}
                disabled={!document.fileUrl || openingId === (document.id ?? null)}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {openingId === (document.id ?? null) ? "در حال بازکردن" : "مشاهده"}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </PortalCard>
          ))}
        </div>
      )}
    </section>
  );
}
