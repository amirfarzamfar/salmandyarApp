import api from '@/lib/axios';
import {
  OrganizationRoleDto,
  PermissionCatalogDto,
  UpsertOrganizationRoleDto,
} from '@/types/multi-tenancy';

export const organizationRoleService = {
  getRoles: async (organizationId: number) => {
    const response = await api.get<OrganizationRoleDto[]>(`/admin/organizations/${organizationId}/roles`);
    return response.data;
  },
  getRole: async (organizationId: number, roleId: number) => {
    const response = await api.get<OrganizationRoleDto>(`/admin/organizations/${organizationId}/roles/${roleId}`);
    return response.data;
  },
  createRole: async (organizationId: number, dto: UpsertOrganizationRoleDto) => {
    const response = await api.post<OrganizationRoleDto>(`/admin/organizations/${organizationId}/roles`, dto);
    return response.data;
  },
  updateRole: async (organizationId: number, roleId: number, dto: UpsertOrganizationRoleDto) => {
    const response = await api.put<OrganizationRoleDto>(`/admin/organizations/${organizationId}/roles/${roleId}`, dto);
    return response.data;
  },
  deleteRole: async (organizationId: number, roleId: number) => {
    await api.delete(`/admin/organizations/${organizationId}/roles/${roleId}`);
  },
  getPermissionCatalog: async () => {
    const response = await api.get<PermissionCatalogDto>('/admin/permissions/catalog');
    return response.data;
  },
};
