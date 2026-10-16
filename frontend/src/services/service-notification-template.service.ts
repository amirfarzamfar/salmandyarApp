import api from '@/lib/axios';
import {
  ServiceNotificationTemplateDto,
  CreateServiceNotificationTemplateDto,
  UpdateServiceNotificationTemplateDto,
} from '@/types/patient-service';

export const serviceNotificationTemplateService = {
  getAll: async (isActive?: boolean): Promise<ServiceNotificationTemplateDto[]> => {
    const params = new URLSearchParams();
    if (isActive !== undefined) params.append('isActive', String(isActive));
    const query = params.toString();
    const res = await api.get<ServiceNotificationTemplateDto[]>(
      `/api/service-notification-templates${query ? `?${query}` : ''}`
    );
    return res.data;
  },

  getById: async (id: number): Promise<ServiceNotificationTemplateDto> => {
    const res = await api.get<ServiceNotificationTemplateDto>(`/api/service-notification-templates/${id}`);
    return res.data;
  },

  create: async (dto: CreateServiceNotificationTemplateDto): Promise<ServiceNotificationTemplateDto> => {
    const res = await api.post<ServiceNotificationTemplateDto>('/api/service-notification-templates', dto);
    return res.data;
  },

  update: async (
    id: number,
    dto: UpdateServiceNotificationTemplateDto
  ): Promise<ServiceNotificationTemplateDto> => {
    const res = await api.put<ServiceNotificationTemplateDto>(
      `/api/service-notification-templates/${id}`,
      dto
    );
    return res.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/api/service-notification-templates/${id}`);
  },
};
