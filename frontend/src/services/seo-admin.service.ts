import api from '@/lib/axios';
import { SaveSeoRedirectPayload, SeoRedirectDto } from '@/types/seo';

/** سرویس پنل ادمین برای مدیریت ریدایرکت‌های داخلی سایت. */
export const seoAdminService = {
  getRedirects: async (params: { search?: string } = {}) => {
    const response = await api.get<SeoRedirectDto[]>('/admin/seo/redirects', { params });
    return response.data;
  },

  getRedirect: async (id: number) => {
    const response = await api.get<SeoRedirectDto>(`/admin/seo/redirects/${id}`);
    return response.data;
  },

  createRedirect: async (data: SaveSeoRedirectPayload) => {
    const response = await api.post<SeoRedirectDto>('/admin/seo/redirects', data);
    return response.data;
  },

  updateRedirect: async (id: number, data: SaveSeoRedirectPayload) => {
    const response = await api.put<SeoRedirectDto>(`/admin/seo/redirects/${id}`, data);
    return response.data;
  },

  deleteRedirect: async (id: number) => {
    await api.delete(`/admin/seo/redirects/${id}`);
  },
};
