import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, RefreshCw, Trash2, Upload } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { MediaAssetItem } from '../../types/cms';

interface MediaLibraryTabProps {
  canEdit: boolean;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const MediaLibraryTab: React.FC<MediaLibraryTabProps> = ({ canEdit, onNotify }) => {
  const [items, setItems] = useState<MediaAssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [folder, setFolder] = useState('general');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listMedia();
      setItems(res.items || []);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load media library.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await adminApi.uploadImage(file, folder);
      await loadItems();
      onNotify(`"${file.name}" uploaded permanently to cloud storage.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (item: MediaAssetItem) => {
    try {
      await adminApi.deleteMedia(item.path);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      onNotify(`Removed "${item.name}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete asset.', 'error');
    }
  };

  const handleCopy = async (item: MediaAssetItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onNotify('Could not copy URL to clipboard.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-neutral-900">
            Permanent Cloud Media Library ({items.length})
          </h2>
          <p className="text-sm text-neutral-500">
            Upload photos directly to persistent cloud storage for use across brands, news, galleries, and hero banners.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="general">Folder: General</option>
            <option value="hero">Folder: Heroes</option>
            <option value="brands">Folder: Brands</option>
            <option value="news">Folder: News</option>
            <option value="gallery">Folder: Gallery</option>
            <option value="clients">Folder: Clients</option>
            <option value="feedbacks">Folder: Feedbacks</option>
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleUpload}
            className="hidden"
          />

          {canEdit && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E51B2A] text-white text-xs font-bold hover:bg-[#c81529] disabled:opacity-50 cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadItems()}
            aria-label="Refresh media library"
            className="p-2 rounded-xl border border-neutral-300 bg-white text-neutral-600 hover:bg-neutral-50 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-neutral-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading stored media files...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white border border-neutral-200 p-12 text-center text-sm text-neutral-500">
          No uploaded images yet. Click <strong>Upload Photo</strong> above to add permanent media assets.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white border border-neutral-200 overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#121216] flex items-center justify-center p-2">
                <img
                  src={item.url}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold text-neutral-900 truncate" title={item.name}>
                    {item.name}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-neutral-400">
                    {item.folder}
                    {item.sizeBytes ? ` · ${(item.sizeBytes / 1024).toFixed(0)} KB` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      aria-label={`Delete ${item.name}`}
                      className="p-1.5 rounded-lg border border-neutral-200 text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
