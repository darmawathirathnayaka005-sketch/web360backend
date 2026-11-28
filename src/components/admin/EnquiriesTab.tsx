import React, { useMemo, useState } from 'react';
import { Download, Loader2, Search, Trash2 } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { EnquiryRecord, EnquiryStatus } from '../../types/cms';

interface EnquiriesTabProps {
  enquiries: EnquiryRecord[];
  canEdit: boolean;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const EnquiriesTab: React.FC<EnquiriesTabProps> = ({
  enquiries,
  canEdit,
  onSaved,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [downloading, setDownloading] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.fullName.toLowerCase().includes(q) ||
        e.companyName.toLowerCase().includes(q) ||
        e.corporateEmail.toLowerCase().includes(q) ||
        e.interestedService.toLowerCase().includes(q) ||
        e.referenceId.toLowerCase().includes(q)
      );
    });
  }, [enquiries, query, statusFilter]);

  const handleStatusChange = async (enq: EnquiryRecord, status: EnquiryStatus) => {
    try {
      await adminApi.updateEnquiry(enq.id, { status });
      await onSaved();
      onNotify(`Enquiry ${enq.referenceId} updated to ${status.replace('_', ' ')}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update status.', 'error');
    }
  };

  const handleSaveNotes = async (enq: EnquiryRecord, notes: string) => {
    try {
      await adminApi.updateEnquiry(enq.id, { notes });
      await onSaved();
      onNotify('Enquiry notes saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save notes.', 'error');
    }
  };

  const handleDelete = async (enq: EnquiryRecord) => {
    try {
      await adminApi.deleteEnquiry(enq.id);
      await onSaved();
      onNotify(`Enquiry ${enq.referenceId} deleted.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete enquiry.', 'error');
    }
  };

  const handleExport = async () => {
    setDownloading(true);
    try {
      await adminApi.downloadEnquiriesExcel();
      onNotify('Excel (.xlsx) report downloaded.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Excel export failed.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-neutral-900">
            Corporate Enquiries Inbox ({enquiries.length})
          </h2>
          <p className="text-sm text-neutral-500">
            Review incoming website contact submissions, track follow-up status, and export to Excel.
          </p>
        </div>
        <button
          type="button"
          disabled={downloading}
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer shrink-0"
        >
          {downloading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          <span>Download Excel (.xlsx)</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, company, email, or reference ID..."
            className="w-full rounded-xl border border-neutral-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="new">New</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          No enquiries match your filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((enq) => (
            <div
              key={enq.id}
              className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-[#E51B2A]">
                      {enq.referenceId}
                    </span>
                    <span className="text-xs text-neutral-400">
                      {new Date(enq.submittedAtIso).toLocaleString()}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-neutral-100 text-[11px] font-semibold text-neutral-700">
                      {enq.interestedService}
                    </span>
                  </div>
                  <h4 className="font-display text-base font-bold text-neutral-900 mt-1">
                    {enq.fullName}{' '}
                    <span className="font-normal text-neutral-500">— {enq.companyName}</span>
                  </h4>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    {enq.corporateEmail} {enq.phoneNumber ? `· ${enq.phoneNumber}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    disabled={!canEdit}
                    value={enq.status}
                    onChange={(e) => handleStatusChange(enq, e.target.value as EnquiryStatus)}
                    className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="new">New</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="archived">Archived</option>
                  </select>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleDelete(enq)}
                      aria-label={`Delete enquiry ${enq.referenceId}`}
                      className="p-2 rounded-lg border border-neutral-200 text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <p className="text-sm text-neutral-700 bg-neutral-50 rounded-xl p-3.5 whitespace-pre-wrap">
                {enq.message}
              </p>

              {canEdit && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    defaultValue={enq.notes}
                    onBlur={(e) => {
                      if (e.target.value !== enq.notes) {
                        void handleSaveNotes(enq, e.target.value);
                      }
                    }}
                    placeholder="Add internal follow-up note (auto-saves on blur)..."
                    className="flex-1 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs text-neutral-700"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
