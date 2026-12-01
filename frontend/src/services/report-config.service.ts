import api from '@/lib/axios';
import {
  ReportCategory,
  CreateReportCategoryDto,
  UpdateReportCategoryDto,
  ReportItem,
  CreateReportItemDto,
  UpdateReportItemDto,
  ReportScenario,
  ReportScenarioGroup,
  NursingReportCatalog,
  CreateReportScenarioDto,
  UpdateReportScenarioDto,
} from '@/types/report';

export const reportConfigService = {
  getCategories: async () => {
    const response = await api.get<ReportCategory[]>('/reportconfig/categories');
    return response.data;
  },
  createCategory: async (data: CreateReportCategoryDto) => {
    const response = await api.post<ReportCategory>('/reportconfig/categories', data);
    return response.data;
  },
  updateCategory: async (id: number, data: UpdateReportCategoryDto) => {
    const response = await api.put<ReportCategory>(`/reportconfig/categories/${id}`, data);
    return response.data;
  },
  deleteCategory: async (id: number) => {
    await api.delete(`/reportconfig/categories/${id}`);
  },
  createItem: async (data: CreateReportItemDto) => {
    const response = await api.post<ReportItem>('/reportconfig/items', data);
    return response.data;
  },
  updateItem: async (id: number, data: UpdateReportItemDto) => {
    const response = await api.put<ReportItem>(`/reportconfig/items/${id}`, data);
    return response.data;
  },
  deleteItem: async (id: number) => {
    await api.delete(`/reportconfig/items/${id}`);
  },

  // کتابخانه سناریوها
  getCatalog: async () => {
    const response = await api.get<NursingReportCatalog>('/reportconfig/catalog');
    return response.data;
  },
  getScenarios: async () => {
    const response = await api.get<ReportScenarioGroup[]>('/reportconfig/scenarios');
    return response.data;
  },
  getScenario: async (id: number) => {
    const response = await api.get<ReportScenario>(`/reportconfig/scenarios/${id}`);
    return response.data;
  },
  createScenario: async (data: CreateReportScenarioDto) => {
    const response = await api.post<ReportScenario>('/reportconfig/scenarios', data);
    return response.data;
  },
  updateScenario: async (id: number, data: UpdateReportScenarioDto) => {
    const response = await api.put<ReportScenario>(`/reportconfig/scenarios/${id}`, data);
    return response.data;
  },
  deleteScenario: async (id: number) => {
    await api.delete(`/reportconfig/scenarios/${id}`);
  }
};
