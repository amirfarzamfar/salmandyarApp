import api from '@/lib/axios';
import {
  CarePlanDashboardQuery,
  CarePlanDashboardSummary,
  CarePlanProgressReport,
  CareTaskTimelineItem,
} from '@/types/care-plan';

export const carePlanDashboardService = {
  getSummary: async (query: CarePlanDashboardQuery = {}) => {
    const response = await api.get<CarePlanDashboardSummary>('/CarePlanDashboard/summary', { params: query });
    return response.data;
  },

  getTimeline: async (query: CarePlanDashboardQuery = {}) => {
    const response = await api.get<CareTaskTimelineItem[]>('/CarePlanDashboard/timeline', { params: query });
    return response.data;
  },

  getProgress: async (planId: number, from?: string, to?: string) => {
    const response = await api.get<CarePlanProgressReport>('/CarePlanDashboard/progress', {
      params: { planId, from, to },
    });
    return response.data;
  },
};
