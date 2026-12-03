import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SITE_URL,
  buildHreflangLanguages,
  buildLocaleAlternates,
  buildLocaleUrl,
  getSiteUrl,
  normalizeSeoPath,
} from './seo';

describe('seo helpers', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  afterEach(() => {
    if (originalSiteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    }
  });

  describe('getSiteUrl', () => {
    it('falls back to the default production domain when unset', () => {
      delete process.env.NEXT_PUBLIC_SITE_URL;
      expect(getSiteUrl()).toBe(DEFAULT_SITE_URL);
    });

    it('strips trailing slashes and surrounding whitespace', () => {
      process.env.NEXT_PUBLIC_SITE_URL = '  https://www.lottenfurniture.com/  ';
      expect(getSiteUrl()).toBe('https://www.lottenfurniture.com');

      process.env.NEXT_PUBLIC_SITE_URL = 'https://www.lottenfurniture.com///';
      expect(getSiteUrl()).toBe('https://www.lottenfurniture.com');
    });

    it('falls back to default when env var is only slashes or whitespace', () => {
      process.env.NEXT_PUBLIC_SITE_URL = '   ///  ';
      expect(getSiteUrl()).toBe(DEFAULT_SITE_URL);
    });
  });

  describe('normalizeSeoPath', () => {
    it('returns empty string for root paths', () => {
      expect(normalizeSeoPath('')).toBe('');
      expect(normalizeSeoPath('/')).toBe('');
      expect(normalizeSeoPath('///')).toBe('');
    });

    it('normalizes leading, trailing, and repeated slashes on subpaths', () => {
      expect(normalizeSeoPath('/products')).toBe('/products');
      expect(normalizeSeoPath('products/')).toBe('/products');
      expect(normalizeSeoPath('//blog//post/')).toBe('/blog/post');
    });
  });

  describe('buildLocaleAlternates', () => {
    it('builds clean homepage canonical and hreflang URLs without double or trailing slashes', () => {
      process.env.NEXT_PUBLIC_SITE_URL = 'https://www.lottenfurniture.com/';

      for (const locale of ['en', 'my', 'zh']) {
        for (const path of ['', '/']) {
          const alternates = buildLocaleAlternates(locale, path);
          expect(alternates?.canonical).toBe(`https://www.lottenfurniture.com/${locale}`);
          expect(alternates?.languages).toEqual({
            en: 'https://www.lottenfurniture.com/en',
            'ms-MY': 'https://www.lottenfurniture.com/my',
            'zh-Hans': 'https://www.lottenfurniture.com/zh',
            'x-default': 'https://www.lottenfurniture.com/en',
          });
        }
      }
    });

    it('normalizes subpaths across canonical and hreflang links', () => {
      process.env.NEXT_PUBLIC_SITE_URL = 'https://www.lottenfurniture.com/';

      expect(buildLocaleUrl('my', 'products/')).toBe('https://www.lottenfurniture.com/my/products');
      expect(buildHreflangLanguages('//blog//post/')).toEqual({
        en: 'https://www.lottenfurniture.com/en/blog/post',
        'ms-MY': 'https://www.lottenfurniture.com/my/blog/post',
        'zh-Hans': 'https://www.lottenfurniture.com/zh/blog/post',
        'x-default': 'https://www.lottenfurniture.com/en/blog/post',
      });
    });
  });
});
