import api from '@/lib/axios';
import { OrganizationModuleStateDto, SetModuleStateDto } from '@/types/multi-tenancy';

export const organizationModuleService = {
  getModules: async (organizationId: number) => {
    const response = await api.get<OrganizationModuleStateDto[]>(
      `/admin/organizations/${organizationId}/modules`
    );
    return response.data;
  },
  setModuleState: async (organizationId: number, moduleKey: string, dto: SetModuleStateDto) => {
    const response = await api.put<OrganizationModuleStateDto>(
      `/admin/organizations/${organizationId}/modules/${encodeURIComponent(moduleKey)}`,
      dto
    );
    return response.data;
  },
  getModuleCatalog: async () => {
    const response = await api.get<OrganizationModuleStateDto[]>('/admin/modules/catalog');
    return response.data;
  },
};
