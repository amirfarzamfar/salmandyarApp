import api from '@/lib/axios';
import {
  AddOrganizationMemberDto,
  AddOrganizationMemberResultDto,
  AssignOrganizationToUserDto,
  OrganizationInvitationDto,
  OrganizationInvitationQueryFilter,
  OrganizationMemberDto,
  OrganizationMemberQueryFilter,
  PagedResponse,
  UpdateOrganizationMemberDto,
} from '@/types/multi-tenancy';
import { buildQuery } from './subscription.service';

export const organizationMemberService = {
  getPaged: async (organizationId: number, filter: OrganizationMemberQueryFilter = {}) => {
    const response = await api.get<PagedResponse<OrganizationMemberDto>>(
      `/admin/organizations/${organizationId}/members${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  getById: async (organizationId: number, memberId: number) => {
    const response = await api.get<OrganizationMemberDto>(
      `/admin/organizations/${organizationId}/members/${memberId}`
    );
    return response.data;
  },
  add: async (organizationId: number, dto: AddOrganizationMemberDto) => {
    const response = await api.post<AddOrganizationMemberResultDto>(
      `/admin/organizations/${organizationId}/members`,
      dto
    );
    return response.data;
  },
  /** تخصیص یا انتقال کاربر همراه با نقش به سازمان دلخواه (فقط Super Admin). */
  assignUserToOrganization: async (userId: string, dto: AssignOrganizationToUserDto) => {
    const response = await api.post<AddOrganizationMemberResultDto>(
      `/admin/users/${userId}/organization`,
      dto
    );
    return response.data;
  },
  update: async (organizationId: number, memberId: number, dto: UpdateOrganizationMemberDto) => {
    const response = await api.put<OrganizationMemberDto>(
      `/admin/organizations/${organizationId}/members/${memberId}`,
      dto
    );
    return response.data;
  },
  remove: async (organizationId: number, memberId: number) => {
    await api.delete(`/admin/organizations/${organizationId}/members/${memberId}`);
  },
  setStatus: async (organizationId: number, memberId: number, isActive: boolean) => {
    const response = await api.patch<OrganizationMemberDto>(
      `/admin/organizations/${organizationId}/members/${memberId}/status`,
      { isActive }
    );
    return response.data;
  },
  getInvitations: async (organizationId: number, filter: OrganizationInvitationQueryFilter = {}) => {
    const response = await api.get<PagedResponse<OrganizationInvitationDto>>(
      `/admin/organizations/${organizationId}/members/invitations${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  createInvitation: async (organizationId: number, dto: AddOrganizationMemberDto) => {
    const response = await api.post<OrganizationInvitationDto>(
      `/admin/organizations/${organizationId}/members/invitations`,
      dto
    );
    return response.data;
  },
  revokeInvitation: async (organizationId: number, invitationId: number) => {
    await api.delete(`/admin/organizations/${organizationId}/members/invitations/${invitationId}`);
  },
};
