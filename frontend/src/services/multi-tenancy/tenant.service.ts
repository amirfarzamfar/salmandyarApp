import api from '@/lib/axios';
import {
  AcceptInvitationDto,
  MyOrganizationDto,
  SwitchOrganizationDto,
  SwitchOrganizationResultDto,
  TenantBrandingDto,
} from '@/types/multi-tenancy';

export interface AcceptInvitationResult {
  organizationId: number;
  organizationName: string;
  userId: string;
  userCreated: boolean;
  message: string;
}

export const tenantService = {
  /** برندینگ سازمان بر اساس slug — برای صفحه ورود اختصاصی سازمان (قابل استفاده پیش از ورود). */
  getBrandingBySlug: async (slug: string) => {
    const response = await api.get<TenantBrandingDto>(`/tenant/branding/${encodeURIComponent(slug)}`);
    return response.data;
  },
  /** فهرست سازمان‌هایی که کاربر جاری عضو آن‌هاست. */
  getMyOrganizations: async () => {
    const response = await api.get<MyOrganizationDto[]>('/tenant/my-organizations');
    return response.data;
  },
  /** تغییر/انتخاب سازمان فعال و دریافت توکن جدید. */
  switchOrganization: async (dto: SwitchOrganizationDto) => {
    const response = await api.post<SwitchOrganizationResultDto>('/tenant/switch', dto);
    return response.data;
  },
  /** پذیرش دعوت‌نامه عضویت سازمان. */
  acceptInvitation: async (dto: AcceptInvitationDto) => {
    const response = await api.post<AcceptInvitationResult>('/tenant/invitations/accept', dto);
    return response.data;
  },
};
