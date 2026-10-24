import axios from '@/lib/axios';

export interface PasswordResetSettings {
  isEnabled: boolean;
  allowSms: boolean;
  allowEmail: boolean;
  codeLength: number;
  codeExpiryMinutes: number;
  resendCooldownSeconds: number;
  maxVerifyAttempts: number;
}

export const passwordResetSettingsService = {
  get: async (): Promise<PasswordResetSettings> => {
    const response = await axios.get('/admin/password-reset-settings');
    return response.data;
  },

  update: async (data: PasswordResetSettings): Promise<PasswordResetSettings> => {
    const response = await axios.put('/admin/password-reset-settings', data);
    return response.data;
  }
};
