'use client';

import { Loader2, TriangleAlert } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  danger: boolean;
}

interface ConfirmDialogProps {
  state: ConfirmDialogState | null;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * دیالوگ تاییدیه مبتنی بر Radix برای عملیات‌های مدیریتی محتوا.
 * جایگزین window.confirm در پنل ادمین است.
 */
export function ConfirmDialog({ state, busy = false, onCancel, onConfirm }: ConfirmDialogProps) {
  return (
    <Dialog open={!!state} onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent className="max-w-md" dir="rtl">
        {state ? (
          <>
            <DialogHeader className="text-right sm:text-right">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-lg ${
                    state.danger
                      ? 'bg-gradient-to-br from-rose-500 to-red-600 shadow-rose-500/25'
                      : 'bg-gradient-to-br from-teal-500 to-teal-600 shadow-teal-500/25'
                  }`}
                >
                  <TriangleAlert className="h-5 w-5 text-white" />
                </div>
                <div>
                  <DialogTitle className="text-right text-base font-bold text-slate-900">
                    {state.title}
                  </DialogTitle>
                  <DialogDescription className="mt-1 text-right text-sm leading-relaxed text-slate-500">
                    {state.message}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <DialogFooter className="flex-row-reverse gap-2 pt-1 sm:flex-row-reverse">
              <button
                type="button"
                onClick={onConfirm}
                disabled={busy}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white shadow-md transition disabled:opacity-60 ${
                  state.danger
                    ? 'bg-rose-600 shadow-rose-600/20 hover:bg-rose-700'
                    : 'bg-teal-600 shadow-teal-600/20 hover:bg-teal-700'
                }`}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {state.confirmLabel}
              </button>
              <button
                type="button"
                onClick={onCancel}
                disabled={busy}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                انصراف
              </button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export default ConfirmDialog;
