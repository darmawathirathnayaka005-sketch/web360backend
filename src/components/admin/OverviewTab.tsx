import React from 'react';
import {
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  Inbox,
  Layers,
  MessageSquareQuote,
  Users,
} from 'lucide-react';
import type { CmsAdminData } from '../../types/cms';

interface OverviewTabProps {
  data: CmsAdminData;
  onSelectTab: (tab: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ data, onSelectTab }) => {
  const activeBrands = data.brands.filter((b) => b.isActive !== false).length;
  const publishedNews = data.news.filter((n) => n.isPublished !== false).length;
  const newEnquiries = data.enquiries.filter((e) => e.status === 'new').length;

  const cards = [
    {
      label: 'Active Brands',
      value: activeBrands,
      sub: `${data.brands.length} total configured`,
      icon: Layers,
      tab: 'brands',
    },
    {
      label: 'Published News',
      value: publishedNews,
      sub: `${data.news.length} total articles`,
      icon: FileText,
      tab: 'news',
    },
    {
      label: 'Client Partners',
      value: data.clients.length,
      sub: `${data.feedbacks.length} client feedbacks`,
      icon: Building2,
      tab: 'clients',
    },
    {
      label: 'Corporate Enquiries',
      value: data.enquiries.length,
      sub: `${newEnquiries} awaiting response`,
      icon: Inbox,
      tab: 'enquiries',
    },
    {
      label: 'SEO Route Profiles',
      value: data.pageSeo.length,
      sub: 'Indexed pages & metadata',
      icon: Globe,
      tab: 'seo',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-neutral-900">CMS Dashboard Overview</h2>
          <p className="text-sm text-neutral-500">
            Manage 360 Management website pages, brands, news journal, media, SEO, and client enquiries.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold w-fit">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Direct Atomic Sync Active</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onSelectTab(card.tab)}
              className="text-left rounded-2xl bg-white border border-neutral-200 p-5 hover:border-[#E51B2A]/60 hover:shadow-md transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-neutral-500">{card.label}</span>
                <span className="w-8 h-8 rounded-lg bg-[#E51B2A]/10 text-[#E51B2A] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="font-display text-2xl font-bold text-neutral-900 tabular-nums">
                {card.value}
              </p>
              <p className="text-xs text-neutral-500 mt-1">{card.sub}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-neutral-900">Recent Enquiries</h3>
            <button
              type="button"
              onClick={() => onSelectTab('enquiries')}
              className="text-xs font-semibold text-[#E51B2A] hover:underline cursor-pointer"
            >
              Manage All
            </button>
          </div>
          {data.enquiries.length === 0 ? (
            <p className="text-sm text-neutral-500 py-6 text-center">
              No enquiries received yet. Submissions from the public contact form will appear here automatically.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {data.enquiries.slice(0, 5).map((enq) => (
                <div key={enq.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-900 truncate">
                      {enq.fullName}{' '}
                      <span className="font-normal text-neutral-500">— {enq.companyName}</span>
                    </p>
                    <p className="text-xs text-neutral-500 truncate">
                      {enq.interestedService} · {enq.corporateEmail}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 shrink-0">
                    {enq.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-neutral-900">Quick Actions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: 'Edit Home & Page Heroes', tab: 'site', icon: Globe },
              { label: 'Add / Manage Brands', tab: 'brands', icon: Layers },
              { label: 'Publish News Article', tab: 'news', icon: FileText },
              { label: 'Add Clients & Feedbacks', tab: 'clients', icon: MessageSquareQuote },
              { label: 'Upload Cloud Media', tab: 'media', icon: Building2 },
              { label: 'Manage CMS Users', tab: 'users', icon: Users },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onSelectTab(item.tab)}
                  className="flex items-center gap-3 p-3.5 rounded-xl border border-neutral-200 hover:border-[#E51B2A] hover:bg-[#E51B2A]/5 transition-all text-left cursor-pointer"
                >
                  <Icon className="w-4 h-4 text-[#E51B2A] shrink-0" />
                  <span className="text-xs font-semibold text-neutral-800">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
