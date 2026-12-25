const portalRoles = new Set(["Patient", "Elderly", "PatientFamily"]);
const caregiverRoles = new Set(["Nurse", "AssistantNurse", "ElderlyCareAssistant", "Physiotherapist"]);
const adminRoles = new Set(["Admin", "Supervisor", "SuperAdmin", "Manager", "OrganizationOwner", "OrganizationAdmin"]);

// مسیرهای اختصاصی پلتفرم که فقط Super Admin مجاز به ورود به آن‌هاست (هم‌راستا با middleware).
const superAdminOnlyPrefixes = ["/dashboard/platform"];

export function isSuperAdminOnlyPath(pathname?: string | null) {
  if (!pathname) {
    return false;
  }

  return superAdminOnlyPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * آیا کاربر با نقش داده‌شده مجاز است به این مسیر هدایت شود؟
 * برای جلوگیری از هدایت کاربران سازمانی به بخش‌های اختصاصی پلتفرم استفاده می‌شود.
 */
export function canRoleAccessPath(role?: string | null, pathname?: string | null) {
  if (isSuperAdminOnlyPath(pathname)) {
    return role === "SuperAdmin";
  }

  return true;
}

export function resolveRoleHomePath(role?: string | null) {
  if (!role) {
    return "/dashboard";
  }

  if (portalRoles.has(role)) {
    return "/portal";
  }

  if (caregiverRoles.has(role)) {
    return "/nurse-portal";
  }

  if (adminRoles.has(role)) {
    return "/dashboard";
  }

  return "/dashboard";
}

/** مسیر بخش «درخواست‌ها و گفت‌وگوی آگهی» بر اساس نقش کاربر. */
export function resolveMarketplacePath(role?: string | null) {
  return caregiverRoles.has(role ?? "")
    ? "/nurse-portal/ad-marketplace"
    : "/portal/ad-marketplace";
}
