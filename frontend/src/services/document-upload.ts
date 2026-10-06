export const MAX_DOCUMENT_FILE_SIZE_BYTES = 900 * 1024;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
] as const;

export const DOC_ERR_TOO_LARGE =
  'حجم فایل انتخاب‌شده بیشتر از ۹۰۰ کیلوبایت است. لطفاً تصویر کم‌حجم‌تری انتخاب کنید.';
export const DOC_ERR_INVALID_TYPE =
  'فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، PNG یا WEBP انتخاب کنید.';
export const DOC_ERR_EMPTY = 'فایلی برای بارگذاری انتخاب نشده است.';
export const DOC_ERR_NETWORK =
  'خطا در آپلود. لطفاً از اتصال اینترنت خود اطمینان حاصل کرده و دوباره تلاش کنید.';
export const DOC_SUCCESS = 'مدرک با موفقیت آپلود شد.';
export const DOC_ERR_CONTENT_MISMATCH =
  'محتوای فایل با پسوند آن مطابقت ندارد.';

export const DOCUMENT_UPLOAD_ACCEPT_ATTR = 'image/jpeg,image/png,image/webp';

export function getFileExtensionLower(fileName: string): string {
  if (!fileName) return '';
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot < 0) return '';
  return fileName.slice(lastDot).toLowerCase();
}

export function validateDocumentFile(file: File | null | undefined): { ok: boolean; error?: string } {
  if (!file || file.size <= 0) {
    return { ok: false, error: DOC_ERR_EMPTY };
  }

  if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return { ok: false, error: DOC_ERR_TOO_LARGE };
  }

  const mimeOk =
    file.type && ALLOWED_DOCUMENT_MIME_TYPES.includes(file.type as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number]);

  const ext = getFileExtensionLower(file.name);
  const extOk =
    !!ext && ALLOWED_DOCUMENT_EXTENSIONS.includes(ext as (typeof ALLOWED_DOCUMENT_EXTENSIONS)[number]);

  if (!mimeOk && !extOk) {
    return { ok: false, error: DOC_ERR_INVALID_TYPE };
  }

  return { ok: true };
}

export function truncateFileName(name: string, maxLen = 24): string {
  if (!name) return '';
  if (name.length <= maxLen) return name;
  const ext = getFileExtensionLower(name);
  const extLen = ext.length;
  const stem = name.slice(0, name.length - extLen || name.length);
  const allowedStem = Math.max(3, maxLen - extLen - 1);
  if (stem.length <= allowedStem) return name;
  return `${stem.slice(0, allowedStem)}…${ext}`;
}

export function formatFileSizeKB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '۰ کیلوبایت';
  const kb = bytes / 1024;
  return `${kb.toFixed(kb >= 100 ? 0 : 1)} کیلوبایت`;
}

function firstNonEmptyString(value: unknown): string | null {
  if (typeof value === 'string') return value.length ? value : null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = firstNonEmptyString(item);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    for (const k of Object.keys(value as Record<string, unknown>)) {
      const found = firstNonEmptyString((value as Record<string, unknown>)[k]);
      if (found) return found;
    }
  }
  return null;
}

export function extractDocumentUploadError(err: unknown, fallback: string = DOC_ERR_NETWORK): string {
  if (!err) return fallback;

  if (err instanceof Error && err.message && !err.message.startsWith('Request failed with status code')) {
    return err.message;
  }

  const anyErr = err as Record<string, unknown>;
  const data: unknown = (anyErr.response as Record<string, unknown> | undefined)?.data;

  if (data && typeof data === 'object') {
    const dataObj = data as Record<string, unknown>;
    if (dataObj.errors) {
      const firstErr = firstNonEmptyString(dataObj.errors);
      if (firstErr) return firstErr;
    }

    if (typeof dataObj.error === 'string' && dataObj.error.length) {
      return dataObj.error;
    }

    if (typeof dataObj.message === 'string' && dataObj.message.length) {
      return dataObj.message;
    }
  }

  if (err instanceof Error && err.message) {
    return err.message;
  }

  return fallback;
}
