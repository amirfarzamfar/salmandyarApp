'use client';

import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { patientService } from '@/services/patient.service';
import { Patient, CareLevel } from '@/types/patient';
import OverviewTab from '@/components/patients/tabs/OverviewTab';
import VitalSignsTab from '@/components/patients/tabs/VitalSignsTab';
import MedicationsTab from '@/components/patients/tabs/MedicationsTab';
import CareServicesTab from '@/components/patients/tabs/CareServicesTab';
import NursingReportsTab from '@/components/patients/tabs/NursingReportsTab';
import PatientProfileTab from '@/components/patients/tabs/PatientProfileTab';
import TimelineTab from '@/components/patients/tabs/TimelineTab';
import PatientCarePlanTab from '@/components/patients/tabs/PatientCarePlanTab';
import AlertCenterTab from '@/components/patients/tabs/alerts/AlertCenterTab';
import { PatientLabsTab } from '@/features/labs/PatientLabsTab';
import { Activity, ClipboardList, Clock, FileText, User, Pill, ClipboardCheck, FlaskConical, HeartPulse, BellRing } from 'lucide-react';
import { formatPatientAge } from '@/utils/patient-display';

const tabs = [
  { id: 'overview', label: 'نمای کلی', icon: User },
  { id: 'profile', label: 'پروفایل درمانی', icon: ClipboardCheck },
  { id: 'vitals', label: 'علائم حیاتی', icon: Activity },
  { id: 'medications', label: 'داروها', icon: Pill },
  { id: 'services', label: 'خدمات', icon: ClipboardList },
  { id: 'care-plan', label: 'برنامه مراقبتی', icon: HeartPulse },
  { id: 'labs', label: 'آزمایش‌ها', icon: FlaskConical },
  { id: 'reports', label: 'گزارش‌های پرستاری', icon: FileText },
  { id: 'timeline', label: 'تایم‌لاین', icon: Clock },
  { id: 'alerts', label: 'هشدارها و اعلان‌ها', icon: BellRing },
];

export default function PatientProfilePageClient() {
  const params = useParams();
  const id = Number(params.id);
  const searchParams = useSearchParams();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const tabParam = searchParams.get('tab');
  const doseIdParam = searchParams.get('doseId');
  const highlightedDoseId = doseIdParam ? Number(doseIdParam) : null;

  useEffect(() => {
    if (id) fetchPatient();
  }, [id]);

  useEffect(() => {
    if (!tabParam) return;
    if (tabs.some((t) => t.id === tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const fetchPatient = async () => {
    try {
      const data = await patientService.getById(id);
      setPatient(data);
    } catch (error) {
      console.error('Error fetching patient:', error);
      setPatient({
        id: id,
        firstName: 'احمد',
        lastName: 'رضایی',
        age: 75,
        primaryDiagnosis: 'دیابت نوع ۲',
        currentStatus: 'Stable',
        responsibleNurseName: 'سارا محمدی',
        dateOfBirth: '1330/01/01',
        medicalHistory: 'سابقه فشار خون بالا',
        needs: 'نیاز به کمک در راه رفتن',
        address: 'تهران، خیابان ولیعصر',
        careLevel: CareLevel.Level2,
        responsibleNurseId: '1'
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>در حال بارگذاری...</div>;
  if (!patient) return <div>بیمار یافت نشد.</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl shadow-sm flex items-center justify-between">
        <div className="flex items-center">
          <div className="h-16 w-16 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 text-2xl font-bold ml-4">
            {patient.firstName ? patient.firstName[0] : '?'}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{patient.firstName || 'نامشخص'} {patient.lastName || ''}</h1>
            <div className="flex items-center text-gray-500 mt-1">
              <span className="ml-4">سن: {formatPatientAge(patient.age, patient.dateOfBirth)}</span>
              <span className="ml-4">تشخیص: {patient.primaryDiagnosis || 'نامشخص'}</span>
              <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                patient.currentStatus === 'Critical' ? 'bg-red-100 text-red-800' :
                patient.currentStatus === 'Stable' ? 'bg-green-100 text-green-800' :
                'bg-yellow-100 text-yellow-800'
              }`}>
                {patient.currentStatus === 'Critical' ? 'بحرانی' : 
                 patient.currentStatus === 'Stable' ? 'پایدار' : 'در حال بهبود'}
              </span>
            </div>
          </div>
        </div>
        <div className="text-left">
          <p className="text-sm text-gray-500">پرستار مسئول</p>
          <p className="font-medium text-gray-900">{patient.responsibleNurseName || 'تعیین نشده'}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex gap-2 overflow-x-auto whitespace-nowrap px-2 scrollbar-hide md:overflow-visible md:whitespace-normal md:px-0" aria-label="Tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-shrink-0 md:flex-1 w-auto py-3 md:py-4 px-3 md:px-1 text-center border-b-2 font-medium text-xs md:text-sm flex items-center justify-center transition-colors ${
                  activeTab === tab.id
                    ? 'border-teal-500 text-teal-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <tab.icon className={`ml-2 h-4 w-4 md:h-5 md:w-5 ${activeTab === tab.id ? 'text-teal-500' : 'text-gray-400'}`} />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'overview' && (
            <OverviewTab
              patient={patient}
              onUpdated={(patch) => setPatient((prev) => (prev ? { ...prev, ...patch } : prev))}
            />
          )}
          {activeTab === 'profile' && (
            <PatientProfileTab
              userId={patient.userId}
              editHref={patient.userId ? `/dashboard/patients/${patient.id}/profile-wizard?userId=${patient.userId}` : undefined}
            />
          )}
          {activeTab === 'vitals' && <VitalSignsTab patientId={patient.id} careLevel={patient.careLevel} />}
          {activeTab === 'medications' && <MedicationsTab patientId={patient.id} highlightedDoseId={Number.isFinite(highlightedDoseId) ? highlightedDoseId : null} />}
          {activeTab === 'services' && <CareServicesTab patientId={patient.id} />}
          {activeTab === 'care-plan' && <PatientCarePlanTab patientId={patient.id} />}
          {activeTab === 'labs' && <PatientLabsTab patientId={patient.id} canManage={true} />}
          {activeTab === 'reports' && <NursingReportsTab patientId={patient.id} />}
          {activeTab === 'timeline' && <TimelineTab patientId={patient.id} />}
          {activeTab === 'alerts' && <AlertCenterTab patientId={patient.id} />}
        </div>
      </div>
    </div>
  );
}
