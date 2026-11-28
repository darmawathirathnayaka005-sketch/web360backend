import React, { useState } from 'react';
import { Edit2, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { CmsBrandEntity, CmsNewsArticle, NewsCategoryEntity } from '../../types/cms';
import { sanitizeSlug } from '../../utils/cmsHelpers';
import { ImageUploadField } from './ImageUploadField';

interface NewsTabProps {
  news: CmsNewsArticle[];
  categories: NewsCategoryEntity[];
  brands: CmsBrandEntity[];
  canEdit: boolean;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

function createEmptyNews(defaultCategory: string): CmsNewsArticle {
  return {
    id: '',
    slug: '',
    title: '',
    category: defaultCategory || 'Corporate Structure',
    divisionName: '360 Management',
    brandId: '360',
    logoUrl: '',
    publishedAt: new Date().toISOString().slice(0, 10),
    publishedLabel: 'Official Group Briefing',
    readTime: '3 min read',
    isSampleEntry: false,
    isPublished: true,
    coverImage: {
      src: '/assets/images/journal-corporate-overview.jpg',
      alt: '',
      focalPointClass: 'object-center',
    },
    shortIntro: '',
    content: [],
    keyHighlights: [],
    gallery: [],
    relatedSlugs: [],
    seo: { metaTitle: '', metaDescription: '', canonicalPath: '', robots: 'index, follow' },
  };
}

export const NewsTab: React.FC<NewsTabProps> = ({
  news,
  categories,
  brands,
  canEdit,
  onSaved,
  onNotify,
}) => {
  const [editing, setEditing] = useState<CmsNewsArticle | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newCategoryLabel, setNewCategoryLabel] = useState('');

  const openCreate = () => {
    setEditing(createEmptyNews(categories[0]?.label || 'Corporate Structure'));
    setIsNew(true);
  };

  const openEdit = (article: CmsNewsArticle) => {
    setEditing(JSON.parse(JSON.stringify(article)));
    setIsNew(false);
  };

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.title.trim()) {
      onNotify('Please enter an article title.', 'error');
      return;
    }
    setSaving(true);
    try {
      const slug = sanitizeSlug(editing.slug || editing.title, `news-${Date.now()}`);
      const payload: CmsNewsArticle = {
        ...editing,
        slug,
        coverImage: {
          ...editing.coverImage,
          alt: editing.coverImage?.alt?.trim() || editing.title,
        },
        seo: {
          ...(editing.seo || {}),
          canonicalPath: editing.seo?.canonicalPath?.trim() || `/news/${slug}`,
        },
      };
      if (isNew || !editing.id) {
        await adminApi.createNews(payload);
      } else {
        await adminApi.updateNews(editing.id, payload);
      }
      await onSaved();
      setEditing(null);
      onNotify(`News article "${editing.title}" saved permanently.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save news article.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (article: CmsNewsArticle) => {
    if (!canEdit) return;
    try {
      await adminApi.deleteNews(article.id);
      await onSaved();
      onNotify(`Article "${article.title}" deleted.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete article.', 'error');
    }
  };

  const handleAddCategory = async () => {
    const label = newCategoryLabel.trim();
    if (!label) return;
    try {
      await adminApi.saveNewsCategory({
        label,
        slug: sanitizeSlug(label),
        displayOrder: categories.length + 1,
      });
      setNewCategoryLabel('');
      await onSaved();
      onNotify(`News category "${label}" added.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add category.', 'error');
    }
  };

  const handleDeleteCategory = async (cat: NewsCategoryEntity) => {
    try {
      await adminApi.deleteNewsCategory(cat.id);
      await onSaved();
      onNotify(`Category "${cat.label}" removed.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not remove category.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-neutral-900">
            News Journal, Categories &amp; Project Galleries
          </h2>
          <p className="text-sm text-neutral-500">
            Publish corporate briefings with cover photos, partner/article logos, photo galleries, and custom SEO slugs.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E51B2A] text-white text-xs font-bold hover:bg-[#c81529] transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add News Article</span>
          </button>
        )}
      </div>

      {/* News Categories */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          News Categories
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 text-xs font-semibold text-neutral-800"
            >
              <span>{cat.label}</span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat)}
                  aria-label={`Remove ${cat.label}`}
                  className="text-neutral-400 hover:text-red-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </span>
          ))}
          {canEdit && (
            <div className="flex items-center gap-1.5 ml-auto">
              <input
                type="text"
                value={newCategoryLabel}
                onChange={(e) => setNewCategoryLabel(e.target.value)}
                placeholder="New news category..."
                className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCategory}
                className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-semibold hover:bg-[#E51B2A] cursor-pointer"
              >
                Add
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Editor Panel */}
      {editing && (
        <div className="rounded-2xl bg-white border-2 border-[#E51B2A]/40 p-6 space-y-5 shadow-lg">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
            <h3 className="font-display text-lg font-bold text-neutral-900">
              {isNew ? 'Publish New Article' : `Edit Article`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label="Cancel editing article"
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Article Title *
              </label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    title: e.target.value,
                    slug: isNew ? sanitizeSlug(e.target.value) : editing.slug,
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Custom URL Path Slug (/news/...)
              </label>
              <input
                type="text"
                value={editing.slug}
                onChange={(e) => setEditing({ ...editing, slug: sanitizeSlug(e.target.value) })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Category</label>
              <select
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Linked Brand / Division
              </label>
              <select
                value={editing.brandId}
                onChange={(e) => {
                  const chosen = brands.find((b) => b.id === e.target.value);
                  setEditing({
                    ...editing,
                    brandId: e.target.value,
                    divisionName: chosen ? chosen.name : '360 Management',
                  });
                }}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              >
                <option value="360">360 Management (Group)</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Published Date
              </label>
              <input
                type="date"
                value={editing.publishedAt}
                onChange={(e) => setEditing({ ...editing, publishedAt: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={editing.isPublished !== false}
                  onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })}
                />
                <span>Published Live</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Short Intro / Excerpt
            </label>
            <textarea
              rows={2}
              value={editing.shortIntro}
              onChange={(e) => setEditing({ ...editing, shortIntro: e.target.value })}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Article Body Paragraphs (separate paragraphs with a blank line)
            </label>
            <textarea
              rows={6}
              value={editing.content.join('\n\n')}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  content: e.target.value
                    .split(/\n{2,}/)
                    .map((p) => p.trim())
                    .filter(Boolean),
                })
              }
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Key Highlights (one highlight per line)
            </label>
            <textarea
              rows={3}
              value={(editing.keyHighlights || []).join('\n')}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  keyHighlights: e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
            <ImageUploadField
              label="Cover Photo"
              value={editing.coverImage.src}
              onChange={(url) =>
                setEditing({
                  ...editing,
                  coverImage: { ...editing.coverImage, src: url },
                })
              }
              folder="news"
            />
            <ImageUploadField
              label="Optional Article / Partner Logo"
              value={editing.logoUrl || ''}
              onChange={(url) => setEditing({ ...editing, logoUrl: url })}
              folder="news"
              previewBg="light"
              helperText="Auto-trimmed and centered cleanly on the news header badge."
            />
          </div>

          {/* Gallery */}
          <div className="space-y-3 pt-2 border-t border-neutral-100">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                Article Project Gallery ({editing.gallery.length})
              </p>
              <button
                type="button"
                onClick={() =>
                  setEditing({
                    ...editing,
                    gallery: [...editing.gallery, { src: '', alt: editing.title, caption: '' }],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#E51B2A] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Gallery Photo</span>
              </button>
            </div>
            {editing.gallery.map((media, idx) => (
              <div key={idx} className="p-3 rounded-xl border border-neutral-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-neutral-500">Photo #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        gallery: editing.gallery.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <ImageUploadField
                  label="Gallery Image"
                  value={media.src}
                  onChange={(url) => {
                    const next = [...editing.gallery];
                    next[idx] = { ...media, src: url };
                    setEditing({ ...editing, gallery: next });
                  }}
                  folder="gallery"
                />
                <input
                  type="text"
                  value={media.caption || ''}
                  onChange={(e) => {
                    const next = [...editing.gallery];
                    next[idx] = { ...media, caption: e.target.value, alt: e.target.value || media.alt };
                    setEditing({ ...editing, gallery: next });
                  }}
                  placeholder="Photo caption..."
                  className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#E51B2A] text-white text-xs font-bold hover:bg-[#c81529] disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Saving...' : 'Save Article'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Article List */}
      <div className="space-y-3">
        {news.map((article) => (
          <div
            key={article.id}
            className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={article.coverImage.src}
                alt={article.title}
                className="w-20 h-14 rounded-xl object-cover border border-neutral-200 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#E51B2A]/10 text-[#E51B2A]">
                    {article.category}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                      article.isPublished !== false
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {article.isPublished !== false ? 'Published' : 'Draft'}
                  </span>
                  <span className="text-[11px] text-neutral-400">{article.publishedAt}</span>
                </div>
                <h4 className="font-display text-sm font-bold text-neutral-900 truncate mt-1">
                  {article.title}
                </h4>
                <p className="text-[11px] font-mono text-neutral-400 truncate">
                  /news/{article.slug}
                </p>
              </div>
            </div>

            {canEdit && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(article)}
                  aria-label={`Edit ${article.title}`}
                  className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(article)}
                  aria-label={`Delete ${article.title}`}
                  className="p-2 rounded-lg border border-neutral-200 text-neutral-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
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
