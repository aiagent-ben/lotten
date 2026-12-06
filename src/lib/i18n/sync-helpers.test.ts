import { describe, expect, it } from 'vitest';
import {
  isStarterSeed,
  validateAndNormalizeCatalogMeta,
  validateAndNormalizeContentPage,
  validateAndNormalizeProductsChunk,
  type PendingCatalogMetaFile,
  type PendingContentFile,
  type PendingProductsFile,
} from './sync-helpers';

describe('isStarterSeed', () => {
  it('flags empty or boilerplate seed.ts entries across brands, collections, and products', () => {
    expect(isStarterSeed('brands', {}, 'my')).toBe(true);
    expect(isStarterSeed('brands', { my: { description: 'Koleksi perabot B2B.' } }, 'my')).toBe(true);
    expect(isStarterSeed('brands', { zh: { description: 'B2B 家具系列。' } }, 'zh')).toBe(true);
    expect(
      isStarterSeed('brands', { zh: { description: '专注马来西亚橡木家具的批发品牌。' } }, 'zh')
    ).toBe(false);

    expect(
      isStarterSeed(
        'collections',
        { my: { description: 'Koleksi Alford dalam Kayu Oak Malaysia terpilih dengan kemasan berkualiti tinggi.' } },
        'my'
      )
    ).toBe(true);
    expect(
      isStarterSeed(
        'collections',
        { zh: { description: 'Alford 精选马来西亚橡木家具系列，提供多种质感饰面选择。' } },
        'zh'
      )
    ).toBe(true);

    // Product with no description (like seed.ts) is treated as starter
    expect(
      isStarterSeed(
        'products',
        { zh: { name: 'Alford 边几', short_description: 'Alford 边几 — 精选优质马来西亚橡木打造，工厂直供。' } },
        'zh'
      )
    ).toBe(true);

    // Product with full description is preserved
    expect(
      isStarterSeed(
        'products',
        {
          zh: {
            name: 'Alford 1802 实木边几',
            short_description: 'Alford 边几展现质朴韵味。',
            description: 'Alford 边几展现质朴韵味与稳固工艺。',
          },
        },
        'zh'
      )
    ).toBe(false);
  });
});

describe('import validation gates', () => {
  it('omits brand/collection names so Latin names are preserved and validates descriptions', () => {
    const pending: PendingCatalogMetaFile = {
      type: 'catalog-meta',
      brands: [{ id: 'b1', slug: 'b2b', name: 'B2B Furniture Supply', description: 'Wholesale oak furniture.' }],
      collections: [
        {
          id: 'c1',
          slug: 'alford',
          name: 'Alford',
          brand_name: 'B2B Furniture Supply',
          description: 'Rustic oak collection.',
        },
      ],
      site_settings: null,
    };

    const res = validateAndNormalizeCatalogMeta(pending, {
      brands: [
        {
          id: 'b1',
          my: { description: 'Pembekal perabot kayu oak borong.' },
          zh: { description: '马来西亚橡木家具批发供应商。' },
        },
      ],
      collections: [
        {
          id: 'c1',
          my: { description: 'Koleksi kayu oak gaya desa.' },
          zh: { description: '质朴风格的橡木家具系列。' },
        },
      ],
    });

    expect(res.errors).toEqual([]);
    expect(res.brands.get('b1')?.zh).toEqual({ description: '马来西亚橡木家具批发供应商。' });
    expect((res.brands.get('b1')?.zh as Record<string, unknown>)?.name).toBeUndefined();
    expect((res.collections.get('c1')?.my as Record<string, unknown>)?.name).toBeUndefined();
  });

  it('validates product chunks, catches dropped proper nouns, and derives short_description', () => {
    const pending: PendingProductsFile = {
      type: 'products',
      chunk: 1,
      items: [
        {
          id: 'p1',
          article_no: '132095',
          collection_name: 'Alford',
          brand_name: 'B2B Furniture Supply',
          name: 'ALFORD SIDE TABLE 1802 (SOLID)',
          description: 'Alford Side Table is crafted from solid Malaysian Oak. Ideal for modern homes.',
        },
      ],
    };

    const valid = validateAndNormalizeProductsChunk(pending, {
      items: [
        {
          id: 'p1',
          my: {
            name: 'Meja Sisi Alford 1802 (Kayu Padu)',
            description:
              'Meja Sisi Alford diperbuat daripada Kayu Oak Malaysia padu untuk ruang tamu moden. Reka bentuknya kukuh dan tahan lama untuk kegunaan harian.',
          },
          zh: {
            name: 'Alford 1802 实木边几',
            description:
              'Alford 边几采用实木马来西亚橡木精心打造，适合现代客厅空间。结构稳固耐用，展现自然木纹质感。',
          },
        },
      ],
    });

    expect(valid.errors).toEqual([]);
    expect(valid.updates.get('p1')?.zh?.short_description).toBe(
      'Alford 边几采用实木马来西亚橡木精心打造，适合现代客厅空间。结构稳固耐用，展现自然木纹质感。'
    );

    // Dropping collection proper noun or leaving English boilerplate triggers error
    const bad = validateAndNormalizeProductsChunk(pending, {
      items: [
        {
          id: 'p1',
          my: {
            name: 'Meja Sisi 1802',
            description: 'Alford Side Table is a masterfully engineered piece.',
          },
          zh: {
            name: '阿尔福德 边几',
            description: 'English text without Chinese',
          },
        },
      ],
    });

    expect(bad.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('validates MDX compilation for content_pages', async () => {
    const pending: PendingContentFile = {
      type: 'content_page',
      item: {
        id: 'cp1',
        slug: 'oak-care',
        content_type: 'guide',
        title: 'Oak Care Guide',
        excerpt: 'How to care for oak.',
        body_mdx: '# Oak Care\n\nWipe with a dry cloth.',
        featured_image_alt: 'Oak table',
        seo_title: 'Oak Care',
        seo_description: 'Care tips',
        category: 'care-guide',
        tags: ['oak'],
        hotspots: [],
      },
    };

    const badMdx = await validateAndNormalizeContentPage(
      pending,
      {
        item: {
          id: 'cp1',
          my: { title: 'Panduan Penjagaan Oak', body_mdx: '# Penjagaan Oak\n\nLap dengan kain kering.' },
          zh: { title: '橡木保养指南', body_mdx: '# 橡木保养\n\n用干布擦拭。' },
        },
      },
      async () => {
        throw new Error('Unexpected closing tag');
      }
    );

    expect(badMdx.errors.some((e) => e.includes('failed compileMDX'))).toBe(true);
  });
});
