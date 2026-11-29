import api from '@/lib/axios';
import {
  OrganizationManagerDetailDto,
  OrganizationManagerListItemDto,
  OrganizationManagerQueryFilter,
  PagedResponse,
  ResetOrganizationManagerPasswordDto,
  UpdateOrganizationManagerAccessDto,
  UpdateOrganizationManagerAccountDto,
  UpdateOrganizationManagerProfileDto,
} from '@/types/multi-tenancy';
import { buildQuery } from './subscription.service';

/**
 * مدیریت سراسری مدیران و ادمین‌های سازمان‌ها (فقط Super Admin).
 * تنها کاربرانی که در سازمانی نقش مالک/مدیر سازمان دارند در فهرست دیده می‌شوند.
 */
export const organizationManagerService = {
  getManagers: async (filter: OrganizationManagerQueryFilter = {}) => {
    const response = await api.get<PagedResponse<OrganizationManagerListItemDto>>(
      `/admin/organization-managers${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  getManager: async (userId: string) => {
    const response = await api.get<OrganizationManagerDetailDto>(
      `/admin/organization-managers/${encodeURIComponent(userId)}`
    );
    return response.data;
  },
  updateAccountStatus: async (userId: string, dto: UpdateOrganizationManagerAccountDto) => {
    const response = await api.patch<OrganizationManagerDetailDto>(
      `/admin/organization-managers/${encodeURIComponent(userId)}/account-status`,
      dto
    );
    return response.data;
  },
  updateProfile: async (userId: string, dto: UpdateOrganizationManagerProfileDto) => {
    const response = await api.put<OrganizationManagerDetailDto>(
      `/admin/organization-managers/${encodeURIComponent(userId)}`,
      dto
    );
    return response.data;
  },
  remove: async (userId: string) => {
    await api.delete(`/admin/organization-managers/${encodeURIComponent(userId)}`);
  },
  resetPassword: async (userId: string, dto: ResetOrganizationManagerPasswordDto) => {
    await api.post(`/admin/organization-managers/${encodeURIComponent(userId)}/reset-password`, dto);
  },
  forceLogout: async (userId: string) => {
    await api.post(`/admin/organization-managers/${encodeURIComponent(userId)}/force-logout`);
  },
  updateOrganizationAccess: async (
    userId: string,
    organizationId: number,
    dto: UpdateOrganizationManagerAccessDto
  ) => {
    const response = await api.put<OrganizationManagerDetailDto>(
      `/admin/organization-managers/${encodeURIComponent(userId)}/organizations/${organizationId}/access`,
      dto
    );
    return response.data;
  },
};
