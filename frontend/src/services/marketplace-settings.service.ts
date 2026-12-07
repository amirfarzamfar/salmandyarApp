import axios from '@/lib/axios';

export interface MarketplaceSettings {
  isHiddenInNurseAndPatientPanels: boolean;
  updatedAt?: string | null;
}

export interface UpdateMarketplaceSettings {
  isHiddenInNurseAndPatientPanels: boolean;
}

/** تنظیمات ماژول «یار بازار» — مخصوص سوپرادمین پلتفرم. */
export const marketplaceSettingsService = {
  get: async (): Promise<MarketplaceSettings> => {
    const response = await axios.get('/admin/marketplace-settings');
    return response.data;
  },

  update: async (data: UpdateMarketplaceSettings): Promise<MarketplaceSettings> => {
    const response = await axios.put('/admin/marketplace-settings', data);
    return response.data;
  },

  /**
   * وضعیت نمایش بخش «یار بازار» در پنل پرسنل و بیماران.
   * این endpoint عمومی است و پنل پرستار و پرتال بیمار از آن برای پنهان‌سازی استفاده می‌کنند.
   */
  getVisibility: async (): Promise<boolean> => {
    const response = await axios.get('/public/marketplace/visibility');
    return Boolean(response.data?.isHiddenInNurseAndPatientPanels);
  },
};
