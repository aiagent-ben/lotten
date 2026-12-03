import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { locales, defaultLocale } from '@/i18n/request';

// Cache for maintenance mode settings
let cachedSettings: any = null;
let cachedSettingsExpiresAt = 0;

function getSupabaseClient(request: NextRequest, response: { current: NextResponse }) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }: { name: string; value: string; options: CookieOptions }) => request.cookies.set(name, value));
          response.current = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }: { name: string; value: string; options: CookieOptions }) =>
            response.current.cookies.set(name, value, options)
          );
        },
      },
    }
  );
}

// Admin lives outside the [locale] tree (src/app/admin), so it's handled
// separately and is never redirected to a locale-prefixed URL.
async function handleAdminAuth(request: NextRequest, pathname: string) {
  if (pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  const response = { current: NextResponse.next({ request }) };
  const supabase = getSupabaseClient(request, response);

  // Login page must stay reachable to unauthenticated users, otherwise
  // the redirect-to-login below would redirect to itself forever.
  if (pathname === '/admin/login') {
    return response.current;
  }

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const { data: profile } = await supabase
    .from('customers')
    .select('is_active')
    .eq('auth_user_id', user.id)
    .single();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('error', 'Access denied');
    return NextResponse.redirect(loginUrl);
  }

  return response.current;
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname === '/sitemap.xml' || pathname === '/robots.txt') {
    return NextResponse.next();
  }

  if (pathname.startsWith('/admin') || pathname.startsWith('/api/')) {
    return handleAdminAuth(request, pathname);
  }

  const hasDoubleSlash = pathname.includes('//');
  const collapsedPath = pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';

  const matchedLocale = locales.find(
    (locale) => collapsedPath.startsWith(`/${locale}/`) || collapsedPath === `/${locale}`
  );

  if (hasDoubleSlash || !matchedLocale) {
    const targetPath = !matchedLocale
      ? collapsedPath === '/'
        ? `/${defaultLocale}`
        : `/${defaultLocale}${collapsedPath}`
      : collapsedPath;
    return NextResponse.redirect(
      new URL(`${targetPath}${request.nextUrl.search}`, request.url),
      301
    );
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-next-intl-locale', matchedLocale);

  const response = { current: NextResponse.next({ request: { headers: requestHeaders } }) };
  const hasSupabaseAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'));
  const needsSettingsRefresh = !cachedSettings || cachedSettingsExpiresAt < Date.now();

  let settings = cachedSettings;
  if (hasSupabaseAuthCookie || needsSettingsRefresh) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
            cookiesToSet.forEach(({ name, value }: { name: string; value: string; options: CookieOptions }) => request.cookies.set(name, value));
            response.current = NextResponse.next({ request: { headers: requestHeaders } });
            cookiesToSet.forEach(({ name, value, options }: { name: string; value: string; options: CookieOptions }) =>
              response.current.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    if (hasSupabaseAuthCookie) {
      // Refresh session if expired - required for authenticated visitors
      await supabase.auth.getUser();
    }

    if (needsSettingsRefresh) {
      try {
        const { data } = await supabase
          .from('site_settings')
          .select('settings')
          .eq('id', 1)
          .single();
        settings = data?.settings ?? null;
        cachedSettings = settings;
        cachedSettingsExpiresAt = Date.now() + 60_000; // 60 seconds
      } catch {
        // Keep previous cachedSettings if site_settings query fails
      }
    }
  }

  // Maintenance mode check
  const isMaintenancePage = locales.some(locale =>
    collapsedPath.startsWith(`/${locale}/maintenance`)
  );

  if (settings?.maintenance_mode && !isMaintenancePage) {
    const maintenanceUrl = new URL(`/${matchedLocale}/maintenance`, request.url);
    return NextResponse.rewrite(maintenanceUrl, {
      request: { headers: requestHeaders },
    });
  }

  return response.current;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/api/:path*',
    '/((?!_next/static|_next/image|favicon.ico|site.webmanifest|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|webmanifest)$|api/).*)',
  ],
};
