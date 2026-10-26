import { useEffect, useState } from 'react';
import { patientService } from '@/services/patient.service';
import { nursingReportService } from '@/services/nursing-report.service';
import { NursingReport } from '@/types/patient';
import NursingReportForm from '../NursingReportForm';
import { toast } from 'react-hot-toast';
import { Pencil, Trash2 } from 'lucide-react';

export default function NursingReportsTab({ patientId }: { patientId: number }) {
  const [reports, setReports] = useState<NursingReport[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingReportId, setEditingReportId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchReports = async () => {
    try {
      const data = await patientService.getReports(patientId);
      setReports(data);
    } catch {
      setReports([]);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [patientId]);

  const handleEdit = (reportId: number) => {
    setEditingReportId(reportId);
    setIsFormOpen(true);
  };

  const handleDelete = async (reportId: number) => {
    if (!confirm('آیا از حذف این گزارش پرستاری اطمینان دارید؟ این عملیات قابل بازگشت نیست.')) return;
    try {
      setDeletingId(reportId);
      await nursingReportService.deleteReport(reportId);
      toast.success('گزارش پرستاری با موفقیت حذف شد');
      fetchReports();
    } catch (err: any) {
      const message = err?.response?.data?.error || 'خطا در حذف گزارش';
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingReportId(null);
  };

  if (isFormOpen) {
    return (
      <NursingReportForm
        patientId={patientId}
        reportId={editingReportId ?? undefined}
        onSuccess={() => { closeForm(); fetchReports(); }}
        onCancel={closeForm}
      />
    );
  }

  return (
    <div>
      <div className="flex justify-between mb-4">
        <h3 className="font-bold text-lg">گزارش‌های پرستاری</h3>
        <button
          onClick={() => setIsFormOpen(true)}
          className="bg-teal-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-teal-700"
        >
          ثبت گزارش جدید
        </button>
      </div>
      <div className="space-y-4">
        {reports.map(r => (
          <div key={r.id} className="bg-gray-50 p-4 rounded-lg border">
            <div className="flex justify-between items-start mb-2">
              <div className="flex items-center gap-2">
                <span className="font-bold">{r.authorName || 'پرستار'}</span>
                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                  {r.shift === 'Morning' ? 'صبح' : r.shift === 'Evening' ? 'عصر' : 'شب'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500" dir="ltr">{new Date(r.createdAt).toLocaleString('fa-IR')}</span>
                <div className="flex items-center gap-1">
                  {r.canEdit && (
                    <button
                      onClick={() => handleEdit(r.id)}
                      className="p-1.5 text-gray-500 hover:text-teal-600 hover:bg-teal-50 rounded transition-colors"
                      title="ویرایش گزارش"
                    >
                      <Pencil size={15} />
                    </button>
                  )}
                  {r.canDelete && (
                    <button
                      onClick={() => handleDelete(r.id)}
                      disabled={deletingId === r.id}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                      title="حذف گزارش"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <p className="text-gray-700 whitespace-pre-line">{r.content}</p>
          </div>
        ))}
        {reports.length === 0 && <p className="text-gray-500 text-center">هنوز گزارشی ثبت نشده است.</p>}
      </div>
    </div>
  );
}
