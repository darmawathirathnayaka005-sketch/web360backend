import React, { useState } from 'react';
import { Monitor, RefreshCw, Smartphone } from 'lucide-react';

export const WebsitePreviewTab: React.FC = () => {
  const [route, setRoute] = useState('/site');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [reloadKey, setReloadKey] = useState(0);

  const routes = [
    { label: 'Home', path: '/site' },
    { label: 'News', path: '/site/news' },
    { label: 'Brands', path: '/site/brands' },
    { label: 'About Us', path: '/site/about' },
    { label: 'Contact', path: '/site/contact' },
    { label: 'Clients', path: '/site/clients' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-neutral-900">
            Live Website Preview
          </h2>
          <p className="text-sm text-neutral-500">
            Preview your saved CMS changes live in desktop or mobile viewports before checking the public site.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                device === 'desktop' ? 'bg-[#111111] text-white' : 'text-neutral-600'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                device === 'mobile' ? 'bg-[#111111] text-white' : 'text-neutral-600'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload Preview</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {routes.map((r) => (
          <button
            key={r.path}
            type="button"
            onClick={() => setRoute(r.path)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              route === r.path
                ? 'bg-[#E51B2A] text-white'
                : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-neutral-200/70 border border-neutral-300 p-3 flex justify-center overflow-x-auto">
        <iframe
          key={`${route}-${reloadKey}`}
          src={route}
          title="360 Management Live Website Preview"
          className={`bg-white rounded-xl shadow-xl border border-neutral-300 transition-all ${
            device === 'mobile' ? 'w-[390px] h-[740px]' : 'w-full h-[760px]'
          }`}
        />
      </div>
    </div>
  );
};
