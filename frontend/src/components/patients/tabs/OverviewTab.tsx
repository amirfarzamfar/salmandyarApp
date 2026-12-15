'use client';

import { useState } from 'react';
import { AlertCircle, Loader2, Pencil, Phone, Stethoscope } from 'lucide-react';
import { Patient } from '@/types/patient';
import { patientService } from '@/services/patient.service';

interface OverviewTabProps {
  patient: Patient;
  onUpdated?: (patch: Pick<Patient, 'medicalHistory' | 'needs' | 'address'>) => void;
}

const isBlank = (value?: string | null) => !value || value.trim().length === 0;

export default function OverviewTab({ patient, onUpdated }: OverviewTabProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    medicalHistory: patient.medicalHistory ?? '',
    needs: patient.needs ?? '',
    address: patient.address ?? '',
  });

  const startEdit = () => {
    setForm({
      medicalHistory: patient.medicalHistory ?? '',
      needs: patient.needs ?? '',
      address: patient.address ?? '',
    });
    setError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setError(null);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await patientService.updateAdminInfo(patient.id, {
        primaryDiagnosis: patient.primaryDiagnosis,
        careLevel: patient.careLevel,
        specialNeeds: form.needs.trim(),
        medicalHistory: form.medicalHistory.trim(),
        address: form.address.trim(),
      });
      onUpdated?.({
        medicalHistory: updated.medicalHistory,
        needs: updated.needs,
        address: updated.address,
      });
      setEditing(false);
    } catch (err) {
      console.error('Error updating patient overview info:', err);
      setError('ذخیره اطلاعات با خطا مواجه شد. لطفاً دوباره تلاش کنید.');
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <form onSubmit={handleSave} className="space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-gray-100 bg-gray-50 p-4">
            <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
              <Stethoscope className="h-4 w-4 text-teal-600" />
              اطلاعات پزشکی
            </h3>
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm text-gray-600">سوابق پزشکی:</span>
                <textarea
                  value={form.medicalHistory}
                  onChange={(e) => setForm((prev) => ({ ...prev, medicalHistory: e.target.value }))}
                  rows={4}
                  placeholder="سابقه بیماری‌ها، جراحی‌ها و شرایط پزشکی بیمار را وارد کنید..."
                  className="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition-colors focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm text-gray-600">نیازهای ویژه:</span>
                <textarea
                  value={form.needs}
                  onChange={(e) => setForm((prev) => ({ ...prev, needs: e.target.value }))}
                  rows={4}
                  placeholder="نیازهای مراقبتی و حمایتی خاص بیمار را وارد کنید..."
                  className="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition-colors focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-gray-100 bg-gray-50 p-4">
            <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
              <Phone className="h-4 w-4 text-teal-600" />
              اطلاعات تماس
            </h3>
            <label className="block">
              <span className="mb-1 block text-sm text-gray-600">آدرس:</span>
              <textarea
                value={form.address}
                onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                rows={6}
                placeholder="آدرس محل سکونت بیمار را وارد کنید..."
                className="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition-colors focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </label>
          </section>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={cancelEdit}
            disabled={saving}
            className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
          >
            انصراف
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-500">
          اطلاعات کلیدی بیمار؛ در صورت خالی بودن هر بخش می‌توانید آن را تکمیل کنید.
        </p>
        <button
          type="button"
          onClick={startEdit}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-2 text-sm font-semibold text-teal-700 transition-colors hover:bg-teal-50 sm:w-auto"
        >
          <Pencil className="h-4 w-4" />
          ویرایش اطلاعات
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-100 bg-gray-50 p-4">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
            <Stethoscope className="h-4 w-4 text-teal-600" />
            اطلاعات پزشکی
          </h3>
          <div className="space-y-4">
            <OverviewField label="سوابق پزشکی" value={patient.medicalHistory} />
            <OverviewField label="نیازهای ویژه" value={patient.needs} />
          </div>
        </section>

        <section className="rounded-xl border border-gray-100 bg-gray-50 p-4">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
            <Phone className="h-4 w-4 text-teal-600" />
            اطلاعات تماس
          </h3>
          <OverviewField label="آدرس" value={patient.address} />
        </section>
      </div>
    </div>
  );
}

function OverviewField({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <div className="text-sm text-gray-500">{label}:</div>
      {isBlank(value) ? (
        <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-dashed border-gray-300 bg-white px-3 py-2 text-sm text-gray-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          ثبت نشده است — برای تکمیل روی «ویرایش اطلاعات» بزنید.
        </div>
      ) : (
        <div className="mt-1 whitespace-pre-wrap break-words font-medium text-gray-900">{value}</div>
      )}
    </div>
  );
}
