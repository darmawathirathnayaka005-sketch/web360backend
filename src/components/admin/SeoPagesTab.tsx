import React, { useState } from 'react';
import { Edit2, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { PageSeoRecord } from '../../types/cms';
import { normalizeRoutePath } from '../../utils/cmsHelpers';
import { ImageUploadField } from './ImageUploadField';

interface SeoPagesTabProps {
  pageSeo: PageSeoRecord[];
  canEdit: boolean;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const SeoPagesTab: React.FC<SeoPagesTabProps> = ({
  pageSeo,
  canEdit,
  onSaved,
  onNotify,
}) => {
  const [editing, setEditing] = useState<PageSeoRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!editing || !editing.routePath.trim()) {
      onNotify('Route path is required (e.g. /about or /news).', 'error');
      return;
    }
    setSaving(true);
    try {
      const normalized = normalizeRoutePath(editing.routePath);
      const payload: PageSeoRecord = {
        ...editing,
        routePath: normalized,
        canonicalPath: normalizeRoutePath(editing.canonicalPath || normalized),
      };
      if (isNew || !editing.id) {
        await adminApi.createPageSeo(payload);
      } else {
        await adminApi.updatePageSeo(editing.id, payload);
      }
      await onSaved();
      setEditing(null);
      onNotify(`SEO profile for "${normalized}" saved permanently.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save SEO record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record: PageSeoRecord) => {
    try {
      await adminApi.deletePageSeo(record.id);
      await onSaved();
      onNotify(`SEO profile for "${record.routePath}" deleted.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete SEO record.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-neutral-900">
            Page SEO &amp; URL Path Manager
          </h2>
          <p className="text-sm text-neutral-500">
            Configure custom titles, meta descriptions, keywords, OpenGraph share images, and canonical paths for every page.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setEditing({
                id: '',
                routePath: '/',
                pageLabel: '',
                metaTitle: '',
                metaDescription: '',
                ogTitle: '',
                ogDescription: '',
                ogImageUrl: '',
                keywords: '',
                canonicalPath: '/',
                robots: 'index, follow',
              });
              setIsNew(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E51B2A] text-white text-xs font-bold hover:bg-[#c81529] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add SEO Page Route</span>
          </button>
        )}
      </div>

      {editing && (
        <div className="rounded-2xl bg-white border-2 border-[#E51B2A]/40 p-6 space-y-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
            <h3 className="font-display text-base font-bold text-neutral-900">
              {isNew ? 'Add Page SEO Profile' : `Edit SEO: ${editing.routePath}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1.5 text-neutral-500 hover:bg-neutral-100 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Route Path *
              </label>
              <input
                type="text"
                value={editing.routePath}
                onChange={(e) => setEditing({ ...editing, routePath: e.target.value })}
                placeholder="/brands or /news/my-post"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Page Label
              </label>
              <input
                type="text"
                value={editing.pageLabel}
                onChange={(e) => setEditing({ ...editing, pageLabel: e.target.value })}
                placeholder="e.g. About Us Page"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Canonical Path
              </label>
              <input
                type="text"
                value={editing.canonicalPath || ''}
                onChange={(e) => setEditing({ ...editing, canonicalPath: e.target.value })}
                placeholder="/about"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Meta Title
              </label>
              <input
                type="text"
                value={editing.metaTitle || ''}
                onChange={(e) => setEditing({ ...editing, metaTitle: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                SEO Keywords
              </label>
              <input
                type="text"
                value={editing.keywords || ''}
                onChange={(e) => setEditing({ ...editing, keywords: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Meta Description
            </label>
            <textarea
              rows={2}
              value={editing.metaDescription || ''}
              onChange={(e) => setEditing({ ...editing, metaDescription: e.target.value })}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <ImageUploadField
            label="Social Share (OpenGraph) Image"
            value={editing.ogImageUrl || ''}
            onChange={(url) => setEditing({ ...editing, ogImageUrl: url })}
            folder="seo"
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#E51B2A] text-white text-xs font-bold cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save SEO Profile</span>
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        {pageSeo.map((rec) => (
          <div
            key={rec.id}
            className="rounded-xl bg-white border border-neutral-200 p-4 flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-neutral-900 text-white text-[11px] font-mono">
                  {rec.routePath}
                </span>
                <span className="text-sm font-bold text-neutral-900 truncate">{rec.pageLabel}</span>
              </div>
              <p className="text-xs text-neutral-600 truncate mt-1">
                {rec.metaTitle || 'No custom title set'}
              </p>
            </div>
            {canEdit && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditing({ ...rec });
                    setIsNew(false);
                  }}
                  aria-label={`Edit SEO for ${rec.routePath}`}
                  className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(rec)}
                  aria-label={`Delete SEO for ${rec.routePath}`}
                  className="p-2 rounded-lg border border-neutral-200 text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
