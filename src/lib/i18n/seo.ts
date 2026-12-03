import type { Metadata } from 'next';
import { locales } from '@/i18n/routing';
import { toOgLocale } from '@/lib/i18n/localize';

export const DEFAULT_SITE_URL = 'https://www.lottenfurniture.com';

export const DEFAULT_OG_IMAGE = {
  url: '/hero-furniture.jpg',
  width: 1200,
  height: 630,
  alt: 'Lotten — Curated Malaysian Oak Furniture',
} as const;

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

function stripHtmlAndNormalize(text: string): string {
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function truncateAtBoundary(text: string, maxLength: number, useWordBoundary: boolean): string {
  if (text.length <= maxLength) {
    return text;
  }

  const sliceLimit = Math.max(1, maxLength - 1);
  let cut = sliceLimit;
  if (useWordBoundary) {
    const lastSpace = text.lastIndexOf(' ', sliceLimit);
    if (lastSpace >= Math.floor(maxLength * 0.6)) {
      cut = lastSpace;
    }
  }

  const trimmed = text.slice(0, cut).replace(/[,;:\-–—|、，\s]+$/u, '').trimEnd();
  return `${trimmed || text.slice(0, sliceLimit)}…`;
}

/**
 * Normalize a page title so it fits search result limits (reserving space for ` | Lotten` by default).
 */
export function formatMetaTitle(
  rawTitle: string,
  opts?: { maxLength?: number; includeTemplateSuffix?: boolean }
): string {
  const includeTemplateSuffix = opts?.includeTemplateSuffix ?? true;
  const maxLength = opts?.maxLength ?? (includeTemplateSuffix ? 51 : 60);
  const normalized = stripHtmlAndNormalize(rawTitle);
  return truncateAtBoundary(normalized, maxLength, !/[\u4e00-\u9fff]/.test(normalized));
}

/**
 * Normalize a meta description, enriching short/missing descriptions with a fallback and capping length.
 */
export function formatMetaDescription(
  rawDescription: string | null | undefined,
  fallback?: string,
  opts?: { locale?: string; maxLength?: number }
): string {
  const isZh = opts?.locale === 'zh';
  const maxLength = opts?.maxLength ?? (isZh ? 75 : 155);
  const minLength = isZh ? 35 : 80;

  const primary = rawDescription ? stripHtmlAndNormalize(rawDescription) : '';
  const cleanFallback = fallback ? stripHtmlAndNormalize(fallback) : '';

  let combined = primary || cleanFallback;
  if (primary && primary.length < minLength && cleanFallback && !primary.includes(cleanFallback)) {
    if (isZh) {
      const separator = /[。！？.!?]$/.test(primary) ? '' : '。';
      combined = `${primary}${separator}${cleanFallback}`;
    } else {
      const separator = /[.!?。！？]$/.test(primary) ? ' ' : '. ';
      combined = `${primary}${separator}${cleanFallback}`;
    }
  }

  return truncateAtBoundary(combined, maxLength, !isZh);
}

export interface LocaleOpenGraphImage {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

export interface LocaleOpenGraphOptions {
  locale: string;
  pathname?: string;
  title: string;
  description?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  images?: LocaleOpenGraphImage[];
}

/**
 * Build complete Open Graph metadata whose `url` always matches `alternates.canonical`.
 */
export function buildLocaleOpenGraph(
  options: LocaleOpenGraphOptions
): NonNullable<Metadata['openGraph']> {
  const validImages = (options.images ?? []).filter(
    (img) => typeof img.url === 'string' && img.url.trim().length > 0
  );

  const images =
    validImages.length > 0
      ? validImages
      : [
          {
            ...DEFAULT_OG_IMAGE,
            alt: options.title || DEFAULT_OG_IMAGE.alt,
          },
        ];

  return {
    type: options.type ?? 'website',
    locale: toOgLocale(options.locale),
    url: buildLocaleUrl(options.locale, options.pathname),
    siteName: 'Lotten',
    title: options.title,
    description: options.description,
    ...(options.publishedTime ? { publishedTime: options.publishedTime } : {}),
    images,
  };
}
