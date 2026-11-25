export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface OtpLoginRequest {
  identifier: string;
  channel: 'sms' | 'email';
}

export interface OtpLoginVerifyRequest {
  identifier: string;
  channel: 'sms' | 'email';
  code: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email?: string;
  phoneNumber: string;
  password: string;
  role: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ForgotPasswordRequest {
  identifier: string;
  channel?: 'sms' | 'email';
}

export interface VerifyPasswordResetCodeRequest {
  identifier: string;
  channel?: 'sms' | 'email';
  code: string;
}

export interface PasswordResetVerifyResponse {
  resetToken: string;
  expiresInSeconds: number;
  message: string;
}

export interface ResetPasswordRequest {
  resetToken: string;
  newPassword: string;
}

export interface AuthResponse {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  role: string;
  token: string;
  /** سازمان فعال کاربر در زمان ورود/تغییر سازمان (در صورت عضویت در سازمان). */
  organizationId?: number | null;
  organizationName?: string | null;
  organizationSlug?: string | null;
  organizationRole?: string | null;
}
