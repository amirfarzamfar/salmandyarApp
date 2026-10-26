const UNSET_DISPLAY = 'ثبت نشده';

function isJalaliSentinel(dateStr: string): boolean {
  if (!dateStr) return true;
  try {
    if (dateStr.includes('1345/07/13') || dateStr.includes('1345/7/13')) {
      return true;
    }
    if (dateStr.includes('1900-01-01') || dateStr.includes('0001-01-01')) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function parseGregorianYear(dateStr: string): number | null {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    return d.getUTCFullYear();
  } catch {
    return null;
  }
}

export function isDateOfBirthSet(dateOfBirth?: string | null): boolean {
  if (!dateOfBirth) return false;
  if (isJalaliSentinel(dateOfBirth)) return false;
  const year = parseGregorianYear(dateOfBirth);
  if (year === null || year < 1900) return false;
  return true;
}

export function isAgeSet(age?: number | null): boolean {
  if (age === null || age === undefined) return false;
  if (!Number.isFinite(age)) return false;
  if (age <= 0) return false;
  return true;
}

export function formatPatientAge(age?: number | null, dateOfBirth?: string | null): string {
  if (isAgeSet(age)) {
    if (dateOfBirth && isDateOfBirthSet(dateOfBirth)) return `${age} سال`;
    if (!dateOfBirth) return `${age} سال`;
  }
  if (dateOfBirth && isDateOfBirthSet(dateOfBirth)) {
    try {
      const d = new Date(dateOfBirth);
      if (!isNaN(d.getTime())) {
        const today = new Date();
        let y = today.getFullYear() - d.getUTCFullYear();
        const mm = today.getMonth() - d.getUTCMonth();
        if (mm < 0 || (mm === 0 && today.getDate() < d.getUTCDate())) y--;
        if (y > 0 && y < 130) return `${y} سال`;
      }
    } catch {}
  }
  return UNSET_DISPLAY;
}

export function formatPatientDateOfBirth(dateOfBirth?: string | null, formatFn?: (iso: string) => string): string {
  if (!isDateOfBirthSet(dateOfBirth)) return UNSET_DISPLAY;
  try {
    if (formatFn) return formatFn(dateOfBirth!);
    return new Date(dateOfBirth!).toLocaleDateString('fa-IR');
  } catch {
    return UNSET_DISPLAY;
  }
}
