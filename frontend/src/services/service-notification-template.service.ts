import api from '@/lib/axios';
import {
  ServiceNotificationTemplateDto,
  CreateServiceNotificationTemplateDto,
  UpdateServiceNotificationTemplateDto,
} from '@/types/patient-service';

/**
 * The shared axios instance already appends the API base path (e.g. `/api`),
 * so endpoints must be relative to it — exactly like the other services.
 */
const BASE_PATH = '/service-notification-templates';

export const serviceNotificationTemplateService = {
  getAll: async (isActive?: boolean): Promise<ServiceNotificationTemplateDto[]> => {
    const params = new URLSearchParams();
    if (isActive !== undefined) params.append('isActive', String(isActive));
    const query = params.toString();
    const res = await api.get<ServiceNotificationTemplateDto[]>(
      `${BASE_PATH}${query ? `?${query}` : ''}`
    );
    return res.data;
  },

  getById: async (id: number): Promise<ServiceNotificationTemplateDto> => {
    const res = await api.get<ServiceNotificationTemplateDto>(`${BASE_PATH}/${id}`);
    return res.data;
  },

  create: async (dto: CreateServiceNotificationTemplateDto): Promise<ServiceNotificationTemplateDto> => {
    const res = await api.post<ServiceNotificationTemplateDto>(BASE_PATH, dto);
    return res.data;
  },

  update: async (
    id: number,
    dto: UpdateServiceNotificationTemplateDto
  ): Promise<ServiceNotificationTemplateDto> => {
    const res = await api.put<ServiceNotificationTemplateDto>(`${BASE_PATH}/${id}`, dto);
    return res.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`${BASE_PATH}/${id}`);
  },
};
