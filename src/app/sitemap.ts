import type { MetadataRoute } from 'next';
import { locales } from '@/i18n/routing';
import { getAllActiveProducts, getCollections } from '@/lib/data/products';
import { getPublishedContentByType } from '@/lib/data/content';
import { buildHreflangLanguages, buildLocaleUrl } from '@/lib/i18n/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = [
    '',
    '/products',
    '/collections',
    '/blog',
    '/guides',
    '/lookbooks',
    '/about',
    '/contact',
    '/faq',
    '/shipping',
    '/returns',
  ];

  const [products, collections, blogs, guides, lookbooks, pages] = await Promise.all([
    getAllActiveProducts().catch(() => []),
    getCollections().catch(() => []),
    getPublishedContentByType('blog', 100).catch(() => []),
    getPublishedContentByType('guide', 100).catch(() => []),
    getPublishedContentByType('lookbook', 100).catch(() => []),
    getPublishedContentByType('page', 100).catch(() => []),
  ]);

  const dynamicPaths = [
    ...products.map((p) => `/products/${p.slug}`),
    ...collections.filter((c) => c.is_active).map((c) => `/collections/${c.slug}`),
    ...blogs.map((b) => `/blog/${b.slug}`),
    ...guides.map((g) => `/guides/${g.slug}`),
    ...lookbooks.map((l) => `/lookbooks/${l.slug}`),
    ...pages.map((pg) => `/${pg.slug}`),
  ];

  const allPaths = [...staticPaths, ...dynamicPaths];
  const entries: MetadataRoute.Sitemap = [];

  for (const path of allPaths) {
    const alternates = { languages: buildHreflangLanguages(path) };
    for (const locale of locales) {
      entries.push({
        url: buildLocaleUrl(locale, path),
        lastModified: new Date(),
        alternates,
      });
    }
  }

  return entries;
}
