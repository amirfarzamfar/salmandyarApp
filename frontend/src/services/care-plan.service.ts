import api from '@/lib/axios';
import {
  CareActionCategory,
  CareGoal,
  CarePlanAssessment,
  CarePlanChangeLog,
  CarePlanDetail,
  CarePlanListQuery,
  CarePlanListItem,
  CarePlanStatusChangeDto,
  CarePlanVersion,
  CarePlanMedication,
  CarePlanVitalMonitor,
  ConfirmCarePlanMedicationDto,
  CopyCarePlanDto,
  CreateCareActionCategoryDto,
  CreateCareGoalDto,
  CreateCarePlanDto,
  CreateCarePlanMedicationItemDto,
  LinkCarePlanMedicationDto,
  PagedResponse,
  UpdateCareActionCategoryDto,
  UpdateCareGoalDto,
  UpdateCarePlanAssessmentDto,
  UpdateCarePlanDto,
  UpdateCarePlanMedicationItemDto,
  UpsertCarePlanVitalMonitorDto,
  CareVitalReading,
} from '@/types/care-plan';

export const carePlanService = {
  // ---------- برنامه ----------
  getPaged: async (query: CarePlanListQuery = {}) => {
    const response = await api.get<PagedResponse<CarePlanListItem>>('/CarePlans', { params: query });
    return response.data;
  },

  getById: async (id: number) => {
    const response = await api.get<CarePlanDetail>(`/CarePlans/${id}`);
    return response.data;
  },

  create: async (dto: CreateCarePlanDto) => {
    const response = await api.post<CarePlanDetail>('/CarePlans', dto);
    return response.data;
  },

  update: async (id: number, dto: UpdateCarePlanDto) => {
    const response = await api.put<CarePlanDetail>(`/CarePlans/${id}`, dto);
    return response.data;
  },

  changeStatus: async (id: number, action: 'publish' | 'suspend' | 'resume' | 'complete' | 'archive', dto: CarePlanStatusChangeDto = {}) => {
    const response = await api.post<CarePlanDetail>(`/CarePlans/${id}/${action}`, dto);
    return response.data;
  },

  copy: async (id: number, dto: CopyCarePlanDto) => {
    const response = await api.post<CarePlanDetail>(`/CarePlans/${id}/copy`, dto);
    return response.data;
  },

  getVersions: async (id: number) => {
    const response = await api.get<CarePlanVersion[]>(`/CarePlans/${id}/versions`);
    return response.data;
  },

  getHistory: async (id: number) => {
    const response = await api.get<CarePlanChangeLog[]>(`/CarePlans/${id}/history`);
    return response.data;
  },

  // ---------- ارزیابی ----------
  upsertAssessment: async (planId: number, dto: UpdateCarePlanAssessmentDto) => {
    const response = await api.put<CarePlanAssessment>(`/CarePlans/${planId}/assessment`, dto);
    return response.data;
  },

  // ---------- اهداف ----------
  getGoals: async (planId: number) => {
    const response = await api.get<CareGoal[]>(`/CarePlans/${planId}/goals`);
    return response.data;
  },

  createGoal: async (planId: number, dto: CreateCareGoalDto) => {
    const response = await api.post<CareGoal>(`/CarePlans/${planId}/goals`, dto);
    return response.data;
  },

  updateGoal: async (planId: number, goalId: number, dto: UpdateCareGoalDto) => {
    const response = await api.put<CareGoal>(`/CarePlans/${planId}/goals/${goalId}`, dto);
    return response.data;
  },

  deleteGoal: async (planId: number, goalId: number) => {
    await api.delete(`/CarePlans/${planId}/goals/${goalId}`);
  },

  // ---------- دسته‌بندی ----------
  getCategories: async (carePlanId?: number | null, includeInactive = false) => {
    const response = await api.get<CareActionCategory[]>('/CareActionCategories', {
      params: { carePlanId: carePlanId ?? undefined, includeInactive },
    });
    return response.data;
  },

  createCategory: async (dto: CreateCareActionCategoryDto) => {
    const response = await api.post<CareActionCategory>('/CareActionCategories', dto);
    return response.data;
  },

  updateCategory: async (id: number, dto: UpdateCareActionCategoryDto) => {
    const response = await api.put<CareActionCategory>(`/CareActionCategories/${id}`, dto);
    return response.data;
  },

  // ---------- دارو ----------
  getMedications: async (carePlanId: number) => {
    const response = await api.get<CarePlanMedication[]>('/CarePlanMedications', { params: { carePlanId } });
    return response.data;
  },

  createMedication: async (dto: CreateCarePlanMedicationItemDto) => {
    const response = await api.post<CarePlanMedication>('/CarePlanMedications', dto);
    return response.data;
  },

  updateMedication: async (id: number, dto: UpdateCarePlanMedicationItemDto) => {
    const response = await api.put<CarePlanMedication>(`/CarePlanMedications/${id}`, dto);
    return response.data;
  },

  deactivateMedication: async (id: number) => {
    await api.delete(`/CarePlanMedications/${id}`);
  },

  confirmMedication: async (id: number, dto: ConfirmCarePlanMedicationDto) => {
    const response = await api.post<CarePlanMedication>(`/CarePlanMedications/${id}/confirm`, dto);
    return response.data;
  },

  linkMedication: async (id: number, dto: LinkCarePlanMedicationDto) => {
    const response = await api.post<CarePlanMedication>(`/CarePlanMedications/${id}/link-to-patient-medication`, dto);
    return response.data;
  },

  // ---------- پایش ----------
  getMonitors: async (carePlanId: number) => {
    const response = await api.get<CarePlanVitalMonitor[]>('/CarePlanVitalMonitors', { params: { carePlanId } });
    return response.data;
  },

  upsertMonitor: async (carePlanId: number, dto: UpsertCarePlanVitalMonitorDto) => {
    const response = await api.put<CarePlanVitalMonitor>(`/CarePlanVitalMonitors/${carePlanId}`, dto);
    return response.data;
  },

  deleteMonitor: async (id: number) => {
    await api.delete(`/CarePlanVitalMonitors/${id}`);
  },

  getMonitorReadings: async (planId: number, metric: number, options?: { from?: string; to?: string; take?: number }) => {
    const response = await api.get<CareVitalReading[]>(`/CarePlanVitalMonitors/${planId}/readings`, {
      params: { metric, from: options?.from, to: options?.to, take: options?.take ?? 100 },
    });
    return response.data;
  },
};
