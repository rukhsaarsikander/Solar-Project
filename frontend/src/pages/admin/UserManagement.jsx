import {
    Edit2,
    Plus,
    Power,
    Search,
    Trash2,
    MapPin,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import DashboardLayout from '../../components/DashboardLayout';
import { Field, TextareaField } from '../../components/FormFields';
import LocationFields from '../../components/LocationFields';
import Pagination from '../../components/Pagination';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../servicess/api';
import { applyLocationFieldChange, extractApiErrors } from '../../utils/locationHelpers';
import UserDistrictMapModal from '../../components/admin/UserDistrictMapModal';

const emptyUserForm = {
    name: '',
    email: '',
    phone: '',
    password: '',
    is_active: true,
    role_ids: [],
    country: 'Other',
    province_id: '',
    division_id: '',
    district_id: '',
    tehsil_id: '',
    current_address: '',
    permanent_address: '',
};

export default function UserManagement() {
    const { user: currentUser, hasPermission, hasRole, refreshUser } = useAuth();
    const { toast } = useToast();
    const [generatorEnabled, setGeneratorEnabled] = useState(false);
    const [generatingPassword, setGeneratingPassword] = useState(false);
    const [showGeneratedPassword, setShowGeneratedPassword] = useState(false);

    const [users, setUsers] = useState([]);
    const [meta, setMeta] = useState(null);
    const [roleOptions, setRoleOptions] = useState([]);
    const [loading, setLoading] = useState(true);

    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [form, setForm] = useState(emptyUserForm);
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [mapUser, setMapUser] = useState(null);

    const canCreate = hasPermission('users:create');
    const canUpdate = hasPermission('users:update');
    const canDelete = hasPermission('users:delete');
    const isSuperAdmin = hasRole('super-admin');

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

    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const response = await api.get('/api/admin/users', {
                params: {
                    search: search || undefined,
                    role: roleFilter || undefined,
                    status: statusFilter || undefined,
                    page,
                    per_page: 10,
                },
            });
            setUsers(response.data.data || []);
            setGeneratorEnabled(Boolean(response.data.password_generator));
            setMeta(response.data.meta || null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load users.');
        } finally {
            setLoading(false);
        }
    }, [search, roleFilter, statusFilter, page, toast]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadUsers();
        }, 200);
        return () => clearTimeout(timer);
    }, [loadUsers]);

    const openCreateModal = () => {
        const defaultUserRole = roleOptions.find((r) => r.name === 'applicant' || r.name === 'user');
        setEditingUser(null);
        setForm({
            ...emptyUserForm,
            role_ids: defaultUserRole ? [defaultUserRole.id] : [],
        });
        setFormErrors({});
        setModalOpen(true);
    };

    const openEditModal = (target) => {
        setEditingUser(target);
        setForm({
            name: target.name || '',
            email: target.email || '',
            phone: target.phone || '',
            password: '',
            is_active: Boolean(target.is_active),
            role_ids: (target.roles || []).map((r) => r.id),
            country: target.country || 'Other',
            province_id: target.province_id ? String(target.province_id) : '',
            division_id: target.division_id ? String(target.division_id) : '',
            district_id: target.district_id ? String(target.district_id) : '',
            tehsil_id: target.tehsil_id ? String(target.tehsil_id) : '',
            current_address: target.current_address || '',
            permanent_address: target.permanent_address || '',
        });
        setFormErrors({});
        setModalOpen(true);
    };

    const handleFormChange = (e) => {
        const { name, value, type, checked } = e.target;
        const nextVal = type === 'checkbox' ? checked : value;
        setForm((prev) => applyLocationFieldChange(prev, name, nextVal));
        setFormErrors((prev) => ({ ...prev, [name]: [] }));
    };

    const toggleRoleSelection = (roleId) => {
        setForm((prev) => {
            const exists = prev.role_ids.includes(roleId);
            const nextIds = exists
                ? prev.role_ids.filter((id) => id !== roleId)
                : [...prev.role_ids, roleId];
            return { ...prev, role_ids: nextIds };
        });
        setFormErrors((prev) => ({ ...prev, role_ids: [] }));
    };

    const handleSaveUser = async (e) => {
        e.preventDefault();
        setFormErrors({});
        setSubmitting(true);

        try {
            const payload = { ...form };
            if (editingUser && !payload.password) {
                delete payload.password;
            }

            if (editingUser) {
                await api.put(`/api/admin/users/${editingUser.id}`, payload);
                toast.success('User updated successfully.');
                if (editingUser.id === currentUser?.id) {
                    await refreshUser();
                }
            } else {
                await api.post('/api/admin/users', payload);
                toast.success('User created successfully.');
            }
            setModalOpen(false);
            loadUsers();
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to save user.');
            setFormErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                toast.error(parsed.bannerMessage);
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleStatus = async (target) => {
        try {
            const response = await api.patch(`/api/admin/users/${target.id}/toggle-status`);
            toast.success(response.data.message);
            loadUsers();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update user status.');
        }
    };

    const handleDeleteUser = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const response = await api.delete(`/api/admin/users/${deleteTarget.id}`);
            toast.success(response.data.message || 'User deleted.');
            setDeleteTarget(null);
            loadUsers();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete user.');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <DashboardLayout
            title="User Management"
            subtitle="Search, create, edit, assign roles, toggle account status, and manage users"
        >
            <div className="space-y-5">
                {/* Filter & Actions Toolbar */}
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
                    <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                                placeholder="Search name, email, phone..."
                                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-800 outline-none transition focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
                            />
                        </div>

                        <select
                            value={roleFilter}
                            onChange={(e) => {
                                setRoleFilter(e.target.value);
                                setPage(1);
                            }}
                            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-700"
                            aria-label="Filter by role"
                        >
                            <option value="">All roles</option>
                            {roleOptions.map((role) => (
                                <option key={role.id} value={role.name}>
                                    {role.display_name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setPage(1);
                            }}
                            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-700"
                            aria-label="Filter by status"
                        >
                            <option value="">All statuses</option>
                            <option value="active">Active only</option>
                            <option value="disabled">Disabled only</option>
                        </select>
                    </div>

                    {canCreate && (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800"
                        >
                            <Plus className="size-4" />
                            <span>Create User</span>
                        </button>
                    )}
                </div>

                {/* Users Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                                    <th className="px-5 py-3.5">User</th>
                                    <th className="px-5 py-3.5">Contact</th>
                                    <th className="px-5 py-3.5">Roles</th>
                                    <th className="px-5 py-3.5">Status</th>
                                    <th className="px-5 py-3.5">Location</th>
                                    <th className="px-5 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan="6" className="px-5 py-10 text-center text-slate-400">
                                            Loading users...
                                        </td>
                                    </tr>
                                ) : users.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="px-5 py-10 text-center text-slate-400">
                                            No users matched your filters.
                                        </td>
                                    </tr>
                                ) : (
                                    users.map((row) => {
                                        const isSelf = row.id === currentUser?.id;
                                        return (
                                            <tr key={row.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold text-slate-800">
                                                            {row.name}
                                                        </span>
                                                        {isSelf && (
                                                            <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-700 ring-1 ring-teal-200">
                                                                You
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-slate-400">
                                                        Joined{' '}
                                                        {row.created_at
                                                            ? new Date(row.created_at).toLocaleDateString()
                                                            : '-'}
                                                    </p>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <p className="font-medium text-slate-700">{row.email}</p>
                                                    <p className="text-xs text-slate-500">{row.phone}</p>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <div className="flex flex-wrap gap-1">
                                                        {(row.roles || []).map((role) => (
                                                            <span
                                                                key={role.id}
                                                                className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                                                                    role.name === 'admin'
                                                                        ? 'bg-teal-100 text-teal-800'
                                                                        : 'bg-slate-100 text-slate-700'
                                                                }`}
                                                            >
                                                                {role.display_name}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span
                                                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                            row.is_active
                                                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                                : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                                                        }`}
                                                    >
                                                        {row.is_active ? 'Active' : 'Disabled'}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-xs text-slate-500">
                                                    {row.country === 'Pakistan'
                                                        ? [row.location_names?.district, row.location_names?.province]
                                                              .filter(Boolean)
                                                              .join(', ') || 'Pakistan'
                                                        : row.country || '—'}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => setMapUser(row)}
                                                            title="View user district map"
                                                            aria-label={`View map for ${row.name}`}
                                                            className="rounded-lg border border-slate-200 p-2 text-[#5046E5] transition hover:border-violet-300 hover:bg-violet-50"
                                                        >
                                                            <MapPin className="size-3.5" />
                                                        </button>
                                                        {canUpdate && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditModal(row)}
                                                                    title="Edit user"
                                                                    className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-teal-700/40 hover:text-teal-700"
                                                                >
                                                                    <Edit2 className="size-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={isSelf}
                                                                    onClick={() => handleToggleStatus(row)}
                                                                    title={
                                                                        isSelf
                                                                            ? 'Cannot disable your own account'
                                                                            : row.is_active
                                                                              ? 'Disable account'
                                                                              : 'Activate account'
                                                                    }
                                                                    className={`rounded-lg border p-2 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                                                        row.is_active
                                                                            ? 'border-slate-200 text-amber-600 hover:border-amber-300 hover:bg-amber-50'
                                                                            : 'border-slate-200 text-emerald-600 hover:border-emerald-300 hover:bg-emerald-50'
                                                                    }`}
                                                                >
                                                                    <Power className="size-3.5" />
                                                                </button>
                                                            </>
                                                        )}
                                                        {canDelete && (
                                                            <button
                                                                type="button"
                                                                disabled={isSelf}
                                                                onClick={() => setDeleteTarget(row)}
                                                                title={
                                                                    isSelf
                                                                        ? 'Cannot delete your own account'
                                                                        : 'Delete user'
                                                                }
                                                                className="rounded-lg border border-slate-200 p-2 text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                            </button>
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
                    <Pagination meta={meta} onPageChange={setPage} />
                </div>
            </div>

            {/* Create / Edit User Modal */}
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
                                    {editingUser ? `Edit User: ${editingUser.name}` : 'Create New User'}
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Configure user account details, roles, and access status.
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

                        <form className="max-h-[75vh] space-y-5 overflow-y-auto pr-1" onSubmit={handleSaveUser}>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field
                                    label="Full name"
                                    name="name"
                                    value={form.name}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    required
                                />
                                <Field
                                    label="Email address"
                                    name="email"
                                    type="email"
                                    value={form.email}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    required
                                />
                                <Field
                                    label="Phone number"
                                    name="phone"
                                    type="tel"
                                    value={form.phone}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    required
                                />
                                <Field
                                    label={editingUser ? 'New password (leave blank to keep)' : 'Password'}
                                    name="password"
                                    type={showGeneratedPassword ? 'text' : 'password'}
                                    value={form.password}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    required={!editingUser}
                                />
                                {generatorEnabled && (
                                    <div className="flex gap-3 text-sm">
                                        <button type="button" disabled={generatingPassword} className="font-semibold text-indigo-700"
                                            onClick={async () => {
                                                setGeneratingPassword(true);
                                                try {
                                                    const { data } = await api.post('/api/admin/users/generate-password');
                                                    setForm(previous => ({ ...previous, password: data.password }));
                                                    setShowGeneratedPassword(true);
                                                } catch (error) {
                                                    toast.error(error.response?.data?.message || 'Could not generate a password.');
                                                } finally {
                                                    setGeneratingPassword(false);
                                                }
                                            }}>
                                            {generatingPassword ? 'Generating…' : 'Generate password'}
                                        </button>
                                        {showGeneratedPassword && <button type="button" onClick={() => setShowGeneratedPassword(false)}>Hide password</button>}
                                    </div>
                                )}
                            </div>

                            {/* Role Assignment */}
                            <div>
                                <label className="mb-2 block text-xs font-semibold text-slate-700">
                                    Assigned Roles <span className="text-rose-500">*</span>
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {roleOptions.map((role) => {
                                        const checked = form.role_ids.includes(role.id);
                                        return (
                                            <label
                                                key={role.id}
                                                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                                    checked
                                                        ? 'border-teal-700 bg-teal-50 text-teal-800'
                                                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    disabled={!isSuperAdmin}
                                                    onChange={() => toggleRoleSelection(role.id)}
                                                    className="accent-teal-700"
                                                />
                                                <span>{role.display_name}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                                {!isSuperAdmin && (
                                    <p className="mt-1.5 text-xs text-slate-500">Only Super Admin can modify role assignments.</p>
                                )}
                                {formErrors.role_ids?.length > 0 && (
                                    <p className="mt-1.5 text-xs text-rose-700">{formErrors.role_ids[0]}</p>
                                )}
                            </div>

                            {/* Account Status */}
                            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700">
                                <input
                                    type="checkbox"
                                    name="is_active"
                                    checked={form.is_active}
                                    onChange={handleFormChange}
                                    disabled={editingUser?.id === currentUser?.id}
                                    className="size-4 accent-teal-700"
                                />
                                <span>Account is active</span>
                            </label>

                            {/* Location */}
                            <div>
                                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Location & Addresses
                                </h3>
                                <LocationFields
                                    form={form}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    countryRequired={false}
                                />
                                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <TextareaField
                                        label="Current address"
                                        name="current_address"
                                        value={form.current_address}
                                        onChange={handleFormChange}
                                        errors={formErrors}
                                        rows={2}
                                    />
                                    <TextareaField
                                        label="Permanent address"
                                        name="permanent_address"
                                        value={form.permanent_address}
                                        onChange={handleFormChange}
                                        errors={formErrors}
                                        rows={2}
                                    />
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
                                        : editingUser
                                          ? 'Save changes'
                                          : 'Create user'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                open={Boolean(deleteTarget)}
                title="Delete User Account"
                description={`Are you sure you want to permanently delete ${deleteTarget?.name} (${deleteTarget?.email})? This action cannot be undone.`}
                confirmLabel="Delete User"
                loading={deleting}
                onConfirm={handleDeleteUser}
                onCancel={() => setDeleteTarget(null)}
            />
            <UserDistrictMapModal user={mapUser} onClose={() => setMapUser(null)} />
        </DashboardLayout>
    );
}
