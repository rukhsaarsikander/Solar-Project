import { Lock, Save, Search, Shield, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import Pagination from '../../components/Pagination';
import { TWO_FACTOR_COPY } from '../../content/twoFactorTranslations';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import api from '../../servicess/api';

export default function TwoFactorSettings() {
    const { language } = useLanguage();
    const { toast } = useToast();
    const t = TWO_FACTOR_COPY[language].admin;

    const [loadingSettings, setLoadingSettings] = useState(true);
    const [globalEnabled, setGlobalEnabled] = useState(false);
    const [roles, setRoles] = useState([]);
    const [mandatoryRoleIds, setMandatoryRoleIds] = useState([]);
    const [saving, setSaving] = useState(false);

    const [users, setUsers] = useState([]);
    const [meta, setMeta] = useState(null);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);

    const loadSettings = useCallback(async () => {
        try {
            const response = await api.get('/api/admin/two-factor/settings');
            const data = response.data;
            setGlobalEnabled(Boolean(data.global_enabled));
            const roleList = data.roles || [];
            setRoles(roleList);
            setMandatoryRoleIds(roleList.filter((r) => r.two_factor_required).map((r) => r.id));
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load 2FA settings.');
        } finally {
            setLoadingSettings(false);
        }
    }, [toast]);

    const loadUsers = useCallback(async () => {
        setLoadingUsers(true);
        try {
            const response = await api.get('/api/admin/two-factor/users', {
                params: {
                    search: search || undefined,
                    status: statusFilter || undefined,
                    page,
                    per_page: 10,
                },
            });
            setUsers(response.data.data || []);
            setMeta(response.data.meta || null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load user 2FA status.');
        } finally {
            setLoadingUsers(false);
        }
    }, [search, statusFilter, page, toast]);

    useEffect(() => {
        let active = true;
        api.get('/api/admin/two-factor/settings')
            .then((response) => {
                if (!active) return;
                const data = response.data;
                setGlobalEnabled(Boolean(data.global_enabled));
                const roleList = data.roles || [];
                setRoles(roleList);
                setMandatoryRoleIds(roleList.filter((r) => r.two_factor_required).map((r) => r.id));
            })
            .catch((error) => {
                if (active) toast.error(error.response?.data?.message || 'Failed to load 2FA settings.');
            })
            .finally(() => {
                if (active) setLoadingSettings(false);
            });
        return () => {
            active = false;
        };
    }, [toast]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadUsers();
        }, 200);
        return () => clearTimeout(timer);
    }, [loadUsers]);

    const toggleRole = (roleId) => {
        setMandatoryRoleIds((prev) =>
            prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]
        );
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await api.put('/api/admin/two-factor/settings', {
                global_enabled: globalEnabled,
                mandatory_role_ids: mandatoryRoleIds,
            });
            toast.success(t.saveSuccess);
            await Promise.all([loadSettings(), loadUsers()]);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update 2FA settings.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <DashboardLayout title={t.title} subtitle={t.subtitle}>
            <div className="mx-auto max-w-6xl space-y-6">
                {/* Configuration Cards */}
                <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
                    {/* Global Policy */}
                    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                        <div className="flex items-start gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-[#5046E5]">
                                <Shield className="size-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-bold text-slate-800">{t.globalCardTitle}</h2>
                                <p className="mt-1 text-xs leading-5 text-slate-500">{t.globalCardDesc}</p>
                            </div>
                        </div>

                        {loadingSettings ? (
                            <div className="mt-6 h-12 animate-pulse rounded-xl bg-slate-100" />
                        ) : (
                            <label className="mt-6 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-violet-200">
                                <span className="text-sm font-semibold text-slate-800">
                                    {t.globalToggleLabel}
                                </span>
                                <input
                                    type="checkbox"
                                    checked={globalEnabled}
                                    onChange={(e) => setGlobalEnabled(e.target.checked)}
                                    className="size-5 accent-[#5046E5]"
                                />
                            </label>
                        )}
                    </section>

                    {/* Mandatory Roles */}
                    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-3">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-[#5046E5]">
                                    <Lock className="size-5" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-800">{t.rolesCardTitle}</h2>
                                    <p className="mt-1 text-xs leading-5 text-slate-500">{t.rolesCardDesc}</p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={saving || loadingSettings}
                                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#5046E5] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                <Save className="size-4" />
                                <span>{saving ? t.saving : t.saveButton}</span>
                            </button>
                        </div>

                        {loadingSettings ? (
                            <div className="mt-5 grid gap-3 sm:grid-cols-2">
                                <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
                                <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
                            </div>
                        ) : (
                            <div className="mt-5 grid gap-3 sm:grid-cols-2">
                                {roles.map((role) => {
                                    const checked = mandatoryRoleIds.includes(role.id);
                                    return (
                                        <label
                                            key={role.id}
                                            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                                                checked
                                                    ? 'border-[#5046E5] bg-violet-50/50'
                                                    : 'border-slate-200 bg-white hover:border-slate-300'
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleRole(role.id)}
                                                className="mt-0.5 size-4 accent-[#5046E5]"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="text-sm font-bold text-slate-800">
                                                        {role.display_name}
                                                    </span>
                                                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                                        {role.is_system ? t.systemRole : t.customRole}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 text-xs text-slate-500">
                                                    {role.users_count ?? 0} {t.usersCountSuffix}
                                                </p>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </div>

                {/* User 2FA Status Table */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                        <div className="flex items-center gap-3">
                            <div className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                                <Users className="size-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-bold text-slate-800">{t.usersCardTitle}</h2>
                                <p className="text-xs text-slate-500">{t.usersCardDesc}</p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => {
                                        setSearch(e.target.value);
                                        setPage(1);
                                    }}
                                    placeholder={t.searchPlaceholder}
                                    className="rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs text-slate-700 outline-none focus:border-[#5046E5]"
                                />
                            </div>

                            <select
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setPage(1);
                                }}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-[#5046E5]"
                            >
                                <option value="">{t.filterAll}</option>
                                <option value="enabled">{t.filterEnabled}</option>
                                <option value="disabled">{t.filterDisabled}</option>
                                <option value="pending_mandatory">{t.filterPendingMandatory}</option>
                            </select>
                        </div>
                    </div>

                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-start text-sm">
                            <thead>
                                <tr className="border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-400">
                                    <th className="py-3 pe-4 text-start">{t.colUser}</th>
                                    <th className="py-3 pe-4 text-start">{t.colRoles}</th>
                                    <th className="py-3 pe-4 text-start">{t.colRequirement}</th>
                                    <th className="py-3 pe-4 text-start">{t.colStatus}</th>
                                    <th className="py-3 text-start">{t.colConfirmed}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loadingUsers ? (
                                    <tr>
                                        <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                                            Loading…
                                        </td>
                                    </tr>
                                ) : users.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                                            {t.noUsers}
                                        </td>
                                    </tr>
                                ) : (
                                    users.map((u) => (
                                        <tr key={u.id} className="hover:bg-slate-50/60">
                                            <td className="py-3 pe-4">
                                                <p className="font-semibold text-slate-800">{u.name}</p>
                                                <p className="text-xs text-slate-500">{u.email}</p>
                                            </td>
                                            <td className="py-3 pe-4">
                                                <div className="flex flex-wrap gap-1">
                                                    {(u.roles || []).map((r) => (
                                                        <span
                                                            key={r.id}
                                                            className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                                                        >
                                                            {r.display_name}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                            <td className="py-3 pe-4">
                                                {u.two_factor_required ? (
                                                    <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                                                        {t.policyMandatory}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                                                        {t.policyOptional}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 pe-4">
                                                {u.two_factor_enabled ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                                        <ShieldCheck className="size-3.5" />
                                                        {t.statusActive}
                                                    </span>
                                                ) : u.two_factor_required ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                                        <ShieldAlert className="size-3.5" />
                                                        {t.statusPending}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                                                        {t.statusOff}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 text-xs text-slate-500">
                                                {u.two_factor_confirmed_at
                                                    ? new Date(u.two_factor_confirmed_at).toLocaleString()
                                                    : '—'}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {meta && meta.last_page > 1 && (
                        <div className="mt-4">
                            <Pagination meta={meta} onPageChange={setPage} />
                        </div>
                    )}
                </section>
            </div>
        </DashboardLayout>
    );
}
