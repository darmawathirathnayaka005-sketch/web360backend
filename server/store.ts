import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { buildDefaultPublicCmsData, DEFAULT_SITE_SETTINGS } from '../src/data/defaultCmsState';
import type {
  BrandCategoryEntity,
  CmsAdminData,
  CmsBrandEntity,
  CmsNewsArticle,
  CmsPublicData,
  EnquiryRecord,
  EnquiryStatus,
  FeedbackEntity,
  MediaAssetItem,
  NewsCategoryEntity,
  PageSeoRecord,
  SiteSettings,
} from '../src/types/cms';
import type { ClientEntity } from '../src/data/clients';
import {
  deleteBrandCategoryInSupabase,
  deleteBrandInSupabase,
  deleteClientInSupabase,
  deleteEnquiryInSupabase,
  deleteFeedbackInSupabase,
  deleteNewsCategoryInSupabase,
  deleteNewsInSupabase,
  deletePageSeoInSupabase,
  deleteSupabaseMediaAsset,
  detectVerifiedImageType,
  getServerSupabaseConfig,
  getSupabaseServerClient,
  insertEnquiryInSupabase,
  isServerlessRuntime,
  listSupabaseMediaAssets,
  readFullCmsFromSupabase,
  sanitizeUploadFolder,
  seedEmptyTablesOnlyInSupabase,
  toBrandRow,
  toClientRow,
  toFeedbackRow,
  toNewsRow,
  toSeoRow,
  updateEnquiryInSupabase,
  uploadPermanentMediaToSupabase,
  upsertBrandCategoryInSupabase,
  upsertBrandInSupabase,
  upsertClientInSupabase,
  upsertFeedbackInSupabase,
  upsertNewsCategoryInSupabase,
  upsertNewsInSupabase,
  upsertPageSeoInSupabase,
  upsertSettingsInSupabase,
} from './supabaseServer';

interface LocalDbSchema extends CmsPublicData {
  enquiries: EnquiryRecord[];
}

const LOCAL_DATA_DIR = path.resolve(process.cwd(), 'data');
const LOCAL_DB_FILE = path.join(LOCAL_DATA_DIR, 'cms-db.json');
const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

let localDbMemory: LocalDbSchema | null = null;

function mergeSettingsWithDefaults(partial?: Partial<SiteSettings>): SiteSettings {
  const fresh = buildDefaultPublicCmsData().settings;
  return {
    ...fresh,
    ...(partial ?? {}),
    company: { ...fresh.company, ...(partial?.company ?? {}) },
    // Corporate primary logos & favicon remain locked to hardcoded brand assets
    branding: { ...DEFAULT_SITE_SETTINGS.branding },
    homeHero: { ...fresh.homeHero, ...(partial?.homeHero ?? {}) },
    watchStory: { ...fresh.watchStory, ...(partial?.watchStory ?? {}) },
    whoWeAre: { ...fresh.whoWeAre, ...(partial?.whoWeAre ?? {}) },
    ecosystemSection: {
      ...fresh.ecosystemSection,
      ...(partial?.ecosystemSection ?? {}),
    },
    whyChooseUs: { ...fresh.whyChooseUs, ...(partial?.whyChooseUs ?? {}) },
    workflowSection: {
      ...fresh.workflowSection,
      ...(partial?.workflowSection ?? {}),
    },
    clientsSection: {
      ...fresh.clientsSection,
      ...(partial?.clientsSection ?? {}),
    },
    feedbacksSection: {
      ...fresh.feedbacksSection,
      ...(partial?.feedbacksSection ?? {}),
    },
    enquiryForm: { ...fresh.enquiryForm, ...(partial?.enquiryForm ?? {}) },
    whatsapp: { ...fresh.whatsapp, ...(partial?.whatsapp ?? {}) },
    socials: Array.isArray(partial?.socials) ? partial.socials : fresh.socials,
    pageHeroes: {
      news: { ...fresh.pageHeroes.news, ...(partial?.pageHeroes?.news ?? {}) },
      brands: { ...fresh.pageHeroes.brands, ...(partial?.pageHeroes?.brands ?? {}) },
      about: { ...fresh.pageHeroes.about, ...(partial?.pageHeroes?.about ?? {}) },
      contact: { ...fresh.pageHeroes.contact, ...(partial?.pageHeroes?.contact ?? {}) },
      clients: { ...fresh.pageHeroes.clients, ...(partial?.pageHeroes?.clients ?? {}) },
    },
    aboutPage: { ...fresh.aboutPage, ...(partial?.aboutPage ?? {}) },
  };
}

function mergePublicWithDefaults(
  partial: Partial<CmsPublicData>,
  filterPublishedOnly: boolean
): CmsPublicData {
  const fresh = buildDefaultPublicCmsData();
  const rawBrands =
    Array.isArray(partial.brands) && partial.brands.length > 0 ? partial.brands : fresh.brands;
  const rawNews =
    Array.isArray(partial.news) && partial.news.length > 0 ? partial.news : fresh.news;
  const rawClients =
    Array.isArray(partial.clients) && partial.clients.length > 0 ? partial.clients : fresh.clients;
  const rawFeedbacks =
    Array.isArray(partial.feedbacks) && partial.feedbacks.length > 0
      ? partial.feedbacks
      : fresh.feedbacks;

  return {
    settings: mergeSettingsWithDefaults(partial.settings),
    brandCategories:
      Array.isArray(partial.brandCategories) && partial.brandCategories.length > 0
        ? [...partial.brandCategories].sort((a, b) => a.displayOrder - b.displayOrder)
        : fresh.brandCategories,
    brands: [...rawBrands]
      .filter((b) => (!filterPublishedOnly ? true : b.isActive !== false))
      .sort((a, b) => a.displayOrder - b.displayOrder),
    newsCategories:
      Array.isArray(partial.newsCategories) && partial.newsCategories.length > 0
        ? [...partial.newsCategories].sort((a, b) => a.displayOrder - b.displayOrder)
        : fresh.newsCategories,
    news: [...rawNews]
      .filter((n) => (!filterPublishedOnly ? true : n.isPublished !== false))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    clients: [...rawClients]
      .filter((c) => (!filterPublishedOnly ? true : c.isActive !== false))
      .sort((a, b) => a.displayOrder - b.displayOrder),
    feedbacks: [...rawFeedbacks]
      .filter((f) => (!filterPublishedOnly ? true : f.isActive !== false))
      .sort((a, b) => a.displayOrder - b.displayOrder),
    pageSeo:
      Array.isArray(partial.pageSeo) && partial.pageSeo.length > 0
        ? partial.pageSeo
        : fresh.pageSeo,
    updatedAtIso: partial.updatedAtIso || fresh.updatedAtIso,
  };
}

function getLocalDb(): LocalDbSchema {
  if (localDbMemory) return localDbMemory;

  if (!isServerlessRuntime() && fs.existsSync(LOCAL_DB_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_DB_FILE, 'utf8')) as Partial<LocalDbSchema>;
      localDbMemory = {
        ...mergePublicWithDefaults(parsed, false),
        enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
      };
      return localDbMemory;
    } catch {
      // Fall through to clean defaults
    }
  }

  localDbMemory = {
    ...buildDefaultPublicCmsData(),
    enquiries: [],
  };
  return localDbMemory;
}

function persistLocalDb(next: LocalDbSchema): void {
  localDbMemory = {
    ...next,
    updatedAtIso: new Date().toISOString(),
  };
  if (isServerlessRuntime()) return;
  try {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_DB_FILE, JSON.stringify(localDbMemory, null, 2), 'utf8');
  } catch {
    // keep in memory if fs is read-only
  }
}

/**
 * Ensures writes on Netlify / AWS Lambda ALWAYS require Supabase with a valid secret/service_role key
 * (never silently fall back to ephemeral /tmp).
 */
function assertPersistentWriteMode(): 'supabase' | 'local_dev' {
  if (getServerSupabaseConfig()) {
    return 'supabase';
  }
  if (isServerlessRuntime()) {
    const rawSecret = (
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      ''
    ).trim();
    if (/^sb_publishable_/i.test(rawSecret)) {
      throw new Error(
        'SUPABASE_SECRET_KEY is set to a Publishable key (sb_publishable_...). Replace it in Netlify Environment Variables with your Supabase Secret key (sb_secret_... or service_role) so edits and photos save permanently.'
      );
    }
    throw new Error(
      'Persistent database storage is not configured on Netlify. Set SUPABASE_URL and SUPABASE_SECRET_KEY (sb_secret_... / service_role) in Netlify Environment Variables so edits are never lost.'
    );
  }
  return 'local_dev';
}

/**
 * Before writing the first record to a strictly empty Supabase table (count === 0),
 * seeds ONLY that empty table with defaults using `ignoreDuplicates: true` so existing
 * factory items do not vanish when a user adds their first new brand/news/client/SEO page.
 * NEVER touches tables that already have >= 1 row.
 */
async function ensureTableSeededIfStrictlyEmpty(
  table:
    | 'brand_categories'
    | 'brands'
    | 'news_categories'
    | 'news_articles'
    | 'clients'
    | 'feedbacks'
    | 'page_seo'
): Promise<void> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return;

  const { count, error } = await supabase
    .from(table)
    .select('id', { count: 'exact', head: true });

  if (error || (typeof count === 'number' && count > 0)) {
    return;
  }

  const defaults = buildDefaultPublicCmsData();
  if (table === 'brand_categories') {
    await supabase.from('brand_categories').upsert(
      defaults.brandCategories.map((c) => ({
        id: c.id,
        slug: c.slug,
        label: c.label,
        display_order: c.displayOrder,
      })),
      { onConflict: 'id', ignoreDuplicates: true }
    );
  } else if (table === 'brands') {
    await supabase
      .from('brands')
      .upsert(
        defaults.brands.map((b) => toBrandRow(b)),
        { onConflict: 'id', ignoreDuplicates: true }
      );
  } else if (table === 'news_categories') {
    await supabase.from('news_categories').upsert(
      defaults.newsCategories.map((c) => ({
        id: c.id,
        slug: c.slug,
        label: c.label,
        display_order: c.displayOrder,
      })),
      { onConflict: 'id', ignoreDuplicates: true }
    );
  } else if (table === 'news_articles') {
    await supabase
      .from('news_articles')
      .upsert(
        defaults.news.map((n) => toNewsRow(n)),
        { onConflict: 'id', ignoreDuplicates: true }
      );
  } else if (table === 'clients') {
    await supabase
      .from('clients')
      .upsert(
        defaults.clients.map((c) => toClientRow(c)),
        { onConflict: 'id', ignoreDuplicates: true }
      );
  } else if (table === 'feedbacks') {
    await supabase
      .from('feedbacks')
      .upsert(
        defaults.feedbacks.map((f) => toFeedbackRow(f)),
        { onConflict: 'id', ignoreDuplicates: true }
      );
  } else if (table === 'page_seo') {
    await supabase
      .from('page_seo')
      .upsert(
        defaults.pageSeo.map((s) => toSeoRow(s)),
        { onConflict: 'id', ignoreDuplicates: true }
      );
  }
}

/* -------------------------------------------------------------------------- */
/* PUBLIC & ADMIN READS (ALWAYS FRESH FROM SUPABASE WHEN CONFIGURED)          */
/* -------------------------------------------------------------------------- */

export async function getPublicCmsState(): Promise<CmsPublicData> {
  if (getServerSupabaseConfig()) {
    try {
      const snapshot = await readFullCmsFromSupabase(false);
      if (snapshot) {
        return mergePublicWithDefaults(snapshot.partialPublic, true);
      }
    } catch {
      // Fall back safely to defaults for read-only public rendering during transient outage
    }
    return buildDefaultPublicCmsData();
  }

  return mergePublicWithDefaults(getLocalDb(), true);
}

export async function getAdminCmsState(): Promise<CmsAdminData> {
  const supaCfg = getServerSupabaseConfig();
  if (supaCfg) {
    const snapshot = await readFullCmsFromSupabase(true);
    if (!snapshot) {
      throw new Error('Could not read live CMS data from Supabase.');
    }
    const merged = mergePublicWithDefaults(snapshot.partialPublic, false);
    return {
      ...merged,
      enquiries: snapshot.enquiries,
      persistenceMode: 'supabase',
      storageReady: supaCfg.hasWriteSecretKey,
    };
  }

  const local = getLocalDb();
  return {
    ...mergePublicWithDefaults(local, false),
    enquiries: local.enquiries,
    persistenceMode: 'local_dev',
    storageReady: !isServerlessRuntime(),
  };
}

/* -------------------------------------------------------------------------- */
/* ATOMIC WRITE OPERATIONS (STRICTLY AWAITED, ZERO FULL-TABLE OVERWRITES)     */
/* -------------------------------------------------------------------------- */

export async function saveSiteSettings(incoming: Partial<SiteSettings>): Promise<SiteSettings> {
  const mode = assertPersistentWriteMode();

  if (mode === 'supabase') {
    const snapshot = await readFullCmsFromSupabase(true);
    const base = mergeSettingsWithDefaults(snapshot?.partialPublic.settings);
    const merged: SiteSettings = {
      ...base,
      ...incoming,
      company: { ...base.company, ...(incoming.company ?? {}) },
      branding: { ...DEFAULT_SITE_SETTINGS.branding },
      homeHero: { ...base.homeHero, ...(incoming.homeHero ?? {}) },
      watchStory: { ...base.watchStory, ...(incoming.watchStory ?? {}) },
      whoWeAre: { ...base.whoWeAre, ...(incoming.whoWeAre ?? {}) },
      ecosystemSection: { ...base.ecosystemSection, ...(incoming.ecosystemSection ?? {}) },
      whyChooseUs: { ...base.whyChooseUs, ...(incoming.whyChooseUs ?? {}) },
      workflowSection: { ...base.workflowSection, ...(incoming.workflowSection ?? {}) },
      clientsSection: { ...base.clientsSection, ...(incoming.clientsSection ?? {}) },
      feedbacksSection: { ...base.feedbacksSection, ...(incoming.feedbacksSection ?? {}) },
      enquiryForm: { ...base.enquiryForm, ...(incoming.enquiryForm ?? {}) },
      whatsapp: { ...base.whatsapp, ...(incoming.whatsapp ?? {}) },
      socials: Array.isArray(incoming.socials) ? incoming.socials : base.socials,
      pageHeroes: {
        news: { ...base.pageHeroes.news, ...(incoming.pageHeroes?.news ?? {}) },
        brands: { ...base.pageHeroes.brands, ...(incoming.pageHeroes?.brands ?? {}) },
        about: { ...base.pageHeroes.about, ...(incoming.pageHeroes?.about ?? {}) },
        contact: { ...base.pageHeroes.contact, ...(incoming.pageHeroes?.contact ?? {}) },
        clients: { ...base.pageHeroes.clients, ...(incoming.pageHeroes?.clients ?? {}) },
      },
      aboutPage: { ...base.aboutPage, ...(incoming.aboutPage ?? {}) },
    };

    await upsertSettingsInSupabase(merged);
    return merged;
  }

  const db = getLocalDb();
  const merged = mergeSettingsWithDefaults({
    ...db.settings,
    ...incoming,
    company: { ...db.settings.company, ...(incoming.company ?? {}) },
    homeHero: { ...db.settings.homeHero, ...(incoming.homeHero ?? {}) },
    watchStory: { ...db.settings.watchStory, ...(incoming.watchStory ?? {}) },
    whoWeAre: { ...db.settings.whoWeAre, ...(incoming.whoWeAre ?? {}) },
    ecosystemSection: { ...db.settings.ecosystemSection, ...(incoming.ecosystemSection ?? {}) },
    whyChooseUs: { ...db.settings.whyChooseUs, ...(incoming.whyChooseUs ?? {}) },
    workflowSection: { ...db.settings.workflowSection, ...(incoming.workflowSection ?? {}) },
    clientsSection: { ...db.settings.clientsSection, ...(incoming.clientsSection ?? {}) },
    feedbacksSection: { ...db.settings.feedbacksSection, ...(incoming.feedbacksSection ?? {}) },
    enquiryForm: { ...db.settings.enquiryForm, ...(incoming.enquiryForm ?? {}) },
    whatsapp: { ...db.settings.whatsapp, ...(incoming.whatsapp ?? {}) },
    socials: Array.isArray(incoming.socials) ? incoming.socials : db.settings.socials,
    pageHeroes: {
      news: { ...db.settings.pageHeroes.news, ...(incoming.pageHeroes?.news ?? {}) },
      brands: { ...db.settings.pageHeroes.brands, ...(incoming.pageHeroes?.brands ?? {}) },
      about: { ...db.settings.pageHeroes.about, ...(incoming.pageHeroes?.about ?? {}) },
      contact: { ...db.settings.pageHeroes.contact, ...(incoming.pageHeroes?.contact ?? {}) },
      clients: { ...db.settings.pageHeroes.clients, ...(incoming.pageHeroes?.clients ?? {}) },
    },
    aboutPage: { ...db.settings.aboutPage, ...(incoming.aboutPage ?? {}) },
  });
  persistLocalDb({ ...db, settings: merged });
  return merged;
}

export async function saveBrand(brand: CmsBrandEntity): Promise<CmsBrandEntity> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('brands');
    await upsertBrandInSupabase(brand);
    return brand;
  }

  const db = getLocalDb();
  const idx = db.brands.findIndex((b) => b.id === brand.id);
  const nextBrands = [...db.brands];
  if (idx >= 0) nextBrands[idx] = brand;
  else nextBrands.push(brand);
  persistLocalDb({ ...db, brands: nextBrands });
  return brand;
}

export async function deleteBrand(id: string): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('brands');
    await deleteBrandInSupabase(id);
    return;
  }

  const db = getLocalDb();
  persistLocalDb({ ...db, brands: db.brands.filter((b) => b.id !== id) });
}

export async function saveBrandCategory(cat: BrandCategoryEntity): Promise<BrandCategoryEntity> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('brand_categories');
    await upsertBrandCategoryInSupabase(cat);
    return cat;
  }

  const db = getLocalDb();
  const idx = db.brandCategories.findIndex((c) => c.id === cat.id);
  const next = [...db.brandCategories];
  if (idx >= 0) next[idx] = cat;
  else next.push(cat);
  persistLocalDb({ ...db, brandCategories: next });
  return cat;
}

export async function deleteBrandCategory(id: string): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('brand_categories');
    await deleteBrandCategoryInSupabase(id);
    return;
  }

  const db = getLocalDb();
  persistLocalDb({ ...db, brandCategories: db.brandCategories.filter((c) => c.id !== id) });
}

export async function saveNewsArticle(article: CmsNewsArticle): Promise<CmsNewsArticle> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('news_articles');
    await upsertNewsInSupabase(article);
    return article;
  }

  const db = getLocalDb();
  const idx = db.news.findIndex((n) => n.id === article.id);
  const next = [...db.news];
  if (idx >= 0) next[idx] = article;
  else next.unshift(article);
  persistLocalDb({ ...db, news: next });
  return article;
}

export async function deleteNewsArticle(id: string): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('news_articles');
    await deleteNewsInSupabase(id);
    return;
  }

  const db = getLocalDb();
  persistLocalDb({ ...db, news: db.news.filter((n) => n.id !== id) });
}

export async function saveNewsCategory(cat: NewsCategoryEntity): Promise<NewsCategoryEntity> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('news_categories');
    await upsertNewsCategoryInSupabase(cat);
    return cat;
  }

  const db = getLocalDb();
  const idx = db.newsCategories.findIndex((c) => c.id === cat.id);
  const next = [...db.newsCategories];
  if (idx >= 0) next[idx] = cat;
  else next.push(cat);
  persistLocalDb({ ...db, newsCategories: next });
  return cat;
}

export async function deleteNewsCategory(id: string): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('news_categories');
    await deleteNewsCategoryInSupabase(id);
    return;
  }

  const db = getLocalDb();
  persistLocalDb({ ...db, newsCategories: db.newsCategories.filter((c) => c.id !== id) });
}

export async function saveClient(client: ClientEntity): Promise<ClientEntity> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('clients');
    await upsertClientInSupabase(client);
    return client;
  }

  const db = getLocalDb();
  const idx = db.clients.findIndex((c) => c.id === client.id);
  const next = [...db.clients];
  if (idx >= 0) next[idx] = client;
  else next.push(client);
  persistLocalDb({ ...db, clients: next });
  return client;
}

export async function deleteClient(id: string): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('clients');
    await deleteClientInSupabase(id);
    return;
  }

  const db = getLocalDb();
  persistLocalDb({ ...db, clients: db.clients.filter((c) => c.id !== id) });
}

export async function saveFeedback(fb: FeedbackEntity): Promise<FeedbackEntity> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('feedbacks');
    await upsertFeedbackInSupabase(fb);
    return fb;
  }

  const db = getLocalDb();
  const idx = db.feedbacks.findIndex((f) => f.id === fb.id);
  const next = [...db.feedbacks];
  if (idx >= 0) next[idx] = fb;
  else next.push(fb);
  persistLocalDb({ ...db, feedbacks: next });
  return fb;
}

export async function deleteFeedback(id: string): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('feedbacks');
    await deleteFeedbackInSupabase(id);
    return;
  }

  const db = getLocalDb();
  persistLocalDb({ ...db, feedbacks: db.feedbacks.filter((f) => f.id !== id) });
}

export async function savePageSeo(record: PageSeoRecord): Promise<PageSeoRecord> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('page_seo');
    await upsertPageSeoInSupabase(record);
    return record;
  }

  const db = getLocalDb();
  const idx = db.pageSeo.findIndex((s) => s.id === record.id);
  const next = [...db.pageSeo];
  if (idx >= 0) next[idx] = record;
  else next.push(record);
  persistLocalDb({ ...db, pageSeo: next });
  return record;
}

export async function deletePageSeo(id: string): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await ensureTableSeededIfStrictlyEmpty('page_seo');
    await deletePageSeoInSupabase(id);
    return;
  }

  const db = getLocalDb();
  persistLocalDb({ ...db, pageSeo: db.pageSeo.filter((s) => s.id !== id) });
}

export async function createEnquiry(enquiry: EnquiryRecord): Promise<EnquiryRecord> {
  if (getServerSupabaseConfig()) {
    await insertEnquiryInSupabase(enquiry);
    return enquiry;
  }
  const db = getLocalDb();
  persistLocalDb({ ...db, enquiries: [enquiry, ...db.enquiries] });
  return enquiry;
}

export async function updateEnquiry(
  id: string,
  patch: { status?: EnquiryStatus; notes?: string }
): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await updateEnquiryInSupabase(id, patch);
    return;
  }
  const db = getLocalDb();
  const next = db.enquiries.map((e) =>
    e.id === id
      ? {
          ...e,
          status: patch.status ?? e.status,
          notes: typeof patch.notes === 'string' ? patch.notes : e.notes,
          updatedAtIso: new Date().toISOString(),
        }
      : e
  );
  persistLocalDb({ ...db, enquiries: next });
}

export async function deleteEnquiry(id: string): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await deleteEnquiryInSupabase(id);
    return;
  }
  const db = getLocalDb();
  persistLocalDb({ ...db, enquiries: db.enquiries.filter((e) => e.id !== id) });
}

export async function seedEmptyTablesOnly(): Promise<{ seededTables: string[] }> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    return seedEmptyTablesOnlyInSupabase(buildDefaultPublicCmsData());
  }
  return { seededTables: [] };
}

/* -------------------------------------------------------------------------- */
/* MEDIA STORAGE (PERMANENT SUPABASE ON NETLIFY; LOCAL DISK ONLY IN DEV)      */
/* -------------------------------------------------------------------------- */

export async function uploadMediaAsset(params: {
  buffer: Buffer;
  originalName?: string;
  folder?: string;
}): Promise<MediaAssetItem> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    return uploadPermanentMediaToSupabase(params);
  }

  // Strictly local development fallback (never reachable on Netlify / AWS Lambda)
  const verified = detectVerifiedImageType(params.buffer);
  if (!verified) {
    throw new Error('Invalid image format. Only PNG, JPG/JPEG, WEBP, and GIF are allowed.');
  }
  if (params.buffer.length > 4.5 * 1024 * 1024) {
    throw new Error('Image is too large. Maximum file size is 4.5 MB.');
  }

  const folder = sanitizeUploadFolder(params.folder);
  const safeBase =
    String(params.originalName || 'media')
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'image';

  const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase}.${verified.ext}`;
  const folderDir = path.resolve(LOCAL_UPLOADS_DIR, folder);
  if (!folderDir.startsWith(LOCAL_UPLOADS_DIR + path.sep) && folderDir !== LOCAL_UPLOADS_DIR) {
    throw new Error('Invalid upload folder.');
  }
  if (!fs.existsSync(folderDir)) {
    fs.mkdirSync(folderDir, { recursive: true });
  }
  const targetFile = path.resolve(folderDir, uniqueName);
  if (!targetFile.startsWith(folderDir + path.sep)) {
    throw new Error('Invalid upload filename.');
  }
  fs.writeFileSync(targetFile, params.buffer);

  const relPath = `${folder}/${uniqueName}`;
  return {
    id: relPath,
    name: uniqueName,
    path: relPath,
    url: `/uploads/${relPath}`,
    folder,
    sizeBytes: params.buffer.length,
    mimeType: verified.mimeType,
    createdAtIso: new Date().toISOString(),
  };
}

export async function listMediaAssets(): Promise<MediaAssetItem[]> {
  if (getServerSupabaseConfig()) {
    return listSupabaseMediaAssets();
  }
  if (isServerlessRuntime() || !fs.existsSync(LOCAL_UPLOADS_DIR)) {
    return [];
  }

  const items: MediaAssetItem[] = [];
  const walk = (dir: string, folderName: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, entry.name);
      } else if (entry.isFile()) {
        const stat = fs.statSync(full);
        const rel = folderName ? `${folderName}/${entry.name}` : entry.name;
        items.push({
          id: rel,
          name: entry.name,
          path: rel,
          url: `/uploads/${rel}`,
          folder: folderName || 'general',
          sizeBytes: stat.size,
          createdAtIso: stat.mtime.toISOString(),
        });
      }
    }
  };
  walk(LOCAL_UPLOADS_DIR, '');
  return items.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
}

export async function deleteMediaAsset(assetPath: string): Promise<void> {
  const mode = assertPersistentWriteMode();
  if (mode === 'supabase') {
    await deleteSupabaseMediaAsset(assetPath);
    return;
  }

  const normalized = assetPath.replace(/^\/+/, '');
  const resolved = path.resolve(LOCAL_UPLOADS_DIR, normalized);
  if (!resolved.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid media path.');
  }
  if (fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
}
