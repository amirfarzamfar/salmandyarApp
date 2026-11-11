'use client';

import api from '@/lib/axios';
import { resolveApiUrl } from '@/lib/network';

/* ============================ Types ============================ */

export interface MediaFileItem {
  id: string;
  fileName: string;
  originalFileName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  sizeKb: number;
  width: number | null;
  height: number | null;
  title: string | null;
  altText: string | null;
  description?: string | null;
  accessLevel: string;
  approvalStatus: string;
  source: string;
  retentionPolicy?: string;
  categoryId: string | null;
  categoryName: string | null;
  uploadedByUserId?: string | null;
  uploadedByName: string | null;
  uploadedAt: string;
  updatedAt?: string | null;
  version?: number;
  usageCount: number;
  isDeleted?: boolean;
  deletedAt?: string | null;
  isClinicalSensitive?: boolean;
  publicUrl: string | null;
  displayUrl: string | null;
  thumbnailUrl: string | null;
  signedUrl?: string | null;
  sha256Hash?: string;
  tags: { id: string; name: string; slug?: string }[];
  usages?: MediaUsageItem[];
  variants?: { type: string; width: number; height: number; sizeBytes: number; url: string | null }[];
}

export interface MediaUsageItem {
  id: string;
  entityType: string;
  entityId: string;
  fieldName: string;
  contextLabel: string | null;
  contextUrl: string | null;
  contextRoute: string | null;
  createdAt: string;
}

export interface MediaListResponse {
  items: MediaFileItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  stats?: { totalSizeBytes: number; totalSizeKb: number };
}

export interface MediaCategoryItem {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  description: string | null;
  icon: string | null;
  defaultAccessLevel: string;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
  fileCount: number;
  childrenCount: number;
}

export interface MediaUploadPolicyItem {
  id: string;
  code: string;
  name: string;
  scope: string;
  allowedRoles: string;
  allowedExtensions: string;
  allowedMimeTypes: string;
  maxSizeBytes: number;
  maxSizeKb: number;
  minWidth: number | null;
  maxWidth: number | null;
  minHeight: number | null;
  maxHeight: number | null;
  maxFilesPerRequest: number;
  allowMultiple: boolean;
  requireApproval: boolean;
  defaultCategoryId: string | null;
  defaultAccessLevel: string;
  storageTarget: string;
  retentionPolicy: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface MediaAccessPolicyItem {
  id: string;
  roleName: string;
  canView: boolean;
  canUpload: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canManagePolicies: boolean;
  canManageCategories: boolean;
  canViewLogs: boolean;
  canViewStorage: boolean;
  scope: string;
  isActive: boolean;
}

export interface MediaStatsResponse {
  totalFiles: number;
  totalSizeBytes: number;
  totalSizeKb: number;
  totalSizeMb: number;
  publicCount: number;
  privateCount: number;
  pending: number;
  approved: number;
  rejected: number;
  unused: number;
  clinical: number;
  deletedCount: number;
  duplicates: { groupCount: number; fileCount: number };
  bySource: { source: string; count: number }[];
  byCategory: { id: string; name: string; fileCount: number; sizeBytes: number }[];
  storage: { maxTotalBytes: number | null; usedBytes: number; usagePercent: number | null };
  hardCapKb: number;
}

export interface MediaApprovalItem {
  id: string;
  mediaFileId: string;
  fileName: string;
  sizeKb: number;
  accessLevel: string;
  displayUrl: string | null;
  requestedByName: string | null;
  requestedAt: string;
  status: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  rejectReason: string | null;
}

export interface MediaLogItem {
  id: string;
  mediaFileId: string | null;
  action: string;
  result: string;
  userId: string | null;
  userName: string | null;
  occurredAt: string;
  ipAddress: string | null;
  oldValueJson: string | null;
  newValueJson: string | null;
  reason: string | null;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface MediaTrashItem {
  id: string;
  originalFileName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  sizeKb: number;
  accessLevel: string;
  title: string | null;
  uploadedByName: string | null;
  uploadedAt: string;
  deletedAt: string | null;
  displayUrl: string | null;
}

export interface MediaTrashResponse extends Paged<MediaTrashItem> {
  totalSizeBytes: number;
  totalSizeKb: number;
}

export interface MediaDuplicateFile {
  id: string;
  originalFileName: string;
  sizeBytes: number;
  accessLevel: string;
  uploadedAt: string;
  usageCount: number;
  displayUrl: string | null;
}

export interface MediaDuplicateGroup {
  hash: string;
  count: number;
  totalSizeBytes: number;
  suggestedKeepId: string;
  files: MediaDuplicateFile[];
}

export interface MediaMergeResult {
  message: string;
  groupCount?: number;
  keptId?: string;
  removedCount: number;
  freedBytes: number;
  freedKb: number;
  rewrittenReferences: number;
}

export interface MediaMigrationGroup {
  label: string;
  accessLevel: string;
  found: number;
  imported: number;
  skipped: number;
  failed: number;
}

export interface MediaMigrationReport {
  dryRun: boolean;
  scanned: number;
  imported: number;
  skipped: number;
  failed: number;
  importedBytes: number;
  importedKb: number;
  importedMb: number;
  errors: string[];
  groups: MediaMigrationGroup[];
  message: string;
}

/* ============================ Helpers ============================ */

/** تبدیل مسیر نسبی رسانه به URL کامل قابل نمایش. */
export const mediaUrl = (path?: string | null): string => resolveApiUrl(path);

/* ============================ API ============================ */

export const mediaApi = {
  /* ---- Files ---- */
  list: (params: Record<string, string | number | boolean | undefined> = {}): Promise<MediaListResponse> =>
    api.get('/media', { params }).then((r) => r.data),

  detail: (id: string): Promise<MediaFileItem> =>
    api.get(`/media/${id}`).then((r) => r.data),

  upload: (payload: {
    file: File;
    policyCode?: string;
    categoryId?: string;
    title?: string;
    altText?: string;
    description?: string;
    tags?: string;
    accessLevel?: string;
    source?: string;
    isClinicalSensitive?: boolean;
  }): Promise<{ id: string; duplicate: boolean; displayUrl: string; accessLevel: string; approvalStatus: string; sizeKb: number; message: string }> => {
    const fd = new FormData();
    fd.append('file', payload.file);
    if (payload.policyCode) fd.append('policyCode', payload.policyCode);
    if (payload.categoryId) fd.append('categoryId', payload.categoryId);
    if (payload.title) fd.append('title', payload.title);
    if (payload.altText) fd.append('altText', payload.altText);
    if (payload.description) fd.append('description', payload.description);
    if (payload.tags) fd.append('tags', payload.tags);
    if (payload.accessLevel) fd.append('accessLevel', payload.accessLevel);
    if (payload.source) fd.append('source', payload.source);
    if (payload.isClinicalSensitive != null) fd.append('isClinicalSensitive', String(payload.isClinicalSensitive));
    return api.post('/media/upload', fd).then((r) => r.data);
  },

  update: (id: string, payload: Record<string, unknown>) =>
    api.put(`/media/${id}`, payload).then((r) => r.data),

  remove: (id: string, archive = false, reason?: string) =>
    api.delete(`/media/${id}`, { params: { archive, reason } }).then((r) => r.data),

  restore: (id: string) => api.post(`/media/${id}/restore`).then((r) => r.data),

  permanentDelete: (id: string) => api.delete(`/media/${id}/permanent`).then((r) => r.data),

  replace: (id: string, file: File, title?: string, altText?: string) => {
    const fd = new FormData();
    fd.append('file', file);
    if (title) fd.append('title', title);
    if (altText) fd.append('altText', altText);
    return api.post(`/media/${id}/replace`, fd).then((r) => r.data);
  },

  dependencies: (id: string): Promise<{ canDelete: boolean; usageCount: number; usages: MediaUsageItem[] }> =>
    api.get(`/media/${id}/dependencies`).then((r) => r.data),

  createSignedUrl: (id: string, expiresInSeconds = 300): Promise<{ url: string; expiresInSeconds: number }> =>
    api.post(`/media/${id}/signed-url`, null, { params: { expiresInSeconds } }).then((r) => r.data),

  /* ---- Usage tracking ---- */
  linkUsage: (payload: { mediaFileId: string; entityType: string; entityId: string; fieldName: string; contextLabel?: string; contextUrl?: string; contextRoute?: string }) =>
    api.post('/media/usage/link', payload).then((r) => r.data),

  setUsage: (payload: { mediaFileId: string; entityType: string; entityId: string; fieldName: string; contextLabel?: string; contextUrl?: string; contextRoute?: string }) =>
    api.post('/media/usage/set', payload).then((r) => r.data),

  unlinkUsage: (payload: { mediaFileId: string; entityType: string; entityId: string; fieldName: string }) =>
    api.post('/media/usage/unlink', payload).then((r) => r.data),

  /* ---- Picker ---- */
  picker: (params: Record<string, string | number | boolean | undefined> = {}): Promise<Paged<MediaFileItem>> =>
    api.get('/media/picker', { params }).then((r) => r.data),

  pickerUpload: (payload: { file: File; policyCode?: string; categoryId?: string; title?: string; altText?: string }) => {
    const fd = new FormData();
    fd.append('file', payload.file);
    if (payload.policyCode) fd.append('policyCode', payload.policyCode);
    if (payload.categoryId) fd.append('categoryId', payload.categoryId);
    if (payload.title) fd.append('title', payload.title);
    if (payload.altText) fd.append('altText', payload.altText);
    return api.post('/media/picker/upload', fd).then((r) => r.data);
  },

  /* ---- Categories ---- */
  categories: (): Promise<MediaCategoryItem[]> => api.get('/media/categories').then((r) => r.data),
  createCategory: (payload: Record<string, unknown>) => api.post('/media/categories', payload).then((r) => r.data),
  updateCategory: (id: string, payload: Record<string, unknown>) => api.put(`/media/categories/${id}`, payload).then((r) => r.data),
  deleteCategory: (id: string) => api.delete(`/media/categories/${id}`).then((r) => r.data),

  /* ---- Policies ---- */
  policies: (): Promise<{ items: MediaUploadPolicyItem[]; hardCapKb: number }> => api.get('/media/policies').then((r) => r.data),
  createPolicy: (payload: Record<string, unknown>) => api.post('/media/policies', payload).then((r) => r.data),
  updatePolicy: (id: string, payload: Record<string, unknown>) => api.put(`/media/policies/${id}`, payload).then((r) => r.data),
  deletePolicy: (id: string) => api.delete(`/media/policies/${id}`).then((r) => r.data),

  accessPolicies: (): Promise<MediaAccessPolicyItem[]> => api.get('/media/policies/access').then((r) => r.data),
  updateAccessPolicy: (id: string, payload: Record<string, unknown>) => api.put(`/media/policies/access/${id}`, payload).then((r) => r.data),

  /* ---- Admin ---- */
  stats: (): Promise<MediaStatsResponse> => api.get('/media/admin/stats').then((r) => r.data),

  approvals: (params: { status?: string; page?: number; pageSize?: number } = {}): Promise<Paged<MediaApprovalItem>> =>
    api.get('/media/admin/approvals', { params }).then((r) => r.data),
  approve: (id: string, note?: string) => api.post(`/media/admin/approvals/${id}/approve`, { note }).then((r) => r.data),
  reject: (id: string, reason?: string, note?: string) => api.post(`/media/admin/approvals/${id}/reject`, { reason, note }).then((r) => r.data),

  logs: (params: { mediaId?: string; action?: string; page?: number; pageSize?: number } = {}): Promise<Paged<MediaLogItem>> =>
    api.get('/media/admin/logs', { params }).then((r) => r.data),

  storage: (): Promise<{
    provider: string;
    basePath: string | null;
    maxTotalBytes: number | null;
    usedBytes: number;
    usedKb: number;
    usedMb: number;
    usagePercent: number | null;
    largest: { id: string; originalFileName: string; sizeBytes: number; sizeKb: number; extension: string }[];
    byExtension: { extension: string; count: number; sizeBytes: number }[];
  }> => api.get('/media/admin/storage').then((r) => r.data),

  tags: (): Promise<{ id: string; name: string; slug: string; color: string | null; usageCount: number }[]> =>
    api.get('/media/admin/tags').then((r) => r.data),
  deleteTag: (id: string) => api.delete(`/media/admin/tags/${id}`).then((r) => r.data),

  duplicates: (): Promise<MediaDuplicateGroup[]> => api.get('/media/admin/duplicates').then((r) => r.data),

  /** ادغام یک گروه تکراری (ویژهٔ سوپرادمین). */
  mergeDuplicates: (payload: { hash: string; keepId?: string }): Promise<MediaMergeResult> =>
    api.post('/media/admin/duplicates/merge', payload).then((r) => r.data),

  /** ادغام همهٔ گروه‌های تکراری (ویژهٔ سوپرادمین). */
  mergeAllDuplicates: (): Promise<MediaMergeResult> =>
    api.post('/media/admin/duplicates/merge-all').then((r) => r.data),

  /* ---- Trash (سوپرادمین) ---- */
  trash: (params: { search?: string; page?: number; pageSize?: number } = {}): Promise<MediaTrashResponse> =>
    api.get('/media/admin/trash', { params }).then((r) => r.data),

  purge: (id: string) => api.delete(`/media/admin/trash/${id}`).then((r) => r.data),

  restoreDeleted: (id: string) => api.post(`/media/admin/trash/${id}/restore`).then((r) => r.data),

  /* ---- Migration ---- */
  runMigration: (dryRun = false): Promise<MediaMigrationReport> =>
    api.post('/media/admin/migration/run', null, { params: { dryRun } }).then((r) => r.data),
};

export default mediaApi;
