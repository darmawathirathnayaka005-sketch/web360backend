import React, { useRef, useState } from 'react';
import { FolderOpen, Image as ImageIcon, Loader2, Trash2, Upload, X } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { MediaAssetItem } from '../../types/cms';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  folder?: string;
  helperText?: string;
  previewBg?: 'dark' | 'light';
  disabled?: boolean;
}

export const ImageUploadField: React.FC<ImageUploadFieldProps> = ({
  label,
  value,
  onChange,
  folder = 'general',
  helperText,
  previewBg = 'dark',
  disabled = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState<MediaAssetItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const res = await adminApi.uploadImage(file, folder);
      onChange(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const openLibrary = async () => {
    setPickerOpen(true);
    setLoadingLibrary(true);
    try {
      const res = await adminApi.listMedia();
      setLibraryItems(res.items || []);
    } catch {
      setLibraryItems([]);
    } finally {
      setLoadingLibrary(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-neutral-700">{label}</label>
      <div className="flex flex-col sm:flex-row items-start gap-3">
        <div
          className={`w-28 h-20 rounded-xl border border-neutral-200 overflow-hidden flex items-center justify-center shrink-0 ${
            previewBg === 'dark' ? 'bg-[#121216]' : 'bg-neutral-50'
          }`}
        >
          {value ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-full object-contain p-1.5"
            />
          ) : (
            <ImageIcon className="w-6 h-6 text-neutral-400" aria-hidden="true" />
          )}
        </div>

        <div className="flex-1 w-full space-y-2">
          <input
            type="text"
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://... or upload an image file"
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-[#E51B2A] focus:outline-none disabled:bg-neutral-100"
          />

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-semibold hover:bg-[#E51B2A] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={openLibrary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 text-xs font-semibold hover:bg-neutral-50 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Media Library</span>
            </button>

            {value && !disabled && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {helperText && <p className="text-[11px] text-neutral-500">{helperText}</p>}
          {error && (
            <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
              {error}
            </p>
          )}
        </div>
      </div>

      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select image from Media Library"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-neutral-200 max-w-3xl w-full max-h-[80vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
              <div>
                <h3 className="font-display text-base font-bold text-neutral-900">
                  Cloud Media Library
                </h3>
                <p className="text-xs text-neutral-500">
                  Select a permanently stored image to insert into this field.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close media picker"
                className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {loadingLibrary ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-neutral-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading uploaded media...</span>
                </div>
              ) : libraryItems.length === 0 ? (
                <div className="py-12 text-center text-sm text-neutral-500">
                  No uploaded images found yet. Upload an image using the button above.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {libraryItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onChange(item.url);
                        setPickerOpen(false);
                      }}
                      className="group rounded-xl border border-neutral-200 overflow-hidden bg-neutral-50 hover:border-[#E51B2A] transition-all text-left cursor-pointer"
                    >
                      <div className="aspect-square bg-[#121216] flex items-center justify-center p-2">
                        <img
                          src={item.url}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                      <div className="p-2">
                        <p className="text-[11px] font-semibold text-neutral-800 truncate">
                          {item.name}
                        </p>
                        <p className="text-[10px] text-neutral-500 uppercase">{item.folder}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
