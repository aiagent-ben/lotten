#!/usr/bin/env tsx
/**
 * Unified i18n workflow CLI for catalog & CMS translations (Option A).
 *
 * Usage:
 *   pnpm i18n:audit [--env=.env.local]
 *   pnpm i18n:fix-short-descriptions [--env=.env.local] [--dry-run]
 *   pnpm i18n:export [--env=.env.local] [--table=all|brands|collections|products|content_pages|site_settings] [--chunk-size=10] [--force]
 *   pnpm i18n:import [--env=.env.local] [--dry-run] [--force]
 */
import * as dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

function getArgValue(flag: string): string | undefined {
  const prefix = `${flag}=`;
  const eqArg = process.argv.find((a) => a.startsWith(prefix));
  if (eqArg) return eqArg.slice(prefix.length).trim();
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1].trim();
  }
  return undefined;
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

const requestedEnv = getArgValue('--env') || process.env.ENV_FILE?.trim();
const envFile =
  requestedEnv || (fs.existsSync(path.resolve(process.cwd(), '.env.local')) ? '.env.local' : '.env');
const envPath = path.resolve(process.cwd(), envFile);
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath, override: true });
}

const STAGING_ROOT = path.resolve(process.cwd(), '.tmp/i18n');
const PENDING_DIR = path.join(STAGING_ROOT, 'pending');
const TRANSLATED_DIR = path.join(STAGING_ROOT, 'translated');
const PAGE_SIZE = 500;

async function fetchAllRows<T>(table: string, selectCols: string, orderCol = 'id'): Promise<T[]> {
  const { createServiceClient } = await import('@/lib/db/client');
  const supabase = createServiceClient();
  const rows: T[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(selectCols)
      .order(orderCol, { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    const batch = (data || []) as T[];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return rows;
}

async function runInBatches<T>(items: T[], batchSize: number, worker: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += batchSize) {
    await Promise.all(items.slice(i, i + batchSize).map(worker));
  }
}

async function triggerLocalCacheRevalidation() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceKey) return;

  const port = process.env.PORT || '3000';
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/internal/revalidate-i18n`, {
      method: 'POST',
      headers: { 'x-internal-secret': serviceKey },
    });
    if (res.ok) {
      console.log('[i18n-sync] Invalidated local Next.js cache via /api/internal/revalidate-i18n.');
    } else {
      console.warn(`[i18n-sync] Cache revalidation returned HTTP ${res.status} (skipped).`);
    }
  } catch {
    console.log('[i18n-sync] Local Next.js server not running on 127.0.0.1:' + port + '; skipped cache revalidation.');
  }
}

async function syncMeilisearchSafely(productIds?: string[]) {
  if (!process.env.MEILISEARCH_HOST?.trim()) {
    console.log('[i18n-sync] MEILISEARCH_HOST not configured; skipping search sync.');
    return;
  }
  try {
    const { syncAllProductsToMeilisearch, syncProductsInMeilisearch } = await import(
      '@/lib/search/reindex'
    );
    if (productIds && productIds.length > 0) {
      await syncProductsInMeilisearch(productIds);
      console.log(`[i18n-sync] Synced ${productIds.length} product(s) to Meilisearch.`);
    } else {
      const res = await syncAllProductsToMeilisearch();
      if (res.skippedReason) {
        console.log(`[i18n-sync] Meilisearch sync skipped: ${res.skippedReason}`);
      } else {
        console.log(`[i18n-sync] Meilisearch synced (${res.indexed} indexed, ${res.deleted} deleted).`);
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[i18n-sync] Meilisearch sync failed gracefully (is Meilisearch running?): ${msg}`);
  }
}

function loadEnMaterialsDict(): {
  parts: Record<string, string>;
  materials: Record<string, string>;
  finishes: Record<string, string>;
} {
  const en = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'src/messages/en.json'), 'utf-8')
  );
  return en.materials || { parts: {}, materials: {}, finishes: {} };
}

async function cmdAudit() {
  const { isTruncatedShortDescription } = await import('@/lib/catalog/short-description');
  const { toTermKey, translateCompositeTerm } = await import('@/lib/i18n/localize');
  const { isStarterSeed } = await import('@/lib/i18n/sync-helpers');
  const { createServiceClient } = await import('@/lib/db/client');

  const supabase = createServiceClient();
  const [brands, collections, products, contentPages, settingsRes] = await Promise.all([
    fetchAllRows<any>('brands', 'id, slug, name, description, translations'),
    fetchAllRows<any>('collections', 'id, slug, name, description, translations'),
    fetchAllRows<any>(
      'products',
      'id, article_no, name, short_description, description, materials, colors, pack_type, translations'
    ),
    fetchAllRows<any>('content_pages', 'id, slug, type, title, body_mdx, translations'),
    supabase.from('site_settings').select('id, settings').eq('id', 1).maybeSingle(),
  ]);

  const summarize = (table: 'brands' | 'collections' | 'products' | 'content_pages', rows: any[]) => {
    let myDone = 0;
    let zhDone = 0;
    for (const r of rows) {
      if (!isStarterSeed(table, r.translations, 'my')) myDone++;
      if (!isStarterSeed(table, r.translations, 'zh')) zhDone++;
    }
    return { total: rows.length, myDone, zhDone };
  };

  const brandStats = summarize('brands', brands);
  const collStats = summarize('collections', collections);
  const prodStats = summarize('products', products);
  const contentStats = summarize('content_pages', contentPages);

  const settingsTranslations = (settingsRes.data?.settings as any)?.translations;
  const settingsMyDone = !isStarterSeed('site_settings', settingsTranslations, 'my');
  const settingsZhDone = !isStarterSeed('site_settings', settingsTranslations, 'zh');

  let truncatedCount = 0;
  const dirtyTitles: string[] = [];
  const dict = loadEnMaterialsDict();
  const missingParts = new Set<string>();
  const missingMats = new Set<string>();
  const missingFinishes = new Set<string>();

  for (const p of products) {
    if (isTruncatedShortDescription(p.short_description, p.description)) {
      truncatedCount++;
    }
    if (/^\*|\.com\b/i.test(p.name || '')) {
      dirtyTitles.push(`${p.article_no}: ${p.name}`);
    }
    for (const m of p.materials || []) {
      if (m.part) {
        const k = toTermKey(m.part);
        if (!dict.parts[k]) missingParts.add(`${k} (${m.part})`);
      }
      if (m.material) {
        const resolved = translateCompositeTerm(m.material, (k) => dict.materials[k] ?? null);
        if (resolved === m.material.replace(/_/g, ' ').replace(/[/\\]+$/g, '').trim() && !dict.materials[toTermKey(m.material)]) {
          missingMats.add(`${toTermKey(m.material)} (${m.material})`);
        }
      }
      if (m.finish) {
        const resolved = translateCompositeTerm(m.finish, (k) => dict.finishes[k] ?? null);
        if (resolved === m.finish.replace(/_/g, ' ').replace(/[/\\]+$/g, '').trim() && !dict.finishes[toTermKey(m.finish)]) {
          missingFinishes.add(`${toTermKey(m.finish)} (${m.finish})`);
        }
      }
    }
    for (const c of p.colors || []) {
      if (c.name) {
        const resolved = translateCompositeTerm(c.name, (k) => dict.finishes[k] ?? null);
        if (resolved === c.name.replace(/_/g, ' ').replace(/[/\\]+$/g, '').trim() && !dict.finishes[toTermKey(c.name)]) {
          missingFinishes.add(`${toTermKey(c.name)} (${c.name})`);
        }
      }
    }
  }

  console.log(`\n=== i18n Database Audit (${envFile} -> ${process.env.NEXT_PUBLIC_SUPABASE_URL}) ===`);
  console.table([
    { table: 'brands', total: brandStats.total, my_ready: `${brandStats.myDone}/${brandStats.total}`, zh_ready: `${brandStats.zhDone}/${brandStats.total}` },
    { table: 'collections', total: collStats.total, my_ready: `${collStats.myDone}/${collStats.total}`, zh_ready: `${collStats.zhDone}/${collStats.total}` },
    { table: 'products', total: prodStats.total, my_ready: `${prodStats.myDone}/${prodStats.total}`, zh_ready: `${prodStats.zhDone}/${prodStats.total}` },
    { table: 'content_pages', total: contentStats.total, my_ready: `${contentStats.myDone}/${contentStats.total}`, zh_ready: `${contentStats.zhDone}/${contentStats.total}` },
    { table: 'site_settings', total: 1, my_ready: settingsMyDone ? '1/1' : '0/1', zh_ready: settingsZhDone ? '1/1' : '0/1' },
  ]);

  console.log(`Truncated EN short_descriptions: ${truncatedCount}/${products.length}`);
  console.log(`Unmapped materials.parts: ${missingParts.size}`, [...missingParts]);
  console.log(`Unmapped materials.materials: ${missingMats.size}`, [...missingMats]);
  console.log(`Unmapped materials.finishes: ${missingFinishes.size}`, [...missingFinishes]);
  if (dirtyTitles.length > 0) {
    console.log(`Dirty source titles (${dirtyTitles.length}):`, dirtyTitles);
  }
}

async function cmdFixShortDescriptions() {
  const dryRun = hasFlag('--dry-run');
  const { extractShortDescription, isTruncatedShortDescription } = await import(
    '@/lib/catalog/short-description'
  );
  const { createServiceClient } = await import('@/lib/db/client');
  const supabase = createServiceClient();

  const products = await fetchAllRows<{
    id: string;
    article_no: string;
    name: string;
    short_description: string | null;
    description: string | null;
  }>('products', 'id, article_no, name, short_description, description');

  const updates: Array<{ id: string; article_no: string; before: string | null; after: string }> = [];

  for (const p of products) {
    if (!isTruncatedShortDescription(p.short_description, p.description)) continue;
    const fixed = extractShortDescription(p.description, 'en');
    if (fixed && fixed !== p.short_description) {
      updates.push({ id: p.id, article_no: p.article_no, before: p.short_description, after: fixed });
    }
  }

  console.log(
    `[fix-short-descriptions] Found ${updates.length}/${products.length} truncated short_description(s).`
  );

  for (const sample of updates.slice(0, 5)) {
    console.log(`  [${sample.article_no}]`);
    console.log(`    BEFORE: ${JSON.stringify(sample.before)}`);
    console.log(`    AFTER:  ${JSON.stringify(sample.after)}`);
  }

  if (dryRun || updates.length === 0) {
    if (dryRun) console.log('[fix-short-descriptions] --dry-run enabled; no DB changes written.');
    return;
  }

  await runInBatches(updates, 25, async (u) => {
    const { error } = await supabase
      .from('products')
      .update({ short_description: u.after })
      .eq('id', u.id);
    if (error) throw error;
  });

  console.log(`[fix-short-descriptions] Updated ${updates.length} product(s) in Supabase.`);
  await syncMeilisearchSafely(updates.map((u) => u.id));
  await triggerLocalCacheRevalidation();
}

async function cmdExport() {
  const tableFilter = getArgValue('--table') || 'all';
  const force = hasFlag('--force');
  const idFilter = getArgValue('--id');
  const chunkSize = Math.max(1, parseInt(getArgValue('--chunk-size') || '10', 10));

  const { isPrefixOfDescription } = await import('@/lib/catalog/short-description');
  const { isStarterSeed } = await import('@/lib/i18n/sync-helpers');
  const { createServiceClient } = await import('@/lib/db/client');
  const supabase = createServiceClient();

  fs.rmSync(PENDING_DIR, { recursive: true, force: true });
  fs.mkdirSync(PENDING_DIR, { recursive: true });
  fs.mkdirSync(TRANSLATED_DIR, { recursive: true });

  const shouldInclude = (
    table: 'brands' | 'collections' | 'products' | 'content_pages' | 'site_settings',
    row: { id?: string; translations?: any }
  ) => {
    if (idFilter && row.id !== idFilter) return false;
    if (force) return true;
    return isStarterSeed(table, row.translations, 'my') || isStarterSeed(table, row.translations, 'zh');
  };

  let filesWritten = 0;

  const [brands, collections] = await Promise.all([
    fetchAllRows<any>('brands', 'id, slug, name, description, translations'),
    fetchAllRows<any>('collections', 'id, slug, name, brand_id, description, translations'),
  ]);

  const brandNameById = new Map(brands.map((b: any) => [b.id, b.name]));
  const collById = new Map(collections.map((c: any) => [c.id, c]));

  // 1. Export catalog-meta (brands, collections, site_settings)
  if (tableFilter === 'all' || tableFilter === 'brands' || tableFilter === 'collections' || tableFilter === 'site_settings') {
    const pendingBrands =
      tableFilter === 'all' || tableFilter === 'brands'
        ? brands
            .filter((b: any) => shouldInclude('brands', b))
            .map((b: any) => ({
              id: b.id,
              slug: b.slug,
              name: b.name,
              description: b.description || `${b.name} furniture collection`,
            }))
        : [];

    const pendingCollections =
      tableFilter === 'all' || tableFilter === 'collections'
        ? collections
            .filter((c: any) => shouldInclude('collections', c))
            .map((c: any) => ({
              id: c.id,
              slug: c.slug,
              name: c.name,
              brand_name: brandNameById.get(c.brand_id) || 'Lotten',
              description: c.description || `${c.name} collection`,
            }))
        : [];

    let pendingSettings: any = null;
    if ((tableFilter === 'all' || tableFilter === 'site_settings') && !idFilter) {
      const { data: settingsRow } = await supabase
        .from('site_settings')
        .select('id, settings')
        .eq('id', 1)
        .maybeSingle();
      const s = (settingsRow?.settings || {}) as any;
      if (force || isStarterSeed('site_settings', s.translations, 'my') || isStarterSeed('site_settings', s.translations, 'zh')) {
        const seo = s.seo_defaults || {};
        pendingSettings = {
          maintenance_message:
            s.maintenance_message || 'We are performing scheduled maintenance. Please check back soon.',
          seo_defaults: {
            site_title: seo.site_title || s.site_name || 'Lotten',
            site_description:
              seo.site_description ||
              'Curated Malaysian Oak furniture for modern homes — direct from manufacturer to your door.',
          },
        };
      }
    }

    if (pendingBrands.length > 0 || pendingCollections.length > 0 || pendingSettings) {
      fs.writeFileSync(
        path.join(PENDING_DIR, 'catalog-meta.json'),
        JSON.stringify(
          {
            type: 'catalog-meta',
            brands: pendingBrands,
            collections: pendingCollections,
            site_settings: pendingSettings,
          },
          null,
          2
        )
      );
      filesWritten++;
      console.log(
        `[export] catalog-meta.json (${pendingBrands.length} brands, ${pendingCollections.length} collections, site_settings=${Boolean(pendingSettings)})`
      );
    }
  }

  // 2. Export products in chunks
  if (tableFilter === 'all' || tableFilter === 'products') {
    const products = await fetchAllRows<any>(
      'products',
      'id, article_no, collection_id, name, short_description, description, translations'
    );
    const pendingProducts = products
      .filter((p: any) => p.description?.trim() && shouldInclude('products', p))
      .map((p: any) => {
        const coll = collById.get(p.collection_id);
        const item: any = {
          id: p.id,
          article_no: p.article_no,
          collection_name: coll?.name || '',
          brand_name: coll ? brandNameById.get(coll.brand_id) || '' : '',
          name: p.name,
          description: p.description,
        };
        if (p.short_description && !isPrefixOfDescription(p.short_description, p.description)) {
          item.custom_short_description = p.short_description;
        }
        return item;
      });

    for (let i = 0; i < pendingProducts.length; i += chunkSize) {
      const chunkNum = Math.floor(i / chunkSize) + 1;
      const filename = `products-${String(chunkNum).padStart(3, '0')}.json`;
      fs.writeFileSync(
        path.join(PENDING_DIR, filename),
        JSON.stringify(
          {
            type: 'products',
            chunk: chunkNum,
            items: pendingProducts.slice(i, i + chunkSize),
          },
          null,
          2
        )
      );
      filesWritten++;
    }
    console.log(
      `[export] ${pendingProducts.length} products across ${Math.ceil(pendingProducts.length / chunkSize)} chunk(s) (chunk-size=${chunkSize}).`
    );
  }

  // 3. Export content_pages (1 per file)
  if (tableFilter === 'all' || tableFilter === 'content_pages') {
    const pages = await fetchAllRows<any>(
      'content_pages',
      'id, slug, type, title, excerpt, body_mdx, featured_image_alt, seo_title, seo_description, category, tags, hotspots, translations'
    );
    const pendingPages = pages.filter((p: any) => shouldInclude('content_pages', p));
    pendingPages.forEach((p: any, idx: number) => {
      const safeSlug = String(p.slug || p.id).replace(/[^a-zA-Z0-9_-]+/g, '-');
      const filename = `content-${String(idx + 1).padStart(3, '0')}-${safeSlug}.json`;
      fs.writeFileSync(
        path.join(PENDING_DIR, filename),
        JSON.stringify(
          {
            type: 'content_page',
            item: {
              id: p.id,
              slug: p.slug,
              content_type: p.type,
              title: p.title,
              excerpt: p.excerpt,
              body_mdx: p.body_mdx,
              featured_image_alt: p.featured_image_alt,
              seo_title: p.seo_title,
              seo_description: p.seo_description,
              category: p.category,
              tags: Array.isArray(p.tags) ? p.tags : [],
              hotspots: Array.isArray(p.hotspots)
                ? p.hotspots.map((h: any) => ({
                    productId: h.productId,
                    label: h.label,
                    tooltip: h.tooltip,
                  }))
                : [],
            },
          },
          null,
          2
        )
      );
      filesWritten++;
    });
    console.log(`[export] ${pendingPages.length} content_pages file(s).`);
  }

  console.log(`[export] Done. Wrote ${filesWritten} pending file(s) to ${path.relative(process.cwd(), PENDING_DIR)}.`);
}

async function loadMdxCompiler(): Promise<(source: string) => Promise<unknown>> {
  const esmImport = new Function('specifier', 'return import(specifier)') as (
    s: string
  ) => Promise<any>;
  const [{ serialize }, { default: remarkGfm }, { default: matter }] = await Promise.all([
    esmImport('next-mdx-remote/serialize'),
    esmImport('remark-gfm'),
    esmImport('gray-matter'),
  ]);

  return async (source: string) => {
    const { content } = matter(source);
    return serialize(content, {
      mdxOptions: {
        remarkPlugins: [remarkGfm],
      },
    });
  };
}

async function cmdImport() {
  const dryRun = hasFlag('--dry-run');
  const force = hasFlag('--force');

  const {
    isStarterSeed,
    validateAndNormalizeCatalogMeta,
    validateAndNormalizeContentPage,
    validateAndNormalizeProductsChunk,
  } = await import('@/lib/i18n/sync-helpers');
  const compileMDX = await loadMdxCompiler();
  const { createServiceClient } = await import('@/lib/db/client');
  const supabase = createServiceClient();

  if (!fs.existsSync(PENDING_DIR)) {
    throw new Error(`Pending directory does not exist: ${PENDING_DIR}`);
  }

  const pendingFiles = fs.readdirSync(PENDING_DIR).filter((f) => f.endsWith('.json')).sort();
  if (pendingFiles.length === 0) {
    console.log('[import] No pending files found in .tmp/i18n/pending.');
    return;
  }

  const missingTranslated = pendingFiles.filter(
    (f) => !fs.existsSync(path.join(TRANSLATED_DIR, f))
  );
  if (missingTranslated.length > 0) {
    throw new Error(
      `Missing ${missingTranslated.length} translated file(s) in .tmp/i18n/translated: ${missingTranslated.join(', ')}`
    );
  }

  const allErrors: string[] = [];
  const brandUpdates = new Map<string, any>();
  const collectionUpdates = new Map<string, any>();
  const productUpdates = new Map<string, any>();
  const contentUpdates = new Map<string, any>();
  let settingsUpdate: any = null;

  for (const file of pendingFiles) {
    const pendingJson = JSON.parse(fs.readFileSync(path.join(PENDING_DIR, file), 'utf-8'));
    let translatedJson: any;
    try {
      translatedJson = JSON.parse(fs.readFileSync(path.join(TRANSLATED_DIR, file), 'utf-8'));
    } catch (err) {
      allErrors.push(`${file}: invalid JSON (${err instanceof Error ? err.message : String(err)})`);
      continue;
    }

    if (pendingJson.type === 'catalog-meta') {
      const res = validateAndNormalizeCatalogMeta(pendingJson, translatedJson);
      allErrors.push(...res.errors.map((e) => `${file}: ${e}`));
      for (const [id, tr] of res.brands) brandUpdates.set(id, tr);
      for (const [id, tr] of res.collections) collectionUpdates.set(id, tr);
      if (res.siteSettings) settingsUpdate = res.siteSettings;
    } else if (pendingJson.type === 'products') {
      const res = validateAndNormalizeProductsChunk(pendingJson, translatedJson);
      allErrors.push(...res.errors.map((e) => `${file}: ${e}`));
      for (const [id, tr] of res.updates) productUpdates.set(id, tr);
    } else if (pendingJson.type === 'content_page') {
      const res = await validateAndNormalizeContentPage(pendingJson, translatedJson, compileMDX);
      allErrors.push(...res.errors.map((e) => `${file}: ${e}`));
      if (res.translation) contentUpdates.set(pendingJson.item.id, res.translation);
    }
  }

  if (allErrors.length > 0) {
    console.error(`\n[import] Validation failed with ${allErrors.length} error(s):\n`);
    for (const err of allErrors) console.error(`  - ${err}`);
    process.exit(1);
  }

  console.log(
    `[import] Validation passed for ${pendingFiles.length} file(s): ` +
      `${brandUpdates.size} brands, ${collectionUpdates.size} collections, ` +
      `${productUpdates.size} products, ${contentUpdates.size} content_pages, ` +
      `site_settings=${Boolean(settingsUpdate)}.`
  );

  if (dryRun) {
    console.log('[import] --dry-run enabled; no DB writes performed.');
    return;
  }

  const mergeAndWrite = async (
    table: 'brands' | 'collections' | 'products' | 'content_pages',
    updates: Map<string, any>,
    batchSize: number
  ) => {
    if (updates.size === 0) return 0;
    const rows = await fetchAllRows<{ id: string; translations: any }>(table, 'id, translations');
    const existingById = new Map(rows.map((r) => [r.id, r.translations || {}]));

    const toWrite: Array<{ id: string; translations: any }> = [];
    for (const [id, nextTr] of updates.entries()) {
      const existing = existingById.get(id) || {};
      const merged = { ...existing };
      for (const loc of ['my', 'zh'] as const) {
        if (force || isStarterSeed(table, existing, loc)) {
          merged[loc] = nextTr[loc];
        }
      }
      toWrite.push({ id, translations: merged });
    }

    await runInBatches(toWrite, batchSize, async (item) => {
      const { error } = await supabase
        .from(table)
        .update({ translations: item.translations })
        .eq('id', item.id);
      if (error) throw error;
    });
    return toWrite.length;
  };

  const [bCount, cCount, pCount, cpCount] = await Promise.all([
    mergeAndWrite('brands', brandUpdates, 10),
    mergeAndWrite('collections', collectionUpdates, 15),
    mergeAndWrite('products', productUpdates, 25),
    mergeAndWrite('content_pages', contentUpdates, 10),
  ]);

  if (settingsUpdate) {
    const { data: current } = await supabase
      .from('site_settings')
      .select('settings')
      .eq('id', 1)
      .single();
    const nextSettings = {
      ...((current?.settings as Record<string, unknown>) || {}),
      translations: settingsUpdate,
    };
    const { error } = await supabase
      .from('site_settings')
      .update({ settings: nextSettings })
      .eq('id', 1);
    if (error) throw error;
  }

  console.log(
    `[import] Wrote translations to Supabase: ${bCount} brands, ${cCount} collections, ${pCount} products, ${cpCount} content_pages` +
      (settingsUpdate ? ', 1 site_settings' : '') +
      '.'
  );

  await syncMeilisearchSafely();
  await triggerLocalCacheRevalidation();
}

async function main() {
  const command = process.argv[2];
  switch (command) {
    case 'audit':
      await cmdAudit();
      break;
    case 'fix-short-descriptions':
      await cmdFixShortDescriptions();
      break;
    case 'export':
      await cmdExport();
      break;
    case 'import':
      await cmdImport();
      break;
    default:
      console.error('Usage: tsx src/scripts/i18n-sync.ts <audit|fix-short-descriptions|export|import>');
      process.exit(1);
  }
}

main().catch((err) => {
  console.error('[i18n-sync] Error:', err);
  process.exit(1);
});
