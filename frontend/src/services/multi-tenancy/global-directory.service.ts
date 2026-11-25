import api from '@/lib/axios';
import {
  GlobalEmployeeListItemDto,
  GlobalEmployeeQueryFilter,
  GlobalPatientDetailDto,
  GlobalPatientListItemDto,
  GlobalPatientQueryFilter,
  PagedResponse,
  SuperAdminDashboardDto,
} from '@/types/multi-tenancy';
import { buildQuery } from './subscription.service';

/** نمای سراسری بیماران و پرسنل تمام سازمان‌ها (فقط Super Admin). */
export const globalDirectoryService = {
  getPatients: async (filter: GlobalPatientQueryFilter = {}) => {
    const response = await api.get<PagedResponse<GlobalPatientListItemDto>>(
      `/admin/global/patients${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  getPatient: async (careRecipientId: number) => {
    const response = await api.get<GlobalPatientDetailDto>(`/admin/global/patients/${careRecipientId}`);
    return response.data;
  },
  getEmployees: async (filter: GlobalEmployeeQueryFilter = {}) => {
    const response = await api.get<PagedResponse<GlobalEmployeeListItemDto>>(
      `/admin/global/employees${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  getEmployee: async (userId: string) => {
    const response = await api.get<GlobalEmployeeListItemDto>(
      `/admin/global/employees/${encodeURIComponent(userId)}`
    );
    return response.data;
  },
};

/** داشبورد مدیریتی سراسری پلتفرم (فقط Super Admin). */
export const superAdminDashboardService = {
  getSummary: async () => {
    const response = await api.get<SuperAdminDashboardDto>('/admin/dashboard/summary');
    return response.data;
  },
  processExpirations: async () => {
    const response = await api.post<{ processed: number }>('/admin/dashboard/process-expirations');
    return response.data;
  },
};
