-- 360 Management CMS — Permanent Supabase PostgreSQL Schema, Grants & Storage Bucket
-- Run this once in Supabase Dashboard -> SQL Editor (safe to re-run anytime; preserves all existing data).

CREATE TABLE IF NOT EXISTS public.cms_settings (
  id TEXT PRIMARY KEY,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.brand_categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  label TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS public.brands (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  card_title TEXT,
  card_subtitle TEXT,
  short_category TEXT,
  brand_group TEXT DEFAULT 'corporate',
  category_id TEXT DEFAULT 'corporate',
  tagline TEXT DEFAULT '',
  summary TEXT DEFAULT '',
  overview TEXT DEFAULT '',
  capabilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  key_outcomes JSONB NOT NULL DEFAULT '[]'::jsonb,
  ideal_for JSONB NOT NULL DEFAULT '[]'::jsonb,
  accent_tint TEXT DEFAULT '#E51B2A',
  logo_light_url TEXT,
  logo_dark_url TEXT,
  banner_image_url TEXT,
  banner_image_alt TEXT,
  banner_focal_point TEXT DEFAULT 'object-center',
  gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo JSONB NOT NULL DEFAULT '{}'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.news_categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  label TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS public.news_articles (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'Corporate Structure',
  division_name TEXT DEFAULT '360 Management',
  brand_id TEXT DEFAULT '360',
  published_at TEXT,
  published_label TEXT,
  read_time TEXT DEFAULT '3 min read',
  is_sample_entry BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  cover_image_url TEXT,
  cover_image_alt TEXT,
  cover_focal_point TEXT DEFAULT 'object-center',
  short_intro TEXT DEFAULT '',
  content JSONB NOT NULL DEFAULT '[]'::jsonb,
  key_highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.clients (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  accent_color TEXT DEFAULT '#1c4779',
  logo_url TEXT,
  website_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.feedbacks (
  id TEXT PRIMARY KEY,
  company TEXT NOT NULL,
  quote TEXT NOT NULL,
  author TEXT NOT NULL,
  role TEXT DEFAULT 'Client Partner',
  initials TEXT DEFAULT 'CM',
  avatar_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.page_seo (
  id TEXT PRIMARY KEY,
  route_path TEXT NOT NULL UNIQUE,
  page_label TEXT,
  meta_title TEXT DEFAULT '',
  meta_description TEXT DEFAULT '',
  og_title TEXT DEFAULT '',
  og_description TEXT DEFAULT '',
  og_image_url TEXT,
  keywords TEXT DEFAULT '',
  canonical_path TEXT,
  robots TEXT DEFAULT 'index, follow',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.corporate_enquiries (
  id TEXT PRIMARY KEY,
  reference_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  company_name TEXT NOT NULL,
  corporate_email TEXT NOT NULL,
  phone_number TEXT DEFAULT '',
  interested_service TEXT DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT DEFAULT '',
  source TEXT DEFAULT '360-management-web',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure server secret role (`service_role`) has full non-revoked access to all CMS tables
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Keep Row-Level Security enabled so browser/anon keys cannot read admin_users or corporate_enquiries
ALTER TABLE public.cms_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedbacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_seo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corporate_enquiries ENABLE ROW LEVEL SECURITY;

-- Ensure public Storage bucket `360` exists for permanent media uploads
INSERT INTO storage.buckets (id, name, public)
VALUES ('360', '360', true)
ON CONFLICT (id) DO UPDATE SET public = true;
