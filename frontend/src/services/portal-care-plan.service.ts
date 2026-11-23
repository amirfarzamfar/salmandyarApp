import api from '@/lib/axios';
import { PortalAdvice, PortalCarePlan, PortalCarePlanDaily } from '@/types/care-plan';

/**
 * سرویس پورتال بیمار/خانواده. پاسخ ۲۰۴ (بدون برنامه فعال) به null تبدیل می‌شود.
 */
export const portalCarePlanService = {
  getActive: async (): Promise<PortalCarePlan | null> => {
    const response = await api.get<PortalCarePlan | ''>('/PortalCarePlan/active');
    if (response.status === 204 || !response.data) return null;
    return response.data as PortalCarePlan;
  },

  getDaily: async (date?: string): Promise<PortalCarePlanDaily | null> => {
    const response = await api.get<PortalCarePlanDaily | ''>('/PortalCarePlan/daily', {
      params: date ? { date } : undefined,
    });
    if (response.status === 204 || !response.data) return null;
    return response.data as PortalCarePlanDaily;
  },

  getAdvice: async (): Promise<PortalAdvice[]> => {
    const response = await api.get<PortalAdvice[]>('/PortalCarePlan/advice');
    return response.data ?? [];
  },
};
