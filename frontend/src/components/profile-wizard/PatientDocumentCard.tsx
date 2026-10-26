'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileImage,
  Loader2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/badge';
import { UploadedDocumentDto } from '@/services/patient-profile.service';
import { usePrivateDocumentUrl } from '@/lib/private-documents';
import {
  DOC_ERR_NETWORK,
  DOCUMENT_UPLOAD_ACCEPT_ATTR,
  extractDocumentUploadError,
  formatFileSizeKB,
  truncateFileName,
  validateDocumentFile,
} from '@/services/document-upload';

type PatientDocumentCardProps = {
  documentId: string;
  title: string;
  required?: boolean;
  uploadedDocument?: UploadedDocumentDto;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  accept?: string;
  onUpload: (file: File) => Promise<UploadedDocumentDto>;
  onSuccess?: () => void;
};

type CardStatus =
  | 'empty'
  | 'selected'
  | 'uploading'
  | 'uploaded'
  | 'approved'
  | 'needsCorrection'
  | 'rejected'
  | 'error';

export default function PatientDocumentCard({
  documentId,
  title,
  required,
  uploadedDocument,
  fileInputRef,
  accept = DOCUMENT_UPLOAD_ACCEPT_ATTR,
  onUpload,
  onSuccess,
}: PatientDocumentCardProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [thumbError, setThumbError] = useState(false);

  const cardStatusRaw: CardStatus = isUploading
    ? 'uploading'
    : error
    ? 'error'
    : uploadedDocument?.fileUrl
    ? 'uploaded'
    : selectedFile
    ? 'selected'
    : 'empty';

  const cardStatus = cardStatusRaw as CardStatus | 'approved' | 'needsCorrection' | 'rejected';

  // مدارک بیمار محرمانه‌اند و فقط با احراز هویت قابل دریافت هستند.
  const resolvedUploadedUrl = usePrivateDocumentUrl(uploadedDocument?.fileUrl);

  useEffect(() => {
    if (uploadedDocument?.fileUrl) {
      setPreviewUrl(resolvedUploadedUrl);
      setThumbError(false);
    }
  }, [uploadedDocument?.fileUrl, resolvedUploadedUrl]);

  useEffect(() => {
    let objectUrl: string | null = null;
    if (selectedFile) {
      try {
        objectUrl = URL.createObjectURL(selectedFile);
        setPreviewUrl(objectUrl);
        setThumbError(false);
      } catch {
        setPreviewUrl(null);
      }
    }
    return () => {
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          /* noop */
        }
      }
    };
  }, [selectedFile]);

  const runUpload = async (file: File, sourceInput: HTMLInputElement | null) => {
    setError(null);
    setIsUploading(true);
    try {
      await onUpload(file);
      setSelectedFile(null);
      onSuccess?.();
    } catch (err: unknown) {
      const msg = extractDocumentUploadError(err, DOC_ERR_NETWORK);
      setError(msg);
    } finally {
      setIsUploading(false);
      try {
        if (sourceInput) sourceInput.value = '';
      } catch {
        /* noop */
      }
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const inputEl = event.currentTarget;
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    setError(null);

    const validation = validateDocumentFile(file);
    if (!validation.ok) {
      setError(validation.error ?? DOC_ERR_NETWORK);
      try {
        inputEl.value = '';
      } catch {
        /* noop */
      }
      return;
    }

    setSelectedFile(file);
    void runUpload(file, inputEl);
  };

  const handleSelectClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      fileInputRef.current?.click();
    } catch {
      /* noop */
    }
  };

  const statusBadge = () => {
    switch (cardStatus) {
      case 'uploading':
        return (
          <Badge
            variant="outline"
            className="border-blue-200 bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:border-blue-800 dark:text-blue-200"
          >
            <Loader2 className="ml-1 h-3 w-3 animate-spin" />
            در حال آپلود...
          </Badge>
        );
      case 'error':
        return (
          <Badge
            variant="outline"
            className="border-rose-200 bg-rose-50 text-rose-700 dark:bg-rose-900/40 dark:border-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="ml-1 h-3 w-3" />
            خطا در آپلود
          </Badge>
        );
      case 'uploaded':
      case 'approved':
        return (
          <Badge
            variant="outline"
            className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:border-emerald-800 dark:text-emerald-200"
          >
            <CheckCircle2 className="ml-1 h-3 w-3" />
            آپلود شد
          </Badge>
        );
      case 'selected':
        return (
          <Badge
            variant="outline"
            className="border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:border-amber-800 dark:text-amber-200"
          >
            <Clock3 className="ml-1 h-3 w-3" />
            فایل انتخاب شد
          </Badge>
        );
      default:
        return (
          <Badge
            variant="outline"
            className="border-slate-200 bg-slate-50 text-slate-600 dark:bg-slate-800/60 dark:border-slate-700 dark:text-slate-300"
          >
            آپلود نشده
          </Badge>
        );
    }
  };

  const actionButtonLabel =
    cardStatus === 'uploaded' ||
    cardStatus === 'approved' ||
    cardStatus === 'needsCorrection' ||
    cardStatus === 'rejected'
      ? 'جایگزینی فایل'
      : cardStatus === 'uploading'
        ? 'در حال آپلود...'
        : 'انتخاب فایل';

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5">
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        data-document-id={documentId}
        aria-label={`انتخاب فایل برای ${title}`}
        style={{
          position: 'absolute',
          left: '-9999px',
          opacity: 0,
          pointerEvents: 'none',
          width: 1,
          height: 1,
        }}
        tabIndex={-1}
        onChange={handleFileChange}
      />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
          <span>{title}</span>
          {required && <span className="text-rose-500">*</span>}
        </div>
        {statusBadge()}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex shrink-0 items-center justify-center">
          {previewUrl && !thumbError ? (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group block h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
              onClick={(e) => {
                if (isUploading) e.preventDefault();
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
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500">
              <FileImage className="h-8 w-8" strokeWidth={1.5} />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col space-y-2">
          {(selectedFile || uploadedDocument?.fileUrl) && (
            <div className="space-y-1 text-xs leading-6">
              {selectedFile ? (
                <>
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                    <span className="font-bold">فایل انتخاب‌شده:</span>
                    <span className="truncate">{truncateFileName(selectedFile.name, 28)}</span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    حجم: {formatFileSizeKB(selectedFile.size)}
                  </div>
                </>
              ) : uploadedDocument?.fileUrl ? (
                <div className="text-slate-600 dark:text-slate-300">
                  <span className="font-bold">فایل آپلودشده</span>
                  {uploadedDocument.uploadDate && (
                    <span className="mr-2 text-slate-500 dark:text-slate-400">
                      (تاریخ: {new Date(uploadedDocument.uploadDate).toLocaleDateString('fa-IR')})
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold leading-6 text-rose-700 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-200">
              {error}
            </div>
          )}
        </div>

        <div className="sm:shrink-0">
          <Button
            type="button"
            variant={cardStatus === 'uploaded' || cardStatus === 'approved' ? 'outline' : 'primary'}
            disabled={isUploading}
            onClick={handleSelectClick}
            className="h-11 w-full rounded-2xl sm:w-auto"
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
    </div>
  );
}
