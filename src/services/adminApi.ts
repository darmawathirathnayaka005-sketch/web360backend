import type {
  BrandCategoryEntity,
  CmsAdminData,
  CmsBrandEntity,
  CmsNewsArticle,
  CmsUserPublic,
  CmsUserRole,
  EnquiryStatus,
  FeedbackEntity,
  MediaAssetItem,
  NewsCategoryEntity,
  PageSeoRecord,
  SiteSettings,
} from '../types/cms';
import type { ClientEntity } from '../data/clients';

// In-memory bearer token (never stored in localStorage/sessionStorage; HttpOnly cookie persists across reloads)
let inMemoryToken: string | null = null;

export function setInMemoryAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export interface AuthStatusResponse {
  envConfigured: boolean;
  claimed: boolean;
  needsFirstRunSetup: boolean;
  authenticated: boolean;
  adminEmail: string;
  adminName: string;
  adminRole: CmsUserRole;
  adminUserId: string;
}

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  headers.set('Accept', 'application/json');
  headers.set('X-Requested-With', '360-CMS');
  if (init?.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }

  return data as T;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

export const adminApi = {
  getAuthStatus(): Promise<AuthStatusResponse> {
    return apiRequest<AuthStatusResponse>('/api/admin/auth/status');
  },

  async setupFirstAdmin(payload: {
    email: string;
    fullName: string;
    password: string;
  }): Promise<{ authenticated: boolean; token: string; user: CmsUserPublic }> {
    const res = await apiRequest<{ authenticated: boolean; token: string; user: CmsUserPublic }>(
      '/api/admin/auth/setup',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    if (res.token) setInMemoryAuthToken(res.token);
    return res;
  },

  async login(payload: {
    email: string;
    password: string;
  }): Promise<{
    authenticated: boolean;
    token: string;
    user: { id: string; email: string; fullName: string; role: CmsUserRole };
  }> {
    const res = await apiRequest<{
      authenticated: boolean;
      token: string;
      user: { id: string; email: string; fullName: string; role: CmsUserRole };
    }>('/api/admin/auth/login', { method: 'POST', body: JSON.stringify(payload) });
    if (res.token) setInMemoryAuthToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/api/admin/auth/logout', { method: 'POST' });
    } finally {
      setInMemoryAuthToken(null);
    }
  },

  getAdminState(): Promise<CmsAdminData> {
    return apiRequest<CmsAdminData>('/api/admin/state');
  },

  seedEmptyTablesOnly(): Promise<{ ok: boolean; seededTables: string[] }> {
    return apiRequest('/api/admin/seed-defaults', { method: 'POST' });
  },

  saveSettings(settings: Partial<SiteSettings>): Promise<{ ok: boolean; settings: SiteSettings }> {
    return apiRequest('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  createBrand(brand: Partial<CmsBrandEntity>): Promise<{ ok: boolean; brand: CmsBrandEntity }> {
    return apiRequest('/api/admin/brands', { method: 'POST', body: JSON.stringify(brand) });
  },

  updateBrand(
    id: string,
    brand: Partial<CmsBrandEntity>
  ): Promise<{ ok: boolean; brand: CmsBrandEntity }> {
    return apiRequest(`/api/admin/brands/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(brand),
    });
  },

  deleteBrand(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/brands/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  saveBrandCategory(
    cat: Partial<BrandCategoryEntity>
  ): Promise<{ ok: boolean; category: BrandCategoryEntity }> {
    return apiRequest('/api/admin/brand-categories', {
      method: 'POST',
      body: JSON.stringify(cat),
    });
  },

  deleteBrandCategory(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/brand-categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  createNews(article: Partial<CmsNewsArticle>): Promise<{ ok: boolean; article: CmsNewsArticle }> {
    return apiRequest('/api/admin/news', { method: 'POST', body: JSON.stringify(article) });
  },

  updateNews(
    id: string,
    article: Partial<CmsNewsArticle>
  ): Promise<{ ok: boolean; article: CmsNewsArticle }> {
    return apiRequest(`/api/admin/news/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(article),
    });
  },

  deleteNews(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/news/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  saveNewsCategory(
    cat: Partial<NewsCategoryEntity>
  ): Promise<{ ok: boolean; category: NewsCategoryEntity }> {
    return apiRequest('/api/admin/news-categories', {
      method: 'POST',
      body: JSON.stringify(cat),
    });
  },

  deleteNewsCategory(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/news-categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  createClient(client: Partial<ClientEntity>): Promise<{ ok: boolean; client: ClientEntity }> {
    return apiRequest('/api/admin/clients', { method: 'POST', body: JSON.stringify(client) });
  },

  updateClient(
    id: string,
    client: Partial<ClientEntity>
  ): Promise<{ ok: boolean; client: ClientEntity }> {
    return apiRequest(`/api/admin/clients/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(client),
    });
  },

  deleteClient(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/clients/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  createFeedback(fb: Partial<FeedbackEntity>): Promise<{ ok: boolean; feedback: FeedbackEntity }> {
    return apiRequest('/api/admin/feedbacks', { method: 'POST', body: JSON.stringify(fb) });
  },

  updateFeedback(
    id: string,
    fb: Partial<FeedbackEntity>
  ): Promise<{ ok: boolean; feedback: FeedbackEntity }> {
    return apiRequest(`/api/admin/feedbacks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(fb),
    });
  },

  deleteFeedback(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/feedbacks/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  createPageSeo(record: Partial<PageSeoRecord>): Promise<{ ok: boolean; seo: PageSeoRecord }> {
    return apiRequest('/api/admin/seo', { method: 'POST', body: JSON.stringify(record) });
  },

  updatePageSeo(
    id: string,
    record: Partial<PageSeoRecord>
  ): Promise<{ ok: boolean; seo: PageSeoRecord }> {
    return apiRequest(`/api/admin/seo/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(record),
    });
  },

  deletePageSeo(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/seo/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  updateEnquiry(id: string, patch: { status?: EnquiryStatus; notes?: string }): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/enquiries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteEnquiry(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/enquiries/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async downloadEnquiriesExcel(): Promise<void> {
    const headers = new Headers();
    headers.set('X-Requested-With', '360-CMS');
    if (inMemoryToken) headers.set('Authorization', `Bearer ${inMemoryToken}`);

    const res = await fetch('/api/admin/enquiries/export.xlsx', {
      headers,
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`Excel download failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `360-management-enquiries-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  listMedia(): Promise<{ items: MediaAssetItem[] }> {
    return apiRequest('/api/admin/media');
  },

  async uploadImage(
    file: File,
    folder = 'general'
  ): Promise<{ ok: boolean; url: string; asset: MediaAssetItem }> {
    if (file.size > 4.5 * 1024 * 1024) {
      throw new Error('Image exceeds the 4.5 MB upload limit. Please compress or resize it first.');
    }
    const base64 = await fileToBase64(file);
    return apiRequest('/api/admin/upload', {
      method: 'POST',
      body: JSON.stringify({
        filename: file.name,
        mimeType: file.type,
        folder,
        base64,
      }),
    });
  },

  deleteMedia(assetPath: string): Promise<{ ok: boolean }> {
    return apiRequest('/api/admin/media', {
      method: 'DELETE',
      body: JSON.stringify({ path: assetPath }),
    });
  },

  listUsers(): Promise<{ users: CmsUserPublic[]; envAdminEmail: string | null }> {
    return apiRequest('/api/admin/users');
  },

  createUser(payload: {
    email: string;
    fullName: string;
    password: string;
    role: CmsUserRole;
    isActive: boolean;
  }): Promise<{ ok: boolean; user: CmsUserPublic }> {
    return apiRequest('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateUser(
    id: string,
    payload: { fullName?: string; role?: CmsUserRole; isActive?: boolean; password?: string }
  ): Promise<{ ok: boolean; user: CmsUserPublic }> {
    return apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteUser(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
