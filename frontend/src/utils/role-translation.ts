export const roleTranslations: Record<string, string> = {
  // نقش‌های رسمی بکند (PascalCase = Roles.cs)
  'SuperAdmin': 'سوپر ادمین',
  'Admin': 'ادمین',
  'Manager': 'مدیر',
  'Supervisor': 'سوپروایزر',
  'Nurse': 'پرستار',
  'AssistantNurse': 'کمک پرستار',
  'Physiotherapist': 'فیزیوتراپیست',
  'ElderlyCareAssistant': 'مراقب سالمند',
  'Elderly': 'سالمند',
  'Patient': 'بیمار',
  'PatientFamily': 'خانواده بیمار',
  'Caregiver': 'پرستار',
  'OrganizationOwner': 'مالک سازمان',
  'OrganizationAdmin': 'مدیر سازمان',

  // Alias های رایج (camelCase, lowercase, اشتباهات تایپی رایج)
  'superadmin': 'سوپر ادمین',
  'super_admin': 'سوپر ادمین',
  'admin': 'ادمین',
  'manager': 'مدیر',
  'supervisor': 'سوپروایزر',
  'nurse': 'پرستار',
  'nurce': 'پرستار',
  'nursecare': 'پرستار',
  'nurseassistance': 'کمک پرستار',
  'nurseassistant': 'کمک پرستار',
  'nurse_assistant': 'کمک پرستار',
  'nurse-assistant': 'کمک پرستار',
  'assistantnurse': 'کمک پرستار',
  'assistant_nurse': 'کمک پرستار',
  'assistant': 'کمک پرستار',
  'aide': 'کمک پرستار',
  'physiotherapist': 'فیزیوتراپیست',
  'physicaltherapist': 'فیزیوتراپیست',
  'physical_therapist': 'فیزیوتراپیست',
  'physio': 'فیزیوتراپیست',
  'elderlycareassistant': 'مراقب سالمند',
  'elderly_care_assistant': 'مراقب سالمند',
  'elderly-care-assistant': 'مراقب سالمند',
  'careassistant': 'مراقب سالمند',
  'care_assistant': 'مراقب سالمند',
  'caregiver': 'پرستار',
  'care_giver': 'پرستار',
  'care-worker': 'مراقب سالمند',
  'careworker': 'مراقب سالمند',
  'personnel': 'پرسنل',
  'staff': 'پرسنل',
  'elderly': 'سالمند',
  'patient': 'بیمار',
  'sick': 'بیمار',
  'patientfamily': 'خانواده بیمار',
  'patient_family': 'خانواده بیمار',
  'family': 'خانواده بیمار',

  // Alias هایی که در roleMap قبلی پنل بود
  'Senior': 'سالمندیار',
  'senior': 'سالمندیار',
};

export function translateRole(role?: string): string {
  if (!role) return '';

  const trimmed = role.trim();
  if (!trimmed) return '';

  if (trimmed in roleTranslations) {
    return roleTranslations[trimmed];
  }

  const lower = trimmed.toLowerCase().replace(/[_\s-]+/g, '');
  for (const key of Object.keys(roleTranslations)) {
    const normalizedKey = key.toLowerCase().replace(/[_\s-]+/g, '');
    if (normalizedKey === lower) {
      return roleTranslations[key];
    }
  }

  return trimmed;
}

export function getPersianRoleName(role?: string): string {
  return translateRole(role);
}
