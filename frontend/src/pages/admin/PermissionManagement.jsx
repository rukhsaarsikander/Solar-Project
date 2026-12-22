import { Edit2, Grid, KeyRound, List, Lock, Plus, RotateCcw, Save, Search, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import DashboardLayout from '../../components/DashboardLayout';
import { Field, TextareaField } from '../../components/FormFields';
import Pagination from '../../components/Pagination';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../servicess/api';
import { extractApiErrors } from '../../utils/locationHelpers';

const emptyPermissionForm = {
    name: '',
    display_name: '',
    module: 'general',
    description: '',
    role_ids: [],
};

export default function PermissionManagement() {
    const { hasRole, refreshUser } = useAuth();
    const { toast } = useToast();
    const isSuperAdmin = hasRole('super-admin');

    const [activeTab, setActiveTab] = useState('directory');

    // Directory state
    const [permissions, setPermissions] = useState([]);
    const [meta, setMeta] = useState(null);
    const [modules, setModules] = useState([]);
    const [roleOptions, setRoleOptions] = useState([]);
    const [loadingDir, setLoadingDir] = useState(true);
    const [search, setSearch] = useState('');
    const [moduleFilter, setModuleFilter] = useState('');
    const [page, setPage] = useState(1);

    // Matrix state
    const [matrixPermissions, setMatrixPermissions] = useState([]);
    const [matrixRoles, setMatrixRoles] = useState([]);
    const [matrixMap, setMatrixMap] = useState({});
    const [loadingMatrix, setLoadingMatrix] = useState(false);
    const [savingMatrix, setSavingMatrix] = useState(false);
    const [matrixDirty, setMatrixDirty] = useState(false);

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [editingPerm, setEditingPerm] = useState(null);
    const [form, setForm] = useState(emptyPermissionForm);
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    // Trash state
    const [trashedPermissions, setTrashedPermissions] = useState([]);
    const [trashMeta, setTrashMeta] = useState(null);
    const [loadingTrash, setLoadingTrash] = useState(false);
    const [restoringId, setRestoringId] = useState(null);
    const [forceDeleteTarget, setForceDeleteTarget] = useState(null);
    const [forceDeleting, setForceDeleting] = useState(false);

    const loadDirectory = useCallback(async () => {
        setLoadingDir(true);
        try {
            const response = await api.get('/api/admin/permissions', {
                params: {
                    search: search || undefined,
                    module: moduleFilter || undefined,
                    page,
                    per_page: 12,
                },
            });
            setPermissions(response.data.data || []);
            setModules(response.data.modules || []);
            setMeta(response.data.meta || null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load permissions.');
        } finally {
            setLoadingDir(false);
        }
    }, [search, moduleFilter, page, toast]);

    const loadMatrix = useCallback(async () => {
        try {
            const response = await api.get('/api/admin/permissions/matrix');
            const perms = response.data.permissions || [];
            const roles = response.data.roles || [];
            const map = {};
            roles.forEach((role) => {
                map[role.id] = [...(role.permission_ids || [])];
            });
            setMatrixPermissions(perms);
            setMatrixRoles(roles);
            setMatrixMap(map);
            setMatrixDirty(false);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load permission matrix.');
        } finally {
            setLoadingMatrix(false);
        }
    }, [toast]);

    const loadTrash = useCallback(async () => {
        if (!isSuperAdmin) return;
        setLoadingTrash(true);
        try {
            const response = await api.get('/api/admin/permissions/trash', {
                params: {
                    search: search || undefined,
                    module: moduleFilter || undefined,
                    page,
                    per_page: 12,
                },
            });
            setTrashedPermissions(response.data.data || []);
            setTrashMeta(response.data.meta || null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load deleted permissions.');
        } finally {
            setLoadingTrash(false);
        }
    }, [isSuperAdmin, search, moduleFilter, page, toast]);

    useEffect(() => {
        let active = true;
        api.get('/api/admin/roles/options')
            .then((response) => {
                if (active) setRoleOptions(response.data.roles || []);
            })
            .catch((error) => console.error('Failed to load role options:', error));
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (activeTab === 'trash') {
                loadTrash();
            } else if (activeTab === 'directory') {
                loadDirectory();
            }
        }, 200);
        return () => clearTimeout(timer);
    }, [activeTab, loadDirectory, loadTrash]);

    useEffect(() => {
        if (activeTab !== 'matrix') return;
        let active = true;
        api.get('/api/admin/permissions/matrix')
            .then((response) => {
                if (!active) return;
                const perms = response.data.permissions || [];
                const roles = response.data.roles || [];
                const map = {};
                roles.forEach((role) => {
                    map[role.id] = [...(role.permission_ids || [])];
                });
                setMatrixPermissions(perms);
                setMatrixRoles(roles);
                setMatrixMap(map);
                setMatrixDirty(false);
            })
            .catch((error) => {
                if (active) {
                    toast.error(error.response?.data?.message || 'Failed to load permission matrix.');
                }
            })
            .finally(() => {
                if (active) setLoadingMatrix(false);
            });
        return () => {
            active = false;
        };
    }, [activeTab, toast]);

    const openCreateModal = () => {
        const adminRole = roleOptions.find((r) => r.name === 'admin');
        setEditingPerm(null);
        setForm({
            ...emptyPermissionForm,
            role_ids: adminRole ? [adminRole.id] : [],
        });
        setFormErrors({});
        setModalOpen(true);
    };

    const openEditModal = (perm) => {
        setEditingPerm(perm);
        setForm({
            name: perm.name || '',
            display_name: perm.display_name || '',
            module: perm.module || 'general',
            description: perm.description || '',
            role_ids: (perm.roles || []).map((r) => r.id),
        });
        setFormErrors({});
        setModalOpen(true);
    };

    const toggleFormRole = (roleId) => {
        setForm((prev) => {
            const exists = prev.role_ids.includes(roleId);
            return {
                ...prev,
                role_ids: exists
                    ? prev.role_ids.filter((id) => id !== roleId)
                    : [...prev.role_ids, roleId],
            };
        });
    };

    const handleSavePermission = async (e) => {
        e.preventDefault();
        setFormErrors({});
        setSubmitting(true);

        try {
            if (editingPerm) {
                await api.put(`/api/admin/permissions/${editingPerm.id}`, form);
                toast.success('Permission updated successfully.');
            } else {
                await api.post('/api/admin/permissions', form);
                toast.success('Permission created successfully.');
            }
            setModalOpen(false);
            await Promise.all([loadDirectory(), refreshUser()]);
            if (activeTab === 'matrix') loadMatrix();
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to save permission.');
            setFormErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                toast.error(parsed.bannerMessage);
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeletePermission = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const response = await api.delete(`/api/admin/permissions/${deleteTarget.id}`);
            toast.success(response.data.message || 'Permission moved to trash.');
            setDeleteTarget(null);
            await Promise.all([loadDirectory(), refreshUser()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete permission.');
        } finally {
            setDeleting(false);
        }
    };

    const handleRestorePermission = async (perm) => {
        setRestoringId(perm.id);
        try {
            const response = await api.post(`/api/admin/permissions/${perm.id}/restore`);
            toast.success(response.data.message || 'Permission restored successfully.');
            await Promise.all([loadTrash(), loadDirectory(), refreshUser()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to restore permission.');
        } finally {
            setRestoringId(null);
        }
    };

    const handleForceDeletePermission = async () => {
        if (!forceDeleteTarget) return;
        setForceDeleting(true);
        try {
            const response = await api.delete(`/api/admin/permissions/${forceDeleteTarget.id}/force`);
            toast.success(response.data.message || 'Permission permanently deleted.');
            setForceDeleteTarget(null);
            await Promise.all([loadTrash(), refreshUser()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to permanently delete permission.');
        } finally {
            setForceDeleting(false);
        }
    };

    const toggleMatrixCell = (roleId, permissionId) => {
        setMatrixMap((prev) => {
            const current = prev[roleId] || [];
            const exists = current.includes(permissionId);
            const next = exists ? current.filter((id) => id !== permissionId) : [...current, permissionId];
            return { ...prev, [roleId]: next };
        });
        setMatrixDirty(true);
    };

    const handleSaveMatrix = async () => {
        setSavingMatrix(true);
        try {
            const response = await api.put('/api/admin/permissions/assign', { matrix: matrixMap });
            toast.success(response.data.message || 'Access matrix saved.');
            setMatrixDirty(false);
            await Promise.all([loadDirectory(), refreshUser()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to save permission matrix.');
        } finally {
            setSavingMatrix(false);
        }
    };

    return (
        <DashboardLayout
            title="Permission Management"
            subtitle="Create granular permissions and dynamically control access across roles"
        >
            <div className="space-y-5">
                {/* View Switcher & Create Button */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveTab('directory')}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                                activeTab === 'directory'
                                    ? 'bg-teal-700 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                            }`}
                        >
                            <List className="size-4" />
                            <span>Permissions Directory</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('matrix')}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                                activeTab === 'matrix'
                                    ? 'bg-teal-700 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                            }`}
                        >
                            <Grid className="size-4" />
                            <span>Role-Permission Matrix</span>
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

                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800"
                    >
                        <Plus className="size-4" />
                        <span>New Permission</span>
                    </button>
                </div>

                {activeTab === 'directory' ? (
                    <>
                        {/* Filters */}
                        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-2">
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => {
                                        setSearch(e.target.value);
                                        setPage(1);
                                    }}
                                    placeholder="Search permission slug, title, or description..."
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-800 outline-none transition focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
                                />
                            </div>

                            <select
                                value={moduleFilter}
                                onChange={(e) => {
                                    setModuleFilter(e.target.value);
                                    setPage(1);
                                }}
                                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-700"
                                aria-label="Filter by module"
                            >
                                <option value="">All modules</option>
                                {modules.map((mod) => (
                                    <option key={mod} value={mod}>
                                        Module: {mod}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Directory Table */}
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                                            <th className="px-5 py-3.5">Permission</th>
                                            <th className="px-5 py-3.5">Module</th>
                                            <th className="px-5 py-3.5">Assigned Roles</th>
                                            <th className="px-5 py-3.5 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {loadingDir ? (
                                            <tr>
                                                <td colSpan="4" className="px-5 py-10 text-center text-slate-400">
                                                    Loading permissions...
                                                </td>
                                            </tr>
                                        ) : permissions.length === 0 ? (
                                            <tr>
                                                <td colSpan="4" className="px-5 py-10 text-center text-slate-400">
                                                    No permissions matched your filters.
                                                </td>
                                            </tr>
                                        ) : (
                                            permissions.map((perm) => (
                                                <tr key={perm.id} className="transition hover:bg-slate-50/60">
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex items-center gap-2">
                                                            <KeyRound className="size-3.5 text-teal-700" />
                                                            <span className="font-semibold text-slate-800">
                                                                {perm.display_name}
                                                            </span>
                                                            {perm.is_system && (
                                                                <Lock
                                                                    className="size-3 text-slate-400"
                                                                    title="Core system permission"
                                                                />
                                                            )}
                                                        </div>
                                                        <code className="mt-0.5 inline-block text-xs text-teal-700">
                                                            {perm.name}
                                                        </code>
                                                        {perm.description && (
                                                            <p className="mt-1 text-xs text-slate-500">
                                                                {perm.description}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold uppercase text-slate-700">
                                                            {perm.module}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex flex-wrap gap-1">
                                                            {(perm.roles || []).length > 0 ? (
                                                                perm.roles.map((r) => (
                                                                    <span
                                                                        key={r.id}
                                                                        className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800"
                                                                    >
                                                                        {r.display_name}
                                                                    </span>
                                                                ))
                                                            ) : (
                                                                <span className="text-xs italic text-slate-400">
                                                                    Unassigned
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(perm)}
                                                                title="Edit & assign roles"
                                                                className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-teal-700/40 hover:text-teal-700"
                                                            >
                                                                <Edit2 className="size-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={perm.is_system}
                                                                onClick={() => setDeleteTarget(perm)}
                                                                title={
                                                                    perm.is_system
                                                                        ? 'Core system permissions cannot be deleted'
                                                                        : 'Delete permission'
                                                                }
                                                                className="rounded-lg border border-slate-200 p-2 text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <Pagination meta={meta} onPageChange={setPage} />
                        </div>
                    </>
                ) : activeTab === 'trash' && isSuperAdmin ? (
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-sm">
                                <thead>
                                    <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                                        <th className="px-5 py-3.5">Permission</th>
                                        <th className="px-5 py-3.5">Module</th>
                                        <th className="px-5 py-3.5">Preserved Roles</th>
                                        <th className="px-5 py-3.5">Deleted At</th>
                                        <th className="px-5 py-3.5 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {loadingTrash ? (
                                        <tr>
                                            <td colSpan="5" className="px-5 py-10 text-center text-slate-400">
                                                Loading deleted permissions...
                                            </td>
                                        </tr>
                                    ) : trashedPermissions.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="px-5 py-10 text-center text-slate-400">
                                                No deleted permissions in trash.
                                            </td>
                                        </tr>
                                    ) : (
                                        trashedPermissions.map((perm) => (
                                            <tr key={perm.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center gap-2">
                                                        <KeyRound className="size-3.5 text-rose-600" />
                                                        <span className="font-semibold text-slate-800">{perm.display_name}</span>
                                                    </div>
                                                    <code className="mt-0.5 inline-block text-xs text-slate-600">{perm.name}</code>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold uppercase text-slate-700">
                                                        {perm.module}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <div className="flex flex-wrap gap-1">
                                                        {(perm.roles || []).length > 0 ? (
                                                            perm.roles.map((r) => (
                                                                <span key={r.id} className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">
                                                                    {r.display_name}
                                                                </span>
                                                            ))
                                                        ) : (
                                                            <span className="text-xs italic text-slate-400">Unassigned</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 text-xs text-slate-500">
                                                    {perm.deleted_at ? new Date(perm.deleted_at).toLocaleString() : '—'}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            disabled={restoringId === perm.id}
                                                            onClick={() => handleRestorePermission(perm)}
                                                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 disabled:opacity-50"
                                                        >
                                                            <RotateCcw className="size-3.5" />
                                                            <span>{restoringId === perm.id ? 'Restoring...' : 'Restore'}</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={perm.is_system}
                                                            onClick={() => setForceDeleteTarget(perm)}
                                                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                            <span>Delete Permanently</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <Pagination meta={trashMeta} onPageChange={setPage} />
                    </div>
                ) : (
                    /* Interactive Role-Permission Matrix */
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">
                                    Dynamic Access Control Matrix
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Toggle permissions across roles and save to apply immediately across the app.
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={!matrixDirty || savingMatrix}
                                onClick={handleSaveMatrix}
                                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <Save className="size-4" />
                                <span>{savingMatrix ? 'Saving...' : 'Save Access Matrix'}</span>
                            </button>
                        </div>

                        {loadingMatrix ? (
                            <div className="p-10 text-center text-sm text-slate-400">Loading matrix...</div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-100 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
                                            <th className="px-5 py-3.5">Permission</th>
                                            {matrixRoles.map((role) => (
                                                <th key={role.id} className="px-4 py-3.5 text-center">
                                                    <div>{role.display_name}</div>
                                                    <code className="text-[10px] font-normal lowercase text-slate-400">
                                                        {role.name}
                                                    </code>
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {matrixPermissions.map((perm) => (
                                            <tr key={perm.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3">
                                                    <div className="flex items-center gap-2">
                                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                                                            {perm.module}
                                                        </span>
                                                        <span className="font-semibold text-slate-800">
                                                            {perm.display_name}
                                                        </span>
                                                    </div>
                                                    <code className="text-xs text-slate-500">{perm.name}</code>
                                                </td>
                                                {matrixRoles.map((role) => {
                                                    const checked = (matrixMap[role.id] || []).includes(perm.id);
                                                    return (
                                                        <td key={role.id} className="px-4 py-3 text-center">
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                onChange={() => toggleMatrixCell(role.id, perm.id)}
                                                                aria-label={`${perm.name} for ${role.display_name}`}
                                                                className="size-4 cursor-pointer accent-teal-700"
                                                            />
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Create / Edit Permission Modal */}
            {modalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                >
                    <div className="my-8 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-800">
                                    {editingPerm ? `Edit Permission` : 'Create Granular Permission'}
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Define permission identifier, module group, and role assignments.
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

                        <form className="space-y-4" onSubmit={handleSavePermission}>
                            <Field
                                label="Permission slug (e.g. jobs:publish)"
                                name="name"
                                value={form.name}
                                onChange={(e) => {
                                    setForm((prev) => ({ ...prev, name: e.target.value }));
                                    setFormErrors((prev) => ({ ...prev, name: [] }));
                                }}
                                errors={formErrors}
                                required
                                disabled={editingPerm?.is_system}
                                placeholder="module:action"
                            />

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field
                                    label="Display name"
                                    name="display_name"
                                    value={form.display_name}
                                    onChange={(e) => {
                                        setForm((prev) => ({ ...prev, display_name: e.target.value }));
                                        setFormErrors((prev) => ({ ...prev, display_name: [] }));
                                    }}
                                    errors={formErrors}
                                    required
                                    placeholder="Publish Jobs"
                                />
                                <Field
                                    label="Module"
                                    name="module"
                                    value={form.module}
                                    onChange={(e) => {
                                        setForm((prev) => ({ ...prev, module: e.target.value }));
                                        setFormErrors((prev) => ({ ...prev, module: [] }));
                                    }}
                                    errors={formErrors}
                                    required
                                    placeholder="jobs"
                                />
                            </div>

                            <TextareaField
                                label="Description"
                                name="description"
                                value={form.description}
                                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                                errors={formErrors}
                                rows={2}
                            />

                            <div>
                                <label className="mb-2 block text-xs font-semibold text-slate-700">
                                    Assign to Roles
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {roleOptions.map((role) => {
                                        const checked = form.role_ids.includes(role.id);
                                        return (
                                            <label
                                                key={role.id}
                                                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                                                    checked
                                                        ? 'border-teal-700 bg-teal-50 text-teal-800'
                                                        : 'border-slate-200 bg-white text-slate-600'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => toggleFormRole(role.id)}
                                                    className="accent-teal-700"
                                                />
                                                <span>{role.display_name}</span>
                                            </label>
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
                                    {submitting
                                        ? 'Saving...'
                                        : editingPerm
                                          ? 'Save permission'
                                          : 'Create permission'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                open={Boolean(deleteTarget)}
                title="Move Permission to Trash"
                description={`Are you sure you want to move permission "${deleteTarget?.name}" to trash? Role assignments will be excluded while trashed and preserved if restored.`}
                confirmLabel="Move to Trash"
                loading={deleting}
                onConfirm={handleDeletePermission}
                onCancel={() => setDeleteTarget(null)}
            />

            <ConfirmModal
                open={Boolean(forceDeleteTarget)}
                title="Permanently Delete Permission"
                description={`Permanently delete permission "${forceDeleteTarget?.name}"? This action cannot be undone and will remove it from all roles and users.`}
                confirmLabel="Delete Permanently"
                loading={forceDeleting}
                onConfirm={handleForceDeletePermission}
                onCancel={() => setForceDeleteTarget(null)}
            />
        </DashboardLayout>
    );
}
