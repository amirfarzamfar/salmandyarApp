"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Phone, PhoneCall, Clock } from "lucide-react";
import { PortalButton } from "./ui/portal-button";
import { patientService } from "@/services/patient.service";
import { CurrentShiftNurseContact } from "@/types/patient";
import { formatCareDateTime } from "@/lib/care-plan-format";

interface QuickConnectProps {
  patientId?: number | null;
}

export function QuickConnect({ patientId }: QuickConnectProps) {
  const [contact, setContact] = useState<CurrentShiftNurseContact | null>(null);
  const [isLoadingContact, setIsLoadingContact] = useState(false);

  useEffect(() => {
    const loadContact = async () => {
      if (!patientId) {
        setContact(null);
        return;
      }

      try {
        setIsLoadingContact(true);
        const currentShiftNurse = await patientService.getCurrentShiftNurseContact(patientId);
        setContact(currentShiftNurse);
      } catch (error) {
        console.error("Failed to fetch current shift nurse contact", error);
        setContact(null);
      } finally {
        setIsLoadingContact(false);
      }
    };

    void loadContact();
  }, [patientId]);

  const handleCall = () => {
    if (!contact?.phoneNumber) {
      toast.error("برای شیفت جاری پرستاری با شماره تماس معتبر تعیین نشده است.");
      return;
    }

    window.location.href = `tel:${contact.phoneNumber}`;
  };

  const contactHint = isLoadingContact
    ? "در حال بررسی پرستار شیفت جاری..."
    : contact?.phoneNumber
      ? `پرستار شیفت جاری: ${contact.fullName}`
      : "برای شیفت جاری پرستاری تعیین نشده است.";

  return (
    <section
      aria-label="ارتباط با پرستار مسئول"
      className="mb-6 rounded-[20px] border border-teal-200 bg-teal-50 p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <PhoneCall className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-800">ارتباط با پرستار مسئول</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600" role="status">
              {contactHint}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:w-auto sm:shrink-0 sm:flex-row sm:items-center">
          <div className="flex w-full items-center gap-3 rounded-2xl border border-teal-100 bg-white/80 px-4 py-3 sm:w-auto sm:py-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">پایان شیفت پرستار جاری</p>
              <p className="mt-0.5 text-sm font-bold text-slate-800">
                {contact?.shiftEndsAt ? formatCareDateTime(contact.shiftEndsAt) : "—"}
              </p>
            </div>
          </div>

          <PortalButton
            variant="primary"
            size="md"
            className="w-full min-w-0 whitespace-nowrap px-3 text-sm shadow-emerald-600/15 sm:w-auto sm:px-5"
            onClick={handleCall}
            isLoading={isLoadingContact}
            disabled={!contact?.phoneNumber}
          >
            <Phone className="w-5 h-5" />
            <span>تماس فوری با پرستار</span>
          </PortalButton>
        </div>
      </div>
    </section>
  );
}
