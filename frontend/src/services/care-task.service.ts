import api from '@/lib/axios';
import {
  CancelCareTaskOccurrenceDto,
  CareTask,
  CareTaskListQuery,
  CareTaskOccurrence,
  CareTaskOccurrenceQuery,
  CompleteCareTaskOccurrenceDto,
  CreateCareTaskDto,
  EvidenceUploadResult,
  RejectCareTaskOccurrenceDto,
  SkipCareTaskOccurrenceDto,
  UpdateCareTaskDto,
} from '@/types/care-plan';

export const careTaskService = {
  // ---------- تعریف وظیفه ----------
  getTasks: async (query: CareTaskListQuery = {}) => {
    const response = await api.get<CareTask[]>('/CareTasks', { params: query });
    return response.data;
  },

  getTaskById: async (id: number) => {
    const response = await api.get<CareTask>(`/CareTasks/${id}`);
    return response.data;
  },

  createTask: async (dto: CreateCareTaskDto) => {
    const response = await api.post<CareTask>('/CareTasks', dto);
    return response.data;
  },

  updateTask: async (id: number, dto: UpdateCareTaskDto) => {
    const response = await api.put<CareTask>(`/CareTasks/${id}`, dto);
    return response.data;
  },

  deactivateTask: async (id: number) => {
    await api.delete(`/CareTasks/${id}`);
  },

  // ---------- Occurrenceها ----------
  getOccurrences: async (query: CareTaskOccurrenceQuery = {}) => {
    const response = await api.get<CareTaskOccurrence[]>('/CareTasks/occurrences', { params: query });
    return response.data;
  },

  getOccurrenceById: async (id: number) => {
    const response = await api.get<CareTaskOccurrence>(`/CareTasks/occurrences/${id}`);
    return response.data;
  },

  start: async (id: number) => {
    const response = await api.post<CareTaskOccurrence>(`/CareTasks/occurrences/${id}/start`);
    return response.data;
  },

  complete: async (id: number, dto: CompleteCareTaskOccurrenceDto) => {
    const response = await api.post<CareTaskOccurrence>(`/CareTasks/occurrences/${id}/complete`, dto);
    return response.data;
  },

  skip: async (id: number, dto: SkipCareTaskOccurrenceDto) => {
    const response = await api.post<CareTaskOccurrence>(`/CareTasks/occurrences/${id}/skip`, dto);
    return response.data;
  },

  cancel: async (id: number, dto: CancelCareTaskOccurrenceDto = {}) => {
    const response = await api.post<CareTaskOccurrence>(`/CareTasks/occurrences/${id}/cancel`, dto);
    return response.data;
  },

  approve: async (id: number) => {
    const response = await api.post<CareTaskOccurrence>(`/CareTasks/occurrences/${id}/approve`);
    return response.data;
  },

  reject: async (id: number, dto: RejectCareTaskOccurrenceDto) => {
    const response = await api.post<CareTaskOccurrence>(`/CareTasks/occurrences/${id}/reject`, dto);
    return response.data;
  },

  /** بارگذاری شواهد در مسیر خصوصی؛ خروجی برای استفاده در بدنه complete. */
  uploadEvidence: async (occurrenceId: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    const response = await api.post<EvidenceUploadResult>(`/CareTasks/occurrences/${occurrenceId}/evidence`, form);
    return response.data;
  },

  /** آدرس دانلود امن فایل نتیجه (نیازمند توکن؛ از طریق axios/blob). */
  downloadResultFile: async (resultId: number) => {
    const response = await api.get<Blob>(`/CareTasks/results/${resultId}/file`, { responseType: 'blob' });
    return response.data;
  },

  generate: async (planId: number, from?: string, to?: string) => {
    const response = await api.post<{ created: number }>('/CareTasks/generate', null, {
      params: { planId, from, to },
    });
    return response.data;
  },
};
