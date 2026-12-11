import api from '@/lib/axios';
import {
  ApplyTemplateRequestDto,
  ApplyTemplateResult,
  CareActionDefinition,
  CareActionDefinitionQuery,
  CareConsultationResult,
  CarePlanTemplate,
  CarePlanTemplateQuery,
  CarePlanTemplateSummary,
  CareRecommendation,
  CareRecommendationStatus,
  CreateCareActionDefinitionDto,
  CreateCarePlanTemplateDto,
  GenerateRecommendationsDto,
  HandleRecommendationDto,
  SavePlanAsTemplateDto,
  UpdateCareActionDefinitionDto,
  UpdateCarePlanTemplateDto,
} from '@/types/care-planning';

/** بانک اقدامات مراقبتی (کتابخانه ساختاریافته، قابل جست‌وجو و توسعه). */
export const careActionDefinitionService = {
  list: async (query: CareActionDefinitionQuery = {}) => {
    const response = await api.get<CareActionDefinition[]>('/CareActionDefinitions', { params: query });
    return response.data ?? [];
  },

  getById: async (id: number) => {
    const response = await api.get<CareActionDefinition>(`/CareActionDefinitions/${id}`);
    return response.data;
  },

  create: async (dto: CreateCareActionDefinitionDto) => {
    const response = await api.post<CareActionDefinition>('/CareActionDefinitions', dto);
    return response.data;
  },

  update: async (id: number, dto: UpdateCareActionDefinitionDto) => {
    const response = await api.put<CareActionDefinition>(`/CareActionDefinitions/${id}`, dto);
    return response.data;
  },
};

/** کتابخانه تمپلیت‌های هوشمند مراقبتی. */
export const carePlanTemplateService = {
  list: async (query: CarePlanTemplateQuery = {}) => {
    const response = await api.get<CarePlanTemplateSummary[]>('/CarePlanTemplates', { params: query });
    return response.data ?? [];
  },

  getById: async (id: number) => {
    const response = await api.get<CarePlanTemplate>(`/CarePlanTemplates/${id}`);
    return response.data;
  },

  create: async (dto: CreateCarePlanTemplateDto) => {
    const response = await api.post<CarePlanTemplate>('/CarePlanTemplates', dto);
    return response.data;
  },

  update: async (id: number, dto: UpdateCarePlanTemplateDto) => {
    const response = await api.put<CarePlanTemplate>(`/CarePlanTemplates/${id}`, dto);
    return response.data;
  },

  /** اعمال تمپلیت روی برنامه به‌عنوان وظایف واقعی (با جلوگیری از تکرار). */
  apply: async (planId: number, dto: ApplyTemplateRequestDto) => {
    const response = await api.post<ApplyTemplateResult>(`/CarePlans/${planId}/apply-template`, dto);
    return response.data;
  },

  /** ذخیره برنامه فعلی به‌عنوان تمپلیت (شخصی/سازمانی). */
  saveAsTemplate: async (planId: number, dto: SavePlanAsTemplateDto) => {
    const response = await api.post<CarePlanTemplate>(`/CarePlans/${planId}/save-as-template`, dto);
    return response.data;
  },
};

/** موتور هوشمند تحلیل وضعیت بیمار و پیشنهاد برنامه مراقبتی (دستیار تصمیم‌یار). */
export const careRecommendationService = {
  /** خلاصه وضعیت فعلی بیمار برای شروع برنامه‌ریزی. */
  getSummary: async (careRecipientId: number) => {
    const response = await api.get<CareConsultationResult['summary']>(`/CareRecommendations/summary/${careRecipientId}`);
    return response.data;
  },

  /** تولید پیشنهادهای هوشمند (به‌صورت اختیاری ذخیره در سرور). */
  generate: async (dto: GenerateRecommendationsDto) => {
    const response = await api.post<CareConsultationResult>('/CareRecommendations/generate', dto);
    return response.data;
  },

  /** لیست پیشنهادهای ذخیره‌شده یک بیمار. */
  list: async (careRecipientId: number, carePlanId?: number | null, status?: CareRecommendationStatus | null) => {
    const response = await api.get<CareRecommendation[]>('/CareRecommendations', {
      params: { careRecipientId, carePlanId: carePlanId ?? undefined, status: status ?? undefined },
    });
    return response.data ?? [];
  },

  /** ثبت رسیدگی پرستار به پیشنهاد (تأیید/رد) همراه با یادداشت. */
  handle: async (id: number, dto: HandleRecommendationDto) => {
    const response = await api.post<CareRecommendation>(`/CareRecommendations/${id}/handle`, dto);
    return response.data;
  },
};
