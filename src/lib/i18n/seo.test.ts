import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_SITE_URL,
  buildHreflangLanguages,
  buildLocaleAlternates,
  buildLocaleOpenGraph,
  buildLocaleUrl,
  formatMetaDescription,
  formatMetaTitle,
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

  describe('formatMetaTitle', () => {
    it('keeps short titles untouched and strips HTML tags', () => {
      expect(formatMetaTitle('  Solid <strong>Oak</strong> Dining Table  ')).toBe(
        'Solid Oak Dining Table'
      );
    });

    it('truncates long titles cleanly on a word boundary within suffix-aware limits', () => {
      const result = formatMetaTitle(
        'Handcrafted Solid Malaysian Oak Minimalist Living Room TV Cabinet in Natural Walnut'
      );
      expect(result.length).toBeLessThanOrEqual(51);
      expect(result.endsWith('…')).toBe(true);
      expect(result).not.toMatch(/\s…$/);
    });

    it('allows up to 60 characters when includeTemplateSuffix is false', () => {
      const fiftyFiveChars = 'Lotten — Curated Malaysian Oak Furniture for Modern Homes';
      expect(fiftyFiveChars.length).toBeLessThanOrEqual(60);
      expect(formatMetaTitle(fiftyFiveChars, { includeTemplateSuffix: false })).toBe(
        fiftyFiveChars
      );
    });
  });

  describe('formatMetaDescription', () => {
    it('truncates long English and Malay descriptions to at most 155 characters', () => {
      const longDesc =
        '<p>Crafted from sustainably sourced solid Malaysian Oak with precision joinery, warm matte finishes, and generous storage compartments designed for contemporary homes across the region.</p>';
      const result = formatMetaDescription(longDesc, undefined, { locale: 'en' });
      expect(result.length).toBeLessThanOrEqual(155);
      expect(result.endsWith('…')).toBe(true);
      expect(result).not.toContain('<p>');
    });

    it('truncates long Chinese descriptions to at most 75 characters', () => {
      const longZh =
        '精选优质实木马来西亚橡木匠心打造，拥有温润木纹质感、稳固榫卯结构与充足储物空间，专为现代家庭客厅与餐厅环境设计的诚意家具作品，工坊直供透明定价，配送至全马各地家庭，伴您长久使用。';
      const result = formatMetaDescription(longZh, undefined, { locale: 'zh' });
      expect(result.length).toBeLessThanOrEqual(75);
      expect(result.endsWith('…')).toBe(true);
    });

    it('enriches short descriptions with fallback and uses fallback when primary is empty', () => {
      const fallback =
        'Curated solid Malaysian Oak furniture for modern homes shipped direct from our workshop.';
      const enriched = formatMetaDescription('Solid oak TV cabinet', fallback, { locale: 'en' });
      expect(enriched).toContain('Solid oak TV cabinet.');
      expect(enriched.length).toBeLessThanOrEqual(155);
      expect(enriched.length).toBeGreaterThan(80);

      expect(formatMetaDescription('', fallback, { locale: 'en' })).toBe(fallback);
    });
  });

  describe('buildLocaleOpenGraph', () => {
    it('aligns og:url with canonical, maps locale, and falls back to DEFAULT_OG_IMAGE', () => {
      process.env.NEXT_PUBLIC_SITE_URL = 'https://www.lottenfurniture.com/';

      const og = buildLocaleOpenGraph({
        locale: 'my',
        pathname: '/about',
        title: 'Tentang Lotten',
        description: 'Pembuat perabot kayu oak Malaysia.',
      });

      expect(og.url).toBe('https://www.lottenfurniture.com/my/about');
      expect(og.siteName).toBe('Lotten');
      expect(og.locale).toBe('ms_MY');
      expect(og.images).toEqual([
        {
          ...DEFAULT_OG_IMAGE,
          alt: 'Tentang Lotten',
        },
      ]);
    });

    it('preserves valid custom images and article publishedTime', () => {
      const og = buildLocaleOpenGraph({
        locale: 'zh',
        pathname: '/blog/oak-care',
        title: '橡木保养指南',
        description: '如何护理马来西亚橡木家具。',
        type: 'article',
        publishedTime: '2026-10-01T00:00:00Z',
        images: [{ url: 'https://cdn.example.com/oak.jpg', width: 800, height: 600, alt: 'Oak' }],
      });

      expect(og.url).toBe('https://www.lottenfurniture.com/zh/blog/oak-care');
      expect(og.locale).toBe('zh_MY');
      expect(og).toMatchObject({
        type: 'article',
        publishedTime: '2026-10-01T00:00:00Z',
      });
      expect(og.images).toEqual([
        { url: 'https://cdn.example.com/oak.jpg', width: 800, height: 600, alt: 'Oak' },
      ]);
    });
  });
});
