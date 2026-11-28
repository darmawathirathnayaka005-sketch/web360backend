import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  Inbox,
  Layers,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { BrandWordmark360 } from '../components/BrandMarks';
import { adminApi, type AuthStatusResponse } from '../services/adminApi';
import type { CmsAdminData } from '../types/cms';
import { OverviewTab } from '../components/admin/OverviewTab';
import { SitePagesTab } from '../components/admin/SitePagesTab';
import { BrandsTab } from '../components/admin/BrandsTab';
import { NewsTab } from '../components/admin/NewsTab';
import { ClientsFeedbacksTab } from '../components/admin/ClientsFeedbacksTab';
import { SeoPagesTab } from '../components/admin/SeoPagesTab';
import { EnquiriesTab } from '../components/admin/EnquiriesTab';
import { MediaLibraryTab } from '../components/admin/MediaLibraryTab';
import { UsersTab } from '../components/admin/UsersTab';
import { WebsitePreviewTab } from '../components/admin/WebsitePreviewTab';

type AdminTabId =
  | 'overview'
  | 'site'
  | 'brands'
  | 'news'
  | 'clients'
  | 'seo'
  | 'enquiries'
  | 'media'
  | 'users'
  | 'preview';

export const AdminPage: React.FC = () => {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [email, setEmail] = useState('admin@360management.lk');
  const [fullName, setFullName] = useState('Super Administrator');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [cmsData, setCmsData] = useState<CmsAdminData | null>(null);
  const [loadingCms, setLoadingCms] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const notify = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  }, []);

  const loadCmsState = useCallback(async () => {
    setLoadingCms(true);
    try {
      const data = await adminApi.getAdminState();
      setCmsData(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load CMS data.', 'error');
    } finally {
      setLoadingCms(false);
    }
  }, [notify]);

  const checkAuth = useCallback(async () => {
    setCheckingAuth(true);
    try {
      const status = await adminApi.getAuthStatus();
      setAuthStatus(status);
      if (status.adminEmail) {
        setEmail(status.adminEmail);
      }
      if (status.authenticated) {
        await loadCmsState();
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not reach CMS server.');
    } finally {
      setCheckingAuth(false);
    }
  }, [loadCmsState]);

  useEffect(() => {
    document.title = 'CMS Backend Portal | 360 Management';
    void checkAuth();
  }, [checkAuth]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmittingAuth(true);
    try {
      if (authStatus?.needsFirstRunSetup) {
        await adminApi.setupFirstAdmin({ email, fullName, password });
      } else {
        await adminApi.login({ email, password });
      }
      setPassword('');
      await checkAuth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    await adminApi.logout();
    setCmsData(null);
    await checkAuth();
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#f5f6f8] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-semibold text-neutral-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#E51B2A]" />
          <span>Connecting to 360 Management CMS...</span>
        </div>
      </div>
    );
  }

  if (!authStatus?.authenticated) {
    const isSetup = Boolean(authStatus?.needsFirstRunSetup);
    return (
      <div className="min-h-screen bg-[#f5f6f8] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white border border-neutral-200 shadow-xl p-7 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <BrandWordmark360 tone="dark" size="sm" />
            <a
              href="/site"
              className="text-xs font-semibold text-neutral-500 hover:text-[#E51B2A] transition-colors"
            >
              Preview Site
            </a>
          </div>

          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E51B2A]">
              <Lock className="w-3.5 h-3.5" />
              <span>CMS Backend Portal</span>
            </p>
            <h1 className="font-display text-2xl font-bold text-neutral-900">
              {isSetup ? 'Create Primary Admin Account' : 'Sign in to 360 Management CMS'}
            </h1>
            <p className="text-xs text-neutral-500 leading-relaxed">
              {isSetup
                ? 'Set up your first Super Administrator account to unlock content, media, SEO, and user management.'
                : 'Enter your administrator credentials to manage website content, media, SEO, and client enquiries.'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {isSetup && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#E51B2A] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#E51B2A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={isSetup ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#E51B2A] focus:outline-none"
              />
            </div>

            {authError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full py-2.5 rounded-xl bg-[#E51B2A] text-white text-sm font-bold hover:bg-[#c81529] transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {submittingAuth && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSetup ? 'Claim Admin & Continue' : 'Sign In'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const canEdit = authStatus.adminRole === 'super_admin' || authStatus.adminRole === 'editor';
  const isSuperAdmin = authStatus.adminRole === 'super_admin';

  const navItems: { id: AdminTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'site', label: 'Site & Pages', icon: SlidersHorizontal },
    { id: 'brands', label: 'Brands', icon: Layers },
    { id: 'news', label: 'News & Journal', icon: FileText },
    { id: 'clients', label: 'Clients & Feedbacks', icon: Building2 },
    { id: 'seo', label: 'SEO & Routes', icon: Globe },
    { id: 'enquiries', label: 'Enquiries', icon: Inbox },
    { id: 'media', label: 'Media Library', icon: ImageIcon },
    ...(isSuperAdmin ? [{ id: 'users' as AdminTabId, label: 'CMS Users', icon: Users }] : []),
    { id: 'preview', label: 'Website Preview', icon: Eye },
  ];

  return (
    <div className="min-h-screen bg-[#f5f6f8] text-neutral-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-neutral-200 shrink-0">
        <div className="p-5 border-b border-neutral-200">
          <BrandWordmark360 tone="dark" size="sm" />
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#E51B2A] mt-2">
            CMS Backend Portal
          </p>
        </div>

        <nav aria-label="CMS Navigation" className="p-3 space-y-1 flex-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E51B2A] text-white shadow-sm'
                    : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-neutral-200 space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-neutral-900 truncate">{authStatus.adminName}</p>
            <p className="text-[11px] text-neutral-500 truncate">{authStatus.adminEmail}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-neutral-200 px-4 h-16 flex items-center justify-between">
        <BrandWordmark360 tone="dark" size="xs" />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadCmsState()}
            aria-label="Refresh CMS data"
            className="p-2 rounded-lg text-neutral-600 hover:bg-neutral-100"
          >
            <RefreshCw className={`w-4 h-4 ${loadingCms ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle CMS menu"
            className="p-2 rounded-lg text-neutral-800 hover:bg-neutral-100"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-neutral-200 px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold ${
                  activeTab === item.id ? 'bg-[#E51B2A] text-white' : 'text-neutral-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold text-red-600"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
        {toast && (
          <div
            role="status"
            className={`mb-5 rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2.5 shadow-sm border ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.msg}</span>
          </div>
        )}

        {!cmsData ? (
          <div className="py-20 flex items-center justify-center gap-3 text-sm text-neutral-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#E51B2A]" />
            <span>Loading live CMS records...</span>
          </div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <OverviewTab
                data={cmsData}
                onSelectTab={(tab) => setActiveTab(tab as AdminTabId)}
              />
            )}
            {activeTab === 'site' && (
              <SitePagesTab
                settings={cmsData.settings}
                canEdit={canEdit}
                onSaved={loadCmsState}
                onNotify={notify}
              />
            )}
            {activeTab === 'brands' && (
              <BrandsTab
                brands={cmsData.brands}
                categories={cmsData.brandCategories}
                canEdit={canEdit}
                onSaved={loadCmsState}
                onNotify={notify}
              />
            )}
            {activeTab === 'news' && (
              <NewsTab
                news={cmsData.news}
                categories={cmsData.newsCategories}
                brands={cmsData.brands}
                canEdit={canEdit}
                onSaved={loadCmsState}
                onNotify={notify}
              />
            )}
            {activeTab === 'clients' && (
              <ClientsFeedbacksTab
                clients={cmsData.clients}
                feedbacks={cmsData.feedbacks}
                canEdit={canEdit}
                onSaved={loadCmsState}
                onNotify={notify}
              />
            )}
            {activeTab === 'seo' && (
              <SeoPagesTab
                pageSeo={cmsData.pageSeo}
                canEdit={canEdit}
                onSaved={loadCmsState}
                onNotify={notify}
              />
            )}
            {activeTab === 'enquiries' && (
              <EnquiriesTab
                enquiries={cmsData.enquiries}
                canEdit={canEdit}
                onSaved={loadCmsState}
                onNotify={notify}
              />
            )}
            {activeTab === 'media' && <MediaLibraryTab canEdit={canEdit} onNotify={notify} />}
            {activeTab === 'users' && (
              <UsersTab
                currentUserId={authStatus.adminUserId}
                isSuperAdmin={isSuperAdmin}
                onNotify={notify}
              />
            )}
            {activeTab === 'preview' && <WebsitePreviewTab />}
          </>
        )}
      </main>
    </div>
  );
};
