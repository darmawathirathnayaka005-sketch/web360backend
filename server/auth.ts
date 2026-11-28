import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import type { CmsUserPublic, CmsUserRole } from '../src/types/cms';
import { getSupabaseServerClient, isServerlessRuntime } from './supabaseServer';

export interface StoredAdminUser {
  id: string;
  email: string;
  fullName: string;
  role: CmsUserRole;
  isActive: boolean;
  passwordSalt: string;
  passwordHash: string;
  createdAtIso: string;
  updatedAtIso: string;
}

interface AdminUsersDoc {
  users: StoredAdminUser[];
}

export interface VerifiedAdminSession {
  userId: string;
  email: string;
  fullName: string;
  role: CmsUserRole;
  exp: number;
}

const SESSION_COOKIE_NAME = 'cms_360_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const ADMIN_USERS_ROW_ID = 'admin_users';

// Local-only ephemeral fallback secret (used ONLY when no env vars exist in local dev)
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSigningSecret(): string {
  const configured = (
    process.env.CMS_SESSION_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.CMS_ADMIN_PASSWORD ||
    ''
  ).trim();

  if (configured) {
    return crypto.createHash('sha256').update(`360-cms-session-v2:${configured}`).digest('hex');
  }
  return EPHEMERAL_FALLBACK_SECRET;
}

export function getEnvAdminEmail(): string {
  return (process.env.CMS_ADMIN_EMAIL || 'admin@360management.lk').trim().toLowerCase();
}

export function getEnvAdminPassword(): string {
  return (process.env.CMS_ADMIN_PASSWORD || '').trim();
}

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasswordHash(password: string, salt: string, expectedHash: string): boolean {
  if (!password || !salt || !expectedHash) return false;
  try {
    const computed = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (computed.length !== expected.length) return false;
    return crypto.timingSafeEqual(computed, expected);
  } catch {
    return false;
  }
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/* -------------------------------------------------------------------------- */
/* STATELESS HMAC-SHA256 SESSION TOKENS (SURVIVES SERVERLESS COLD STARTS)     */
/* -------------------------------------------------------------------------- */

export function signSessionToken(payload: Omit<VerifiedAdminSession, 'exp'>): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const fullPayload: VerifiedAdminSession = { ...payload, exp };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): VerifiedAdminSession | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSigningSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as VerifiedAdminSession;

    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (!decoded.email || !decoded.role) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      map[key] = decodeURIComponent(val);
    }
  }
  return map;
}

export function extractSessionToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }

  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }

  return { token: null, viaCookie: false };
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').toLowerCase();
  const isSecure = proto.includes('https') || isServerlessRuntime();
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isSecure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').toLowerCase();
  const isSecure = proto.includes('https') || isServerlessRuntime();
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isSecure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function isCsrfOriginValid(req: Request): boolean {
  // Custom header check (always blocks cross-site simple form POSTs)
  if (req.headers['x-requested-with'] === '360-CMS') return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === host;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* MULTI-USER STORAGE (PERSISTED IN SUPABASE `cms_settings` id='admin_users') */
/* -------------------------------------------------------------------------- */

const LOCAL_AUTH_FILE = path.resolve(process.cwd(), 'data', 'admin-users.json');
let localUsersCache: StoredAdminUser[] | null = null;

function readLocalUsers(): StoredAdminUser[] {
  if (localUsersCache) return localUsersCache;
  try {
    if (fs.existsSync(LOCAL_AUTH_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_AUTH_FILE, 'utf8')) as AdminUsersDoc;
      if (Array.isArray(parsed.users)) {
        localUsersCache = parsed.users;
        return localUsersCache;
      }
    }
  } catch {
    // ignore corrupt local dev file
  }
  localUsersCache = [];
  return localUsersCache;
}

function writeLocalUsers(users: StoredAdminUser[]): void {
  localUsersCache = users;
  if (isServerlessRuntime()) return;
  try {
    const dir = path.dirname(LOCAL_AUTH_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_AUTH_FILE, JSON.stringify({ users }, null, 2), 'utf8');
  } catch {
    // keep in memory if read-only fs
  }
}

export async function loadAdminUsers(): Promise<StoredAdminUser[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('cms_settings')
      .select('settings')
      .eq('id', ADMIN_USERS_ROW_ID)
      .maybeSingle();

    if (error) {
      const hint = /permission denied/i.test(error.message)
        ? ' Run supabase/schema.sql in Supabase SQL Editor to grant service_role access to public tables.'
        : '';
      throw new Error(`Could not read CMS users from Supabase: ${error.message}.${hint}`);
    }

    const doc = data?.settings as AdminUsersDoc | undefined;
    return Array.isArray(doc?.users) ? doc.users : [];
  }
  return readLocalUsers();
}

export async function saveAdminUsers(users: StoredAdminUser[]): Promise<void> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { error } = await supabase.from('cms_settings').upsert(
      {
        id: ADMIN_USERS_ROW_ID,
        settings: { users } satisfies AdminUsersDoc,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (error) {
      throw new Error(`Could not save CMS users to Supabase: ${error.message}`);
    }
    return;
  }

  if (isServerlessRuntime()) {
    throw new Error(
      'Database connection is required on Netlify to persist CMS users. Configure SUPABASE_SECRET_KEY.'
    );
  }
  writeLocalUsers(users);
}

export function toPublicUser(user: StoredAdminUser): CmsUserPublic {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    createdAtIso: user.createdAtIso,
    updatedAtIso: user.updatedAtIso,
  };
}

export async function authenticateAdminCredentials(
  emailInput: string,
  passwordInput: string
): Promise<VerifiedAdminSession | null> {
  const email = emailInput.trim().toLowerCase();
  const password = passwordInput;
  if (!email || !password) return null;

  // 1. Check persisted multi-user accounts first
  const users = await loadAdminUsers();
  const matched = users.find((u) => u.email.toLowerCase() === email);
  if (matched) {
    if (!matched.isActive) return null;
    if (verifyPasswordHash(password, matched.passwordSalt, matched.passwordHash)) {
      return {
        userId: matched.id,
        email: matched.email,
        fullName: matched.fullName,
        role: matched.role,
        exp: 0,
      };
    }
  }

  // 2. Check environment-configured super admin (always overrides or acts as primary admin)
  const envEmail = getEnvAdminEmail();
  const envPassword = getEnvAdminPassword();
  if (envPassword && email === envEmail && timingSafeStringEqual(password, envPassword)) {
    return {
      userId: 'env-super-admin',
      email: envEmail,
      fullName: 'Super Administrator',
      role: 'super_admin',
      exp: 0,
    };
  }

  return null;
}

export async function verifyActiveRequestSession(req: Request): Promise<VerifiedAdminSession | null> {
  const { token, viaCookie } = extractSessionToken(req);
  if (!token) return null;

  // On cookie-authenticated mutations, enforce CSRF origin/custom-header check
  if (
    viaCookie &&
    req.method !== 'GET' &&
    req.method !== 'HEAD' &&
    req.method !== 'OPTIONS' &&
    !isCsrfOriginValid(req)
  ) {
    return null;
  }

  const session = verifySessionToken(token);
  if (!session) return null;

  // Env super admin remains valid as long as env password is set
  if (session.userId === 'env-super-admin') {
    return getEnvAdminPassword() ? session : null;
  }

  // Verify persisted user still exists and is active
  try {
    const users = await loadAdminUsers();
    const record = users.find((u) => u.id === session.userId);
    if (!record || !record.isActive) return null;
    return {
      ...session,
      email: record.email,
      fullName: record.fullName,
      role: record.role,
    };
  } catch {
    // If transient read error on GET status, trust verified cryptographic signature
    return session;
  }
}
