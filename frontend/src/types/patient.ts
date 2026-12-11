export enum CareLevel {
  Level1 = 12,
  Level2 = 6,
  Level3 = 4,
  Level4 = 2,
  Level5 = 1
}

export interface PatientList {
  id: number;
  userId?: string;
  firstName: string;
  lastName: string;
  age?: number | null;
  primaryDiagnosis: string;
  currentStatus: string;
  careLevel: CareLevel;
  responsibleNurseName?: string;
  isProfileCompleted?: boolean;
}

export interface PatientAllergy {
  id: number;
  allergyType?: string | null;
  description?: string | null;
}

export interface Patient extends PatientList {
  dateOfBirth?: string | null;
  medicalHistory: string;
  needs: string;
  address: string;
  responsibleNurseId?: string;
  bloodGroup?: string | null;
  height?: number | null;
  weight?: number | null;
  allergies?: PatientAllergy[] | null;
}

export interface CurrentShiftNurseContact {
  caregiverId: string;
  fullName: string;
  phoneNumber?: string | null;
  shiftEndsAt?: string | null;
}

export interface VitalSign {
  id: number;
  recordedAt: string;
  measuredAt: string;
  isLateEntry: boolean;
  delayReason?: string;
  note?: string;
  recorderName: string;
  systolicBloodPressure: number;
  diastolicBloodPressure: number;
  meanArterialPressure: number;
  pulseRate: number;
  respiratoryRate: number;
  bodyTemperature: number;
  oxygenSaturation: number;
  bloodSugar?: number | null;
  bloodSugarMeasurementType?: BloodSugarMeasurementType | null;
  glasgowComaScale?: number;
  patientAcknowledgedAt?: string | null;
  patientAcknowledgedByName?: string | null;
  patientAcknowledgementNote?: string | null;
}

export type BloodSugarMeasurementType = 'fasting' | 'random';

export type VitalAlertSeverity = 'Warning' | 'Critical';

export interface VitalSignAlert {
  code: string;
  severity: VitalAlertSeverity;
  title: string;
  message: string;
}

export interface AddVitalSignResult {
  vitalSignId: number;
  careRecipientId: number;
  measuredAt: string;
  patientName: string;
  recipientUserIds: string[];
  alerts: VitalSignAlert[];
}

export interface VitalSignAcknowledgementResult {
  vitalSignId: number;
  patientAcknowledgedAt: string;
  patientAcknowledgedByName?: string | null;
  patientAcknowledgementNote: string;
}

import { ServiceCategory, CareServiceStatus } from './service';
import type { CustomServiceNotificationDto, ServiceNotificationRecordDto } from './patient-service';
export { ServiceCategory, CareServiceStatus };

export interface CareService {
  id: number;
  performedAt: string;
  performerName: string;
  performerId?: string;
  serviceTitle: string;
  serviceDefinitionId: number;
  category: ServiceCategory;
  status: CareServiceStatus;
  startTime?: string;
  endTime?: string;
  description: string;
  notes: string;
  scheduledDate?: string | null;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  notifications?: ServiceNotificationRecordDto[] | null;
}

export interface CreateCareService {
  careRecipientId: number;
  serviceDefinitionId: number;
  performedAt: string;
  startTime?: string;
  endTime?: string;
  description: string;
  notes: string;
  performerId?: string;
  reminderOptions?: CareServiceReminderOptions;
  customNotifications?: CustomServiceNotificationDto[] | null;
}

export interface CareServiceReminderOptions {
  enabled: boolean;
  dayBefore: boolean;
  hoursBefore?: number | null;
  note?: string;
  smsToPatient: boolean;
  smsToSupervisor: boolean;
  smsToAdmin: boolean;
  smsToPerformer: boolean;
  inAppToPatient: boolean;
  inAppToSupervisor: boolean;
  inAppToAdmin: boolean;
  inAppToPerformer: boolean;
}

export interface NursingReport {
  id: number;
  createdAt: string;
  authorName?: string; // Optional as backend DTO doesn't have it (uses AuthorId/Name in other DTOs)
  authorId?: string | null;
  shift: string;
  content: string;
  careRecipientId: number;
  patientName: string;
  canEdit?: boolean;
  canDelete?: boolean;
}

export interface Medication {
  id: number;
  name: string;
  dosage: string;
  frequency: string; // e.g., "Every 8 hours", "Daily"
  route: string; // e.g., "Oral", "IV"
  startDate: string;
  endDate?: string;
  instructions?: string;
}

export interface MedicationSchedule {
  id: number;
  medicationId: number;
  medicationName: string;
  scheduledTime: string; // HH:mm
  status: 'pending' | 'taken' | 'missed';
  takenAt?: string;
  note?: string;
}

export interface CreateMedicationSchedule {
  medicationId: number;
  scheduledTime: string;
  careRecipientId: number;
}
