import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import multer from 'multer';
import {
  createEnquiry,
  deleteBrand,
  deleteBrandCategory,
  deleteClient,
  deleteEnquiry,
  deleteFeedback,
  deleteMediaAsset,
  deleteNewsArticle,
  deleteNewsCategory,
  deletePageSeo,
  getAdminCmsState,
  getPublicCmsState,
  listMediaAssets,
  saveBrand,
  saveBrandCategory,
  saveClient,
  saveFeedback,
  saveNewsArticle,
  saveNewsCategory,
  savePageSeo,
  saveSiteSettings,
  seedEmptyTablesOnly,
  updateEnquiry,
  uploadMediaAsset,
} from './store';
import {
  authenticateAdminCredentials,
  clearSessionCookie,
  getEnvAdminEmail,
  getEnvAdminPassword,
  hashPassword,
  loadAdminUsers,
  saveAdminUsers,
  setSessionCookie,
  signSessionToken,
  toPublicUser,
  verifyActiveRequestSession,
  type StoredAdminUser,
  type VerifiedAdminSession,
} from './auth';
import { generateEnquiriesExcelBuffer } from './excelExport';
import { normalizeRoutePath, sanitizeSlug } from '../src/utils/cmsHelpers';
import type {
  BrandCategoryEntity,
  CmsBrandEntity,
  CmsNewsArticle,
  CmsUserRole,
  EnquiryStatus,
  FeedbackEntity,
  NewsCategoryEntity,
  PageSeoRecord,
  SiteSettings,
} from '../src/types/cms';
import type { ClientEntity } from '../src/data/clients';

interface AuthedRequest extends Request {
  adminSession?: VerifiedAdminSession;
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4.5 * 1024 * 1024 },
});

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const enquiryRateBucket = new Map<string, { count: number; resetAt: number }>();
const loginRateBucket = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(
  bucket: Map<string, { count: number; resetAt: number }>,
  key: string,
  maxPerMinute: number
): boolean {
  const now = Date.now();
  const entry = bucket.get(key);
  if (!entry || entry.resetAt < now) {
    bucket.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMinute) return false;
  entry.count += 1;
  return true;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = await verifyActiveRequestSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in to the CMS.' });
    return;
  }
  req.adminSession = session;
  next();
}

function requireEditorOrAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const role = req.adminSession?.role;
  if (role !== 'super_admin' && role !== 'editor') {
    res.status(403).json({ error: 'You do not have permission to modify CMS content.' });
    return;
  }
  next();
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (req.adminSession?.role !== 'super_admin') {
    res.status(403).json({ error: 'Only Super Administrators can manage CMS users.' });
    return;
  }
  next();
}

function handleRouteError(res: Response, err: unknown, fallbackMessage: string) {
  const message = err instanceof Error ? err.message : fallbackMessage;
  res.status(500).json({ error: message || fallbackMessage });
}

export function createApiApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  // 8mb JSON body limit supports clean JSON base64 image uploads (<=4.5MB raw image -> ~6MB base64)
  app.use(express.json({ limit: '8mb' }));

  /* ------------------------------------------------------------------------ */
  /* PUBLIC ROUTES (LIVE WEBSITE CONSUMPTION + ENQUIRY SUBMISSION)            */
  /* ------------------------------------------------------------------------ */

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: '360-management-cms' });
  });

  app.get('/api/cms/bootstrap', async (_req, res) => {
    try {
      const payload = await getPublicCmsState();
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch (err) {
      handleRouteError(res, err, 'Failed to load public CMS payload.');
    }
  });

  app.post('/api/enquiries', async (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(enquiryRateBucket, ip, 12)) {
      res.status(429).json({ error: 'Too many submissions. Please wait a minute and try again.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName = String(body.fullName || '').trim().slice(0, 120);
    const companyName = String(body.companyName || '').trim().slice(0, 140);
    const corporateEmail = String(body.corporateEmail || '').trim().toLowerCase().slice(0, 160);
    const phoneNumber = String(body.phoneNumber || '').trim().slice(0, 30);
    const interestedService = String(body.interestedService || '').trim().slice(0, 120);
    const message = String(body.message || '').trim().slice(0, 2000);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (companyName.length < 2) {
      res.status(400).json({ error: 'Please enter your company or organization name.' });
      return;
    }
    if (!EMAIL_REGEX.test(corporateEmail)) {
      res.status(400).json({ error: 'Please enter a valid corporate email address.' });
      return;
    }
    if (!interestedService) {
      res.status(400).json({ error: 'Please select a requirement option.' });
      return;
    }
    if (message.length < 10) {
      res.status(400).json({ error: 'Please describe your requirement (at least 10 characters).' });
      return;
    }

    const nowIso = new Date().toISOString();
    const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const referenceId = `ENQ-${Date.now().toString(36).toUpperCase()}-${randomSuffix}`;
    const id = crypto.randomUUID();

    try {
      await createEnquiry({
        id,
        referenceId,
        fullName,
        companyName,
        corporateEmail,
        phoneNumber,
        interestedService,
        message,
        status: 'new',
        notes: '',
        source: '360-management-web',
        submittedAtIso: nowIso,
        updatedAtIso: nowIso,
      });

      res.status(201).json({
        success: true,
        id,
        referenceId,
        submittedAtIso: nowIso,
        storageMode: 'backend',
      });
    } catch (err) {
      handleRouteError(res, err, 'Could not submit enquiry.');
    }
  });

  app.get('/sitemap.xml', async (_req, res) => {
    const cms = await getPublicCmsState();
    const origin = (cms.settings.company.siteOrigin || 'https://360management.lk').replace(
      /\/+$/,
      ''
    );

    const urlEntries = new Map<string, { priority: string; changefreq: string }>();
    const baseRoutes = [
      { path: '/', priority: '1.0', changefreq: 'weekly' },
      { path: '/news', priority: '0.9', changefreq: 'weekly' },
      { path: '/brands', priority: '0.9', changefreq: 'weekly' },
      { path: '/about', priority: '0.8', changefreq: 'monthly' },
      { path: '/contact', priority: '0.8', changefreq: 'monthly' },
      { path: '/clients', priority: '0.7', changefreq: 'monthly' },
    ];

    for (const r of baseRoutes) {
      urlEntries.set(r.path, { priority: r.priority, changefreq: r.changefreq });
    }
    for (const brand of cms.brands) {
      const pathStr = normalizeRoutePath(brand.seo?.canonicalPath || `/brands/${brand.slug}`);
      urlEntries.set(pathStr, { priority: '0.85', changefreq: 'monthly' });
    }
    for (const article of cms.news) {
      const pathStr = normalizeRoutePath(article.seo?.canonicalPath || `/news/${article.slug}`);
      urlEntries.set(pathStr, { priority: '0.8', changefreq: 'monthly' });
    }

    const xmlRows = Array.from(urlEntries.entries())
      .map(
        ([routePath, cfg]) => `  <url>
    <loc>${escapeXmlAttr(`${origin}${routePath}`)}</loc>
    <changefreq>${cfg.changefreq}</changefreq>
    <priority>${cfg.priority}</priority>
  </url>`
      )
      .join('\n');

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlRows}
</urlset>`);
  });

  /* ------------------------------------------------------------------------ */
  /* ADMIN AUTHENTICATION ROUTES (STATELESS HMAC SESSIONS + FIRST-RUN CLAIM)  */
  /* ------------------------------------------------------------------------ */

  app.get('/api/admin/auth/status', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const envConfigured = Boolean(getEnvAdminPassword());
      let users: StoredAdminUser[] = [];
      try {
        users = await loadAdminUsers();
      } catch {
        users = [];
      }
      const claimed = users.length > 0;
      const needsFirstRunSetup = !envConfigured && !claimed;
      const session = await verifyActiveRequestSession(req);

      res.json({
        envConfigured,
        claimed,
        needsFirstRunSetup,
        authenticated: Boolean(session),
        adminEmail: session?.email || getEnvAdminEmail(),
        adminName: session?.fullName || 'Administrator',
        adminRole: session?.role || 'super_admin',
        adminUserId: session?.userId || '',
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to check authentication status.');
    }
  });

  app.post('/api/admin/auth/setup', async (req, res) => {
    try {
      if (getEnvAdminPassword()) {
        res
          .status(409)
          .json({ error: 'Administrator credentials are already configured via environment variables.' });
        return;
      }

      const existing = await loadAdminUsers();
      if (existing.length > 0) {
        res.status(409).json({ error: 'Administrator account has already been claimed.' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const email = String(body.email || getEnvAdminEmail()).trim().toLowerCase();
      const fullName = String(body.fullName || 'Super Administrator').trim().slice(0, 80);
      const password = String(body.password || '');

      if (!EMAIL_REGEX.test(email)) {
        res.status(400).json({ error: 'Please enter a valid administrator email address.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const { salt, hash } = hashPassword(password);
      const nowIso = new Date().toISOString();
      const user: StoredAdminUser = {
        id: crypto.randomUUID(),
        email,
        fullName: fullName || 'Super Administrator',
        role: 'super_admin',
        isActive: true,
        passwordSalt: salt,
        passwordHash: hash,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };

      await saveAdminUsers([user]);

      const token = signSessionToken({
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      });
      setSessionCookie(req, res, token);

      res.status(201).json({
        authenticated: true,
        token,
        user: toPublicUser(user),
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to create initial administrator account.');
    }
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(loginRateBucket, ip, 15)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a minute.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      const verified = await authenticateAdminCredentials(email, password);
      if (!verified) {
        res.status(401).json({ error: 'Invalid email address or password.' });
        return;
      }

      const token = signSessionToken({
        userId: verified.userId,
        email: verified.email,
        fullName: verified.fullName,
        role: verified.role,
      });
      setSessionCookie(req, res, token);

      res.json({
        authenticated: true,
        token,
        user: {
          id: verified.userId,
          email: verified.email,
          fullName: verified.fullName,
          role: verified.role,
        },
      });
    } catch (err) {
      handleRouteError(res, err, 'Sign-in failed.');
    }
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  /* ------------------------------------------------------------------------ */
  /* PROTECTED ADMIN CMS ROUTES (STRICTLY ATOMIC PER-RECORD SUPABASE WRITES)  */
  /* ------------------------------------------------------------------------ */

  app.get('/api/admin/state', requireAdminAuth, async (_req, res) => {
    try {
      const state = await getAdminCmsState();
      res.setHeader('Cache-Control', 'no-store');
      res.json(state);
    } catch (err) {
      handleRouteError(res, err, 'Failed to load CMS state.');
    }
  });

  app.post('/api/admin/seed-defaults', requireAdminAuth, requireEditorOrAdmin, async (_req, res) => {
    try {
      const result = await seedEmptyTablesOnly();
      res.json({ ok: true, ...result });
    } catch (err) {
      handleRouteError(res, err, 'Failed to initialize empty tables.');
    }
  });

  app.put('/api/admin/settings', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const incoming = (req.body ?? {}) as Partial<SiteSettings>;
      const saved = await saveSiteSettings(incoming);
      res.json({ ok: true, settings: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save site settings.');
    }
  });

  /* --- BRANDS & BRAND CATEGORIES --- */

  app.post('/api/admin/brands', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<CmsBrandEntity>;
      const name = String(body.name || '').trim();
      if (!name) {
        res.status(400).json({ error: 'Brand name is required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || name, `brand-${Date.now()}`);
      const id = String(body.id || slug).trim() || `brand-${crypto.randomBytes(4).toString('hex')}`;
      const brand: CmsBrandEntity = {
        id,
        slug,
        name,
        cardTitle: String(body.cardTitle || name.toUpperCase()).trim(),
        cardSubtitle: String(body.cardSubtitle || body.shortCategory || 'Business Solutions').trim(),
        shortCategory: String(body.shortCategory || body.cardSubtitle || 'Specialized Solutions').trim(),
        brandGroup:
          body.brandGroup === 'creative'
            ? 'creative'
            : body.brandGroup === 'other'
              ? 'other'
              : 'corporate',
        categoryId: String(body.categoryId || body.brandGroup || 'corporate').trim(),
        tagline: String(body.tagline || '').trim(),
        summary: String(body.summary || '').trim(),
        overview: String(body.overview || '').trim(),
        capabilities: Array.isArray(body.capabilities) ? body.capabilities : [],
        keyOutcomes: Array.isArray(body.keyOutcomes) ? body.keyOutcomes : [],
        idealFor: Array.isArray(body.idealFor) ? body.idealFor : [],
        accentTint: String(body.accentTint || '#E51B2A'),
        logoLightUrl: body.logoLightUrl ? String(body.logoLightUrl).trim() : undefined,
        logoDarkUrl: body.logoDarkUrl ? String(body.logoDarkUrl).trim() : undefined,
        bannerImage: {
          src: String(body.bannerImage?.src || '/assets/images/journal-corporate-overview.jpg').trim(),
          alt: String(body.bannerImage?.alt || `${name} banner`).trim(),
          focalPointClass: String(body.bannerImage?.focalPointClass || 'object-center').trim(),
        },
        gallery: Array.isArray(body.gallery) ? body.gallery : [],
        seo: body.seo ?? {},
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : 10,
        isActive: body.isActive !== false,
      };
      const saved = await saveBrand(brand);
      res.status(201).json({ ok: true, brand: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save brand.');
    }
  });

  app.put('/api/admin/brands/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const body = (req.body ?? {}) as Partial<CmsBrandEntity>;
      const name = String(body.name || '').trim();
      if (!id || !name) {
        res.status(400).json({ error: 'Brand ID and name are required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || name, id);
      const brand: CmsBrandEntity = {
        id,
        slug,
        name,
        cardTitle: String(body.cardTitle || name.toUpperCase()).trim(),
        cardSubtitle: String(body.cardSubtitle || body.shortCategory || 'Business Solutions').trim(),
        shortCategory: String(body.shortCategory || body.cardSubtitle || 'Specialized Solutions').trim(),
        brandGroup:
          body.brandGroup === 'creative'
            ? 'creative'
            : body.brandGroup === 'other'
              ? 'other'
              : 'corporate',
        categoryId: String(body.categoryId || body.brandGroup || 'corporate').trim(),
        tagline: String(body.tagline || '').trim(),
        summary: String(body.summary || '').trim(),
        overview: String(body.overview || '').trim(),
        capabilities: Array.isArray(body.capabilities) ? body.capabilities : [],
        keyOutcomes: Array.isArray(body.keyOutcomes) ? body.keyOutcomes : [],
        idealFor: Array.isArray(body.idealFor) ? body.idealFor : [],
        accentTint: String(body.accentTint || '#E51B2A'),
        logoLightUrl: body.logoLightUrl ? String(body.logoLightUrl).trim() : undefined,
        logoDarkUrl: body.logoDarkUrl ? String(body.logoDarkUrl).trim() : undefined,
        bannerImage: {
          src: String(body.bannerImage?.src || '/assets/images/journal-corporate-overview.jpg').trim(),
          alt: String(body.bannerImage?.alt || `${name} banner`).trim(),
          focalPointClass: String(body.bannerImage?.focalPointClass || 'object-center').trim(),
        },
        gallery: Array.isArray(body.gallery) ? body.gallery : [],
        seo: body.seo ?? {},
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : 1,
        isActive: body.isActive !== false,
      };
      const saved = await saveBrand(brand);
      res.json({ ok: true, brand: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update brand.');
    }
  });

  app.delete('/api/admin/brands/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      await deleteBrand(String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete brand.');
    }
  });

  app.post('/api/admin/brand-categories', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<BrandCategoryEntity>;
      const label = String(body.label || '').trim();
      if (!label) {
        res.status(400).json({ error: 'Category label is required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || label, `cat-${Date.now()}`);
      const cat: BrandCategoryEntity = {
        id: String(body.id || slug),
        slug,
        label,
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : 10,
      };
      const saved = await saveBrandCategory(cat);
      res.status(201).json({ ok: true, category: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save brand category.');
    }
  });

  app.delete(
    '/api/admin/brand-categories/:id',
    requireAdminAuth,
    requireEditorOrAdmin,
    async (req, res) => {
      try {
        await deleteBrandCategory(String(req.params.id));
        res.json({ ok: true });
      } catch (err) {
        handleRouteError(res, err, 'Failed to delete brand category.');
      }
    }
  );

  /* --- NEWS ARTICLES & NEWS CATEGORIES --- */

  app.post('/api/admin/news', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<CmsNewsArticle>;
      const title = String(body.title || '').trim();
      if (!title) {
        res.status(400).json({ error: 'Article title is required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || title, `news-${Date.now()}`);
      const id = String(body.id || `news-${crypto.randomBytes(4).toString('hex')}`);
      const article: CmsNewsArticle = {
        id,
        slug,
        title,
        category: String(body.category || 'Corporate Structure').trim(),
        divisionName: String(body.divisionName || '360 Management').trim(),
        brandId: String(body.brandId || '360').trim(),
        logoUrl: body.logoUrl ? String(body.logoUrl).trim() : undefined,
        publishedAt: String(body.publishedAt || new Date().toISOString().slice(0, 10)).trim(),
        publishedLabel: String(body.publishedLabel || 'Official Group Briefing').trim(),
        readTime: String(body.readTime || '3 min read').trim(),
        isSampleEntry: Boolean(body.isSampleEntry),
        isPublished: body.isPublished !== false,
        coverImage: {
          src: String(body.coverImage?.src || '/assets/images/journal-corporate-overview.jpg').trim(),
          alt: String(body.coverImage?.alt || title).trim(),
          focalPointClass: String(body.coverImage?.focalPointClass || 'object-center').trim(),
        },
        shortIntro: String(body.shortIntro || '').trim(),
        content: Array.isArray(body.content) ? body.content : [],
        keyHighlights: Array.isArray(body.keyHighlights) ? body.keyHighlights : [],
        gallery: Array.isArray(body.gallery) ? body.gallery : [],
        relatedSlugs: Array.isArray(body.relatedSlugs) ? body.relatedSlugs : [],
        seo: body.seo ?? {},
      };
      const saved = await saveNewsArticle(article);
      res.status(201).json({ ok: true, article: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save news article.');
    }
  });

  app.put('/api/admin/news/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const body = (req.body ?? {}) as Partial<CmsNewsArticle>;
      const title = String(body.title || '').trim();
      if (!id || !title) {
        res.status(400).json({ error: 'Article ID and title are required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || title, id);
      const article: CmsNewsArticle = {
        id,
        slug,
        title,
        category: String(body.category || 'Corporate Structure').trim(),
        divisionName: String(body.divisionName || '360 Management').trim(),
        brandId: String(body.brandId || '360').trim(),
        logoUrl: body.logoUrl ? String(body.logoUrl).trim() : undefined,
        publishedAt: String(body.publishedAt || new Date().toISOString().slice(0, 10)).trim(),
        publishedLabel: String(body.publishedLabel || 'Official Group Briefing').trim(),
        readTime: String(body.readTime || '3 min read').trim(),
        isSampleEntry: Boolean(body.isSampleEntry),
        isPublished: body.isPublished !== false,
        coverImage: {
          src: String(body.coverImage?.src || '/assets/images/journal-corporate-overview.jpg').trim(),
          alt: String(body.coverImage?.alt || title).trim(),
          focalPointClass: String(body.coverImage?.focalPointClass || 'object-center').trim(),
        },
        shortIntro: String(body.shortIntro || '').trim(),
        content: Array.isArray(body.content) ? body.content : [],
        keyHighlights: Array.isArray(body.keyHighlights) ? body.keyHighlights : [],
        gallery: Array.isArray(body.gallery) ? body.gallery : [],
        relatedSlugs: Array.isArray(body.relatedSlugs) ? body.relatedSlugs : [],
        seo: body.seo ?? {},
      };
      const saved = await saveNewsArticle(article);
      res.json({ ok: true, article: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update news article.');
    }
  });

  app.delete('/api/admin/news/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      await deleteNewsArticle(String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete news article.');
    }
  });

  app.post('/api/admin/news-categories', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<NewsCategoryEntity>;
      const label = String(body.label || '').trim();
      if (!label) {
        res.status(400).json({ error: 'Category label is required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || label, `news-cat-${Date.now()}`);
      const cat: NewsCategoryEntity = {
        id: String(body.id || `news-cat-${slug}`),
        slug,
        label,
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : 10,
      };
      const saved = await saveNewsCategory(cat);
      res.status(201).json({ ok: true, category: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save news category.');
    }
  });

  app.delete(
    '/api/admin/news-categories/:id',
    requireAdminAuth,
    requireEditorOrAdmin,
    async (req, res) => {
      try {
        await deleteNewsCategory(String(req.params.id));
        res.json({ ok: true });
      } catch (err) {
        handleRouteError(res, err, 'Failed to delete news category.');
      }
    }
  );

  /* --- CLIENTS & FEEDBACKS --- */

  app.post('/api/admin/clients', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<ClientEntity>;
      const name = String(body.name || '').trim();
      if (!name) {
        res.status(400).json({ error: 'Client name is required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || name, `client-${Date.now()}`);
      const client: ClientEntity = {
        id: String(body.id || `client-${crypto.randomBytes(4).toString('hex')}`),
        slug,
        name,
        subtitle: String(body.subtitle || '').trim(),
        accentColor: String(body.accentColor || '#1c4779'),
        logoUrl: body.logoUrl ? String(body.logoUrl).trim() : undefined,
        websiteUrl: body.websiteUrl ? String(body.websiteUrl).trim() : undefined,
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : 20,
        isActive: body.isActive !== false,
      };
      const saved = await saveClient(client);
      res.status(201).json({ ok: true, client: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save client.');
    }
  });

  app.put('/api/admin/clients/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const body = (req.body ?? {}) as Partial<ClientEntity>;
      const name = String(body.name || '').trim();
      if (!id || !name) {
        res.status(400).json({ error: 'Client ID and name are required.' });
        return;
      }
      const slug = sanitizeSlug(body.slug || name, id);
      const client: ClientEntity = {
        id,
        slug,
        name,
        subtitle: String(body.subtitle || '').trim(),
        accentColor: String(body.accentColor || '#1c4779'),
        logoUrl: body.logoUrl ? String(body.logoUrl).trim() : undefined,
        websiteUrl: body.websiteUrl ? String(body.websiteUrl).trim() : undefined,
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : 1,
        isActive: body.isActive !== false,
      };
      const saved = await saveClient(client);
      res.json({ ok: true, client: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update client.');
    }
  });

  app.delete('/api/admin/clients/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      await deleteClient(String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete client.');
    }
  });

  app.post('/api/admin/feedbacks', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<FeedbackEntity>;
      const company = String(body.company || '').trim();
      const quote = String(body.quote || '').trim();
      const author = String(body.author || '').trim();
      if (!company || !quote || !author) {
        res.status(400).json({ error: 'Company, quote, and author are required.' });
        return;
      }
      const initials =
        String(body.initials || '').trim().slice(0, 3).toUpperCase() ||
        author
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase() ||
        'CM';

      const fb: FeedbackEntity = {
        id: String(body.id || `fb-${crypto.randomBytes(4).toString('hex')}`),
        company,
        quote,
        author,
        role: String(body.role || 'Client Partner').trim(),
        initials,
        avatarUrl: body.avatarUrl ? String(body.avatarUrl).trim() : undefined,
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : 10,
        isActive: body.isActive !== false,
      };
      const saved = await saveFeedback(fb);
      res.status(201).json({ ok: true, feedback: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save feedback.');
    }
  });

  app.put('/api/admin/feedbacks/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const body = (req.body ?? {}) as Partial<FeedbackEntity>;
      const company = String(body.company || '').trim();
      const quote = String(body.quote || '').trim();
      const author = String(body.author || '').trim();
      if (!id || !company || !quote || !author) {
        res.status(400).json({ error: 'Feedback ID, company, quote, and author are required.' });
        return;
      }
      const fb: FeedbackEntity = {
        id,
        company,
        quote,
        author,
        role: String(body.role || 'Client Partner').trim(),
        initials: String(body.initials || 'CM').trim().slice(0, 3).toUpperCase(),
        avatarUrl: body.avatarUrl ? String(body.avatarUrl).trim() : undefined,
        displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : 1,
        isActive: body.isActive !== false,
      };
      const saved = await saveFeedback(fb);
      res.json({ ok: true, feedback: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update feedback.');
    }
  });

  app.delete('/api/admin/feedbacks/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      await deleteFeedback(String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete feedback.');
    }
  });

  /* --- PAGE SEO ROUTES --- */

  app.post('/api/admin/seo', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<PageSeoRecord>;
      const routePath = normalizeRoutePath(String(body.routePath || '/'));
      const record: PageSeoRecord = {
        id: String(body.id || `seo-${sanitizeSlug(routePath, 'page')}-${crypto.randomBytes(2).toString('hex')}`),
        routePath,
        pageLabel: String(body.pageLabel || routePath).trim(),
        metaTitle: String(body.metaTitle || '').trim(),
        metaDescription: String(body.metaDescription || '').trim(),
        ogTitle: String(body.ogTitle || '').trim(),
        ogDescription: String(body.ogDescription || '').trim(),
        ogImageUrl: body.ogImageUrl ? String(body.ogImageUrl).trim() : undefined,
        keywords: String(body.keywords || '').trim(),
        canonicalPath: normalizeRoutePath(String(body.canonicalPath || routePath)),
        robots: String(body.robots || 'index, follow').trim(),
      };
      const saved = await savePageSeo(record);
      res.status(201).json({ ok: true, seo: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save page SEO.');
    }
  });

  app.put('/api/admin/seo/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const body = (req.body ?? {}) as Partial<PageSeoRecord>;
      const routePath = normalizeRoutePath(String(body.routePath || '/'));
      const record: PageSeoRecord = {
        id,
        routePath,
        pageLabel: String(body.pageLabel || routePath).trim(),
        metaTitle: String(body.metaTitle || '').trim(),
        metaDescription: String(body.metaDescription || '').trim(),
        ogTitle: String(body.ogTitle || '').trim(),
        ogDescription: String(body.ogDescription || '').trim(),
        ogImageUrl: body.ogImageUrl ? String(body.ogImageUrl).trim() : undefined,
        keywords: String(body.keywords || '').trim(),
        canonicalPath: normalizeRoutePath(String(body.canonicalPath || routePath)),
        robots: String(body.robots || 'index, follow').trim(),
      };
      const saved = await savePageSeo(record);
      res.json({ ok: true, seo: saved });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update page SEO.');
    }
  });

  app.delete('/api/admin/seo/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      await deletePageSeo(String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete page SEO.');
    }
  });

  /* --- ENQUIRIES MANAGEMENT & EXCEL (.XLSX) EXPORT --- */

  app.patch('/api/admin/enquiries/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const body = (req.body ?? {}) as Record<string, unknown>;
      const status =
        body.status === 'new' ||
        body.status === 'in_progress' ||
        body.status === 'resolved' ||
        body.status === 'archived'
          ? (body.status as EnquiryStatus)
          : undefined;
      const notes = typeof body.notes === 'string' ? body.notes.slice(0, 2000) : undefined;
      await updateEnquiry(id, { status, notes });
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update enquiry.');
    }
  });

  app.delete('/api/admin/enquiries/:id', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      await deleteEnquiry(String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete enquiry.');
    }
  });

  app.get('/api/admin/enquiries/export.xlsx', requireAdminAuth, async (_req, res) => {
    try {
      const state = await getAdminCmsState();
      const buffer = await generateEnquiriesExcelBuffer(state.enquiries);
      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="360-management-enquiries-${stamp}.xlsx"`
      );
      res.send(buffer);
    } catch (err) {
      handleRouteError(res, err, 'Failed to generate Excel export.');
    }
  });

  /* --- PERMANENT MEDIA UPLOAD & SUPABASE STORAGE LIBRARY --- */

  app.get('/api/admin/media', requireAdminAuth, async (_req, res) => {
    try {
      const items = await listMediaAssets();
      res.setHeader('Cache-Control', 'no-store');
      res.json({ items });
    } catch (err) {
      handleRouteError(res, err, 'Failed to list media assets.');
    }
  });

  /**
   * Accepts BOTH JSON base64 payloads (`{ base64, filename, folder }`) — bit-exact on Netlify Functions —
   * AND standard `multipart/form-data` (`file` field).
   */
  app.post(
    '/api/admin/upload',
    requireAdminAuth,
    requireEditorOrAdmin,
    (req, res, next) => {
      const ct = String(req.headers['content-type'] || '').toLowerCase();
      if (ct.includes('multipart/form-data')) {
        uploadMiddleware.single('file')(req, res, next);
      } else {
        next();
      }
    },
    async (req, res) => {
      try {
        let buffer: Buffer | null = null;
        let originalName = 'image.png';
        let folder = 'general';

        if (req.file?.buffer) {
          buffer = req.file.buffer;
          originalName = req.file.originalname || 'image.png';
          folder = String((req.body as Record<string, unknown>)?.folder || 'general');
        } else {
          const body = (req.body ?? {}) as Record<string, unknown>;
          const rawBase64 = String(body.base64 || body.dataUrl || '').trim();
          const cleanedBase64 = rawBase64.replace(/^data:[^;]+;base64,/i, '');
          if (cleanedBase64) {
            buffer = Buffer.from(cleanedBase64, 'base64');
            originalName = String(body.filename || 'image.png');
            folder = String(body.folder || 'general');
          }
        }

        if (!buffer || buffer.length === 0) {
          res.status(400).json({ error: 'No image file provided.' });
          return;
        }

        const asset = await uploadMediaAsset({ buffer, originalName, folder });
        res.status(201).json({
          ok: true,
          url: asset.url,
          asset,
        });
      } catch (err) {
        handleRouteError(res, err, 'Image upload failed.');
      }
    }
  );

  app.delete('/api/admin/media', requireAdminAuth, requireEditorOrAdmin, async (req, res) => {
    try {
      const assetPath = String(
        (req.body as Record<string, unknown>)?.path || req.query.path || ''
      ).trim();
      if (!assetPath) {
        res.status(400).json({ error: 'Media asset path is required.' });
        return;
      }
      await deleteMediaAsset(assetPath);
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete media asset.');
    }
  });

  /* --- MULTI-USER MANAGEMENT (SUPER ADMIN ONLY) --- */

  app.get('/api/admin/users', requireAdminAuth, requireSuperAdmin, async (_req, res) => {
    try {
      const users = await loadAdminUsers();
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        users: users.map(toPublicUser),
        envAdminEmail: getEnvAdminPassword() ? getEnvAdminEmail() : null,
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load CMS users.');
    }
  });

  app.post('/api/admin/users', requireAdminAuth, requireSuperAdmin, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const email = String(body.email || '').trim().toLowerCase();
      const fullName = String(body.fullName || '').trim().slice(0, 80);
      const password = String(body.password || '');
      const role: CmsUserRole =
        body.role === 'super_admin' || body.role === 'viewer' ? body.role : 'editor';

      if (!EMAIL_REGEX.test(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (!fullName) {
        res.status(400).json({ error: 'Please provide the user full name.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const users = await loadAdminUsers();
      if (users.some((u) => u.email.toLowerCase() === email)) {
        res.status(409).json({ error: 'A CMS user with this email address already exists.' });
        return;
      }

      const { salt, hash } = hashPassword(password);
      const nowIso = new Date().toISOString();
      const created: StoredAdminUser = {
        id: crypto.randomUUID(),
        email,
        fullName,
        role,
        isActive: body.isActive !== false,
        passwordSalt: salt,
        passwordHash: hash,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };

      await saveAdminUsers([...users, created]);
      res.status(201).json({ ok: true, user: toPublicUser(created) });
    } catch (err) {
      handleRouteError(res, err, 'Failed to create CMS user.');
    }
  });

  app.put('/api/admin/users/:id', requireAdminAuth, requireSuperAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const body = (req.body ?? {}) as Record<string, unknown>;
      const users = await loadAdminUsers();
      const idx = users.findIndex((u) => u.id === id);
      if (idx < 0) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const existing = users[idx];
      const nextFullName =
        typeof body.fullName === 'string' && body.fullName.trim()
          ? body.fullName.trim().slice(0, 80)
          : existing.fullName;
      const nextRole: CmsUserRole =
        body.role === 'super_admin' || body.role === 'editor' || body.role === 'viewer'
          ? body.role
          : existing.role;
      const nextActive = typeof body.isActive === 'boolean' ? body.isActive : existing.isActive;

      let passwordSalt = existing.passwordSalt;
      let passwordHash = existing.passwordHash;
      if (typeof body.password === 'string' && body.password.length > 0) {
        if (body.password.length < 8) {
          res.status(400).json({ error: 'New password must be at least 8 characters long.' });
          return;
        }
        const hashed = hashPassword(body.password);
        passwordSalt = hashed.salt;
        passwordHash = hashed.hash;
      }

      const updated: StoredAdminUser = {
        ...existing,
        fullName: nextFullName,
        role: nextRole,
        isActive: nextActive,
        passwordSalt,
        passwordHash,
        updatedAtIso: new Date().toISOString(),
      };

      const nextUsers = [...users];
      nextUsers[idx] = updated;
      await saveAdminUsers(nextUsers);
      res.json({ ok: true, user: toPublicUser(updated) });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update CMS user.');
    }
  });

  app.delete(
    '/api/admin/users/:id',
    requireAdminAuth,
    requireSuperAdmin,
    async (req: AuthedRequest, res) => {
      try {
        const id = String(req.params.id || '').trim();
        if (req.adminSession?.userId === id) {
          res.status(400).json({ error: 'You cannot delete your own currently active account.' });
          return;
        }
        const users = await loadAdminUsers();
        const filtered = users.filter((u) => u.id !== id);
        if (filtered.length === users.length) {
          res.status(404).json({ error: 'User not found.' });
          return;
        }
        await saveAdminUsers(filtered);
        res.json({ ok: true });
      } catch (err) {
        handleRouteError(res, err, 'Failed to delete CMS user.');
      }
    }
  );

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
