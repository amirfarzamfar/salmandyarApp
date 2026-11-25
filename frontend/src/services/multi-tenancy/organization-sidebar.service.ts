import api from '@/lib/axios';
import { OrganizationSidebarItemStateDto, SetSidebarItemStateDto } from '@/types/multi-tenancy';

export const organizationSidebarService = {
  getSidebar: async (organizationId: number) => {
    const response = await api.get<OrganizationSidebarItemStateDto[]>(
      `/admin/organizations/${organizationId}/sidebar`
    );
    return response.data;
  },
  setItemState: async (organizationId: number, itemKey: string, dto: SetSidebarItemStateDto) => {
    const response = await api.put<OrganizationSidebarItemStateDto>(
      `/admin/organizations/${organizationId}/sidebar/${encodeURIComponent(itemKey)}`,
      dto
    );
    return response.data;
  },
  getMySidebar: async () => {
    const response = await api.get<string[]>('/tenant/sidebar');
    return response.data;
  },
  /// درخت کامل ماژول‌ها (آیتم + زیرمنو) با وضعیت فعال/غیرفعال برای سازمان جاری — فقط مشاهده.
  getMyModules: async () => {
    const response = await api.get<OrganizationSidebarItemStateDto[]>('/tenant/modules');
    return response.data;
  },
};
