'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '@/lib/api';

interface StudentRow {
  id: string;
  email: string | null;
  fullName: string | null;
  preferredLanguage: string;
  isActive: boolean;
  createdAt: string;
  userRoles: Array<{ role: { name: string } }>;
  _count?: { examAttempts: number };
}

interface UserFormState {
  fullName: string;
  email: string;
  roleName: 'USER' | 'ADMIN';
  preferredLanguage: 'en' | 'mr' | 'hi';
  isActive: boolean;
  password: string;
}

const EMPTY_FORM: UserFormState = {
  fullName: '',
  email: '',
  roleName: 'USER',
  preferredLanguage: 'en',
  isActive: true,
  password: '',
};

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  mr: 'Marathi',
  hi: 'Hindi',
};

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'USER' | 'ADMIN'>('ALL');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<StudentRow | null>(null);
  const [form, setForm] = useState<UserFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<StudentRow[]>('/admin/students');
      setStudents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    if (!openMenuId) return;
    const handleClose = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-user-menu]')) return;
      setOpenMenuId(null);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleClose);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClose);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenuId]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const roles = s.userRoles.map((ur) => ur.role.name);
      if (roleFilter !== 'ALL' && !roles.includes(roleFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        (s.email ?? '').toLowerCase().includes(q) ||
        (s.fullName ?? '').toLowerCase().includes(q)
      );
    });
  }, [students, search, roleFilter]);

  const stats = useMemo(() => {
    const total = students.length;
    const active = students.filter((s) => s.isActive).length;
    const admins = students.filter((s) =>
      s.userRoles.some((ur) => ur.role.name === 'ADMIN'),
    ).length;
    return { total, active, disabled: total - active, admins };
  }, [students]);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setModalError(null);
  };

  const openEditModal = (user: StudentRow) => {
    const primaryRole = user.userRoles.some((ur) => ur.role.name === 'ADMIN')
      ? 'ADMIN'
      : 'USER';
    const lang =
      user.preferredLanguage === 'mr' || user.preferredLanguage === 'hi'
        ? user.preferredLanguage
        : 'en';
    setModalMode('edit');
    setEditingUser(user);
    setForm({
      fullName: user.fullName ?? '',
      email: user.email ?? '',
      roleName: primaryRole,
      preferredLanguage: lang,
      isActive: user.isActive,
      password: '',
    });
    setModalError(null);
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingUser(null);
    setModalError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSuccess(null);

    if (!form.email.trim()) {
      setModalError('Email is required');
      return;
    }
    if (modalMode === 'create' && form.password.length < 6) {
      setModalError('Password must be at least 6 characters');
      return;
    }
    if (modalMode === 'edit' && form.password && form.password.length < 6) {
      setModalError('New password must be at least 6 characters');
      return;
    }

    setSubmitting(true);
    try {
      if (modalMode === 'create') {
        const created = await apiFetch<StudentRow>('/admin/students', {
          method: 'POST',
          body: JSON.stringify({
            email: form.email.trim(),
            fullName: form.fullName.trim(),
            password: form.password,
            roleName: form.roleName,
            preferredLanguage: form.preferredLanguage,
            isActive: form.isActive,
          }),
        });
        setStudents((prev) => [created, ...prev]);
        setSuccess(`Created account for ${created.email ?? created.id}`);
      } else if (modalMode === 'edit' && editingUser) {
        const updated = await apiFetch<StudentRow>(
          `/admin/students/${editingUser.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              email: form.email.trim(),
              fullName: form.fullName.trim(),
              roleName: form.roleName,
              preferredLanguage: form.preferredLanguage,
              isActive: form.isActive,
              ...(form.password ? { newPassword: form.password } : {}),
            }),
          },
        );
        setStudents((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setSuccess(`Updated settings for ${updated.email ?? updated.id}`);
      }
      closeModal();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Failed to save user settings',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (user: StudentRow) => {
    setError(null);
    setSuccess(null);
    try {
      const updated = await apiFetch<StudentRow>(`/admin/students/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      setStudents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setSuccess(
        `${updated.email ?? 'User'} is now ${updated.isActive ? 'Active' : 'Disabled'}`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update account status',
      );
    }
  };

  const handleDelete = async (user: StudentRow) => {
    const label = user.email ?? user.fullName ?? user.id;
    if (!window.confirm(`Delete user "${label}"? They will no longer be able to sign in.`)) {
      return;
    }
    setError(null);
    setSuccess(null);
    try {
      await apiFetch(`/admin/students/${user.id}`, { method: 'DELETE' });
      setStudents((prev) => prev.filter((item) => item.id !== user.id));
      setSuccess(`Deleted ${label}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user');
    }
  };

  return (
    <div className="mx-auto max-w-7xl min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Students &amp; Users</h1>
          <p className="text-sm text-slate-500">
            Manage user accounts, roles, passwords, and active status.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          + Add User
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Users</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Active</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">{stats.active}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Disabled</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{stats.disabled}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Admins</p>
          <p className="mt-1 text-2xl font-bold text-indigo-600">{stats.admins}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {success}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email..."
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <select
          value={roleFilter}
          onChange={(e) =>
            setRoleFilter(e.target.value as 'ALL' | 'USER' | 'ADMIN')
          }
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        >
          <option value="ALL">All Roles</option>
          <option value="USER">Students (USER)</option>
          <option value="ADMIN">Admins (ADMIN)</option>
        </select>
        <button
          type="button"
          onClick={() => void loadStudents()}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      {/* Users Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Attempts</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Loading users...
                </td>
              </tr>
            ) : filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No users match your filter.
                </td>
              </tr>
            ) : (
              filteredStudents.map((s, idx) => {
                const roles = s.userRoles.map((ur) => ur.role.name);
                const isAdmin = roles.includes('ADMIN');
                const isMenuOpen = openMenuId === s.id;
                const openUpward =
                  filteredStudents.length > 2 &&
                  idx >= filteredStudents.length - 2;
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {s.fullName || 'Unnamed User'}
                      </div>
                      <div className="text-xs text-slate-500">{s.email ?? s.id}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                          isAdmin
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {roles.join(', ') || 'USER'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {LANGUAGE_LABELS[s.preferredLanguage] ?? s.preferredLanguage}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {s._count?.examAttempts ?? 0}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                          s.isActive
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {s.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div
                        data-user-menu
                        className="relative inline-block text-left"
                      >
                        <button
                          type="button"
                          aria-label="User actions"
                          aria-expanded={isMenuOpen}
                          onClick={() =>
                            setOpenMenuId((prev) => (prev === s.id ? null : s.id))
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <svg
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="h-4 w-4"
                            aria-hidden="true"
                          >
                            <path d="M10 3a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM10 8.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM11.5 15.5a1.5 1.5 0 10-3 0 1.5 1.5 0 003 0z" />
                          </svg>
                        </button>

                        {isMenuOpen && (
                          <div
                            className={`absolute right-0 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg ${
                              openUpward ? 'bottom-full mb-1' : 'top-full mt-1'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                openEditModal(s);
                              }}
                              className="flex w-full items-center px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Edit Settings
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                void handleToggleActive(s);
                              }}
                              className={`flex w-full items-center px-3.5 py-2 text-left text-xs font-medium hover:bg-slate-50 ${
                                s.isActive ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {s.isActive ? 'Disable Account' : 'Enable Account'}
                            </button>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                void handleDelete(s);
                              }}
                              className="flex w-full items-center px-3.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50"
                            >
                              Delete User
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit User Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {modalMode === 'create' ? 'Add New User' : 'Edit User Settings'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
              {modalError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {modalError}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Full Name
                </label>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                  placeholder="e.g. Rahul Sharma"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="student@gmail.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Role
                  </label>
                  <select
                    value={form.roleName}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        roleName: e.target.value as 'USER' | 'ADMIN',
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="USER">USER (Student)</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Language
                  </label>
                  <select
                    value={form.preferredLanguage}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        preferredLanguage: e.target.value as 'en' | 'mr' | 'hi',
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="en">English</option>
                    <option value="mr">Marathi</option>
                    <option value="hi">Hindi</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  {modalMode === 'create'
                    ? 'Password *'
                    : 'Reset Password (optional)'}
                </label>
                <input
                  type="password"
                  value={form.password}
                  required={modalMode === 'create'}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                  placeholder={
                    modalMode === 'create'
                      ? 'Min 6 characters'
                      : 'Leave blank to keep current password'
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Account Active (allow sign-in)
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : modalMode === 'create'
                      ? 'Create User'
                      : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
