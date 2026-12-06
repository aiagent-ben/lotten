import { extractShortDescription } from '@/lib/catalog/short-description';
import type {
  BrandTranslation,
  CollectionTranslation,
  ContentPageTranslation,
  LocaleTranslations,
  ProductTranslation,
  SiteSettingsTranslation,
} from '@/lib/types/database';

const CJK_RE = /[\u4e00-\u9fff]/;
const HTML_START_RE = /^\s*<(?:p|h[1-6]|ul|ol|div|blockquote|figure|table|section)\b/i;

const STARTER_PATTERNS = {
  brandMy: /^Koleksi perabot .+\.$/,
  brandZh: /.+ 家具系列。$/,
  collectionMy: /^Koleksi .+ dalam Kayu Oak Malaysia terpilih dengan kemasan berkualiti tinggi\.$/,
  collectionZh: /^.+ 精选马来西亚橡木家具系列，提供多种质感饰面选择。$/,
  productMy: /diperbuat daripada Kayu Oak Malaysia bermutu tinggi terus dari kilang\.$/,
  productZh: /精选优质马来西亚橡木打造，工厂直供。$/,
};

const ENGLISH_LEAK_PATTERNS = [
  /is a masterfully (?:engineered|refined)/i,
  /is a testament to substantial/i,
  /is a celebration of rustic charm/i,
  /designed to introduce architectural clarity/i,
];

export type SyncEntityTable =
  | 'brands'
  | 'collections'
  | 'products'
  | 'content_pages'
  | 'site_settings';

export function hasCjk(text: string | null | undefined): boolean {
  return Boolean(text && CJK_RE.test(text));
}

export function looksLikeHtml(raw: string): boolean {
  return HTML_START_RE.test(raw);
}

export function isStarterSeed(
  table: SyncEntityTable,
  translations: Record<string, any> | null | undefined,
  locale: 'my' | 'zh'
): boolean {
  const tr = translations?.[locale];
  if (!tr || typeof tr !== 'object') return true;

  if (table === 'brands') {
    const desc = typeof tr.description === 'string' ? tr.description.trim() : '';
    if (!desc) return true;
    return locale === 'my'
      ? STARTER_PATTERNS.brandMy.test(desc)
      : STARTER_PATTERNS.brandZh.test(desc);
  }

  if (table === 'collections') {
    const desc = typeof tr.description === 'string' ? tr.description.trim() : '';
    if (!desc) return true;
    return locale === 'my'
      ? STARTER_PATTERNS.collectionMy.test(desc)
      : STARTER_PATTERNS.collectionZh.test(desc);
  }

  if (table === 'products') {
    const desc = typeof tr.description === 'string' ? tr.description.trim() : '';
    if (!desc) return true;
    const sd = typeof tr.short_description === 'string' ? tr.short_description.trim() : '';
    return locale === 'my'
      ? STARTER_PATTERNS.productMy.test(sd)
      : STARTER_PATTERNS.productZh.test(sd);
  }

  if (table === 'content_pages') {
    const title = typeof tr.title === 'string' ? tr.title.trim() : '';
    const body = typeof tr.body_mdx === 'string' ? tr.body_mdx.trim() : '';
    return !title || !body;
  }

  if (table === 'site_settings') {
    const msg = typeof tr.maintenance_message === 'string' ? tr.maintenance_message.trim() : '';
    const seoTitle =
      typeof tr.seo_defaults?.site_title === 'string' ? tr.seo_defaults.site_title.trim() : '';
    const seoDesc =
      typeof tr.seo_defaults?.site_description === 'string'
        ? tr.seo_defaults.site_description.trim()
        : '';
    return !msg || !seoTitle || !seoDesc;
  }

  return true;
}

export interface PendingBrand {
  id: string;
  slug: string;
  name: string;
  description: string;
}

export interface PendingCollection {
  id: string;
  slug: string;
  name: string;
  brand_name: string;
  description: string;
}

export interface PendingSiteSettings {
  maintenance_message: string;
  seo_defaults: {
    site_title: string;
    site_description: string;
  };
}

export interface PendingCatalogMetaFile {
  type: 'catalog-meta';
  brands: PendingBrand[];
  collections: PendingCollection[];
  site_settings: PendingSiteSettings | null;
}

export interface TranslatedCatalogMetaFile {
  type?: 'catalog-meta';
  brands: Array<{
    id: string;
    my: { description: string };
    zh: { description: string };
  }>;
  collections: Array<{
    id: string;
    my: { description: string };
    zh: { description: string };
  }>;
  site_settings?: {
    my: SiteSettingsTranslation;
    zh: SiteSettingsTranslation;
  } | null;
}

export interface PendingProduct {
  id: string;
  article_no: string;
  collection_name: string;
  brand_name: string;
  name: string;
  description: string;
  custom_short_description?: string;
}

export interface PendingProductsFile {
  type: 'products';
  chunk: number;
  items: PendingProduct[];
}

export interface TranslatedProductItem {
  id: string;
  my: { name: string; description: string; short_description?: string };
  zh: { name: string; description: string; short_description?: string };
}

export interface TranslatedProductsFile {
  type?: 'products';
  items: TranslatedProductItem[];
}

export interface PendingContentPage {
  id: string;
  slug: string;
  content_type: 'blog' | 'guide' | 'lookbook' | 'page';
  title: string;
  excerpt: string | null;
  body_mdx: string;
  featured_image_alt: string | null;
  seo_title: string | null;
  seo_description: string | null;
  category: string | null;
  tags: string[];
  hotspots: Array<{ productId?: string; label?: string; tooltip?: string }>;
}

export interface PendingContentFile {
  type: 'content_page';
  item: PendingContentPage;
}

export interface TranslatedContentFile {
  type?: 'content_page';
  item: {
    id: string;
    my: ContentPageTranslation;
    zh: ContentPageTranslation;
  };
}

function assertExactIds(pendingIds: string[], translatedIds: string[], label: string): string[] {
  const errors: string[] = [];
  const pSet = new Set(pendingIds);
  const tSet = new Set(translatedIds);

  if (pendingIds.length !== translatedIds.length) {
    errors.push(`${label}: expected ${pendingIds.length} items, got ${translatedIds.length}`);
  }
  for (const id of pSet) {
    if (!tSet.has(id)) errors.push(`${label}: missing translated item id=${id}`);
  }
  for (const id of tSet) {
    if (!pSet.has(id)) errors.push(`${label}: unexpected extra item id=${id}`);
  }
  return errors;
}

function checkNoEnglishLeakage(text: string, ctx: string): string[] {
  const errs: string[] = [];
  for (const re of ENGLISH_LEAK_PATTERNS) {
    if (re.test(text)) {
      errs.push(`${ctx}: untranslated English boilerplate detected (${re.source})`);
      break;
    }
  }
  return errs;
}

export function validateAndNormalizeCatalogMeta(
  pending: PendingCatalogMetaFile,
  translated: TranslatedCatalogMetaFile
): {
  errors: string[];
  brands: Map<string, LocaleTranslations<BrandTranslation>>;
  collections: Map<string, LocaleTranslations<CollectionTranslation>>;
  siteSettings: LocaleTranslations<SiteSettingsTranslation> | null;
} {
  const errors: string[] = [];
  const brands = new Map<string, LocaleTranslations<BrandTranslation>>();
  const collections = new Map<string, LocaleTranslations<CollectionTranslation>>();

  const trBrands = Array.isArray(translated.brands) ? translated.brands : [];
  const trCollections = Array.isArray(translated.collections) ? translated.collections : [];

  errors.push(
    ...assertExactIds(
      pending.brands.map((b) => b.id),
      trBrands.map((b) => b.id),
      'brands'
    ),
    ...assertExactIds(
      pending.collections.map((c) => c.id),
      trCollections.map((c) => c.id),
      'collections'
    )
  );

  const pendingBrandById = new Map(pending.brands.map((b) => [b.id, b]));
  for (const b of trBrands) {
    const src = pendingBrandById.get(b.id);
    if (!src) continue;
    const myDesc = b.my?.description?.trim() || '';
    const zhDesc = b.zh?.description?.trim() || '';

    if (!myDesc) errors.push(`brand ${src.slug}: missing my.description`);
    if (myDesc && myDesc === src.description.trim()) {
      errors.push(`brand ${src.slug}: my.description matches English source`);
    }
    if (!zhDesc || !hasCjk(zhDesc)) {
      errors.push(`brand ${src.slug}: zh.description missing Chinese characters`);
    }

    // Explicitly omit `name` so brand names always remain in Latin script
    brands.set(b.id, {
      my: { description: myDesc },
      zh: { description: zhDesc },
    });
  }

  const pendingCollById = new Map(pending.collections.map((c) => [c.id, c]));
  for (const c of trCollections) {
    const src = pendingCollById.get(c.id);
    if (!src) continue;
    const myDesc = c.my?.description?.trim() || '';
    const zhDesc = c.zh?.description?.trim() || '';

    if (!myDesc) errors.push(`collection ${src.slug}: missing my.description`);
    if (myDesc && myDesc === src.description.trim()) {
      errors.push(`collection ${src.slug}: my.description matches English source`);
    }
    if (!zhDesc || !hasCjk(zhDesc)) {
      errors.push(`collection ${src.slug}: zh.description missing Chinese characters`);
    }

    // Explicitly omit `name` so collection proper nouns always remain in Latin script
    collections.set(c.id, {
      my: { description: myDesc },
      zh: { description: zhDesc },
    });
  }

  let siteSettings: LocaleTranslations<SiteSettingsTranslation> | null = null;
  if (pending.site_settings) {
    const ss = translated.site_settings;
    if (!ss?.my || !ss?.zh) {
      errors.push('site_settings: missing my or zh translation object');
    } else {
      const myMsg = ss.my.maintenance_message?.trim() || '';
      const zhMsg = ss.zh.maintenance_message?.trim() || '';
      const mySeoDesc = ss.my.seo_defaults?.site_description?.trim() || '';
      const zhSeoDesc = ss.zh.seo_defaults?.site_description?.trim() || '';

      if (!myMsg || myMsg === pending.site_settings.maintenance_message.trim()) {
        errors.push('site_settings: my.maintenance_message missing or untranslated');
      }
      if (!hasCjk(zhMsg)) errors.push('site_settings: zh.maintenance_message missing CJK');
      if (!mySeoDesc) errors.push('site_settings: my.seo_defaults.site_description missing');
      if (!hasCjk(zhSeoDesc)) errors.push('site_settings: zh.seo_defaults.site_description missing CJK');

      siteSettings = {
        my: {
          maintenance_message: myMsg,
          seo_defaults: {
            site_title:
              ss.my.seo_defaults?.site_title?.trim() || pending.site_settings.seo_defaults.site_title,
            site_description: mySeoDesc,
          },
        },
        zh: {
          maintenance_message: zhMsg,
          seo_defaults: {
            site_title:
              ss.zh.seo_defaults?.site_title?.trim() || pending.site_settings.seo_defaults.site_title,
            site_description: zhSeoDesc,
          },
        },
      };
    }
  }

  return { errors, brands, collections, siteSettings };
}

export function validateAndNormalizeProductsChunk(
  pending: PendingProductsFile,
  translated: TranslatedProductsFile
): {
  errors: string[];
  updates: Map<string, LocaleTranslations<ProductTranslation>>;
} {
  const errors: string[] = [];
  const updates = new Map<string, LocaleTranslations<ProductTranslation>>();
  const trItems = Array.isArray(translated.items) ? translated.items : [];

  errors.push(
    ...assertExactIds(
      pending.items.map((p) => p.id),
      trItems.map((p) => p.id),
      `products-chunk-${pending.chunk}`
    )
  );

  const srcById = new Map(pending.items.map((p) => [p.id, p]));

  for (const item of trItems) {
    const src = srcById.get(item.id);
    if (!src) continue;
    const label = `product ${src.article_no} (${src.name})`;

    const myName = item.my?.name?.trim() || '';
    const zhName = item.zh?.name?.trim() || '';
    const myDesc = item.my?.description?.trim() || '';
    const zhDesc = item.zh?.description?.trim() || '';

    if (!myName) errors.push(`${label}: missing my.name`);
    if (!zhName) errors.push(`${label}: missing zh.name`);
    if (!myDesc) errors.push(`${label}: missing my.description`);
    if (!zhDesc) errors.push(`${label}: missing zh.description`);

    if (zhDesc && !hasCjk(zhDesc)) {
      errors.push(`${label}: zh.description does not contain Chinese characters`);
    }
    if (zhName && !hasCjk(zhName)) {
      errors.push(`${label}: zh.name does not contain Chinese characters`);
    }
    if (myDesc && myDesc === src.description.trim()) {
      errors.push(`${label}: my.description is identical to English`);
    }

    if (STARTER_PATTERNS.productMy.test(item.my?.short_description || '')) {
      errors.push(`${label}: my.short_description contains legacy starter boilerplate`);
    }
    if (STARTER_PATTERNS.productZh.test(item.zh?.short_description || '')) {
      errors.push(`${label}: zh.short_description contains legacy starter boilerplate`);
    }

    errors.push(
      ...checkNoEnglishLeakage(myDesc, `${label} my.description`),
      ...checkNoEnglishLeakage(zhDesc, `${label} zh.description`)
    );

    // If collection proper noun appeared in English title, verify it wasn't mistranslated
    if (src.collection_name && src.name.toLowerCase().includes(src.collection_name.toLowerCase())) {
      const collLower = src.collection_name.toLowerCase();
      if (myName && !myName.toLowerCase().includes(collLower)) {
        errors.push(`${label}: my.name "${myName}" dropped collection proper noun "${src.collection_name}"`);
      }
      if (zhName && !zhName.toLowerCase().includes(collLower)) {
        errors.push(`${label}: zh.name "${zhName}" dropped collection proper noun "${src.collection_name}"`);
      }
    }

    const myShort = src.custom_short_description
      ? item.my?.short_description?.trim() || extractShortDescription(myDesc, 'my') || ''
      : extractShortDescription(myDesc, 'my') || '';
    const zhShort = src.custom_short_description
      ? item.zh?.short_description?.trim() || extractShortDescription(zhDesc, 'zh') || ''
      : extractShortDescription(zhDesc, 'zh') || '';

    updates.set(item.id, {
      my: {
        name: myName,
        short_description: myShort,
        description: myDesc,
      },
      zh: {
        name: zhName,
        short_description: zhShort,
        description: zhDesc,
      },
    });
  }

  return { errors, updates };
}

export async function validateAndNormalizeContentPage(
  pending: PendingContentFile,
  translated: TranslatedContentFile,
  compileMdxFn?: (source: string) => Promise<unknown>
): Promise<{
  errors: string[];
  translation: LocaleTranslations<ContentPageTranslation> | null;
}> {
  const errors: string[] = [];
  const src = pending.item;
  const tr = translated.item;

  if (!tr || tr.id !== src.id) {
    errors.push(`content ${src.slug}: id mismatch (expected ${src.id}, got ${tr?.id})`);
    return { errors, translation: null };
  }

  for (const loc of ['my', 'zh'] as const) {
    const locTr = tr[loc];
    if (!locTr) {
      errors.push(`content ${src.slug}: missing ${loc} object`);
      continue;
    }

    const title = locTr.title?.trim() || '';
    const body = locTr.body_mdx?.trim() || '';
    if (!title) errors.push(`content ${src.slug}: missing ${loc}.title`);
    if (!body) errors.push(`content ${src.slug}: missing ${loc}.body_mdx`);

    if (loc === 'zh') {
      if (title && !hasCjk(title)) errors.push(`content ${src.slug}: zh.title missing CJK`);
      if (body && !hasCjk(body)) errors.push(`content ${src.slug}: zh.body_mdx missing CJK`);
    } else if (body && body === src.body_mdx.trim()) {
      errors.push(`content ${src.slug}: my.body_mdx is identical to English`);
    }

    if (body && compileMdxFn && !looksLikeHtml(body)) {
      try {
        await compileMdxFn(body);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`content ${src.slug}: ${loc}.body_mdx failed compileMDX: ${msg}`);
      }
    }

    if (Array.isArray(src.hotspots) && src.hotspots.length > 0 && Array.isArray(locTr.hotspots)) {
      if (locTr.hotspots.length !== src.hotspots.length) {
        errors.push(
          `content ${src.slug}: ${loc}.hotspots count mismatch (${locTr.hotspots.length} vs ${src.hotspots.length})`
        );
      }
    }
  }

  if (errors.length > 0) {
    return { errors, translation: null };
  }

  return {
    errors: [],
    translation: {
      my: tr.my,
      zh: tr.zh,
    },
  };
}
