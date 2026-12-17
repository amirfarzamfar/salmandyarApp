import { z } from 'zod';
import { MedicationCriticality, MedicationFrequencyType } from '@/types/medication';

/**
 * Advanced notification definition (multi-channel, multi-recipient, scheduled).
 * Validated loosely here — the composer performs strict, contextual validation.
 */
export const medicationNotificationSchema = z.object({
  channel: z.any().optional(),
  channels: z.array(z.any()).nullable().optional(),
  title: z.string().nullable().optional(),
  message: z.string().nullable().optional(),
  emailSubject: z.string().nullable().optional(),
  eventKey: z.string().nullable().optional(),
  templateId: z.number().nullable().optional(),
  reminderOffsetMinutes: z.number().nullable().optional(),
  scheduledSendAt: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
  idempotencyKey: z.string().nullable().optional(),
  recipients: z.array(z.any()).default([]),
});

export const medicationSchema = z.object({
  careRecipientId: z.number(),
  
  // Clinical Info
  name: z.string().min(1, 'نام دارو الزامی است'),
  form: z.string().min(1, 'شکل دارویی الزامی است'),
  dosage: z.string().min(1, 'دوز دارو الزامی است'),
  unit: z.string().nullable().optional(),
  route: z.string().min(1, 'روش مصرف الزامی است'),
  
  // Scheduling
  frequencyType: z.any(),
  frequencyDetail: z.string().nullable().optional(), // Can be comma separated times or interval number
  startDate: z.string().min(1, 'تاریخ شروع الزامی است'),
  endDate: z.string().nullable().optional(),
  
  // Safety & Alerts
  criticality: z.any(),
  highAlert: z.boolean().optional(),
  isPRN: z.boolean().optional(),
  
  // Notifications
  gracePeriodMinutes: z.coerce.number().min(0).optional(),
  escalationEnabled: z.boolean().optional(),
  notifyPatient: z.boolean().optional(),
  notifyNurse: z.boolean().optional(),
  notifySupervisor: z.boolean().optional(),
  notifyFamily: z.boolean().optional(),
  
  // Stock & Inventory
  totalQuantity: z.coerce.number().min(0).optional(),
  alertLimit: z.coerce.number().min(0).optional(),
  doseQuantity: z.coerce.number().min(0).optional(),
  /** دوز اختصاصی هر نوبت مصرف (روز هفته × ساعت). */
  scheduleSlots: z
    .array(
      z.object({
        dayOfWeek: z.number().nullable().optional(),
        time: z.string(),
        doseAmount: z.coerce.number().min(0),
      })
    )
    .optional(),
  alertLowStockInAppEnabled: z.boolean().optional(),
  alertLowStockSmsEnabled: z.boolean().optional(),
  alertLowStockEmailEnabled: z.boolean().optional(),
  alertLowStockPatient: z.boolean().optional(),
  alertLowStockNurse: z.boolean().optional(),
  alertLowStockFamily: z.boolean().optional(),
  alertLowStockAdmin: z.boolean().optional(),
  alertLowStockCustomPhone: z.string().nullable().optional(),
  alertLowStockCustomEmail: z.string().nullable().optional(),
  
  // Advanced notifications (multi-channel, multi-recipient, scheduled)
  createNotification: z.boolean().optional(),
  notifications: z.array(medicationNotificationSchema).optional(),

  // Instructions
  instructions: z.string().nullable().optional(),
});

export type MedicationFormData = z.infer<typeof medicationSchema>;
