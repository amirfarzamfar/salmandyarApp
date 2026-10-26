import api from '@/lib/axios';
import { SubmitNursingReportDto, NursingReportForEditDto } from '@/types/report';

export const nursingReportService = {
  createReport: async (data: SubmitNursingReportDto) => {
    const response = await api.post('/nursingreports', data);
    return response.data;
  },

  getReportById: async (id: number): Promise<NursingReportForEditDto> => {
    const response = await api.get<NursingReportForEditDto>(`/nursingreports/${id}`);
    return response.data;
  },

  updateReport: async (id: number, data: SubmitNursingReportDto) => {
    const response = await api.put(`/nursingreports/${id}`, data);
    return response.data;
  },

  deleteReport: async (id: number) => {
    await api.delete(`/nursingreports/${id}`);
  }
};
