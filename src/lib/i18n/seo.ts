import type { Metadata } from 'next';
import { locales } from '@/i18n/routing';

export const DEFAULT_SITE_URL = 'https://www.lottenfurniture.com';

export const HREFLANG_MAP: Record<string, string> = {
  en: 'en',
  my: 'ms-MY',
  zh: 'zh-Hans',
};

/**
 * Resolve the canonical site origin with whitespace and trailing slashes stripped.
 */
export function getSiteUrl(): string {
  return (
    (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL)
      .trim()
      .replace(/\/+$/, '') || DEFAULT_SITE_URL
  );
}

/**
 * Normalize a route path so root paths return '' and subpaths start with a single '/'.
 */
export function normalizeSeoPath(pathname = ''): string {
  const trimmed = pathname
    .trim()
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '';
}

/**
 * Build an absolute localized URL without double or trailing slashes.
 */
export function buildLocaleUrl(locale: string, pathname = ''): string {
  return `${getSiteUrl()}/${locale}${normalizeSeoPath(pathname)}`;
}

/**
 * Build hreflang alternate URL map (including x-default) for a route path.
 */
export function buildHreflangLanguages(pathname = ''): Record<string, string> {
  const languages: Record<string, string> = {};

  for (const loc of locales) {
    const key = HREFLANG_MAP[loc] || loc;
    languages[key] = buildLocaleUrl(loc, pathname);
  }
  languages['x-default'] = buildLocaleUrl('en', pathname);

  return languages;
}

/**
 * Build per-route canonical and hreflang alternates so subpages never inherit
 * the root layout's canonical URL.
 */
export function buildLocaleAlternates(
  locale: string,
  pathname = ''
): Metadata['alternates'] {
  return {
    canonical: buildLocaleUrl(locale, pathname),
    languages: buildHreflangLanguages(pathname),
  };
}
