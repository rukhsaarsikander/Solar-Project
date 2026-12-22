import { Edit2, Lock, RotateCcw, Search, Shield, Trash2, Users, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import DashboardLayout from '../../components/DashboardLayout';
import { Field, TextareaField } from '../../components/FormFields';
import Pagination from '../../components/Pagination';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../servicess/api';
import { extractApiErrors } from '../../utils/locationHelpers';

const emptyRoleForm = {
    name: '',
    display_name: '',
    description: '',
    permission_ids: [],
};

export default function RoleManagement() {
    const { hasRole, refreshUser } = useAuth();
    const { toast } = useToast();
    const isSuperAdmin = hasRole('super-admin');

    const [activeTab, setActiveTab] = useState('active');
    const [roles, setRoles] = useState([]);
    const [meta, setMeta] = useState(null);
    const [allPermissions, setAllPermissions] = useState([]);
    const [loading, setLoading] = useState(true);

    const [trashedRoles, setTrashedRoles] = useState([]);
    const [trashMeta, setTrashMeta] = useState(null);
    const [loadingTrash, setLoadingTrash] = useState(false);
    const [restoringId, setRestoringId] = useState(null);
    const [forceDeleteTarget, setForceDeleteTarget] = useState(null);
    const [forceDeleting, setForceDeleting] = useState(false);

    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingRole, setEditingRole] = useState(null);
    const [form, setForm] = useState(emptyRoleForm);
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        let active = true;
        api.get('/api/admin/permissions', { params: { per_page: 100 } })
            .then((response) => {
                if (active) setAllPermissions(response.data.data || []);
            })
            .catch((error) => console.error('Failed to load permissions list:', error));
        return () => {
            active = false;
        };
    }, []);

    const loadRoles = useCallback(async () => {
        setLoading(true);
        try {
            const response = await api.get('/api/admin/roles', {
                params: {
                    search: search || undefined,
                    page,
                    per_page: 10,
                },
            });
            setRoles(response.data.data || []);
            setMeta(response.data.meta || null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load roles.');
        } finally {
            setLoading(false);
        }
    }, [search, page, toast]);

    const loadTrashedRoles = useCallback(async () => {
        if (!isSuperAdmin) return;
        setLoadingTrash(true);
        try {
            const response = await api.get('/api/admin/roles/trash', {
                params: {
                    search: search || undefined,
                    page,
                    per_page: 10,
                },
            });
            setTrashedRoles(response.data.data || []);
            setTrashMeta(response.data.meta || null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load deleted roles.');
        } finally {
            setLoadingTrash(false);
        }
    }, [isSuperAdmin, search, page, toast]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (activeTab === 'trash') {
                loadTrashedRoles();
            } else {
                loadRoles();
            }
        }, 200);
        return () => clearTimeout(timer);
    }, [activeTab, loadRoles, loadTrashedRoles]);

    const permissionsByModule = useMemo(() => {
        return allPermissions.reduce((acc, perm) => {
            const mod = perm.module || 'general';
            if (!acc[mod]) acc[mod] = [];
            acc[mod].push(perm);
            return acc;
        }, {});
    }, [allPermissions]);

    const openEditModal = (role) => {
        setEditingRole(role);
        setForm({
            name: role.name || '',
            display_name: role.display_name || '',
            description: role.description || '',
            permission_ids: (role.permissions || []).map((p) => p.id),
        });
        setFormErrors({});
        setModalOpen(true);
    };

    const togglePermission = (permissionId) => {
        setForm((prev) => {
            const exists = prev.permission_ids.includes(permissionId);
            return {
                ...prev,
                permission_ids: exists
                    ? prev.permission_ids.filter((id) => id !== permissionId)
                    : [...prev.permission_ids, permissionId],
            };
        });
    };

    const toggleModuleGroup = (modulePermissions) => {
        const ids = modulePermissions.map((p) => p.id);
        const allSelected = ids.every((id) => form.permission_ids.includes(id));

        setForm((prev) => {
            if (allSelected) {
                return {
                    ...prev,
                    permission_ids: prev.permission_ids.filter((id) => !ids.includes(id)),
                };
            }
            const merged = new Set([...prev.permission_ids, ...ids]);
            return { ...prev, permission_ids: Array.from(merged) };
        });
    };

    const handleSaveRole = async (e) => {
        e.preventDefault();
        setFormErrors({});
        setSubmitting(true);

        try {
            if (editingRole) {
                await api.put(`/api/admin/roles/${editingRole.id}`, form);
                toast.success('Role updated successfully.');
            } else {
                await api.post('/api/admin/roles', form);
                toast.success('Custom role created successfully.');
            }
            setModalOpen(false);
            await Promise.all([loadRoles(), refreshUser()]);
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to save role.');
            setFormErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                toast.error(parsed.bannerMessage);
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteRole = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const response = await api.delete(`/api/admin/roles/${deleteTarget.id}`);
            toast.success(response.data.message || 'Role moved to trash.');
            setDeleteTarget(null);
            await Promise.all([loadRoles(), refreshUser()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete role.');
        } finally {
            setDeleting(false);
        }
    };

    const handleRestoreRole = async (role) => {
        setRestoringId(role.id);
        try {
            const response = await api.post(`/api/admin/roles/${role.id}/restore`);
            toast.success(response.data.message || 'Role restored successfully.');
            await Promise.all([loadTrashedRoles(), loadRoles(), refreshUser()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to restore role.');
        } finally {
            setRestoringId(null);
        }
    };

    const handleForceDeleteRole = async () => {
        if (!forceDeleteTarget) return;
        setForceDeleting(true);
        try {
            const response = await api.delete(`/api/admin/roles/${forceDeleteTarget.id}/force`);
            toast.success(response.data.message || 'Role permanently deleted.');
            setForceDeleteTarget(null);
            await Promise.all([loadTrashedRoles(), refreshUser()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to permanently delete role.');
        } finally {
            setForceDeleting(false);
        }
    };

    return (
        <DashboardLayout
            title="Roles & Permissions"
            subtitle="Super Admin access for the five protected portal roles and their permission assignments"
        >
            <div className="space-y-5">
                {/* View Switcher & Toolbar */}
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setActiveTab('active');
                                setPage(1);
                            }}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                                activeTab === 'active'
                                    ? 'bg-teal-700 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                            }`}
                        >
                            <Shield className="size-4" />
                            <span>Active Roles</span>
                        </button>
                        {isSuperAdmin && (
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveTab('trash');
                                    setPage(1);
                                }}
                                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                                    activeTab === 'trash'
                                        ? 'bg-rose-700 text-white'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                                }`}
                            >
                                <Trash2 className="size-4" />
                                <span>Trash / Deleted</span>
                            </button>
                        )}
                    </div>

                    <div className="relative max-w-md flex-1">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder={activeTab === 'trash' ? 'Search deleted roles...' : 'Search roles by name or description...'}
                            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-800 outline-none transition focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
                        />
                    </div>
                </div>

                {activeTab === 'trash' && isSuperAdmin ? (
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        {loadingTrash ? (
                            <div className="p-10 text-center text-sm text-slate-400">Loading deleted roles...</div>
                        ) : trashedRoles.length === 0 ? (
                            <div className="p-10 text-center text-sm text-slate-400">No deleted roles in trash.</div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {trashedRoles.map((role) => (
                                    <div key={role.id} className="flex flex-col justify-between gap-4 p-5 transition hover:bg-slate-50/60 lg:flex-row lg:items-center">
                                        <div className="min-w-0 flex-1 space-y-1.5">
                                            <div className="flex flex-wrap items-center gap-2.5">
                                                <span className="inline-flex items-center gap-1.5 text-base font-bold text-slate-800">
                                                    <Shield className="size-4 text-rose-600" />
                                                    {role.display_name}
                                                </span>
                                                <code className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{role.name}</code>
                                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                                                    <Users className="size-3" />
                                                    {role.users_count} {role.users_count === 1 ? 'user' : 'users'}
                                                </span>
                                                <span className="text-xs text-slate-400">
                                                    Deleted {role.deleted_at ? new Date(role.deleted_at).toLocaleString() : 'recently'}
                                                </span>
                                            </div>
                                            {role.description && <p className="text-sm text-slate-500">{role.description}</p>}
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={restoringId === role.id}
                                                onClick={() => handleRestoreRole(role)}
                                                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 disabled:opacity-50"
                                            >
                                                <RotateCcw className="size-3.5" />
                                                <span>{restoringId === role.id ? 'Restoring...' : 'Restore'}</span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={role.is_system || role.name === 'super-admin'}
                                                onClick={() => setForceDeleteTarget(role)}
                                                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                <Trash2 className="size-3.5" />
                                                <span>Delete Permanently</span>
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        <Pagination meta={trashMeta} onPageChange={setPage} />
                    </div>
                ) : (
                /* Roles Grid / Table */
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    {loading ? (
                        <div className="p-10 text-center text-sm text-slate-400">Loading roles...</div>
                    ) : roles.length === 0 ? (
                        <div className="p-10 text-center text-sm text-slate-400">No roles found.</div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {roles.map((role) => (
                                <div
                                    key={role.id}
                                    className="flex flex-col justify-between gap-4 p-5 transition hover:bg-slate-50/60 lg:flex-row lg:items-center"
                                >
                                    <div className="min-w-0 flex-1 space-y-2">
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <span className="inline-flex items-center gap-1.5 text-base font-bold text-slate-800">
                                                <Shield className="size-4 text-teal-700" />
                                                {role.display_name}
                                            </span>
                                            <code className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                                                {role.name}
                                            </code>
                                            {role.is_system && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-700 ring-1 ring-teal-200">
                                                    <Lock className="size-3" />
                                                    Core System Role
                                                </span>
                                            )}
                                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                                                <Users className="size-3" />
                                                {role.users_count} {role.users_count === 1 ? 'user' : 'users'}
                                            </span>
                                        </div>

                                        {role.description && (
                                            <p className="text-sm text-slate-500">{role.description}</p>
                                        )}

                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            {(role.permissions || []).length > 0 ? (
                                                role.permissions.map((perm) => (
                                                    <span
                                                        key={perm.id}
                                                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                                    >
                                                        {perm.name}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-xs italic text-slate-400">
                                                    No permissions assigned
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={role.name === 'super-admin'}
                                            onClick={() => openEditModal(role)}
                                            title={role.name === 'super-admin' ? 'Super Admin always has full access' : 'Edit role permissions'}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-700/40 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <Edit2 className="size-3.5" />
                                            <span>Edit & Map Permissions</span>
                                        </button>
                                        <button
                                            type="button"
                                            disabled={role.is_system}
                                            onClick={() => setDeleteTarget(role)}
                                            title={
                                                role.is_system
                                                    ? 'Core system roles cannot be deleted'
                                                    : 'Delete custom role'
                                            }
                                            className="rounded-xl border border-slate-200 p-2 text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            <Trash2 className="size-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    <Pagination meta={meta} onPageChange={setPage} />
                </div>
                )}
            </div>

            {/* Create / Edit Role Modal */}
            {modalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                >
                    <div className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-800">
                                    {editingRole
                                        ? `Edit Role: ${editingRole.display_name}`
                                        : 'Create Custom Role'}
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Configure role metadata and select permissions granted to this role.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            >
                                <X className="size-5" />
                            </button>
                        </div>

                        <form className="max-h-[75vh] space-y-5 overflow-y-auto pr-1" onSubmit={handleSaveRole}>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field
                                    label="Display name"
                                    name="display_name"
                                    value={form.display_name}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setForm((prev) => ({
                                            ...prev,
                                            display_name: val,
                                            name: editingRole
                                                ? prev.name
                                                : val
                                                      .toLowerCase()
                                                      .trim()
                                                      .replace(/[^a-z0-9]+/g, '_')
                                                      .replace(/^_+|_+$/g, ''),
                                        }));
                                        setFormErrors((prev) => ({ ...prev, display_name: [] }));
                                    }}
                                    errors={formErrors}
                                    required
                                    placeholder="e.g. Recruiter"
                                />
                                <Field
                                    label="Role slug"
                                    name="name"
                                    value={form.name}
                                    onChange={(e) => {
                                        setForm((prev) => ({ ...prev, name: e.target.value }));
                                        setFormErrors((prev) => ({ ...prev, name: [] }));
                                    }}
                                    errors={formErrors}
                                    required
                                    disabled={editingRole?.is_system}
                                    placeholder="e.g. recruiter"
                                />
                            </div>

                            <TextareaField
                                label="Description"
                                name="description"
                                value={form.description}
                                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                                errors={formErrors}
                                rows={2}
                                placeholder="Describe what users with this role can do..."
                            />

                            <div>
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        Permissions ({form.permission_ids.length} selected)
                                    </span>
                                </div>

                                <div className="space-y-4">
                                    {Object.entries(permissionsByModule).map(([moduleName, perms]) => {
                                        const allChecked = perms.every((p) =>
                                            form.permission_ids.includes(p.id)
                                        );
                                        return (
                                            <div
                                                key={moduleName}
                                                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                                            >
                                                <div className="mb-2.5 flex items-center justify-between">
                                                    <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                                                        {moduleName}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleModuleGroup(perms)}
                                                        className="text-xs font-semibold text-slate-600 hover:text-teal-700"
                                                    >
                                                        {allChecked ? 'Clear module' : 'Select all'}
                                                    </button>
                                                </div>
                                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                    {perms.map((perm) => {
                                                        const checked = form.permission_ids.includes(perm.id);
                                                        return (
                                                            <label
                                                                key={perm.id}
                                                                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition ${
                                                                    checked
                                                                        ? 'border-teal-700 bg-white shadow-xs'
                                                                        : 'border-slate-200/80 bg-white/70 hover:border-slate-300'
                                                                }`}
                                                            >
                                                                <input
                                                                    type="checkbox"
                                                                    checked={checked}
                                                                    onChange={() => togglePermission(perm.id)}
                                                                    className="mt-0.5 accent-teal-700"
                                                                />
                                                                <div className="min-w-0">
                                                                    <p className="font-semibold text-slate-800">
                                                                        {perm.display_name}
                                                                    </p>
                                                                    <code className="text-[11px] text-slate-500">
                                                                        {perm.name}
                                                                    </code>
                                                                </div>
                                                            </label>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800 disabled:opacity-65"
                                >
                                    {submitting ? 'Saving...' : editingRole ? 'Save role' : 'Create role'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                open={Boolean(deleteTarget)}
                title="Move Role to Trash"
                description={`Are you sure you want to move the role "${deleteTarget?.display_name}" to trash? Users and permissions assigned to it will be excluded while trashed and preserved if restored.`}
                confirmLabel="Move to Trash"
                loading={deleting}
                onConfirm={handleDeleteRole}
                onCancel={() => setDeleteTarget(null)}
            />

            <ConfirmModal
                open={Boolean(forceDeleteTarget)}
                title="Permanently Delete Role"
                description={`Permanently delete "${forceDeleteTarget?.display_name}"? This action cannot be undone and will remove all remaining user and permission associations.`}
                confirmLabel="Delete Permanently"
                loading={forceDeleting}
                onConfirm={handleForceDeleteRole}
                onCancel={() => setForceDeleteTarget(null)}
            />
        </DashboardLayout>
    );
}
