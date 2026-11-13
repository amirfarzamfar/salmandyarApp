"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { LogOut, Phone, PhoneCall } from "lucide-react";
import { PortalButton } from "./ui/portal-button";
import { patientService } from "@/services/patient.service";
import { CurrentShiftNurseContact } from "@/types/patient";
import { useUser } from "@/components/auth/UserContext";

interface QuickConnectProps {
  patientId?: number | null;
}

export function QuickConnect({ patientId }: QuickConnectProps) {
  const { logout } = useUser();
  const [contact, setContact] = useState<CurrentShiftNurseContact | null>(null);
  const [isLoadingContact, setIsLoadingContact] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
    } catch (error) {
      console.error("Logout failed", error);
      toast.error("خروج از حساب انجام نشد.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const contactHint = isLoadingContact
    ? "در حال بررسی پرستار شیفت جاری..."
    : contact?.phoneNumber
      ? `پرستار شیفت جاری: ${contact.fullName}`
      : "برای شیفت جاری پرستاری تعیین نشده است.";

  return (
    <section
      aria-label="ارتباط و خروج از پنل"
      className="mb-5 rounded-3xl border border-emerald-100 bg-gradient-to-l from-white via-white to-emerald-50/70 p-3 shadow-sm sm:p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <PhoneCall className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-slate-800">ارتباط با پرستار مسئول</h2>
            <p className="mt-0.5 truncate text-xs text-slate-500" role="status">
              {contactHint}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:w-auto sm:shrink-0">
          <PortalButton
            variant="primary"
            size="md"
            className="min-w-0 whitespace-nowrap px-3 text-sm shadow-emerald-600/15 sm:px-5"
            onClick={handleCall}
            isLoading={isLoadingContact}
            disabled={!contact?.phoneNumber}
          >
            <Phone className="w-5 h-5" />
            <span>تماس فوری با پرستار</span>
          </PortalButton>
          <div className="hidden sm:block">
            <PortalButton
              variant="secondary"
              size="md"
              className="px-3 text-slate-600"
              onClick={handleLogout}
              isLoading={isLoggingOut}
              aria-label="خروج از پنل"
            >
              <LogOut className="w-5 h-5" />
              <span>خروج</span>
            </PortalButton>
          </div>
        </div>
      </div>
    </section>
  );
}
