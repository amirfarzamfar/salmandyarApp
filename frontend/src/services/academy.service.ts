import api from '@/lib/axios';
import type {
  AcademyDashboardStatsDto,
  AdminProgressRowDto,
  ChangeTrainingStatusDto,
  CompleteStudyResultDto,
  CreateTrainingCategoryDto,
  CreateTrainingDto,
  ExamEligibilityDto,
  PagedResponse,
  SaveExamResultDto,
  TrainingCategory,
  TrainingDetail,
  TrainingExamAttemptDto,
  TrainingListItemAdmin,
  TrainingStatsDto,
  TrainingSummary,
  UpdateProgressDto,
  UpdateTrainingCategoryDto,
  UpdateTrainingDto,
  UploadImageResponse,
  UserProgressDashboardSummary,
} from '@/types/academy';
import type { SubmitAssessmentDto } from '@/types/assessment';

export const academyService = {
  // ---- Categories
  getCategories: async (includeInactive = false) => {
    const res = await api.get<TrainingCategory[]>('/academy/categories', {
      params: { includeInactive },
    });
    return res.data;
  },

  getCategory: async (id: number) => {
    const res = await api.get<TrainingCategory>(`/academy/categories/${id}`);
    return res.data;
  },

  createCategory: async (dto: CreateTrainingCategoryDto) => {
    const res = await api.post<TrainingCategory>('/academy/categories', dto);
    return res.data;
  },

  updateCategory: async (id: number, dto: UpdateTrainingCategoryDto) => {
    const res = await api.put<TrainingCategory>(`/academy/categories/${id}`, dto);
    return res.data;
  },

  deleteCategory: async (id: number) => {
    const res = await api.delete(`/academy/categories/${id}`);
    return res.data;
  },

  // ---- Admin Trainings
  getAdminTrainings: async (params?: {
    pageNumber?: number;
    pageSize?: number;
    search?: string;
    categoryId?: number;
    status?: number;
    isMandatory?: boolean;
    allowedRole?: string;
  }) => {
    const res = await api.get<PagedResponse<TrainingListItemAdmin>>('/academy/trainings/admin', {
      params: params ?? {},
    });
    return res.data;
  },

  getAdminTrainingDetail: async (id: number) => {
    const res = await api.get<TrainingDetail>(`/academy/trainings/admin/${id}`);
    return res.data;
  },

  createTraining: async (dto: CreateTrainingDto) => {
    const res = await api.post<TrainingDetail>('/academy/trainings', dto);
    return res.data;
  },

  updateTraining: async (id: number, dto: UpdateTrainingDto) => {
    const res = await api.put<TrainingDetail>(`/academy/trainings/${id}`, dto);
    return res.data;
  },

  changeTrainingStatus: async (id: number, dto: ChangeTrainingStatusDto) => {
    const res = await api.patch(`/academy/trainings/${id}/status`, dto);
    return res.data;
  },

  uploadTrainingCover: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    const res = await api.post<UploadImageResponse>(
      '/academy/trainings/cover-upload',
      form,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );
    return res.data;
  },

  // ---- User Trainings
  getMyTrainings: async (params?: {
    pageNumber?: number;
    pageSize?: number;
    search?: string;
    categoryId?: number;
    progressStatus?: number;
  }) => {
    const res = await api.get<PagedResponse<TrainingSummary>>('/academy/trainings/my', {
      params: params ?? {},
    });
    return res.data;
  },

  getMyProgressDashboard: async () => {
    const res = await api.get<UserProgressDashboardSummary>(
      '/academy/trainings/my/progress-dashboard',
    );
    return res.data;
  },

  getMyTrainingDetail: async (id: number) => {
    const res = await api.get<TrainingDetail>(`/academy/trainings/my/${id}`);
    return res.data;
  },

  startTraining: async (id: number) => {
    const res = await api.post(`/academy/trainings/my/${id}/start`);
    return res.data;
  },

  updateProgress: async (id: number, dto: UpdateProgressDto) => {
    const res = await api.post(`/academy/trainings/my/${id}/progress`, dto);
    return res.data;
  },

  completeStudy: async (id: number) => {
    const res = await api.post<CompleteStudyResultDto>(
      `/academy/trainings/my/${id}/complete-study`,
    );
    return res.data;
  },

  getExamEligibility: async (trainingId: number) => {
    const res = await api.get<ExamEligibilityDto>(
      `/academy/trainings/my/${trainingId}/exam-eligibility`,
    );
    return res.data;
  },

  saveExamResult: async (trainingId: number, dto: SaveExamResultDto) => {
    const res = await api.post<TrainingExamAttemptDto>(
      `/academy/trainings/my/${trainingId}/exam-result`,
      dto,
    );
    return res.data;
  },

  submitExamForTraining: async (trainingId: number, dto: SubmitAssessmentDto) => {
    const res = await api.post<TrainingExamAttemptDto>(
      `/academy/trainings/my/${trainingId}/submit-exam`,
      dto,
    );
    return res.data;
  },

  // ---- Reports (Admin)
  getDashboardStats: async () => {
    const res = await api.get<AcademyDashboardStatsDto>('/academy/reports/dashboard');
    return res.data;
  },

  getTrainingStats: async (params?: {
    pageNumber?: number;
    pageSize?: number;
    categoryId?: number;
    search?: string;
  }) => {
    const res = await api.get<PagedResponse<TrainingStatsDto>>('/academy/reports/trainings', {
      params: params ?? {},
    });
    return res.data;
  },

  getAdminProgress: async (params?: {
    pageNumber?: number;
    pageSize?: number;
    trainingId?: number;
    categoryId?: number;
    role?: string;
    userId?: string;
  }) => {
    const res = await api.get<PagedResponse<AdminProgressRowDto>>('/academy/reports/progress', {
      params: params ?? {},
    });
    return res.data;
  },

  getTrainingProgressDetail: async (trainingId: number) => {
    const res = await api.get<AdminProgressRowDto[]>(
      `/academy/reports/trainings/${trainingId}/progress`,
    );
    return res.data;
  },
};
