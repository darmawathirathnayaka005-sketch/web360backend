import crypto from 'crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  BrandCategoryEntity,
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

export const DEFAULT_SUPABASE_URL = 'https://sxcjzmturppwznspfeti.supabase.co';
export const DEFAULT_SUPABASE_BUCKET = '360';

const PLACEHOLDER_RE = /^(my_|your_|replace_|change_me|todo|placeholder)/i;

export function isServerlessRuntime(): boolean {
  return Boolean(
    process.env.NETLIFY ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT ||
      process.env.VERCEL
  );
}

export function sanitizeSupabaseBucketName(rawBucket: string | undefined): string {
  const value = (rawBucket || '').trim();
  if (
    !value ||
    PLACEHOLDER_RE.test(value) ||
    /^https?:\/\//i.test(value) ||
    value.includes('/') ||
    value.includes(' ')
  ) {
    return DEFAULT_SUPABASE_BUCKET;
  }
  return value;
}

export function getResolvedSupabaseUrl(): string {
  const envUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl) && !PLACEHOLDER_RE.test(envUrl)) {
    return envUrl;
  }
  return DEFAULT_SUPABASE_URL;
}

export function getResolvedSupabaseBucket(): string {
  const envBucket =
    process.env.SUPABASE_STORAGE_BUCKET || process.env.VITE_SUPABASE_STORAGE_BUCKET || '';
  return sanitizeSupabaseBucketName(envBucket);
}

export type SupabaseKeyKind =
  | 'secret'
  | 'service_role_jwt'
  | 'publishable'
  | 'anon_jwt'
  | 'missing'
  | 'unknown';

export function inspectSupabaseKeyKind(rawKey: string | undefined): SupabaseKeyKind {
  const key = (rawKey || '').trim();
  if (!key || PLACEHOLDER_RE.test(key)) return 'missing';
  if (/^sb_secret_/i.test(key)) return 'secret';
  if (/^sb_publishable_/i.test(key)) return 'publishable';

  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf8')
      ) as Record<string, unknown>;
      if (payload.role === 'service_role') return 'service_role_jwt';
      if (payload.role === 'anon') return 'anon_jwt';
    } catch {
      // fall through
    }
  }
  return 'unknown';
}

export function isPublishableOrAnonKey(key: string | undefined): boolean {
  const kind = inspectSupabaseKeyKind(key);
  return kind === 'publishable' || kind === 'anon_jwt';
}

export interface ServerSupabaseConfig {
  url: string;
  apiKey: string;
  hasWriteSecretKey: boolean;
  bucket: string;
}

/**
 * Returns the server-side Supabase write configuration ONLY when a real server secret key
 * (`sb_secret_*` or `service_role` JWT — NEVER `sb_publishable_*` or `anon` JWT) is configured.
 */
export function getServerSupabaseConfig(): ServerSupabaseConfig | null {
  const url = getResolvedSupabaseUrl();
  const rawSecret = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  const kind = inspectSupabaseKeyKind(rawSecret);

  if (
    !url ||
    !/^https?:\/\//i.test(url) ||
    kind === 'missing' ||
    kind === 'publishable' ||
    kind === 'anon_jwt'
  ) {
    return null;
  }

  return {
    url,
    apiKey: rawSecret,
    hasWriteSecretKey: true,
    bucket: getResolvedSupabaseBucket(),
  };
}

let cachedClient: SupabaseClient | null = null;
let cachedClientKey = '';

export function getSupabaseServerClient(): SupabaseClient | null {
  const cfg = getServerSupabaseConfig();
  if (!cfg) return null;

  const sig = `${cfg.url}|${cfg.apiKey.slice(0, 12)}|${cfg.apiKey.length}`;
  if (cachedClient && cachedClientKey === sig) {
    return cachedClient;
  }

  cachedClient = createClient(cfg.url, cfg.apiKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        'X-Client-Info': '360-management-cms-backend/2.0',
      },
    },
  });
  cachedClientKey = sig;
  return cachedClient;
}

function assertSupabaseClient(): { supabase: SupabaseClient; config: ServerSupabaseConfig } {
  const config = getServerSupabaseConfig();
  const supabase = getSupabaseServerClient();
  if (!config || !supabase) {
    const rawSecret = (
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      ''
    ).trim();
    if (isPublishableOrAnonKey(rawSecret)) {
      throw new Error(
        'Invalid Supabase key: SUPABASE_SECRET_KEY is set to a Publishable/Anon key. Replace it in Netlify with your Supabase Secret key (sb_secret_... or service_role key).'
      );
    }
    throw new Error(
      'Database connection is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY (sb_secret_... / service_role) in Netlify Environment Variables.'
    );
  }
  return { supabase, config };
}

/* -------------------------------------------------------------------------- */
/* ROW MAPPERS (BIDIRECTIONAL, LOSS-FREE)                                     */
/* -------------------------------------------------------------------------- */

export function fromBrandRow(r: Record<string, unknown>, idx: number): CmsBrandEntity {
  const group =
    r.brand_group === 'creative' ? 'creative' : r.brand_group === 'corporate' ? 'corporate' : 'other';
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    cardTitle: String(r.card_title || String(r.name).toUpperCase()),
    cardSubtitle: String(r.card_subtitle || r.short_category || 'Business Solutions'),
    shortCategory: String(r.short_category || r.card_subtitle || 'Specialized Solutions'),
    brandGroup: group,
    categoryId: String(r.category_id || group || 'corporate'),
    tagline: String(r.tagline || ''),
    summary: String(r.summary || ''),
    overview: String(r.overview || ''),
    capabilities: Array.isArray(r.capabilities) ? (r.capabilities as CmsBrandEntity['capabilities']) : [],
    keyOutcomes: Array.isArray(r.key_outcomes) ? (r.key_outcomes as string[]) : [],
    idealFor: Array.isArray(r.ideal_for) ? (r.ideal_for as string[]) : [],
    accentTint: String(r.accent_tint || '#E51B2A'),
    logoLightUrl: r.logo_light_url ? String(r.logo_light_url) : undefined,
    logoDarkUrl: r.logo_dark_url ? String(r.logo_dark_url) : undefined,
    bannerImage: {
      src: String(r.banner_image_url || '/assets/images/journal-corporate-overview.jpg'),
      alt: String(r.banner_image_alt || `${String(r.name)} banner`),
      focalPointClass: String(r.banner_focal_point || 'object-center'),
    },
    gallery: Array.isArray(r.gallery) ? (r.gallery as CmsBrandEntity['gallery']) : [],
    seo: r.seo && typeof r.seo === 'object' ? (r.seo as CmsBrandEntity['seo']) : {},
    displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
    isActive: r.is_active !== false,
  };
}

export function toBrandRow(brand: CmsBrandEntity): Record<string, unknown> {
  return {
    id: brand.id,
    slug: brand.slug,
    name: brand.name,
    card_title: brand.cardTitle,
    card_subtitle: brand.cardSubtitle,
    short_category: brand.shortCategory,
    brand_group: brand.brandGroup,
    category_id: brand.categoryId || brand.brandGroup || 'corporate',
    tagline: brand.tagline,
    summary: brand.summary,
    overview: brand.overview,
    capabilities: brand.capabilities || [],
    key_outcomes: brand.keyOutcomes || [],
    ideal_for: brand.idealFor || [],
    accent_tint: brand.accentTint || '#E51B2A',
    logo_light_url: brand.logoLightUrl || null,
    logo_dark_url: brand.logoDarkUrl || null,
    banner_image_url: brand.bannerImage?.src || '/assets/images/journal-corporate-overview.jpg',
    banner_image_alt: brand.bannerImage?.alt || `${brand.name} banner`,
    banner_focal_point: brand.bannerImage?.focalPointClass || 'object-center',
    gallery: brand.gallery || [],
    seo: brand.seo || {},
    display_order: typeof brand.displayOrder === 'number' ? brand.displayOrder : 1,
    is_active: brand.isActive !== false,
    updated_at: new Date().toISOString(),
  };
}

export function fromNewsRow(r: Record<string, unknown>): CmsNewsArticle {
  const rawSeo =
    r.seo && typeof r.seo === 'object' ? { ...(r.seo as Record<string, unknown>) } : {};
  const embeddedLogo =
    typeof rawSeo._logoUrl === 'string' && rawSeo._logoUrl.trim()
      ? rawSeo._logoUrl.trim()
      : undefined;
  delete rawSeo._logoUrl;

  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    category: String(r.category || 'Corporate Structure'),
    divisionName: String(r.division_name || '360 Management'),
    brandId: String(r.brand_id || '360'),
    logoUrl: embeddedLogo,
    publishedAt: String(r.published_at || new Date().toISOString().slice(0, 10)),
    publishedLabel: String(r.published_label || 'Official Group Briefing'),
    readTime: String(r.read_time || '3 min read'),
    isSampleEntry: Boolean(r.is_sample_entry),
    isPublished: r.is_published !== false,
    coverImage: {
      src: String(r.cover_image_url || '/assets/images/journal-corporate-overview.jpg'),
      alt: String(r.cover_image_alt || String(r.title)),
      focalPointClass: String(r.cover_focal_point || 'object-center'),
    },
    shortIntro: String(r.short_intro || ''),
    content: Array.isArray(r.content) ? (r.content as string[]) : [],
    keyHighlights: Array.isArray(r.key_highlights) ? (r.key_highlights as string[]) : [],
    gallery: Array.isArray(r.gallery) ? (r.gallery as CmsNewsArticle['gallery']) : [],
    relatedSlugs: Array.isArray(r.related_slugs) ? (r.related_slugs as string[]) : [],
    seo: rawSeo as CmsNewsArticle['seo'],
  };
}

export function toNewsRow(article: CmsNewsArticle): Record<string, unknown> {
  const seoWithLogo: Record<string, unknown> = { ...(article.seo || {}) };
  if (article.logoUrl && article.logoUrl.trim()) {
    seoWithLogo._logoUrl = article.logoUrl.trim();
  } else {
    delete seoWithLogo._logoUrl;
  }

  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    category: article.category || 'Corporate Structure',
    division_name: article.divisionName || '360 Management',
    brand_id: article.brandId || '360',
    published_at: article.publishedAt || new Date().toISOString().slice(0, 10),
    published_label: article.publishedLabel || 'Official Group Briefing',
    read_time: article.readTime || '3 min read',
    is_sample_entry: Boolean(article.isSampleEntry),
    is_published: article.isPublished !== false,
    cover_image_url: article.coverImage?.src || '/assets/images/journal-corporate-overview.jpg',
    cover_image_alt: article.coverImage?.alt || article.title,
    cover_focal_point: article.coverImage?.focalPointClass || 'object-center',
    short_intro: article.shortIntro || '',
    content: article.content || [],
    key_highlights: article.keyHighlights || [],
    gallery: article.gallery || [],
    related_slugs: article.relatedSlugs || [],
    seo: seoWithLogo,
    updated_at: new Date().toISOString(),
  };
}

export function fromClientRow(r: Record<string, unknown>, idx: number): ClientEntity {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    subtitle: r.subtitle ? String(r.subtitle) : '',
    accentColor: String(r.accent_color || '#1c4779'),
    logoUrl: r.logo_url ? String(r.logo_url) : undefined,
    websiteUrl: r.website_url ? String(r.website_url) : undefined,
    displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
    isActive: r.is_active !== false,
  };
}

export function toClientRow(client: ClientEntity): Record<string, unknown> {
  return {
    id: client.id,
    slug: client.slug,
    name: client.name,
    subtitle: client.subtitle || '',
    accent_color: client.accentColor || '#1c4779',
    logo_url: client.logoUrl || null,
    website_url: client.websiteUrl || null,
    display_order: typeof client.displayOrder === 'number' ? client.displayOrder : 1,
    is_active: client.isActive !== false,
    updated_at: new Date().toISOString(),
  };
}

export function fromFeedbackRow(r: Record<string, unknown>, idx: number): FeedbackEntity {
  return {
    id: String(r.id),
    company: String(r.company),
    quote: String(r.quote),
    author: String(r.author),
    role: String(r.role || 'Client Partner'),
    initials: String(r.initials || 'CM'),
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
    isActive: r.is_active !== false,
  };
}

export function toFeedbackRow(fb: FeedbackEntity): Record<string, unknown> {
  return {
    id: fb.id,
    company: fb.company,
    quote: fb.quote,
    author: fb.author,
    role: fb.role || 'Client Partner',
    initials: fb.initials || 'CM',
    avatar_url: fb.avatarUrl || null,
    display_order: typeof fb.displayOrder === 'number' ? fb.displayOrder : 1,
    is_active: fb.isActive !== false,
    updated_at: new Date().toISOString(),
  };
}

export function fromSeoRow(r: Record<string, unknown>): PageSeoRecord {
  return {
    id: String(r.id),
    routePath: String(r.route_path),
    pageLabel: String(r.page_label || r.route_path),
    metaTitle: r.meta_title ? String(r.meta_title) : '',
    metaDescription: r.meta_description ? String(r.meta_description) : '',
    ogTitle: r.og_title ? String(r.og_title) : '',
    ogDescription: r.og_description ? String(r.og_description) : '',
    ogImageUrl: r.og_image_url ? String(r.og_image_url) : undefined,
    keywords: r.keywords ? String(r.keywords) : '',
    canonicalPath: r.canonical_path ? String(r.canonical_path) : String(r.route_path),
    robots: r.robots ? String(r.robots) : 'index, follow',
  };
}

export function toSeoRow(record: PageSeoRecord): Record<string, unknown> {
  return {
    id: record.id,
    route_path: record.routePath,
    page_label: record.pageLabel || record.routePath,
    meta_title: record.metaTitle || '',
    meta_description: record.metaDescription || '',
    og_title: record.ogTitle || '',
    og_description: record.ogDescription || '',
    og_image_url: record.ogImageUrl || null,
    keywords: record.keywords || '',
    canonical_path: record.canonicalPath || record.routePath,
    robots: record.robots || 'index, follow',
    updated_at: new Date().toISOString(),
  };
}

export function fromEnquiryRow(r: Record<string, unknown>): EnquiryRecord {
  const validStatus: EnquiryStatus =
    r.status === 'in_progress' || r.status === 'resolved' || r.status === 'archived'
      ? r.status
      : 'new';
  return {
    id: String(r.id),
    referenceId: String(r.reference_id || r.id),
    fullName: String(r.full_name || ''),
    companyName: String(r.company_name || ''),
    corporateEmail: String(r.corporate_email || ''),
    phoneNumber: String(r.phone_number || ''),
    interestedService: String(r.interested_service || ''),
    message: String(r.message || ''),
    status: validStatus,
    notes: String(r.notes || ''),
    source: String(r.source || '360-management-web'),
    submittedAtIso: String(r.submitted_at || r.created_at || new Date().toISOString()),
    updatedAtIso: String(r.updated_at || r.submitted_at || new Date().toISOString()),
  };
}

/* -------------------------------------------------------------------------- */
/* DIRECT SUPABASE READS (NEVER WRITES DEFAULTS ON COLD START!)               */
/* -------------------------------------------------------------------------- */

export interface SupabaseSnapshotResult {
  partialPublic: Partial<CmsPublicData>;
  enquiries: EnquiryRecord[];
  tableCounts: {
    hasGlobalSettings: boolean;
    brandCategories: number;
    brands: number;
    newsCategories: number;
    news: number;
    clients: number;
    feedbacks: number;
    pageSeo: number;
  };
}

export async function readFullCmsFromSupabase(
  includeDraftsAndEnquiries: boolean
): Promise<SupabaseSnapshotResult | null> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return null;

  const brandsQuery = includeDraftsAndEnquiries
    ? supabase.from('brands').select('*').order('display_order', { ascending: true })
    : supabase
        .from('brands')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

  const newsQuery = includeDraftsAndEnquiries
    ? supabase.from('news_articles').select('*').order('published_at', { ascending: false })
    : supabase
        .from('news_articles')
        .select('*')
        .eq('is_published', true)
        .order('published_at', { ascending: false });

  const clientsQuery = includeDraftsAndEnquiries
    ? supabase.from('clients').select('*').order('display_order', { ascending: true })
    : supabase
        .from('clients')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

  const feedbacksQuery = includeDraftsAndEnquiries
    ? supabase.from('feedbacks').select('*').order('display_order', { ascending: true })
    : supabase
        .from('feedbacks')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

  const [
    settingsRes,
    brandCatsRes,
    brandsRes,
    newsCatsRes,
    newsRes,
    clientsRes,
    feedbacksRes,
    seoRes,
    enquiriesRes,
  ] = await Promise.all([
    supabase.from('cms_settings').select('id, settings, updated_at').eq('id', 'global').maybeSingle(),
    supabase.from('brand_categories').select('*').order('display_order', { ascending: true }),
    brandsQuery,
    supabase.from('news_categories').select('*').order('display_order', { ascending: true }),
    newsQuery,
    clientsQuery,
    feedbacksQuery,
    supabase.from('page_seo').select('*').order('route_path', { ascending: true }),
    includeDraftsAndEnquiries
      ? supabase.from('corporate_enquiries').select('*').order('submitted_at', { ascending: false })
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (settingsRes.error && brandsRes.error && newsRes.error) {
    throw new Error(
      `Failed to read CMS tables from Supabase: ${settingsRes.error.message || brandsRes.error.message}`
    );
  }

  const partialPublic: Partial<CmsPublicData> = {};

  if (settingsRes.data?.settings && typeof settingsRes.data.settings === 'object') {
    partialPublic.settings = settingsRes.data.settings as SiteSettings;
    if (settingsRes.data.updated_at) {
      partialPublic.updatedAtIso = String(settingsRes.data.updated_at);
    }
  }

  if (!brandCatsRes.error && Array.isArray(brandCatsRes.data) && brandCatsRes.data.length > 0) {
    partialPublic.brandCategories = brandCatsRes.data.map((r, idx): BrandCategoryEntity => ({
      id: String(r.id),
      slug: String(r.slug),
      label: String(r.label),
      displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
    }));
  }

  if (!brandsRes.error && Array.isArray(brandsRes.data) && brandsRes.data.length > 0) {
    partialPublic.brands = brandsRes.data.map((r, idx) =>
      fromBrandRow(r as Record<string, unknown>, idx)
    );
  }

  if (!newsCatsRes.error && Array.isArray(newsCatsRes.data) && newsCatsRes.data.length > 0) {
    partialPublic.newsCategories = newsCatsRes.data.map((r, idx): NewsCategoryEntity => ({
      id: String(r.id),
      slug: String(r.slug),
      label: String(r.label),
      displayOrder: typeof r.display_order === 'number' ? r.display_order : idx + 1,
    }));
  }

  if (!newsRes.error && Array.isArray(newsRes.data) && newsRes.data.length > 0) {
    partialPublic.news = newsRes.data.map((r) => fromNewsRow(r as Record<string, unknown>));
  }

  if (!clientsRes.error && Array.isArray(clientsRes.data) && clientsRes.data.length > 0) {
    partialPublic.clients = clientsRes.data.map((r, idx) =>
      fromClientRow(r as Record<string, unknown>, idx)
    );
  }

  if (!feedbacksRes.error && Array.isArray(feedbacksRes.data) && feedbacksRes.data.length > 0) {
    partialPublic.feedbacks = feedbacksRes.data.map((r, idx) =>
      fromFeedbackRow(r as Record<string, unknown>, idx)
    );
  }

  if (!seoRes.error && Array.isArray(seoRes.data) && seoRes.data.length > 0) {
    partialPublic.pageSeo = seoRes.data.map((r) => fromSeoRow(r as Record<string, unknown>));
  }

  const enquiries: EnquiryRecord[] =
    includeDraftsAndEnquiries && !enquiriesRes.error && Array.isArray(enquiriesRes.data)
      ? enquiriesRes.data.map((r) => fromEnquiryRow(r as Record<string, unknown>))
      : [];

  return {
    partialPublic,
    enquiries,
    tableCounts: {
      hasGlobalSettings: Boolean(settingsRes.data?.settings),
      brandCategories: Array.isArray(brandCatsRes.data) ? brandCatsRes.data.length : 0,
      brands: Array.isArray(brandsRes.data) ? brandsRes.data.length : 0,
      newsCategories: Array.isArray(newsCatsRes.data) ? newsCatsRes.data.length : 0,
      news: Array.isArray(newsRes.data) ? newsRes.data.length : 0,
      clients: Array.isArray(clientsRes.data) ? clientsRes.data.length : 0,
      feedbacks: Array.isArray(feedbacksRes.data) ? feedbacksRes.data.length : 0,
      pageSeo: Array.isArray(seoRes.data) ? seoRes.data.length : 0,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* ATOMIC SINGLE-ROW WRITES (ZERO DESTRUCTIVE FULL-TABLE OVERWRITES!)         */
/* -------------------------------------------------------------------------- */

export async function touchGlobalUpdatedAtInSupabase(): Promise<void> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return;
  const nowIso = new Date().toISOString();
  await supabase.from('cms_settings').update({ updated_at: nowIso }).eq('id', 'global');
}

export async function upsertSettingsInSupabase(settings: SiteSettings): Promise<string> {
  const { supabase } = assertSupabaseClient();
  const nowIso = new Date().toISOString();
  const { error } = await supabase.from('cms_settings').upsert(
    {
      id: 'global',
      settings,
      updated_at: nowIso,
    },
    { onConflict: 'id' }
  );
  if (error) {
    throw new Error(`Could not save site settings to Supabase: ${error.message}`);
  }
  return nowIso;
}

export async function upsertBrandInSupabase(brand: CmsBrandEntity): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('brands').upsert(toBrandRow(brand), { onConflict: 'id' });
  if (error) {
    throw new Error(`Could not save brand to Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function deleteBrandInSupabase(id: string): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('brands').delete().eq('id', id);
  if (error) {
    throw new Error(`Could not delete brand from Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function upsertBrandCategoryInSupabase(cat: BrandCategoryEntity): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('brand_categories').upsert(
    {
      id: cat.id,
      slug: cat.slug,
      label: cat.label,
      display_order: cat.displayOrder,
    },
    { onConflict: 'id' }
  );
  if (error) {
    throw new Error(`Could not save brand category to Supabase: ${error.message}`);
  }
}

export async function deleteBrandCategoryInSupabase(id: string): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('brand_categories').delete().eq('id', id);
  if (error) {
    throw new Error(`Could not delete brand category from Supabase: ${error.message}`);
  }
}

export async function upsertNewsInSupabase(article: CmsNewsArticle): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase
    .from('news_articles')
    .upsert(toNewsRow(article), { onConflict: 'id' });
  if (error) {
    throw new Error(`Could not save news article to Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function deleteNewsInSupabase(id: string): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('news_articles').delete().eq('id', id);
  if (error) {
    throw new Error(`Could not delete news article from Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function upsertNewsCategoryInSupabase(cat: NewsCategoryEntity): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('news_categories').upsert(
    {
      id: cat.id,
      slug: cat.slug,
      label: cat.label,
      display_order: cat.displayOrder,
    },
    { onConflict: 'id' }
  );
  if (error) {
    throw new Error(`Could not save news category to Supabase: ${error.message}`);
  }
}

export async function deleteNewsCategoryInSupabase(id: string): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('news_categories').delete().eq('id', id);
  if (error) {
    throw new Error(`Could not delete news category from Supabase: ${error.message}`);
  }
}

export async function upsertClientInSupabase(client: ClientEntity): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase
    .from('clients')
    .upsert(toClientRow(client), { onConflict: 'id' });
  if (error) {
    throw new Error(`Could not save client to Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function deleteClientInSupabase(id: string): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('clients').delete().eq('id', id);
  if (error) {
    throw new Error(`Could not delete client from Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function upsertFeedbackInSupabase(fb: FeedbackEntity): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase
    .from('feedbacks')
    .upsert(toFeedbackRow(fb), { onConflict: 'id' });
  if (error) {
    throw new Error(`Could not save feedback to Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function deleteFeedbackInSupabase(id: string): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('feedbacks').delete().eq('id', id);
  if (error) {
    throw new Error(`Could not delete feedback from Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function upsertPageSeoInSupabase(record: PageSeoRecord): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('page_seo').upsert(toSeoRow(record), { onConflict: 'id' });
  if (error) {
    throw new Error(`Could not save SEO page record to Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function deletePageSeoInSupabase(id: string): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('page_seo').delete().eq('id', id);
  if (error) {
    throw new Error(`Could not delete SEO page record from Supabase: ${error.message}`);
  }
  await touchGlobalUpdatedAtInSupabase();
}

export async function insertEnquiryInSupabase(enquiry: EnquiryRecord): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('corporate_enquiries').insert({
    id: enquiry.id,
    reference_id: enquiry.referenceId,
    full_name: enquiry.fullName,
    company_name: enquiry.companyName,
    corporate_email: enquiry.corporateEmail,
    phone_number: enquiry.phoneNumber,
    interested_service: enquiry.interestedService,
    message: enquiry.message,
    status: enquiry.status,
    notes: enquiry.notes,
    source: enquiry.source,
    submitted_at: enquiry.submittedAtIso,
    updated_at: enquiry.updatedAtIso,
  });
  if (error) {
    throw new Error(`Could not save enquiry to Supabase: ${error.message}`);
  }
}

export async function updateEnquiryInSupabase(
  id: string,
  patch: { status?: EnquiryStatus; notes?: string }
): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.status) payload.status = patch.status;
  if (typeof patch.notes === 'string') payload.notes = patch.notes;
  const { error } = await supabase.from('corporate_enquiries').update(payload).eq('id', id);
  if (error) {
    throw new Error(`Could not update enquiry in Supabase: ${error.message}`);
  }
}

export async function deleteEnquiryInSupabase(id: string): Promise<void> {
  const { supabase } = assertSupabaseClient();
  const { error } = await supabase.from('corporate_enquiries').delete().eq('id', id);
  if (error) {
    throw new Error(`Could not delete enquiry from Supabase: ${error.message}`);
  }
}

/**
 * Non-destructive, explicit seed helper: ONLY inserts default rows into tables that have 0 rows.
 * Uses `ignoreDuplicates: true` so it can NEVER overwrite or delete user-added records.
 */
export async function seedEmptyTablesOnlyInSupabase(
  defaults: CmsPublicData
): Promise<{ seededTables: string[] }> {
  const { supabase } = assertSupabaseClient();
  const snapshot = await readFullCmsFromSupabase(true);
  if (!snapshot) {
    throw new Error('Could not connect to Supabase to check existing tables.');
  }

  const seededTables: string[] = [];
  const counts = snapshot.tableCounts;

  if (!counts.hasGlobalSettings) {
    await upsertSettingsInSupabase(defaults.settings);
    seededTables.push('cms_settings');
  }

  if (counts.brandCategories === 0 && defaults.brandCategories.length > 0) {
    const { error } = await supabase.from('brand_categories').upsert(
      defaults.brandCategories.map((c) => ({
        id: c.id,
        slug: c.slug,
        label: c.label,
        display_order: c.displayOrder,
      })),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (error) throw new Error(`Seed brand_categories failed: ${error.message}`);
    seededTables.push('brand_categories');
  }

  if (counts.brands === 0 && defaults.brands.length > 0) {
    const { error } = await supabase.from('brands').upsert(
      defaults.brands.map((b) => toBrandRow(b)),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (error) throw new Error(`Seed brands failed: ${error.message}`);
    seededTables.push('brands');
  }

  if (counts.newsCategories === 0 && defaults.newsCategories.length > 0) {
    const { error } = await supabase.from('news_categories').upsert(
      defaults.newsCategories.map((c) => ({
        id: c.id,
        slug: c.slug,
        label: c.label,
        display_order: c.displayOrder,
      })),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (error) throw new Error(`Seed news_categories failed: ${error.message}`);
    seededTables.push('news_categories');
  }

  if (counts.news === 0 && defaults.news.length > 0) {
    const { error } = await supabase.from('news_articles').upsert(
      defaults.news.map((n) => toNewsRow(n)),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (error) throw new Error(`Seed news_articles failed: ${error.message}`);
    seededTables.push('news_articles');
  }

  if (counts.clients === 0 && defaults.clients.length > 0) {
    const { error } = await supabase.from('clients').upsert(
      defaults.clients.map((c) => toClientRow(c)),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (error) throw new Error(`Seed clients failed: ${error.message}`);
    seededTables.push('clients');
  }

  if (counts.feedbacks === 0 && defaults.feedbacks.length > 0) {
    const { error } = await supabase.from('feedbacks').upsert(
      defaults.feedbacks.map((f) => toFeedbackRow(f)),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (error) throw new Error(`Seed feedbacks failed: ${error.message}`);
    seededTables.push('feedbacks');
  }

  if (counts.pageSeo === 0 && defaults.pageSeo.length > 0) {
    const { error } = await supabase.from('page_seo').upsert(
      defaults.pageSeo.map((s) => toSeoRow(s)),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (error) throw new Error(`Seed page_seo failed: ${error.message}`);
    seededTables.push('page_seo');
  }

  return { seededTables };
}

/* -------------------------------------------------------------------------- */
/* PERMANENT SUPABASE STORAGE MEDIA UPLOADS (ZERO EPHEMERAL /tmp FALLBACK)    */
/* -------------------------------------------------------------------------- */

export interface VerifiedImageMagic {
  ext: 'png' | 'jpg' | 'webp' | 'gif';
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
}

export function detectVerifiedImageType(buffer: Buffer): VerifiedImageMagic | null {
  if (!buffer || buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mimeType: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }

  // GIF: GIF87a or GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return { ext: 'gif', mimeType: 'image/gif' };
  }

  // WEBP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { ext: 'webp', mimeType: 'image/webp' };
  }

  return null;
}

export function sanitizeUploadFolder(rawFolder: string | undefined): string {
  const cleaned = String(rawFolder || 'general')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return cleaned || 'general';
}

export async function uploadPermanentMediaToSupabase(params: {
  buffer: Buffer;
  originalName?: string;
  folder?: string;
}): Promise<MediaAssetItem> {
  const { supabase, config } = assertSupabaseClient();

  const verified = detectVerifiedImageType(params.buffer);
  if (!verified) {
    throw new Error(
      'Invalid image format. Only PNG, JPG/JPEG, WEBP, and GIF image files are allowed.'
    );
  }

  const maxBytes = 4.5 * 1024 * 1024;
  if (params.buffer.length > maxBytes) {
    throw new Error('Image is too large. Maximum file size is 4.5 MB.');
  }

  const folder = sanitizeUploadFolder(params.folder);
  const safeBase = String(params.originalName || 'media')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'image';

  const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase}.${verified.ext}`;
  const storagePath = `${folder}/${uniqueName}`;

  const tryUpload = () =>
    supabase.storage.from(config.bucket).upload(storagePath, params.buffer, {
      contentType: verified.mimeType,
      cacheControl: '31536000',
      upsert: false,
    });

  let { error } = await tryUpload();

  // If the bucket does not exist yet and we have the secret key, create it as public and retry once
  if (error && /bucket.*not.*found/i.test(error.message) && config.hasWriteSecretKey) {
    const createRes = await supabase.storage.createBucket(config.bucket, {
      public: true,
      fileSizeLimit: 5 * 1024 * 1024,
    });
    if (!createRes.error) {
      const retry = await tryUpload();
      error = retry.error;
    }
  }

  if (error) {
    throw new Error(
      `Supabase Storage upload failed (bucket "${config.bucket}"): ${error.message}. Ensure SUPABASE_SECRET_KEY is configured and bucket "${config.bucket}" is public.`
    );
  }

  const { data: pub } = supabase.storage.from(config.bucket).getPublicUrl(storagePath);
  const publicUrl = pub?.publicUrl;
  if (!publicUrl || !/^https?:\/\//i.test(publicUrl)) {
    throw new Error('Supabase Storage did not return a valid public URL for the uploaded image.');
  }

  return {
    id: storagePath,
    name: uniqueName,
    path: storagePath,
    url: publicUrl,
    folder,
    sizeBytes: params.buffer.length,
    mimeType: verified.mimeType,
    createdAtIso: new Date().toISOString(),
  };
}

const KNOWN_MEDIA_FOLDERS = [
  'general',
  'hero',
  'brands',
  'news',
  'clients',
  'feedbacks',
  'gallery',
  'seo',
  'team',
];

export async function listSupabaseMediaAssets(): Promise<MediaAssetItem[]> {
  const supabase = getSupabaseServerClient();
  const config = getServerSupabaseConfig();
  if (!supabase || !config) return [];

  try {
    const rootRes = await supabase.storage.from(config.bucket).list('', {
      limit: 100,
      sortBy: { column: 'created_at', order: 'desc' },
    });

    const discoveredFolders = new Set<string>(KNOWN_MEDIA_FOLDERS);
    const items: MediaAssetItem[] = [];

    if (!rootRes.error && Array.isArray(rootRes.data)) {
      for (const entry of rootRes.data) {
        if (!entry.name || entry.name === '.emptyFolderPlaceholder') continue;
        // Folders in Supabase Storage list have id === null or metadata === null
        if (!entry.id || !entry.metadata) {
          discoveredFolders.add(entry.name);
        } else {
          const { data: pub } = supabase.storage.from(config.bucket).getPublicUrl(entry.name);
          items.push({
            id: entry.name,
            name: entry.name,
            path: entry.name,
            url: pub.publicUrl,
            folder: 'root',
            sizeBytes: typeof entry.metadata.size === 'number' ? entry.metadata.size : undefined,
            mimeType:
              typeof entry.metadata.mimetype === 'string' ? entry.metadata.mimetype : undefined,
            createdAtIso: entry.created_at || undefined,
          });
        }
      }
    }

    const folderLists = await Promise.all(
      Array.from(discoveredFolders).map(async (folder) => {
        const res = await supabase.storage.from(config.bucket).list(folder, {
          limit: 100,
          sortBy: { column: 'created_at', order: 'desc' },
        });
        if (res.error || !Array.isArray(res.data)) return [];
        return res.data
          .filter((e) => e.name && e.name !== '.emptyFolderPlaceholder' && Boolean(e.id))
          .map((e): MediaAssetItem => {
            const fullPath = `${folder}/${e.name}`;
            const { data: pub } = supabase.storage.from(config.bucket).getPublicUrl(fullPath);
            return {
              id: fullPath,
              name: e.name,
              path: fullPath,
              url: pub.publicUrl,
              folder,
              sizeBytes:
                e.metadata && typeof e.metadata.size === 'number' ? e.metadata.size : undefined,
              mimeType:
                e.metadata && typeof e.metadata.mimetype === 'string'
                  ? e.metadata.mimetype
                  : undefined,
              createdAtIso: e.created_at || undefined,
            };
          });
      })
    );

    for (const batch of folderLists) {
      items.push(...batch);
    }

    return items.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
  } catch {
    return [];
  }
}

export async function deleteSupabaseMediaAsset(storagePath: string): Promise<void> {
  const { supabase, config } = assertSupabaseClient();
  const normalized = storagePath.replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) {
    throw new Error('Invalid media asset path.');
  }
  const { error } = await supabase.storage.from(config.bucket).remove([normalized]);
  if (error) {
    throw new Error(`Could not delete media file from Supabase Storage: ${error.message}`);
  }
}
