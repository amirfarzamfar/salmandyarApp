export enum TrainingStatus {
  Draft = 0,
  Published = 1,
  Archived = 2,
}

export enum MandatoryKind {
  None = 0,
  Onboarding = 1,
  ReCertification = 2,
}

export enum TrainingProgressStatus {
  NotStarted = 0,
  InProgress = 1,
  StudyCompleted = 2,
  ExamPassed = 3,
  ExamFailed = 4,
}

export interface TrainingCategory {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
  trainingCount?: number;
}

export interface CreateTrainingCategoryDto {
  name: string;
  slug?: string;
  description?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateTrainingCategoryDto extends CreateTrainingCategoryDto {}

export interface TrainingSummary {
  id: number;
  title: string;
  slug: string;
  shortDescription?: string | null;
  coverImageUrl?: string | null;
  estimatedDurationMinutes: number;
  categoryId: number;
  categoryName: string;
  isMandatory: boolean;
  mandatoryKind: MandatoryKind;
  status: TrainingStatus;
  publishedAt?: string | null;
  assessmentFormId?: number | null;
  maxExamAttempts?: number | null;
  allowedRoles: string[];
}

export interface TrainingDetail extends TrainingSummary {
  contentJson?: string | null;
  contentHtml?: string | null;
  passingThresholdPercent?: number | null;
  scientificSource?: string | null;
  lastReviewedDate?: string | null;
  approvedBy?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  assessmentFormTitle?: string | null;
}

export interface TrainingListItemAdmin extends TrainingSummary {
  totalProgressCount: number;
  studyCompletedCount: number;
  examPassedCount: number;
}

export interface CreateTrainingDto {
  title: string;
  slug?: string;
  shortDescription: string;
  coverImageUrl?: string | null;
  contentJson?: string | null;
  contentHtml?: string | null;
  estimatedDurationMinutes: number;
  categoryId: number;
  allowedRoles: string[];
  assessmentFormId?: number | null;
  isMandatory: boolean;
  mandatoryKind?: MandatoryKind;
  passingThresholdPercent?: number | null;
  maxExamAttempts?: number;
  scientificSource?: string | null;
  lastReviewedDate?: string | null;
  approvedBy?: string | null;
  status?: TrainingStatus;
}

export interface UpdateTrainingDto extends CreateTrainingDto {}

export interface ChangeTrainingStatusDto {
  status: TrainingStatus;
}

export interface UserProgressSummary {
  trainingId: number;
  trainingTitle: string;
  status: TrainingProgressStatus;
  progressPercent: number;
  lastReadAt?: string | null;
  startedAt?: string | null;
  studyCompletedAt?: string | null;
  isMandatory: boolean;
  mandatoryKind: MandatoryKind;
  examAttemptsCount: number;
  lastExamScore?: number | null;
  lastExamPassed?: boolean | null;
  lastExamAttemptedAt?: string | null;
  maxExamAttempts?: number | null;
  hasExam: boolean;
  trainingAssessmentFormId?: number | null;
  publishedAt?: string | null;
  categoryName: string;
  coverImageUrl?: string | null;
  estimatedDurationMinutes: number;
}

export interface UserProgressDashboardSummary {
  all: UserProgressSummary[];
  totalMandatoryPending: number;
  totalInProgress: number;
  totalCompleted: number;
  totalExamPassed: number;
  overallProgressPercent: number;
}

export interface UpdateProgressDto {
  progressPercent: number;
  lastReadSectionKey?: string | null;
}

export interface CompleteStudyResultDto {
  trainingProgressId: number;
  newStatus: TrainingProgressStatus;
  studyCompletedAt: string;
  isEligibleForExam: boolean;
  ineligibilityReason?: string | null;
}

export interface ExamEligibilityDto {
  isEligible: boolean;
  reason?: string | null;
  hasExam: boolean;
  studyCompleted: boolean;
  attemptsUsed: number;
  maxAttempts: number;
  assessmentFormId?: number | null;
  passingThresholdPercent?: number | null;
}

export interface SaveExamResultDto {
  assessmentSubmissionId: number;
  score?: number | null;
  passingThreshold?: number | null;
  isPassed: boolean;
}

export interface TrainingExamAttemptDto {
  id: number;
  trainingId: number;
  attemptNumber: number;
  score?: number | null;
  passingThreshold?: number | null;
  isPassed: boolean;
  attemptedAt: string;
  assessmentSubmissionId?: number | null;
}

export interface TrainingStatsDto {
  trainingId: number;
  trainingTitle: string;
  isMandatory: boolean;
  mandatoryKind: MandatoryKind;
  categoryId?: number | null;
  categoryName: string;
  totalAssignedPersonnel: number;
  notStartedCount: number;
  inProgressCount: number;
  studyCompletedCount: number;
  examPassedCount: number;
  examFailedCount: number;
  completionRatePercent: number;
  passRatePercent: number;
  averageScore?: number | null;
}

export interface CategoryStatsDto {
  categoryId: number;
  categoryName: string;
  trainingCount: number;
  publishedTrainingCount: number;
  totalStudyCompleted: number;
  totalExamPassed: number;
}

export interface AcademyDashboardStatsDto {
  totalCategories: number;
  totalTrainings: number;
  totalPublishedTrainings: number;
  totalStudyCompleted: number;
  totalExamPassed: number;
  totalEnrollments: number;
  overallCompletionPercent: number;
  categoryStats: CategoryStatsDto[];
  topTrainingsByCompletion: TrainingStatsDto[];
}

export interface AdminProgressRowDto {
  userId: string;
  userFullName: string;
  userRole: string;
  userRoleDisplayName?: string | null;
  trainingId: number;
  trainingTitle: string;
  trainingIsMandatory: boolean;
  trainingMandatoryKind: MandatoryKind;
  progressStatus: TrainingProgressStatus;
  progressPercent: number;
  studyCompletedAt?: string | null;
  examAttemptsCount: number;
  lastExamScore?: number | null;
  lastExamPassed?: boolean | null;
  lastExamAttemptedAt?: string | null;
}

export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  hasNext?: boolean;
  hasPrevious?: boolean;
}

export interface UploadImageResponse {
  url: string;
  fullUrl: string;
  fileName: string;
  sizeBytes: number;
  sizeKB: number;
}
