import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, Shield, Trash2, UserCheck, UserX, X } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { CmsUserPublic, CmsUserRole } from '../../types/cms';

interface UsersTabProps {
  currentUserId: string;
  isSuperAdmin: boolean;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const UsersTab: React.FC<UsersTabProps> = ({
  currentUserId,
  isSuperAdmin,
  onNotify,
}) => {
  const [users, setUsers] = useState<CmsUserPublic[]>([]);
  const [envAdminEmail, setEnvAdminEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<CmsUserRole>('editor');
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await adminApi.listUsers();
      setUsers(res.users || []);
      setEnvAdminEmail(res.envAdminEmail || null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load CMS users.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, onNotify]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminApi.createUser({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
        isActive: true,
      });
      setFullName('');
      setEmail('');
      setPassword('');
      setRole('editor');
      setShowCreate(false);
      await loadUsers();
      onNotify('New CMS user created permanently.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create user.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (user: CmsUserPublic) => {
    try {
      await adminApi.updateUser(user.id, { isActive: !user.isActive });
      await loadUsers();
      onNotify(`User "${user.fullName}" ${user.isActive ? 'disabled' : 'enabled'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update user.', 'error');
    }
  };

  const handleRoleChange = async (user: CmsUserPublic, nextRole: CmsUserRole) => {
    try {
      await adminApi.updateUser(user.id, { role: nextRole });
      await loadUsers();
      onNotify(`Updated role for "${user.fullName}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update role.', 'error');
    }
  };

  const handleDelete = async (user: CmsUserPublic) => {
    try {
      await adminApi.deleteUser(user.id);
      await loadUsers();
      onNotify(`User "${user.email}" deleted.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete user.', 'error');
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="rounded-2xl bg-white border border-neutral-200 p-8 text-center text-sm text-neutral-600">
        Only Super Administrators can create or manage CMS user accounts.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-neutral-900">
            CMS Users &amp; Access Roles
          </h2>
          <p className="text-sm text-neutral-500">
            Create additional team accounts with Super Admin, Editor, or Viewer permissions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E51B2A] text-white text-xs font-bold hover:bg-[#c81529] cursor-pointer shrink-0"
        >
          {showCreate ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showCreate ? 'Close Form' : 'Create New User'}</span>
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white border-2 border-[#E51B2A]/40 p-6 space-y-4 shadow-md"
        >
          <h3 className="font-display text-base font-bold text-neutral-900">
            Add New CMS Team Member
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Nimal Perera"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="editor@360management.lk"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Initial Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as CmsUserRole)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              >
                <option value="super_admin">Super Admin (Full Control + Users)</option>
                <option value="editor">Editor (Manage Content, Media &amp; Enquiries)</option>
                <option value="viewer">Viewer (Read-Only Access)</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#E51B2A] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Create Account</span>
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {envAdminEmail && (
          <div className="rounded-xl bg-neutral-900 text-white p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-lg bg-[#E51B2A] flex items-center justify-center">
                <Shield className="w-4 h-4" />
              </span>
              <div>
                <p className="text-sm font-bold">Primary Super Administrator</p>
                <p className="text-xs text-neutral-300">{envAdminEmail}</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded bg-white/15 text-[11px] font-bold uppercase">
              Root Admin
            </span>
          </div>
        )}

        {loading ? (
          <div className="py-10 flex justify-center text-neutral-500">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : users.length === 0 ? (
          <div className="rounded-2xl bg-white border border-neutral-200 p-8 text-center text-sm text-neutral-500">
            No additional team users created yet. Click <strong>Create New User</strong> above to add editors or admins.
          </div>
        ) : (
          users.map((user) => (
            <div
              key={user.id}
              className="rounded-xl bg-white border border-neutral-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-neutral-900">{user.fullName}</p>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      user.isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-neutral-100 text-neutral-500'
                    }`}
                  >
                    {user.isActive ? 'Active' : 'Disabled'}
                  </span>
                </div>
                <p className="text-xs text-neutral-500">{user.email}</p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={user.role}
                  disabled={user.id === currentUserId}
                  onChange={(e) => handleRoleChange(user, e.target.value as CmsUserRole)}
                  className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold disabled:bg-neutral-100"
                >
                  <option value="super_admin">Super Admin</option>
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                {user.id !== currentUserId && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(user)}
                      title={user.isActive ? 'Disable account' : 'Enable account'}
                      className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                    >
                      {user.isActive ? (
                        <UserX className="w-4 h-4" />
                      ) : (
                        <UserCheck className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(user)}
                      aria-label={`Delete ${user.email}`}
                      className="p-2 rounded-lg border border-neutral-200 text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
