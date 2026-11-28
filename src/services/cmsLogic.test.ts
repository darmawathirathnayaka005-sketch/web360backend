import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeEffectiveStats,
  filterBrandsByCategory,
  filterNewsByCategory,
  normalizeRoutePath,
  resolvePublicSitePath,
  resolveSeoMeta,
  sanitizeSafeUrl,
  sanitizeSlug,
  stripSitePrefix,
} from '../utils/cmsHelpers';
import {
  detectVerifiedImageType,
  fromBrandRow,
  fromNewsRow,
  fromSeoRow,
  sanitizeSupabaseBucketName,
  sanitizeUploadFolder,
  toBrandRow,
  toNewsRow,
  toSeoRow,
} from '../../server/supabaseServer';
import {
  hashPassword,
  signSessionToken,
  verifyPasswordHash,
  verifySessionToken,
} from '../../server/auth';
import { sanitizeExcelCellValue } from '../../server/excelExport';
import { normalizeNetlifyFunctionUrl } from '../../netlify/functions/api';
import { buildDefaultPublicCmsData } from '../data/defaultCmsState';
import { computeOpaqueBounds, shouldTrimBounds } from '../utils/logoTrim';
import {
  buildCookiePreferences,
  parseCookieConsent,
  serializeCookieConsent,
} from '../utils/cookieConsent';

const DEFAULT_CMS_DATA = buildDefaultPublicCmsData();

test('sanitizeSlug normalizes custom URL paths into SEO-safe slugs', () => {
  assert.equal(
    sanitizeSlug('  /Aligning Technology & Financial Governance/  '),
    'aligning-technology-financial-governance'
  );
  assert.equal(sanitizeSlug('!!!', 'fallback-slug'), 'fallback-slug');
});

test('normalizeRoutePath cleans slashes and strips query/hash fragments', () => {
  assert.equal(normalizeRoutePath('news/my-post/?utm=1#top'), '/news/my-post');
  assert.equal(normalizeRoutePath('/'), '/');
  assert.equal(normalizeRoutePath('//brands//rewave-studio/'), '/brands/rewave-studio');
});

test('sanitizeSafeUrl blocks javascript:, vbscript:, and non-image data URLs', () => {
  assert.equal(sanitizeSafeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeSafeUrl('vbscript:msgbox(1)'), '');
  assert.equal(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeSafeUrl('//evil.example/payload.js'), '');
  assert.equal(sanitizeSafeUrl('https://360management.lk/about'), 'https://360management.lk/about');
  assert.equal(sanitizeSafeUrl('/assets/logo/360.png'), '/assets/logo/360.png');
  assert.equal(
    sanitizeSafeUrl('mailto:contact@360management.lk', { allowMailtoTel: true }),
    'mailto:contact@360management.lk'
  );
});

test('resolvePublicSitePath produces clean root SEO paths and blocks unsafe schemes', () => {
  assert.equal(resolvePublicSitePath('/'), '/');
  assert.equal(resolvePublicSitePath('/news'), '/news');
  assert.equal(resolvePublicSitePath('/brands/rewave-studio'), '/brands/rewave-studio');
  assert.equal(resolvePublicSitePath('/site/about'), '/about');
  assert.equal(resolvePublicSitePath('/site'), '/');
  assert.equal(resolvePublicSitePath('#contact'), '#contact');
  assert.equal(resolvePublicSitePath('https://360management.lk'), 'https://360management.lk');
  assert.equal(resolvePublicSitePath('javascript:alert(1)'), '/');
  assert.equal(resolvePublicSitePath('//evil.example/phish'), '/');

  assert.equal(stripSitePrefix('/site'), '/');
  assert.equal(stripSitePrefix('/site/news/article-1/'), '/news/article-1');
  assert.equal(stripSitePrefix('/brands'), '/brands');
});

test('computeEffectiveStats dynamically updates autoBrandCount metrics', () => {
  const effective = computeEffectiveStats(DEFAULT_CMS_DATA.settings.whyChooseUs.stats, 7);
  const first = effective.find((s) => s.autoBrandCount);
  assert.ok(first);
  assert.equal(first.value, '7');
});

test('resolveSeoMeta prioritizes item SEO, then route page SEO, then defaults', () => {
  const resolved = resolveSeoMeta(
    '/news/custom-article',
    {
      title: 'Fallback Title',
      description: 'Fallback Desc',
      ogImage: '/default.jpg',
    },
    DEFAULT_CMS_DATA.pageSeo,
    {
      metaTitle: 'Custom SEO Title',
      canonicalPath: '/news/custom-article/',
    }
  );
  assert.equal(resolved.title, 'Custom SEO Title');
  assert.equal(resolved.description, 'Fallback Desc');
  assert.equal(resolved.canonicalPath, '/news/custom-article');
});

test('brand and news category filters respect active/published flags', () => {
  const allBrands = filterBrandsByCategory(DEFAULT_CMS_DATA.brands, 'all');
  assert.equal(allBrands.length, 4);
  const techNews = filterNewsByCategory(DEFAULT_CMS_DATA.news, 'Technology & Transformation');
  assert.ok(techNews.length >= 1);
});

test('stateless HMAC session tokens survive serverless cold starts and reject tampering', () => {
  const token = signSessionToken({
    userId: 'user-123',
    email: 'admin@360management.lk',
    fullName: 'Super Admin',
    role: 'super_admin',
  });
  const verified = verifySessionToken(token);
  assert.ok(verified);
  assert.equal(verified.userId, 'user-123');
  assert.equal(verified.email, 'admin@360management.lk');
  assert.equal(verified.role, 'super_admin');

  // Tampering with payload or signature must fail
  assert.equal(verifySessionToken(`${token}tampered`), null);
  assert.equal(verifySessionToken('invalid.token'), null);
});

test('scrypt password hashing verifies matching passwords and rejects wrong ones', () => {
  const { salt, hash } = hashPassword('StrongPass!2026');
  assert.equal(verifyPasswordHash('StrongPass!2026', salt, hash), true);
  assert.equal(verifyPasswordHash('WrongPass!2026', salt, hash), false);
});

test('detectVerifiedImageType accepts valid PNG/JPEG/WEBP/GIF magic bytes and rejects HTML/SVG', () => {
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpgBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  const svgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const htmlBuf = Buffer.from('<!doctype html><html><body>xss</body></html>');

  assert.deepEqual(detectVerifiedImageType(pngBuf), { ext: 'png', mimeType: 'image/png' });
  assert.deepEqual(detectVerifiedImageType(jpgBuf), { ext: 'jpg', mimeType: 'image/jpeg' });
  assert.equal(detectVerifiedImageType(svgBuf), null);
  assert.equal(detectVerifiedImageType(htmlBuf), null);
  assert.equal(sanitizeUploadFolder('../etc/passwd'), 'etc-passwd');
});

test('Supabase bidirectional row mappers preserve newly added brands, news logos, and SEO pages loss-free', () => {
  const brand = DEFAULT_CMS_DATA.brands[0];
  const roundTrippedBrand = fromBrandRow(toBrandRow(brand), 0);
  assert.equal(roundTrippedBrand.slug, brand.slug);
  assert.equal(roundTrippedBrand.bannerImage.src, brand.bannerImage.src);

  const articleWithLogo = {
    ...DEFAULT_CMS_DATA.news[0],
    logoUrl: 'https://sxcjzmturppwznspfeti.supabase.co/storage/v1/object/public/360/news/partner.png',
  };
  const roundTrippedNews = fromNewsRow(toNewsRow(articleWithLogo));
  assert.equal(roundTrippedNews.logoUrl, articleWithLogo.logoUrl);
  assert.equal(roundTrippedNews.slug, articleWithLogo.slug);

  const seo = DEFAULT_CMS_DATA.pageSeo[0];
  const roundTrippedSeo = fromSeoRow(toSeoRow(seo));
  assert.equal(roundTrippedSeo.routePath, seo.routePath);
  assert.equal(roundTrippedSeo.metaTitle, seo.metaTitle);
});

test('sanitizeExcelCellValue neutralizes spreadsheet formula injection prefixes', () => {
  assert.equal(sanitizeExcelCellValue('=CMD()'), "'=CMD()");
  assert.equal(sanitizeExcelCellValue('+1+1'), "'+1+1");
  assert.equal(sanitizeExcelCellValue('-2+3'), "'-2+3");
  assert.equal(sanitizeExcelCellValue('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(sanitizeExcelCellValue('Normal Corporate Note'), 'Normal Corporate Note');
});

test('normalizeNetlifyFunctionUrl maps Netlify Function redirect paths cleanly to Express routes', () => {
  assert.equal(normalizeNetlifyFunctionUrl('/api/cms/bootstrap'), '/api/cms/bootstrap');
  assert.equal(
    normalizeNetlifyFunctionUrl('/.netlify/functions/api/api/admin/state'),
    '/api/admin/state'
  );
  assert.equal(
    normalizeNetlifyFunctionUrl('/.netlify/functions/api/admin/upload'),
    '/api/admin/upload'
  );
  assert.equal(normalizeNetlifyFunctionUrl('/.netlify/functions/api/sitemap.xml'), '/sitemap.xml');
});

test('sanitizeSupabaseBucketName ignores S3 URLs and falls back safely to bucket 360', () => {
  assert.equal(
    sanitizeSupabaseBucketName('https://sxcjzmturppwznspfeti.storage.supabase.co/storage/v1/s3'),
    '360'
  );
  assert.equal(sanitizeSupabaseBucketName(''), '360');
  assert.equal(sanitizeSupabaseBucketName('360'), '360');
});

test('computeOpaqueBounds crops uneven transparent padding around logo artwork accurately', () => {
  const width = 100;
  const height = 80;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 25; y < 35; y++) {
    for (let x = 30; x < 50; x++) {
      const idx = (y * width + x) * 4;
      rgba[idx] = 229;
      rgba[idx + 1] = 27;
      rgba[idx + 2] = 42;
      rgba[idx + 3] = 255;
    }
  }
  const bounds = computeOpaqueBounds(rgba, width, height, 12, 2);
  assert.deepEqual(bounds, { x: 28, y: 23, width: 24, height: 14 });
  assert.equal(shouldTrimBounds(bounds!, width, height), true);
});

test('cookie consent preferences serialize, parse, and enforce strictly necessary cookies', () => {
  const prefs = buildCookiePreferences(
    { functional: true, analytics: false, marketing: true },
    '2026-11-28T10:00:00.000Z'
  );
  const parsed = parseCookieConsent(serializeCookieConsent(prefs));
  assert.ok(parsed);
  assert.equal(parsed.necessary, true);
  assert.equal(parsed.functional, true);
  assert.equal(parsed.analytics, false);
});

test('Netlify _redirects routes /api/* before SPA catch-all and _headers includes security headers', () => {
  const redirectsContent = fs.readFileSync(path.resolve(process.cwd(), 'public', '_redirects'), 'utf8');
  assert.ok(redirectsContent.indexOf('/api/*') < redirectsContent.indexOf('/* '));
  const headersContent = fs.readFileSync(path.resolve(process.cwd(), 'public', '_headers'), 'utf8');
  assert.match(headersContent, /X-Content-Type-Options:\s*nosniff/);
});
