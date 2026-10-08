export enum AssignmentType {
  Daily = 0,
  Monthly = 1,
  ShiftBased = 2,
  TwentyFourHour = 3
}

export enum ShiftSlot {
  None = 0,
  Morning = 1,
  Evening = 2,
  Night = 3,
  Long = 4,
  TwentyFourHour = 5
}

export enum AssignmentStatus {
  Active = 0,
  Completed = 1,
  Cancelled = 2,
  Suspended = 3
}

export function coerceAssignmentType(v: unknown): AssignmentType | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'number' && !isNaN(v)) return v as AssignmentType;
  if (typeof v === 'string') {
    if (!isNaN(Number(v))) return Number(v) as AssignmentType;
    const map: Record<string, AssignmentType> = {
      Daily: AssignmentType.Daily,
      Monthly: AssignmentType.Monthly,
      ShiftBased: AssignmentType.ShiftBased,
      TwentyFourHour: AssignmentType.TwentyFourHour
    };
    return map[v] ?? undefined;
  }
  return undefined;
}

export function coerceShiftSlot(v: unknown): ShiftSlot | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'number' && !isNaN(v)) return v as ShiftSlot;
  if (typeof v === 'string') {
    if (!isNaN(Number(v))) return Number(v) as ShiftSlot;
    const map: Record<string, ShiftSlot> = {
      None: ShiftSlot.None,
      Morning: ShiftSlot.Morning,
      Evening: ShiftSlot.Evening,
      Night: ShiftSlot.Night,
      Long: ShiftSlot.Long,
      TwentyFourHour: ShiftSlot.TwentyFourHour
    };
    return map[v] ?? undefined;
  }
  return undefined;
}

export function coerceAssignmentStatus(v: unknown): AssignmentStatus | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'number' && !isNaN(v)) return v as AssignmentStatus;
  if (typeof v === 'string') {
    if (!isNaN(Number(v))) return Number(v) as AssignmentStatus;
    const map: Record<string, AssignmentStatus> = {
      Active: AssignmentStatus.Active,
      Completed: AssignmentStatus.Completed,
      Cancelled: AssignmentStatus.Cancelled,
      Suspended: AssignmentStatus.Suspended
    };
    return map[v] ?? undefined;
  }
  return undefined;
}

export function coerceAssignmentDto<T extends {
  assignmentType: unknown;
  shiftSlot?: unknown;
  status: unknown;
}>(raw: T): T & {
  assignmentType: AssignmentType;
  shiftSlot?: ShiftSlot;
  status: AssignmentStatus;
} {
  const at = coerceAssignmentType((raw as any).assignmentType);
  const ss = coerceShiftSlot((raw as any).shiftSlot);
  const st = coerceAssignmentStatus((raw as any).status);
  return {
    ...raw,
    assignmentType: (at ?? AssignmentType.Daily) as any,
    shiftSlot: ss as any,
    status: (st ?? AssignmentStatus.Active) as any
  } as any;
}

export interface CreateAssignmentDto {
  patientId: number;
  caregiverId: string;
  assignmentType: AssignmentType;
  shiftSlot?: ShiftSlot;
  startDate: string; // ISO string
  endDate?: string;
  isPrimaryCaregiver: boolean;
  notes: string;
}

export interface AssignmentDto {
  id: string;
  patientId: number;
  patientName: string;
  caregiverId: string;
  caregiverName: string;
  assignmentType: AssignmentType;
  shiftSlot?: ShiftSlot;
  startDate: string;
  endDate?: string;
  status: AssignmentStatus;
  isPrimaryCaregiver: boolean;
  notes: string;
  createdAt: string;
}
