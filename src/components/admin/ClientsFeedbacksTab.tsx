import React, { useState } from 'react';
import { Edit2, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { ClientEntity } from '../../data/clients';
import type { FeedbackEntity } from '../../types/cms';
import { sanitizeSlug } from '../../utils/cmsHelpers';
import { ImageUploadField } from './ImageUploadField';

interface ClientsFeedbacksTabProps {
  clients: ClientEntity[];
  feedbacks: FeedbackEntity[];
  canEdit: boolean;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const ClientsFeedbacksTab: React.FC<ClientsFeedbacksTabProps> = ({
  clients,
  feedbacks,
  canEdit,
  onSaved,
  onNotify,
}) => {
  const [editingClient, setEditingClient] = useState<ClientEntity | null>(null);
  const [isNewClient, setIsNewClient] = useState(false);

  const [editingFb, setEditingFb] = useState<FeedbackEntity | null>(null);
  const [isNewFb, setIsNewFb] = useState(false);

  const [saving, setSaving] = useState(false);

  const handleSaveClient = async () => {
    if (!editingClient || !editingClient.name.trim()) {
      onNotify('Client name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: ClientEntity = {
        ...editingClient,
        slug: sanitizeSlug(editingClient.slug || editingClient.name, `client-${Date.now()}`),
      };
      if (isNewClient || !editingClient.id) {
        await adminApi.createClient(payload);
      } else {
        await adminApi.updateClient(editingClient.id, payload);
      }
      await onSaved();
      setEditingClient(null);
      onNotify(`Client "${editingClient.name}" saved permanently.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save client.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClient = async (client: ClientEntity) => {
    try {
      await adminApi.deleteClient(client.id);
      await onSaved();
      onNotify(`Client "${client.name}" deleted.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete client.', 'error');
    }
  };

  const handleSaveFb = async () => {
    if (!editingFb || !editingFb.company.trim() || !editingFb.quote.trim() || !editingFb.author.trim()) {
      onNotify('Company, author, and quote are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (isNewFb || !editingFb.id) {
        await adminApi.createFeedback(editingFb);
      } else {
        await adminApi.updateFeedback(editingFb.id, editingFb);
      }
      await onSaved();
      setEditingFb(null);
      onNotify(`Feedback from "${editingFb.company}" saved permanently.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save feedback.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFb = async (fb: FeedbackEntity) => {
    try {
      await adminApi.deleteFeedback(fb.id);
      await onSaved();
      onNotify(`Feedback from "${fb.company}" deleted.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete feedback.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      {/* CLIENTS SECTION */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-neutral-900">Client Partners</h2>
            <p className="text-sm text-neutral-500">
              Manage client logos displayed across the homepage marquee and clients page.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditingClient({
                  id: '',
                  slug: '',
                  name: '',
                  subtitle: '',
                  accentColor: '#1c4779',
                  logoUrl: '',
                  websiteUrl: '',
                  displayOrder: clients.length + 1,
                  isActive: true,
                });
                setIsNewClient(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E51B2A] text-white text-xs font-bold hover:bg-[#c81529] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Client</span>
            </button>
          )}
        </div>

        {editingClient && (
          <div className="rounded-2xl bg-white border-2 border-[#E51B2A]/40 p-5 space-y-4 shadow-md">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-neutral-900">
                {isNewClient ? 'Add Client Partner' : `Edit Client: ${editingClient.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="p-1 text-neutral-500 hover:bg-neutral-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={editingClient.name}
                onChange={(e) => setEditingClient({ ...editingClient, name: e.target.value })}
                placeholder="Client Name *"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={editingClient.subtitle || ''}
                onChange={(e) => setEditingClient({ ...editingClient, subtitle: e.target.value })}
                placeholder="Industry / Subtitle"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={editingClient.displayOrder}
                onChange={(e) =>
                  setEditingClient({ ...editingClient, displayOrder: Number(e.target.value) || 1 })
                }
                placeholder="Order"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <ImageUploadField
              label="Client Logo Image"
              value={editingClient.logoUrl || ''}
              onChange={(url) => setEditingClient({ ...editingClient, logoUrl: url })}
              folder="clients"
              previewBg="light"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveClient}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#E51B2A] text-white text-xs font-bold cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Client</span>
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {clients.map((client) => (
            <div
              key={client.id}
              className="rounded-xl bg-white border border-neutral-200 p-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-lg bg-neutral-50 border border-neutral-200 flex items-center justify-center p-1.5 shrink-0">
                  {client.logoUrl ? (
                    <img
                      src={client.logoUrl}
                      alt={client.name}
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <span className="text-[10px] font-bold text-neutral-600 text-center">
                      {client.name.slice(0, 5)}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-neutral-900 truncate">{client.name}</p>
                  {client.subtitle && (
                    <p className="text-xs text-neutral-500 truncate">{client.subtitle}</p>
                  )}
                </div>
              </div>
              {canEdit && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingClient({ ...client });
                      setIsNewClient(false);
                    }}
                    aria-label={`Edit ${client.name}`}
                    className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteClient(client)}
                    aria-label={`Delete ${client.name}`}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* FEEDBACKS SECTION */}
      <div className="space-y-4 pt-6 border-t border-neutral-200">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-neutral-900">Client Feedbacks</h2>
            <p className="text-sm text-neutral-500">
              Manage client testimonials displayed on the homepage.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditingFb({
                  id: '',
                  company: '',
                  quote: '',
                  author: '',
                  role: 'Client Partner',
                  initials: '',
                  avatarUrl: '',
                  displayOrder: feedbacks.length + 1,
                  isActive: true,
                });
                setIsNewFb(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold hover:bg-[#E51B2A] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Feedback</span>
            </button>
          )}
        </div>

        {editingFb && (
          <div className="rounded-2xl bg-white border-2 border-[#E51B2A]/40 p-5 space-y-4 shadow-md">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-neutral-900">
                {isNewFb ? 'Add Client Feedback' : `Edit Feedback: ${editingFb.company}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingFb(null)}
                className="p-1 text-neutral-500 hover:bg-neutral-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={editingFb.company}
                onChange={(e) => setEditingFb({ ...editingFb, company: e.target.value })}
                placeholder="Company Name *"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={editingFb.author}
                onChange={(e) => setEditingFb({ ...editingFb, author: e.target.value })}
                placeholder="Author Full Name *"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={editingFb.role}
                onChange={(e) => setEditingFb({ ...editingFb, role: e.target.value })}
                placeholder="Role / Title"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={3}
              value={editingFb.quote}
              onChange={(e) => setEditingFb({ ...editingFb, quote: e.target.value })}
              placeholder="Client feedback quote *"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
            <ImageUploadField
              label="Optional Author Avatar / Company Mark"
              value={editingFb.avatarUrl || ''}
              onChange={(url) => setEditingFb({ ...editingFb, avatarUrl: url })}
              folder="feedbacks"
              previewBg="light"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingFb(null)}
                className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveFb}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#E51B2A] text-white text-xs font-bold cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Feedback</span>
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {feedbacks.map((fb) => (
            <div
              key={fb.id}
              className="rounded-xl bg-white border border-neutral-200 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-neutral-900">{fb.company}</p>
                  {canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFb({ ...fb });
                          setIsNewFb(false);
                        }}
                        aria-label={`Edit feedback from ${fb.company}`}
                        className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFb(fb)}
                        aria-label={`Delete feedback from ${fb.company}`}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">“{fb.quote}”</p>
              </div>
              <p className="text-xs font-semibold text-neutral-800">
                {fb.author} <span className="font-normal text-neutral-500">· {fb.role}</span>
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
