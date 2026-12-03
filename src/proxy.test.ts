import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(),
}));

function makeRequest(path: string, cookies?: Record<string, string>) {
  const req = new NextRequest(new URL(`http://localhost:3000${path}`));
  if (cookies) {
    for (const [name, value] of Object.entries(cookies)) {
      req.cookies.set(name, value);
    }
  }
  return req;
}

function mockSupabase(opts: {
  user?: { id: string } | null;
  profile?: { is_active: boolean } | null;
  settings?: Record<string, unknown> | null;
}) {
  const getUser = vi.fn().mockResolvedValue({ data: { user: opts.user ?? null } });
  const signOut = vi.fn().mockResolvedValue({ error: null });

  const from = vi.fn((table: string) => ({
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        single: vi.fn().mockResolvedValue(
          table === 'customers'
            ? { data: opts.profile ?? null }
            : { data: opts.settings !== undefined && opts.settings !== null ? { settings: opts.settings } : null }
        ),
      })),
    })),
  }));

  vi.mocked(createServerClient).mockReturnValue({ auth: { getUser, signOut }, from } as any);

  return { getUser, signOut, from };
}

// The module caches maintenance-mode settings at module scope, so each test
// gets a fresh import to avoid state leaking between cases.
async function loadProxyModule() {
  vi.resetModules();
  return import('./proxy');
}

async function loadProxy() {
  const mod = await loadProxyModule();
  return mod.proxy;
}

describe('proxy - admin routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users from /admin to /admin/login with a redirect param', async () => {
    const { getUser } = mockSupabase({ user: null });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/admin/products'));

    const location = new URL(res.headers.get('location')!);
    expect(location.pathname).toBe('/admin/login');
    expect(location.searchParams.get('redirect')).toBe('/admin/products');
    expect(getUser).toHaveBeenCalled();
  });

  it('does not redirect /admin/login itself, even when unauthenticated', async () => {
    mockSupabase({ user: null });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/admin/login'));

    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('allows an authenticated, active admin through to /admin/products', async () => {
    mockSupabase({
      user: { id: 'user-1' },
      profile: { is_active: true },
    });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/admin/products'));

    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('signs out and redirects with an error when the user has no active customer profile', async () => {
    const { signOut } = mockSupabase({
      user: { id: 'user-1' },
      profile: { is_active: false },
    });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/admin/products'));

    expect(signOut).toHaveBeenCalled();
    const location = new URL(res.headers.get('location')!);
    expect(location.pathname).toBe('/admin/login');
    expect(location.searchParams.get('error')).toBe('Access denied');
  });

  it('signs out and redirects with an error when there is no customer profile at all', async () => {
    const { signOut } = mockSupabase({
      user: { id: 'user-1' },
      profile: null,
    });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/admin/products'));

    expect(signOut).toHaveBeenCalled();
    const location = new URL(res.headers.get('location')!);
    expect(location.searchParams.get('error')).toBe('Access denied');
  });

  it('never redirects /admin to a locale-prefixed URL', async () => {
    mockSupabase({ user: { id: 'user-1' }, profile: { is_active: true } });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/admin'));

    // Would previously bounce to /en/admin before ever reaching the auth check.
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });
});

describe('proxy - api routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes /api/* requests through without checking auth', async () => {
    const { getUser } = mockSupabase({ user: null });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/api/admin/products'));

    expect(res.headers.get('x-middleware-next')).toBe('1');
    expect(getUser).not.toHaveBeenCalled();
  });
});

describe('proxy - locale handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects root / directly to /en without a trailing slash with 301', async () => {
    mockSupabase({ user: null, settings: null });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/'));

    expect(res.status).toBe(301);
    const location = new URL(res.headers.get('location')!);
    expect(location.pathname).toBe('/en');
  });

  it('redirects root / with query string directly to /en preserving query params with 301', async () => {
    mockSupabase({ user: null, settings: null });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/?utm_source=test'));

    expect(res.status).toBe(301);
    const location = new URL(res.headers.get('location')!);
    expect(location.pathname).toBe('/en');
    expect(location.search).toBe('?utm_source=test');
  });

  it('passes /sitemap.xml and /robots.txt through without locale redirect and excludes them in matcher', async () => {
    mockSupabase({ user: null, settings: null });
    const { proxy, config } = await loadProxyModule();

    for (const path of ['/sitemap.xml', '/robots.txt']) {
      const res = await proxy(makeRequest(path));
      expect(res.headers.get('location')).toBeNull();
      expect(res.headers.get('x-middleware-next')).toBe('1');
    }

    const catchAllPattern = config.matcher[2];
    const innerRegex = catchAllPattern.slice(1); // strip leading '/'
    const matcherRegex = new RegExp(`^/${innerRegex}$`);
    expect(matcherRegex.test('/sitemap.xml')).toBe(false);
    expect(matcherRegex.test('/robots.txt')).toBe(false);
    expect(matcherRegex.test('/en/products')).toBe(true);
  });

  it('redirects a bare path to the default locale with 301', async () => {
    mockSupabase({ user: null, settings: null });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/products'));

    expect(res.status).toBe(301);
    const location = new URL(res.headers.get('location')!);
    expect(location.pathname).toBe('/en/products');
  });

  it('collapses double slashes and trailing slashes in a single 301 redirect', async () => {
    mockSupabase({ user: null, settings: null });
    const proxy = await loadProxy();

    for (const input of ['//en/products', '/en//products/', '//products/', '/products/']) {
      const res = await proxy(makeRequest(input));
      expect(res.status).toBe(301);
      const location = new URL(res.headers.get('location')!);
      expect(location.pathname).toBe('/en/products');
    }
  });

  it('passes locale-prefixed requests through without calling getUser when no sb-* cookie is present', async () => {
    const { getUser } = mockSupabase({ user: null, settings: { maintenance_mode: false } });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/en/products'));

    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-rewrite')).toBeNull();
    expect(res.headers.get('x-middleware-request-x-next-intl-locale')).toBe('en');
    expect(getUser).not.toHaveBeenCalled();
  });

  it('calls supabase.auth.getUser on storefront requests when an sb-* cookie is present', async () => {
    const { getUser } = mockSupabase({
      user: { id: 'user-1' },
      settings: { maintenance_mode: false },
    });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/en/products', { 'sb-test-auth-token': 'token' }));

    expect(res.headers.get('location')).toBeNull();
    expect(getUser).toHaveBeenCalledTimes(1);
  });

  it('propagates the matched locale header for /my requests', async () => {
    mockSupabase({ user: null, settings: { maintenance_mode: false } });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/my/products'));

    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-request-x-next-intl-locale')).toBe('my');
  });
});

describe('proxy - maintenance mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rewrites non-maintenance pages to the maintenance page preserving locale', async () => {
    mockSupabase({ user: null, settings: { maintenance_mode: true } });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/my/products'));

    expect(res.headers.get('x-middleware-rewrite')).toMatch(/\/my\/maintenance$/);
  });

  it('does not rewrite the maintenance page itself', async () => {
    mockSupabase({ user: null, settings: { maintenance_mode: true } });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/en/maintenance'));

    expect(res.headers.get('x-middleware-rewrite')).toBeNull();
  });

  it('does not gate /admin routes behind maintenance mode', async () => {
    mockSupabase({
      user: { id: 'user-1' },
      profile: { is_active: true },
      settings: { maintenance_mode: true },
    });
    const proxy = await loadProxy();

    const res = await proxy(makeRequest('/admin/products'));

    expect(res.headers.get('x-middleware-rewrite')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });
});
