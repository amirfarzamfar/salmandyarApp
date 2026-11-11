import axios from '@/lib/axios';

export interface SocialLinksSettings {
  instagramUrl?: string | null;
  youtubeUrl?: string | null;
  baleUrl?: string | null;
  telegramUrl?: string | null;
  whatsappUrl?: string | null;
  aparatUrl?: string | null;
}

export const socialLinksSettingsService = {
  get: async (): Promise<SocialLinksSettings> => {
    const response = await axios.get('/admin/social-links-settings');
    return response.data;
  },

  update: async (data: SocialLinksSettings): Promise<SocialLinksSettings> => {
    const response = await axios.put('/admin/social-links-settings', data);
    return response.data;
  },
};
