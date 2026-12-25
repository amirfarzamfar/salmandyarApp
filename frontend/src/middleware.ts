import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getJwtRoles, getPrimaryJwtRole, isJwtExpired } from '@/lib/auth-jwt';
import { resolveRoleHomePath } from '@/utils/role-routing';
import { getSeoRedirectMap } from '@/lib/seo-redirects';

const authCookieName = 'salmandyar_auth_token';
const protectedPrefixes = ['/dashboard', '/nurse-portal', '/portal'];

// بخش «خط قرمز» پلتفرم: فقط Super Admin مجاز است (مستقل از نقش اصلی توکن).
const superAdminOnlyPrefixes = ['/dashboard/platform'];

const routeRoles: Record<string, Set<string>> = {
  '/dashboard': new Set(['Admin', 'Supervisor', 'SuperAdmin', 'Manager', 'OrganizationOwner', 'OrganizationAdmin']),
  '/nurse-portal': new Set(['Nurse', 'AssistantNurse', 'ElderlyCareAssistant', 'Physiotherapist']),
  '/portal': new Set(['Patient', 'Elderly', 'PatientFamily']),
};

function applyPrivateHeaders(response: NextResponse) {
  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('Expires', '0');
  response.headers.set('Surrogate-Control', 'no-store');
  // پنل‌ها و صفحات احراز هویت هرگز نباید ایندکس شوند؛ این هدر لایهٔ دفاعی مکمل
  // قواعد robots.txt است و روی صفحات دارای اطلاعات خصوصی (بیمار/پرستار/سازمان) اعمال می‌شود.
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return response;
}

function clearAuthCookie(response: NextResponse) {
  response.cookies.set(authCookieName, '', {
    path: '/',
    maxAge: 0,
    sameSite: 'lax',
  });
}

function createLoginRedirect(request: NextRequest, shouldClearCookie = false) {
  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('redirect', `${request.nextUrl.pathname}${request.nextUrl.search}`);

  const response = NextResponse.redirect(loginUrl);
  if (shouldClearCookie) {
    clearAuthCookie(response);
  }

  return applyPrivateHeaders(response);
}

function getProtectedPrefix(pathname: string) {
  return protectedPrefixes.find((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ?? null;
}

/**
 * اعمال ریدایرکت‌های داخلی فقط برای مسیرهای زیر «/ads».
 * این محدوده (matcher محدود) تضمین می‌کند منطق دیگر بخش‌های سایت دست‌نخورده بماند؛
 * اگر API ریدایرکت در دسترس نباشد، نقشهٔ خالی برمی‌گردد و صفحه بدون تغییر سرو می‌شود.
 */
function safeDecodePath(value: string): string {
  // مسیر آگهی‌های فارسی در Next.js به‌صورت percent-encoded برمی‌گردد؛ برای تطبیق با
  // کلیدهای خام نقشهٔ ریدایرکت باید یک‌بار decode شود (نامک‌های غیرفارسی نیز بی‌اثر می‌مانند).
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

async function resolveInternalRedirect(request: NextRequest): Promise<NextResponse | null> {
  const { pathname } = request.nextUrl;
  if (pathname !== '/ads' && !pathname.startsWith('/ads/')) return null;

  const origins: string[] = [];
  const internalOrigin = process.env.API_INTERNAL_ORIGIN;
  if (internalOrigin) origins.push(internalOrigin);
  origins.push(request.nextUrl.origin);

  const map = await getSeoRedirectMap(origins);
  const decodedPathname = safeDecodePath(pathname);
  const match = map.get(pathname) ?? map.get(decodedPathname);
  if (!match || match.to === pathname || match.to === decodedPathname) return null;

  const target = match.to.startsWith('http')
    ? new URL(match.to)
    : new URL(match.to, request.nextUrl.origin);

  // حفظ پارامترهای query اصلی در آدرس مقصد.
  if (!target.search && request.nextUrl.search) {
    target.search = request.nextUrl.search;
  }

  const status = match.status === 302 || match.status === 308 ? match.status : 301;
  return NextResponse.redirect(target, status);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLoginPage = pathname === '/login';
  const protectedPrefix = getProtectedPrefix(pathname);

  if (!isLoginPage && !protectedPrefix) {
    const redirectResponse = await resolveInternalRedirect(request);
    if (redirectResponse) return redirectResponse;
    return NextResponse.next();
  }

  const token = request.cookies.get(authCookieName)?.value;
  const hasValidToken = !!token && !isJwtExpired(token, 5);

  if (isLoginPage) {
    if (!hasValidToken) {
      return applyPrivateHeaders(NextResponse.next());
    }

    const role = getPrimaryJwtRole(token);
    if (!role) {
      const response = NextResponse.next();
      clearAuthCookie(response);
      return applyPrivateHeaders(response);
    }

    return applyPrivateHeaders(NextResponse.redirect(new URL(resolveRoleHomePath(role), request.url)));
  }

  if (!hasValidToken) {
    return createLoginRedirect(request, !!token);
  }

  const role = getPrimaryJwtRole(token);
  const tokenRoles = getJwtRoles(token);
  const allowedRoles = protectedPrefix ? routeRoles[protectedPrefix] : null;

  // بررسی دسترسی بر پایه «مجموعه کامل نقش‌های توکن» (نه فقط نقش اصلی) تا کاربر دارای چند نقش
  // (مثلاً Nurse + Supervisor) که به پنل‌های مختلف تعلق دارند، در حلقه ریدایرکت و صفحه خالی گیر نکند.
  if (!role || (allowedRoles && !tokenRoles.some((tokenRole) => allowedRoles.has(tokenRole)))) {
    return applyPrivateHeaders(NextResponse.redirect(new URL(role ? resolveRoleHomePath(role) : '/login', request.url)));
  }

  // مسیرهای پلتفرم فقط برای Super Admin؛ بررسی روی تمام نقش‌های توکن (نه فقط نقش اصلی)
  // تا حتی اگر SuperAdmin نقش اول نباشد، رفتار درست حفظ شود و کاربران سازمانی هرگز وارد نشوند.
  const isSuperAdminOnlyRoute = superAdminOnlyPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isSuperAdminOnlyRoute && !getJwtRoles(token).includes('SuperAdmin')) {
    return applyPrivateHeaders(NextResponse.redirect(new URL(resolveRoleHomePath(role), request.url)));
  }

  return applyPrivateHeaders(NextResponse.next());
}

export const config = {
  matcher: ['/login', '/dashboard/:path*', '/nurse-portal/:path*', '/portal/:path*', '/ads', '/ads/:path*'],
};
