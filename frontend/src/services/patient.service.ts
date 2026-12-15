import api from '@/lib/axios';
import { Patient, PatientList, VitalSign, CareService, NursingReport, CreateCareService, AddVitalSignResult, VitalSignAcknowledgementResult, CurrentShiftNurseContact } from '@/types/patient';
import { PatientSelfServiceAccessSummary } from '@/types/patient-self-service';

export const patientService = {
  getAll: async () => {
    const response = await api.get<PatientList[]>('/patients');
    return response.data;
  },
  getAccessiblePatient: async () => {
    const patients = await patientService.getAll();
    return patients[0] ?? null;
  },
  create: async (data: Record<string, unknown>) => {
    const response = await api.post<Patient>('/patients', data);
    return response.data;
  },
  getById: async (id: number) => {
    try {
      const response = await api.get<Patient>(`/patients/${id}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching patient ${id}:`, error);
      throw error;
    }
  },
  getCurrentShiftNurseContact: async (id: number) => {
    const response = await api.get<CurrentShiftNurseContact | null>(`/patients/${id}/current-shift-nurse`);
    return response.data;
  },
  getVitals: async (id: number) => {
    const response = await api.get<VitalSign[]>(`/patients/${id}/vitals`);
    return response.data;
  },
  addVitalSign: async (id: number, data: Record<string, unknown>) => {
    const response = await api.post<AddVitalSignResult>(`/patients/${id}/vitals`, data);
    return response.data;
  },
  acknowledgeVitalSign: async (patientId: number, vitalSignId: number, note: string) => {
    const response = await api.post<VitalSignAcknowledgementResult>(`/patients/${patientId}/vitals/${vitalSignId}/acknowledge`, { note });
    return response.data;
  },
  getServices: async (id: number) => {
    const response = await api.get<CareService[]>(`/patients/${id}/services`);
    return response.data;
  },
  addService: async (data: CreateCareService) => {
    const response = await api.post(`/patients/${data.careRecipientId}/services`, data);
    return response.data;
  },
  updateService: async (serviceId: number, data: Record<string, unknown>) => {
    await api.put(`/patients/services/${serviceId}`, data);
  },
  getReports: async (id: number) => {
    const response = await api.get<NursingReport[]>(`/patients/${id}/reports`);
    return response.data;
  },
  getSelfServiceAccess: async (id: number) => {
    const response = await api.get<PatientSelfServiceAccessSummary>(`/patients/${id}/self-service-access`);
    return response.data;
  },
  updateAdminInfo: async (id: number, data: { primaryDiagnosis: string; careLevel: number; specialNeeds?: string | null; medicalHistory?: string | null; address?: string | null }) => {
    const response = await api.put<Patient>(`/patients/${id}/admin-info`, data);
    return response.data;
  },
  removeFromList: async (id: number) => {
    await api.delete(`/patients/${id}/from-list`);
  }
};
