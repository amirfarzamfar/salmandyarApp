
'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileImage,
  Loader2,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/badge';
import { usePrivateDocumentUrl } from '@/lib/private-documents';

import {
  CaregiverProfileDocumentDto,
  CaregiverProfileDocumentStatus,
} from '@/services/caregiver-profile.service';

import {
  DOC_ERR_NETWORK,
  DOCUMENT_UPLOAD_ACCEPT_ATTR,
  extractDocumentUploadError,
  formatFileSizeKB,
  truncateFileName,
} from '@/services/document-upload';

type CaregiverDocumentCardProps = {
  documentId: string;
  title: string;
  required?: boolean;
  uploadedDocument?: CaregiverProfileDocumentDto;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  accept?: string;
  onUpload: (file: File) => Promise<CaregiverProfileDocumentDto>;
  onSuccess?: () => void;
  /** حالت بررسی ادمین: امکان تایید یا رد مدرک */
  canReview?: boolean;
  isReviewing?: boolean;
  onApprove?: () => void;
  onReject?: () => void;
};

type CardStatus =
  | 'empty'
  | 'selected'
  | 'uploading'
  | 'pendingReview'
  | 'approved'
  | 'needsCorrection'
  | 'rejected'
  | 'error';

/**
 * حداکثر حجم فایل:
 * 900 KB
 *
 * توجه:
 * 1 KB = 1024 bytes
 */
const MAX_FILE_SIZE_BYTES = 900 * 1024;

/**
 * فرمت‌های مجاز
 *
 * اگر accept اصلی پروژه مقدار دیگری داشته باشد،
 * همین مقدار پیش‌فرض استفاده می‌شود.
 */
const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

export default function CaregiverDocumentCard({
  documentId,
  title,
  required,
  uploadedDocument,
  fileInputRef,
  accept = DOCUMENT_UPLOAD_ACCEPT_ATTR,
  onUpload,
  onSuccess,
  canReview = false,
  isReviewing = false,
  onApprove,
  onReject,
}: CaregiverDocumentCardProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [thumbError, setThumbError] = useState(false);

  const hasUploadedDoc = Boolean(uploadedDocument?.fileUrl);

  /**
   * تعیین وضعیت کارت
   */
  let cardStatus: CardStatus;

  if (isUploading) {
    cardStatus = 'uploading';
  } else if (error) {
    cardStatus = 'error';
  } else if (hasUploadedDoc) {
    switch (uploadedDocument?.status) {
      case CaregiverProfileDocumentStatus.Approved:
        cardStatus = 'approved';
        break;

      case CaregiverProfileDocumentStatus.NeedsCorrection:
        cardStatus = 'needsCorrection';
        break;

      case CaregiverProfileDocumentStatus.Rejected:
        cardStatus = 'rejected';
        break;

      case CaregiverProfileDocumentStatus.PendingReview:
      default:
        cardStatus = 'pendingReview';
        break;
    }
  } else if (selectedFile) {
    cardStatus = 'selected';
  } else {
    cardStatus = 'empty';
  }

  /**
   * وقتی فایل قبلی از سرور وجود دارد،
   * preview را روی URL سرور قرار می‌دهیم.
   *
   * مدارک پرسنل محرمانه‌اند و فقط با احراز هویت قابل دریافت هستند؛
   * بنابراین آدرس امن (blob) از هوک گرفته می‌شود.
   */
  const resolvedUploadedUrl = usePrivateDocumentUrl(uploadedDocument?.fileUrl);

  useEffect(() => {
    if (!hasUploadedDoc || !uploadedDocument?.fileUrl) {
      return;
    }

    setPreviewUrl(resolvedUploadedUrl);
    setThumbError(false);
  }, [hasUploadedDoc, uploadedDocument?.fileUrl, resolvedUploadedUrl]);

  /**
   * ساخت preview برای فایل انتخاب‌شده
   */
  useEffect(() => {
    if (!selectedFile) {
      return;
    }

    let objectUrl: string | null = null;

    try {
      objectUrl = URL.createObjectURL(selectedFile);
      setPreviewUrl(objectUrl);
      setThumbError(false);
    } catch {
      setPreviewUrl(null);
      setThumbError(true);
    }

    return () => {
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // noop
        }
      }
    };
  }, [selectedFile]);

  /**
   * Reset کردن input فایل
   *
   * این کار باعث می‌شود اگر کاربر همان فایل را دوباره
   * انتخاب کرد، onChange دوباره اجرا شود.
   */
  const resetFileInput = (
    input: HTMLInputElement | null = fileInputRef.current,
  ) => {
    if (!input) return;

    try {
      input.value = '';
    } catch {
      // noop
    }
  };

  /**
   * اعتبارسنجی فایل
   *
   * مهم:
   * هیچ compressionای انجام نمی‌شود.
   * اگر فایل بیشتر از 900KB باشد، اصلاً به Backend ارسال نمی‌شود.
   */
  const validateFile = (file: File): string | null => {
    if (!file) {
      return 'لطفاً یک فایل انتخاب کنید.';
    }

    /**
     * بررسی MIME Type
     */
    const normalizedType = file.type?.toLowerCase().trim() ?? '';

    /**
     * بعضی دستگاه‌ها ممکن است MIME را خالی ارسال کنند.
     * بنابراین extension را هم بررسی می‌کنیم.
     */
    const fileName = file.name.toLowerCase().trim();

    const hasValidMimeType =
      ALLOWED_IMAGE_TYPES.includes(normalizedType);

    const hasValidExtension = ALLOWED_IMAGE_EXTENSIONS.some((extension) =>
      fileName.endsWith(extension),
    );

    if (!hasValidMimeType && !hasValidExtension) {
      return 'فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، JPEG، PNG یا WEBP انتخاب کنید.';
    }

    /**
     * بررسی حجم
     */
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const actualSizeKB = Math.ceil(file.size / 1024);

      return `حجم فایل ${actualSizeKB} کیلوبایت است. حداکثر حجم مجاز 900 کیلوبایت است. لطفاً تصویر کم‌حجم‌تری انتخاب کنید.`;
    }

    /**
     * فایل خالی
     */
    if (file.size <= 0) {
      return 'فایل انتخاب‌شده معتبر نیست. لطفاً تصویر دیگری انتخاب کنید.';
    }

    return null;
  };

  /**
   * انجام آپلود
   */
  const runUpload = async (
    file: File,
    sourceInput: HTMLInputElement | null,
  ) => {
    setError(null);
    setIsUploading(true);

    try {
      /**
       * یک validation نهایی درست قبل از ارسال
       * تا هیچ فایلی بالای 900KB وارد API نشود.
       */
      const validationError = validateFile(file);

      if (validationError) {
        setError(validationError);
        setSelectedFile(null);
        return;
      }

      await onUpload(file);

      /**
       * بعد از موفقیت:
       * فایل انتخاب‌شده محلی حذف می‌شود
       * و اطلاعات جدید از parent/query refresh خواهد شد.
       */
      setSelectedFile(null);

      onSuccess?.();
    } catch (err: unknown) {
      const message = extractDocumentUploadError(
        err,
        DOC_ERR_NETWORK,
      );

      setError(message);
    } finally {
      setIsUploading(false);
      resetFileInput(sourceInput);
    }
  };

  /**
   * انتخاب فایل
   *
   * این handler عمداً ساده نگه داشته شده تا روی Android
   * و WebView کمترین احتمال مشکل را داشته باشد.
   */
  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const inputEl = event.currentTarget;
    const file = inputEl.files?.[0] ?? null;

    if (!file) {
      return;
    }

    setError(null);

    /**
     * Validation قبل از هر کاری
     */
    const validationError = validateFile(file);

    if (validationError) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setThumbError(false);
      setError(validationError);

      resetFileInput(inputEl);
      return;
    }

    /**
     * فایل معتبر است.
     */
    setSelectedFile(file);
    setThumbError(false);

    /**
     * بلافاصله آپلود می‌شود.
     */
    void runUpload(file, inputEl);
  };

  /**
   * باز کردن File Picker
   *
   * preventDefault فقط روی دکمه اعمال می‌شود
   * و input واقعی بدون label/overlay استفاده می‌شود.
   */
  const handleSelectClick = (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();

    if (isUploading) {
      return;
    }

    const input = fileInputRef.current;

    if (!input) {
      setError(
        'امکان باز کردن انتخاب فایل وجود ندارد. لطفاً صفحه را مجدداً باز کنید.',
      );
      return;
    }

    try {
      /**
       * reset قبل از click:
       * باعث می‌شود انتخاب دوباره همان فایل نیز onChange را اجرا کند.
       */
      input.value = '';

      input.click();
    } catch {
      setError(
        'امکان باز کردن انتخاب فایل وجود ندارد. لطفاً دوباره تلاش کنید.',
      );
    }
  };

  /**
   * Badge وضعیت
   */
  const statusBadge = () => {
    switch (cardStatus) {
      case 'uploading':
        return (
          <Badge
            variant="outline"
            className="border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-900/40 dark:text-blue-200"
          >
            <Loader2 className="ml-1 h-3 w-3 animate-spin" />
            در حال آپلود...
          </Badge>
        );

      case 'error':
        return (
          <Badge
            variant="outline"
            className="border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-900/40 dark:text-rose-200"
          >
            <AlertCircle className="ml-1 h-3 w-3" />
            خطا در آپلود
          </Badge>
        );

      case 'approved':
        return (
          <Badge
            variant="outline"
            className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="ml-1 h-3 w-3" />
            تایید شده
          </Badge>
        );

      case 'needsCorrection':
        return (
          <Badge
            variant="outline"
            className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
          >
            <AlertCircle className="ml-1 h-3 w-3" />
            نیاز به اصلاح
          </Badge>
        );

      case 'rejected':
        return (
          <Badge
            variant="outline"
            className="border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-900/40 dark:text-rose-200"
          >
            <XCircle className="ml-1 h-3 w-3" />
            رد شده
          </Badge>
        );

      case 'pendingReview':
        return (
          <Badge
            variant="outline"
            className="border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200"
          >
            <Clock3 className="ml-1 h-3 w-3" />
            در انتظار بررسی
          </Badge>
        );

      case 'selected':
        return (
          <Badge
            variant="outline"
            className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
          >
            <Clock3 className="ml-1 h-3 w-3" />
            فایل انتخاب شد
          </Badge>
        );

      default:
        return (
          <Badge
            variant="outline"
            className="border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
          >
            آپلود نشده
          </Badge>
        );
    }
  };

  const actionButtonLabel = isUploading
    ? 'در حال آپلود...'
    : hasUploadedDoc
      ? 'جایگزینی فایل'
      : 'انتخاب فایل';

  const reviewNote =
    cardStatus === 'needsCorrection' || cardStatus === 'rejected'
      ? uploadedDocument?.reviewNote
      : undefined;

  return (
    <div className="min-w-0 overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5">
      {/**
       * مهم:
       *
       * input دیگر pointer-events:none ندارد.
       *
       * آن را فقط visually hidden کرده‌ایم.
       * File Picker از طریق button -> input.click()
       * باز می‌شود.
       */}
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        data-document-id={documentId}
        aria-label={`انتخاب فایل برای ${title}`}
        tabIndex={-1}
        className="sr-only"
        onChange={handleFileChange}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
          <span>{title}</span>

          {required && (
            <span className="text-rose-500">*</span>
          )}
        </div>

        {statusBadge()}
      </div>

      {reviewNote && (
        <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
          <span className="font-extrabold">
            یادداشت بررسی:
          </span>{' '}
          {reviewNote}
        </div>
      )}

      <div
        className={`flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start ${
          canReview ? 'sm:gap-2.5' : ''
        }`}
      >
        {/**
         * Preview
         */}
        <div className="flex shrink-0 items-center justify-center">
          {previewUrl && !thumbError ? (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`group block shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800 ${
                canReview ? 'h-24 w-24 sm:h-20 sm:w-20' : 'h-24 w-24'
              }`}
              onClick={(event) => {
                if (isUploading) {
                  event.preventDefault();
                }
              }}
            >
              <img
                src={previewUrl}
                alt={`پیش‌نمایش ${title}`}
                className="h-full w-full object-cover transition group-hover:opacity-95"
                onError={() => setThumbError(true)}
                loading="lazy"
              />
            </a>
          ) : (
            <div
              className={`flex shrink-0 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500 ${
                canReview ? 'h-24 w-24 sm:h-20 sm:w-20' : 'h-24 w-24'
              }`}
            >
              <FileImage
                className="h-8 w-8"
                strokeWidth={1.5}
              />
            </div>
          )}
        </div>

        {/**
         * اطلاعات فایل
         */}
        <div className="flex min-w-0 flex-1 flex-col space-y-1.5">
          {(selectedFile || hasUploadedDoc) && (
            <div className="min-w-0 space-y-0.5 overflow-hidden text-xs leading-5">
              {selectedFile ? (
                <>
                  <div className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-200">
                    <span className="shrink-0 font-bold">
                      فایل انتخاب‌شده:
                    </span>

                    <span
                      className="min-w-0 flex-1 truncate"
                      dir="ltr"
                      title={selectedFile.name}
                    >
                      {truncateFileName(
                        selectedFile.name,
                        28,
                      )}
                    </span>
                  </div>

                  <div className="text-slate-500 dark:text-slate-400">
                    حجم:{' '}
                    {formatFileSizeKB(
                      selectedFile.size,
                    )}
                  </div>
                </>
              ) : (
                <div className="min-w-0 text-slate-600 dark:text-slate-300">
                  <div
                    className="block max-w-full truncate font-bold"
                    dir="ltr"
                    title={uploadedDocument?.fileName}
                  >
                    {uploadedDocument?.fileName
                      ? truncateFileName(
                          uploadedDocument.fileName,
                          canReview ? 22 : 28,
                        )
                      : 'فایل آپلودشده'}
                  </div>

                  {uploadedDocument?.uploadedAt && (
                    <div className="text-slate-500 dark:text-slate-400">
                      تاریخ:{' '}
                      {new Date(
                        uploadedDocument.uploadedAt,
                      ).toLocaleDateString('fa-IR')}
                    </div>
                  )}

                  {uploadedDocument?.statusLabel && (
                    <div className="text-slate-500 dark:text-slate-400">
                      وضعیت:{' '}
                      {uploadedDocument.statusLabel}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/**
           * خطای آپلود / Validation
           */}
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold leading-6 text-rose-700 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          {/**
           * راهنمای حجم
           */}
          {!error && !hasUploadedDoc && (
            <div className="text-[11px] leading-5 text-slate-400 dark:text-slate-500">
              فرمت مجاز: JPG، JPEG، PNG، WEBP
              <br />
              حداکثر حجم: 900 کیلوبایت
            </div>
          )}
        </div>

        {/**
         * دکمه انتخاب / جایگزینی
         */}
        <div className="sm:shrink-0 sm:self-start">
          <Button
            type="button"
            variant={
              hasUploadedDoc &&
              cardStatus !== 'needsCorrection' &&
              cardStatus !== 'rejected'
                ? 'outline'
                : 'primary'
            }
            disabled={isUploading}
            onClick={handleSelectClick}
            className={`w-full rounded-2xl sm:w-auto ${
              canReview ? 'h-10 sm:px-4' : 'h-11'
            }`}
          >
            {isUploading ? (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="ml-2 h-4 w-4" />
            )}

            {actionButtonLabel}
          </Button>
        </div>
      </div>

      {/**
       * بخش بررسی ادمین: تایید یا رد مدرک
       */}
      {canReview && hasUploadedDoc && uploadedDocument && (
        <div className="mt-2 flex flex-col gap-2 border-t border-dashed border-slate-200 pt-2 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            بررسی کارشناس
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={isReviewing || cardStatus === 'approved'}
              onClick={() => onApprove?.()}
              className="h-10 rounded-2xl bg-emerald-600 hover:bg-emerald-700"
            >
              {isReviewing ? (
                <Loader2 className="ml-1 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="ml-1 h-4 w-4" />
              )}
              تایید مدرک
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isReviewing || cardStatus === 'rejected'}
              onClick={() => onReject?.()}
              className="h-10 rounded-2xl border-rose-500 text-rose-600 hover:bg-rose-50"
            >
              <XCircle className="ml-1 h-4 w-4" />
              رد مدرک
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
