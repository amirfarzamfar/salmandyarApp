import api from '@/lib/axios';
import {
  CreateOrganizationDto,
  OrganizationBrandingDto,
  OrganizationDetailDto,
  OrganizationListItemDto,
  OrganizationLookupDto,
  OrganizationPerformanceDto,
  OrganizationQueryFilter,
  OrganizationSettingsDto,
  PagedResponse,
  UpdateOrganizationDto,
} from '@/types/multi-tenancy';
import { buildQuery } from './subscription.service';

export const organizationService = {
  getPaged: async (filter: OrganizationQueryFilter = {}) => {
    const response = await api.get<PagedResponse<OrganizationListItemDto>>(
      `/admin/organizations${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  getLookup: async () => {
    const response = await api.get<OrganizationLookupDto[]>('/admin/organizations/lookup');
    return response.data;
  },
  getById: async (id: number) => {
    const response = await api.get<OrganizationDetailDto>(`/admin/organizations/${id}`);
    return response.data;
  },
  create: async (dto: CreateOrganizationDto) => {
    const response = await api.post<OrganizationDetailDto>('/admin/organizations', dto);
    return response.data;
  },
  update: async (id: number, dto: UpdateOrganizationDto) => {
    const response = await api.put<OrganizationDetailDto>(`/admin/organizations/${id}`, dto);
    return response.data;
  },
  remove: async (id: number) => {
    const response = await api.delete<{ message: string }>(`/admin/organizations/${id}`);
    return response.data;
  },
  approve: async (id: number) => {
    const response = await api.post<OrganizationDetailDto>(`/admin/organizations/${id}/approve`);
    return response.data;
  },
  reject: async (id: number, reason: string) => {
    const response = await api.post<OrganizationDetailDto>(`/admin/organizations/${id}/reject`, { reason });
    return response.data;
  },
  suspend: async (id: number, reason: string) => {
    const response = await api.post<OrganizationDetailDto>(`/admin/organizations/${id}/suspend`, { reason });
    return response.data;
  },
  activate: async (id: number) => {
    const response = await api.post<OrganizationDetailDto>(`/admin/organizations/${id}/activate`);
    return response.data;
  },
  getPerformance: async (id: number) => {
    const response = await api.get<OrganizationPerformanceDto>(`/admin/organizations/${id}/performance`);
    return response.data;
  },
  getBranding: async (id: number) => {
    const response = await api.get<OrganizationBrandingDto>(`/admin/organizations/${id}/branding`);
    return response.data;
  },
  updateBranding: async (id: number, dto: OrganizationBrandingDto) => {
    const response = await api.put<OrganizationBrandingDto>(`/admin/organizations/${id}/branding`, dto);
    return response.data;
  },
  updateSettings: async (id: number, dto: OrganizationSettingsDto) => {
    const response = await api.put<OrganizationSettingsDto>(`/admin/organizations/${id}/settings`, dto);
    return response.data;
  },
};
