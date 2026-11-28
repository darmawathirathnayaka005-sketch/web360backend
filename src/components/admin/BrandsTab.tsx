import React, { useState } from 'react';
import { Edit2, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { BrandCategoryEntity, CmsBrandEntity } from '../../types/cms';
import { sanitizeSlug } from '../../utils/cmsHelpers';
import { ImageUploadField } from './ImageUploadField';

interface BrandsTabProps {
  brands: CmsBrandEntity[];
  categories: BrandCategoryEntity[];
  canEdit: boolean;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

function createEmptyBrand(order: number): CmsBrandEntity {
  return {
    id: '',
    slug: '',
    name: '',
    cardTitle: '',
    cardSubtitle: '',
    shortCategory: '',
    brandGroup: 'corporate',
    categoryId: 'corporate',
    tagline: '',
    summary: '',
    overview: '',
    capabilities: [],
    keyOutcomes: [],
    idealFor: [],
    accentTint: '#E51B2A',
    logoLightUrl: '',
    logoDarkUrl: '',
    bannerImage: {
      src: '/assets/images/journal-corporate-overview.jpg',
      alt: '',
      focalPointClass: 'object-center',
    },
    gallery: [],
    seo: { metaTitle: '', metaDescription: '', canonicalPath: '', robots: 'index, follow' },
    displayOrder: order,
    isActive: true,
  };
}

export const BrandsTab: React.FC<BrandsTabProps> = ({
  brands,
  categories,
  canEdit,
  onSaved,
  onNotify,
}) => {
  const [editing, setEditing] = useState<CmsBrandEntity | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newCategoryLabel, setNewCategoryLabel] = useState('');

  const openCreate = () => {
    setEditing(createEmptyBrand(brands.length + 1));
    setIsNew(true);
  };

  const openEdit = (brand: CmsBrandEntity) => {
    setEditing(JSON.parse(JSON.stringify(brand)));
    setIsNew(false);
  };

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.name.trim()) {
      onNotify('Please enter a brand name.', 'error');
      return;
    }
    setSaving(true);
    try {
      const slug = sanitizeSlug(editing.slug || editing.name, `brand-${Date.now()}`);
      const payload: CmsBrandEntity = {
        ...editing,
        slug,
        cardTitle: editing.cardTitle.trim() || editing.name.toUpperCase(),
        seo: {
          ...(editing.seo || {}),
          canonicalPath: editing.seo?.canonicalPath?.trim() || `/brands/${slug}`,
        },
      };
      if (isNew || !editing.id) {
        await adminApi.createBrand({ ...payload, id: slug });
      } else {
        await adminApi.updateBrand(editing.id, payload);
      }
      await onSaved();
      setEditing(null);
      onNotify(`Brand "${editing.name}" saved permanently.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save brand.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (brand: CmsBrandEntity) => {
    if (!canEdit) return;
    try {
      await adminApi.deleteBrand(brand.id);
      await onSaved();
      onNotify(`Brand "${brand.name}" deleted.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete brand.', 'error');
    }
  };

  const handleAddCategory = async () => {
    const label = newCategoryLabel.trim();
    if (!label) return;
    try {
      await adminApi.saveBrandCategory({
        label,
        slug: sanitizeSlug(label),
        displayOrder: categories.length + 1,
      });
      setNewCategoryLabel('');
      await onSaved();
      onNotify(`Brand category "${label}" added.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add category.', 'error');
    }
  };

  const handleDeleteCategory = async (cat: BrandCategoryEntity) => {
    try {
      await adminApi.deleteBrandCategory(cat.id);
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
            Ecosystem Brands &amp; Categories
          </h2>
          <p className="text-sm text-neutral-500">
            Add or update operating brands, logos, hero banners, photo galleries, and custom SEO paths.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E51B2A] text-white text-xs font-bold hover:bg-[#c81529] transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Brand</span>
          </button>
        )}
      </div>

      {/* Brand Categories Bar */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          Brand Categories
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
                placeholder="New brand category..."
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

      {/* Editor Modal / Panel */}
      {editing && (
        <div className="rounded-2xl bg-white border-2 border-[#E51B2A]/40 p-6 space-y-5 shadow-lg">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
            <h3 className="font-display text-lg font-bold text-neutral-900">
              {isNew ? 'Create New Brand' : `Edit Brand: ${editing.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label="Cancel editing brand"
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Brand Name *
              </label>
              <input
                type="text"
                value={editing.name}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    name: e.target.value,
                    slug: isNew ? sanitizeSlug(e.target.value) : editing.slug,
                    cardTitle: isNew ? e.target.value.toUpperCase() : editing.cardTitle,
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                URL Path Slug (/brands/...)
              </label>
              <input
                type="text"
                value={editing.slug}
                onChange={(e) => setEditing({ ...editing, slug: sanitizeSlug(e.target.value) })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Category
              </label>
              <select
                value={editing.categoryId}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    categoryId: e.target.value,
                    brandGroup:
                      e.target.value === 'creative'
                        ? 'creative'
                        : e.target.value === 'corporate'
                          ? 'corporate'
                          : 'other',
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Card Subtitle
              </label>
              <input
                type="text"
                value={editing.cardSubtitle}
                onChange={(e) => setEditing({ ...editing, cardSubtitle: e.target.value })}
                placeholder="e.g. Marketing Solutions"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Short Category Label
              </label>
              <input
                type="text"
                value={editing.shortCategory}
                onChange={(e) => setEditing({ ...editing, shortCategory: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end gap-4">
              <div className="w-24">
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Order</label>
                <input
                  type="number"
                  value={editing.displayOrder}
                  onChange={(e) =>
                    setEditing({ ...editing, displayOrder: Number(e.target.value) || 1 })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold pb-2.5">
                <input
                  type="checkbox"
                  checked={editing.isActive !== false}
                  onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                />
                <span>Active on Website</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Tagline</label>
              <input
                type="text"
                value={editing.tagline}
                onChange={(e) => setEditing({ ...editing, tagline: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Short Summary
              </label>
              <input
                type="text"
                value={editing.summary}
                onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Full Overview
            </label>
            <textarea
              rows={3}
              value={editing.overview}
              onChange={(e) => setEditing({ ...editing, overview: e.target.value })}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
            <ImageUploadField
              label="Brand Logo (White / Light for Dark Cards)"
              value={editing.logoLightUrl || ''}
              onChange={(url) => setEditing({ ...editing, logoLightUrl: url })}
              folder="brands"
              previewBg="dark"
            />
            <ImageUploadField
              label="Brand Logo (Dark / Color for White Backgrounds)"
              value={editing.logoDarkUrl || ''}
              onChange={(url) => setEditing({ ...editing, logoDarkUrl: url })}
              folder="brands"
              previewBg="light"
            />
          </div>

          <ImageUploadField
            label="Brand Page Hero Banner Image"
            value={editing.bannerImage?.src || ''}
            onChange={(url) =>
              setEditing({
                ...editing,
                bannerImage: {
                  ...editing.bannerImage,
                  src: url,
                  alt: editing.bannerImage?.alt || `${editing.name} banner`,
                },
              })
            }
            folder="brands"
          />

          {/* Gallery Images */}
          <div className="space-y-3 pt-2 border-t border-neutral-100">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                Brand Gallery Photos ({(editing.gallery || []).length})
              </p>
              <button
                type="button"
                onClick={() =>
                  setEditing({
                    ...editing,
                    gallery: [
                      ...(editing.gallery || []),
                      { src: '', alt: `${editing.name} visual`, caption: '' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#E51B2A] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Gallery Photo</span>
              </button>
            </div>
            {(editing.gallery || []).map((item, idx) => (
              <div key={idx} className="p-3 rounded-xl border border-neutral-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-neutral-500">
                    Gallery Photo #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        gallery: (editing.gallery || []).filter((_, i) => i !== idx),
                      })
                    }
                    className="text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <ImageUploadField
                  label="Photo URL / Upload"
                  value={item.src}
                  onChange={(url) => {
                    const next = [...(editing.gallery || [])];
                    next[idx] = { ...item, src: url };
                    setEditing({ ...editing, gallery: next });
                  }}
                  folder="gallery"
                />
                <input
                  type="text"
                  value={item.caption || ''}
                  onChange={(e) => {
                    const next = [...(editing.gallery || [])];
                    next[idx] = { ...item, caption: e.target.value, alt: e.target.value || item.alt };
                    setEditing({ ...editing, gallery: next });
                  }}
                  placeholder="Photo caption..."
                  className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          {/* SEO Settings */}
          <div className="space-y-3 pt-3 border-t border-neutral-100">
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-600">
              Brand Page SEO Metadata
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={editing.seo?.metaTitle || ''}
                onChange={(e) =>
                  setEditing({ ...editing, seo: { ...(editing.seo || {}), metaTitle: e.target.value } })
                }
                placeholder="Meta Title"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={editing.seo?.keywords || ''}
                onChange={(e) =>
                  setEditing({ ...editing, seo: { ...(editing.seo || {}), keywords: e.target.value } })
                }
                placeholder="SEO Keywords"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={editing.seo?.metaDescription || ''}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  seo: { ...(editing.seo || {}), metaDescription: e.target.value },
                })
              }
              placeholder="Meta Description"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
            />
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
              <span>{saving ? 'Saving...' : 'Save Brand'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Brand Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {brands.map((brand) => (
          <div
            key={brand.id}
            className="rounded-2xl bg-white border border-neutral-200 p-4 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-16 h-16 rounded-xl bg-[#111116] border border-neutral-200 flex items-center justify-center p-2 shrink-0">
                {brand.logoLightUrl ? (
                  <img
                    src={brand.logoLightUrl}
                    alt={brand.name}
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <span className="text-xs font-bold text-white text-center leading-tight">
                    {brand.name.slice(0, 6)}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="font-display text-sm font-bold text-neutral-900 truncate">
                    {brand.name}
                  </h4>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                      brand.isActive !== false
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-neutral-100 text-neutral-500'
                    }`}
                  >
                    {brand.isActive !== false ? 'Active' : 'Hidden'}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 truncate">{brand.cardSubtitle}</p>
                <p className="text-[11px] font-mono text-neutral-400 truncate">
                  /brands/{brand.slug}
                </p>
              </div>
            </div>

            {canEdit && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(brand)}
                  aria-label={`Edit ${brand.name}`}
                  className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:text-[#111111] hover:bg-neutral-50 cursor-pointer"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(brand)}
                  aria-label={`Delete ${brand.name}`}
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
