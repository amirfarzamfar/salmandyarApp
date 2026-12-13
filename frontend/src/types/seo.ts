/** تایپ‌های ماژول سئو: ریدایرکت داخلی سایت. */

export interface SeoRedirectDto {
  id: number;
  fromPath: string;
  toPath: string;
  statusCode: number;
  isActive: boolean;
  hits: number;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface SaveSeoRedirectPayload {
  fromPath: string;
  toPath: string;
  statusCode: number;
  isActive: boolean;
  notes?: string | null;
}

/** نگاشت سبک ریدایرکت فعال برای مصرف در middleware. */
export interface PublicSeoRedirectDto {
  fromPath: string;
  toPath: string;
  statusCode: number;
}
