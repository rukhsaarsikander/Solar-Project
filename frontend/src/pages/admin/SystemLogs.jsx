import { Eye, FileClock, Mail, RotateCcw, Search, ShieldCheck, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, useParams } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import Pagination from '../../components/Pagination';
import { DASHBOARD_COPY, dashboardText } from '../../content/dashboardTranslations';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import api from '../../servicess/api';

const VALID_TABS = ['email', 'auth', 'audit'];

function formatDateTime(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString();
}

function formatReadableValue(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    return String(value);
}

function humanizeToken(value) {
    if (!value) return '—';
    return String(value)
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function EmailStatusBadge({ status, emailText }) {
    const styles = {
        queued: 'bg-amber-50 text-amber-800 ring-amber-200',
        sent: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        failed: 'bg-rose-50 text-rose-700 ring-rose-200',
    };
    const labels = {
        queued: emailText.statusQueued,
        sent: emailText.statusSent,
        failed: emailText.statusFailed,
    };

    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                styles[status] || 'bg-slate-100 text-slate-700 ring-slate-200'
            }`}
        >
            {labels[status] || humanizeToken(status)}
        </span>
    );
}

function AuthActionBadge({ action, authText }) {
    const styles = {
        login: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        admin_login: 'bg-violet-50 text-[#5046E5] ring-violet-200',
        failed_login: 'bg-rose-50 text-rose-700 ring-rose-200',
        logout: 'bg-slate-100 text-slate-700 ring-slate-200',
        admin_logout: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
        email_verified: 'bg-sky-50 text-sky-700 ring-sky-200',
    };

    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                styles[action] || 'bg-slate-100 text-slate-700 ring-slate-200'
            }`}
        >
            {authText.actions?.[action] || humanizeToken(action)}
        </span>
    );
}

function AuditActionBadge({ action }) {
    const styles = {
        created: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        published: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        updated: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
        status_updated: 'bg-amber-50 text-amber-800 ring-amber-200',
        roles_updated: 'bg-violet-50 text-[#5046E5] ring-violet-200',
        permissions_updated: 'bg-violet-50 text-[#5046E5] ring-violet-200',
        unpublished: 'bg-amber-50 text-amber-800 ring-amber-200',
        rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
        deleted: 'bg-rose-50 text-rose-700 ring-rose-200',
    };

    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                styles[action] || 'bg-slate-100 text-slate-700 ring-slate-200'
            }`}
        >
            {humanizeToken(action)}
        </span>
    );
}

export default function SystemLogs() {
    const { tab } = useParams();
    const activeTab = tab || 'email';

    if (!VALID_TABS.includes(activeTab)) {
        return <Navigate to="/admin/logs/email" replace />;
    }

    return <SystemLogsView key={activeTab} activeTab={activeTab} />;
}

function SystemLogsView({ activeTab }) {
    const { language } = useLanguage();
    const { toast } = useToast();
    const text = DASHBOARD_COPY[language].adminLogs;

    const [logs, setLogs] = useState([]);
    const [meta, setMeta] = useState(null);
    const [filterOptions, setFilterOptions] = useState({});
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);

    const [search, setSearch] = useState('');
    const [emailType, setEmailType] = useState('');
    const [emailStatus, setEmailStatus] = useState('');
    const [authAction, setAuthAction] = useState('');
    const [auditModule, setAuditModule] = useState('');
    const [auditAction, setAuditAction] = useState('');
    const [auditActorId, setAuditActorId] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [page, setPage] = useState(1);

    const [detailModal, setDetailModal] = useState({ type: null, data: null, loading: false });

    const resetAllFilters = useCallback(() => {
        setSearch('');
        setEmailType('');
        setEmailStatus('');
        setAuthAction('');
        setAuditModule('');
        setAuditAction('');
        setAuditActorId('');
        setDateFrom('');
        setDateTo('');
        setPage(1);
    }, []);

    const loadLogs = useCallback(async () => {
        if (!VALID_TABS.includes(activeTab)) return;

        setLoading(true);
        try {
            const commonParams = {
                search: search || undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                page,
                per_page: 15,
            };

            const tabConfig = {
                email: {
                    endpoint: '/api/admin/logs/email',
                    params: {
                        ...commonParams,
                        email_type: emailType || undefined,
                        status: emailStatus || undefined,
                    },
                },
                auth: {
                    endpoint: '/api/admin/logs/auth',
                    params: {
                        ...commonParams,
                        action: authAction || undefined,
                    },
                },
                audit: {
                    endpoint: '/api/admin/logs/audit',
                    params: {
                        ...commonParams,
                        module: auditModule || undefined,
                        action: auditAction || undefined,
                        actor_id: auditActorId || undefined,
                    },
                },
            }[activeTab];

            const response = await api.get(tabConfig.endpoint, { params: tabConfig.params });
            setLogs(response.data.data || []);
            setMeta(response.data.meta || null);
            setFilterOptions(response.data.filters || {});
            setSummary(response.data.summary || null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load logs.');
        } finally {
            setLoading(false);
        }
    }, [
        activeTab,
        search,
        dateFrom,
        dateTo,
        page,
        emailType,
        emailStatus,
        authAction,
        auditModule,
        auditAction,
        auditActorId,
        toast,
    ]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadLogs();
        }, 180);

        return () => clearTimeout(timer);
    }, [loadLogs]);

    const openDetailModal = async (type, item) => {
        setDetailModal({ type, data: item, loading: true });
        try {
            const endpoint = type === 'email' ? `/api/admin/logs/email/${item.id}` : `/api/admin/logs/audit/${item.id}`;
            const response = await api.get(endpoint);
            setDetailModal({ type, data: response.data.data, loading: false });
        } catch {
            setDetailModal((prev) => ({ ...prev, loading: false }));
        }
    };

    const auditDiffKeys = useMemo(() => {
        if (detailModal.type !== 'audit' || !detailModal.data) return [];
        const oldKeys = Object.keys(detailModal.data.old_values || {});
        const newKeys = Object.keys(detailModal.data.new_values || {});
        return Array.from(new Set([...oldKeys, ...newKeys]));
    }, [detailModal]);

    const tabs = [
        { key: 'email', label: text.tabEmail, to: '/admin/logs/email', icon: Mail },
        { key: 'auth', label: text.tabAuth, to: '/admin/logs/auth', icon: ShieldCheck },
        { key: 'audit', label: text.tabAudit, to: '/admin/logs/audit', icon: FileClock },
    ];

    const searchPlaceholder =
        activeTab === 'email'
            ? text.email.searchPlaceholder
            : activeTab === 'auth'
              ? text.auth.searchPlaceholder
              : text.audit.searchPlaceholder;

    return (
        <DashboardLayout title={text.title} subtitle={text.subtitle}>
            <div className="mx-auto max-w-6xl space-y-6">
                <nav
                    aria-label="Log categories"
                    className="flex flex-wrap gap-2 rounded-[20px] border border-slate-100 bg-white p-2.5 shadow-[0_14px_44px_rgba(15,23,42,0.05)]"
                >
                    {tabs.map(({ key, label, to, icon: Icon }) => (
                        <NavLink
                            key={key}
                            to={to}
                            className={({ isActive }) =>
                                `inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold no-underline transition ${
                                    isActive
                                        ? 'bg-[#5046E5] text-white shadow-sm shadow-[#5046E5]/20'
                                        : 'text-slate-600 hover:bg-violet-50 hover:text-[#5046E5]'
                                }`
                            }
                        >
                            <Icon className="size-4" />
                            <span>{label}</span>
                        </NavLink>
                    ))}
                </nav>

                {activeTab === 'email' && summary && (
                    <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-xs">
                            <p className="text-xs font-semibold text-slate-500">{text.email.summaryTotal}</p>
                            <p className="mt-1 text-2xl font-bold text-slate-800">{summary.total}</p>
                        </div>
                        <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4 shadow-xs">
                            <p className="text-xs font-semibold text-amber-800">{text.email.summaryQueued}</p>
                            <p className="mt-1 text-2xl font-bold text-amber-900">{summary.queued}</p>
                        </div>
                        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 shadow-xs">
                            <p className="text-xs font-semibold text-emerald-700">{text.email.summarySent}</p>
                            <p className="mt-1 text-2xl font-bold text-emerald-800">{summary.sent}</p>
                        </div>
                        <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-4 shadow-xs">
                            <p className="text-xs font-semibold text-rose-700">{text.email.summaryFailed}</p>
                            <p className="mt-1 text-2xl font-bold text-rose-800">{summary.failed}</p>
                        </div>
                    </section>
                )}

                <section className="rounded-[20px] border border-slate-100 bg-white p-5 shadow-[0_14px_44px_rgba(15,23,42,0.05)]">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
                        <div className="relative xl:col-span-2">
                            <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                                placeholder={searchPlaceholder}
                                className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-10 pe-4 text-sm text-slate-800 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                            />
                        </div>

                        {activeTab === 'email' && (
                            <>
                                <select
                                    value={emailType}
                                    onChange={(e) => {
                                        setEmailType(e.target.value);
                                        setPage(1);
                                    }}
                                    aria-label={text.email.colType}
                                    className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                                >
                                    <option value="">{text.email.allTypes}</option>
                                    {(filterOptions.email_types || []).map((typeOption) => (
                                        <option key={typeOption} value={typeOption}>
                                            {humanizeToken(typeOption)}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={emailStatus}
                                    onChange={(e) => {
                                        setEmailStatus(e.target.value);
                                        setPage(1);
                                    }}
                                    aria-label={text.email.colStatus}
                                    className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                                >
                                    <option value="">{text.email.allStatuses}</option>
                                    <option value="queued">{text.email.statusQueued}</option>
                                    <option value="sent">{text.email.statusSent}</option>
                                    <option value="failed">{text.email.statusFailed}</option>
                                </select>
                            </>
                        )}

                        {activeTab === 'auth' && (
                            <select
                                value={authAction}
                                onChange={(e) => {
                                    setAuthAction(e.target.value);
                                    setPage(1);
                                }}
                                aria-label={text.auth.colAction}
                                className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10 xl:col-span-2"
                            >
                                <option value="">{text.auth.allActions}</option>
                                {(filterOptions.actions || []).map((actionOption) => (
                                    <option key={actionOption} value={actionOption}>
                                        {text.auth.actions?.[actionOption] || humanizeToken(actionOption)}
                                    </option>
                                ))}
                            </select>
                        )}

                        {activeTab === 'audit' && (
                            <>
                                <select
                                    value={auditModule}
                                    onChange={(e) => {
                                        setAuditModule(e.target.value);
                                        setPage(1);
                                    }}
                                    aria-label={text.audit.colModule}
                                    className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                                >
                                    <option value="">{text.audit.allModules}</option>
                                    {(filterOptions.modules || []).map((moduleOption) => (
                                        <option key={moduleOption} value={moduleOption}>
                                            {humanizeToken(moduleOption)}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={auditAction}
                                    onChange={(e) => {
                                        setAuditAction(e.target.value);
                                        setPage(1);
                                    }}
                                    aria-label={text.audit.colAction}
                                    className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                                >
                                    <option value="">{text.audit.allActions}</option>
                                    {(filterOptions.actions || []).map((actionOption) => (
                                        <option key={actionOption} value={actionOption}>
                                            {humanizeToken(actionOption)}
                                        </option>
                                    ))}
                                </select>
                            </>
                        )}

                        <input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => {
                                setDateFrom(e.target.value);
                                setPage(1);
                            }}
                            aria-label={text.fromDate}
                            title={text.fromDate}
                            className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                        />
                        <div className="flex gap-2">
                            <input
                                type="date"
                                value={dateTo}
                                onChange={(e) => {
                                    setDateTo(e.target.value);
                                    setPage(1);
                                }}
                                aria-label={text.toDate}
                                title={text.toDate}
                                className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                            />
                            <button
                                type="button"
                                onClick={resetAllFilters}
                                title={text.resetFilters}
                                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                            >
                                <RotateCcw className="size-3.5" />
                                <span className="hidden sm:inline">{text.resetFilters}</span>
                            </button>
                        </div>
                    </div>

                    {activeTab === 'audit' && (
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                            <select
                                value={auditActorId}
                                onChange={(e) => {
                                    setAuditActorId(e.target.value);
                                    setPage(1);
                                }}
                                aria-label={text.audit.colActor}
                                className="h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                            >
                                <option value="">{text.audit.allActors}</option>
                                {(filterOptions.actors || []).map((actor) => (
                                    <option key={actor.id} value={actor.id}>
                                        {actor.name} ({actor.email})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </section>

                <section className="overflow-hidden rounded-[20px] border border-slate-100 bg-white shadow-[0_14px_44px_rgba(15,23,42,0.05)]">
                    {loading ? (
                        <div className="p-10 text-center text-sm text-slate-500">{text.loading}</div>
                    ) : logs.length === 0 ? (
                        <div className="p-10 text-center text-sm text-slate-500">{text.empty}</div>
                    ) : (
                        <div className="overflow-x-auto">
                            {activeTab === 'email' && (
                                <table className="min-w-full divide-y divide-slate-100 text-start text-sm">
                                    <thead className="bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                                        <tr>
                                            <th className="px-5 py-3.5 text-start">{text.email.colRecipient}</th>
                                            <th className="px-5 py-3.5 text-start">{text.email.colType}</th>
                                            <th className="px-5 py-3.5 text-start">{text.email.colStatus}</th>
                                            <th className="px-5 py-3.5 text-start">{text.email.colAttempts}</th>
                                            <th className="px-5 py-3.5 text-start">{text.email.colFailure}</th>
                                            <th className="px-5 py-3.5 text-start">{text.email.colTimestamp}</th>
                                            <th className="px-5 py-3.5 text-end">{text.email.colActions}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {logs.map((item) => (
                                            <tr key={item.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <div className="font-semibold text-slate-800" dir="ltr">
                                                        {item.recipient_email}
                                                    </div>
                                                    {item.user?.name && (
                                                        <div className="text-xs text-slate-500">{item.user.name}</div>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-slate-700">{humanizeToken(item.email_type)}</td>
                                                <td className="px-5 py-3.5">
                                                    <EmailStatusBadge status={item.status} emailText={text.email} />
                                                </td>
                                                <td className="px-5 py-3.5 text-slate-600">{item.attempts ?? 0}</td>
                                                <td className="max-w-xs truncate px-5 py-3.5 text-xs text-rose-700" title={item.failure_reason || ''}>
                                                    {item.failure_reason || text.notAvailable}
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                                                    {formatDateTime(item.sent_at || item.failed_at || item.queued_at || item.created_at)}
                                                </td>
                                                <td className="px-5 py-3.5 text-end">
                                                    <button
                                                        type="button"
                                                        onClick={() => openDetailModal('email', item)}
                                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-violet-200 hover:bg-violet-50 hover:text-[#5046E5]"
                                                    >
                                                        <Eye className="size-3.5" />
                                                        <span>{text.viewDetails}</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {activeTab === 'auth' && (
                                <table className="min-w-full divide-y divide-slate-100 text-start text-sm">
                                    <thead className="bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                                        <tr>
                                            <th className="px-5 py-3.5 text-start">{text.auth.colUser}</th>
                                            <th className="px-5 py-3.5 text-start">{text.auth.colAction}</th>
                                            <th className="px-5 py-3.5 text-start">{text.auth.colIp}</th>
                                            <th className="px-5 py-3.5 text-start">{text.auth.colBrowser}</th>
                                            <th className="px-5 py-3.5 text-start">{text.auth.colFailure}</th>
                                            <th className="px-5 py-3.5 text-start">{text.auth.colTimestamp}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {logs.map((item) => (
                                            <tr key={item.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <div className="font-semibold text-slate-800">
                                                        {item.user_name || text.notAvailable}
                                                    </div>
                                                    <div className="text-xs text-slate-500" dir="ltr">
                                                        {item.email || text.notAvailable}
                                                    </div>
                                                    {item.user_role && (
                                                        <span className="mt-1 inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                                            {item.user_role}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <AuthActionBadge action={item.action} authText={text.auth} />
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-600" dir="ltr">
                                                    {item.ip_address || text.notAvailable}
                                                </td>
                                                <td className="max-w-xs px-5 py-3.5 text-xs text-slate-600">
                                                    <div className="font-medium text-slate-700">
                                                        {item.browser_summary || text.notAvailable}
                                                    </div>
                                                    {item.user_agent && (
                                                        <div className="truncate text-[11px] text-slate-400" title={item.user_agent}>
                                                            {item.user_agent}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="max-w-xs px-5 py-3.5 text-xs text-rose-700">
                                                    {item.failure_reason || text.notAvailable}
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                                                    {formatDateTime(item.created_at)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {activeTab === 'audit' && (
                                <table className="min-w-full divide-y divide-slate-100 text-start text-sm">
                                    <thead className="bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                                        <tr>
                                            <th className="px-5 py-3.5 text-start">{text.audit.colActor}</th>
                                            <th className="px-5 py-3.5 text-start">{text.audit.colRole}</th>
                                            <th className="px-5 py-3.5 text-start">{text.audit.colModule}</th>
                                            <th className="px-5 py-3.5 text-start">{text.audit.colAction}</th>
                                            <th className="px-5 py-3.5 text-start">{text.audit.colRecordId}</th>
                                            <th className="px-5 py-3.5 text-start">{text.audit.colTimestamp}</th>
                                            <th className="px-5 py-3.5 text-end">{text.audit.colActions}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {logs.map((item) => (
                                            <tr key={item.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <div className="font-semibold text-slate-800">
                                                        {item.actor_name || 'System'}
                                                    </div>
                                                    <div className="text-xs text-slate-500" dir="ltr">
                                                        {item.actor_email || text.notAvailable}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-flex rounded-md bg-violet-50 px-2 py-0.5 text-xs font-semibold text-[#5046E5]">
                                                        {item.actor_role || 'system'}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 font-medium text-slate-700">
                                                    {humanizeToken(item.module)}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <AuditActionBadge action={item.action} />
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-700">
                                                    {item.subject_type} #{item.subject_id ?? '—'}
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                                                    {formatDateTime(item.created_at)}
                                                </td>
                                                <td className="px-5 py-3.5 text-end">
                                                    <button
                                                        type="button"
                                                        onClick={() => openDetailModal('audit', item)}
                                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-violet-200 hover:bg-violet-50 hover:text-[#5046E5]"
                                                    >
                                                        <Eye className="size-3.5" />
                                                        <span>{text.viewDetails}</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    )}

                    <Pagination meta={meta} onPageChange={setPage} />
                </section>
            </div>

            {detailModal.type && detailModal.data && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
                    <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[24px] border border-slate-100 bg-white p-6 shadow-2xl">
                        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-800">
                                    {detailModal.type === 'email'
                                        ? dashboardText(text.email.modalTitle, { id: detailModal.data.id })
                                        : dashboardText(text.audit.modalTitle, { id: detailModal.data.id })}
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    {formatDateTime(detailModal.data.created_at)}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailModal({ type: null, data: null, loading: false })}
                                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                aria-label={text.close}
                            >
                                <X className="size-5" />
                            </button>
                        </div>

                        {detailModal.loading ? (
                            <div className="py-8 text-center text-sm text-slate-500">{text.loading}</div>
                        ) : detailModal.type === 'email' ? (
                            <div className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                                <div className="rounded-xl bg-slate-50 p-3.5">
                                    <p className="text-xs font-semibold text-slate-500">{text.email.colRecipient}</p>
                                    <p className="mt-1 font-semibold text-slate-800" dir="ltr">
                                        {detailModal.data.recipient_email}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3.5">
                                    <p className="text-xs font-semibold text-slate-500">{text.email.userLabel}</p>
                                    <p className="mt-1 font-semibold text-slate-800">
                                        {detailModal.data.user?.name || text.notAvailable}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3.5">
                                    <p className="text-xs font-semibold text-slate-500">{text.email.colType}</p>
                                    <p className="mt-1 font-semibold text-slate-800">
                                        {humanizeToken(detailModal.data.email_type)}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3.5">
                                    <p className="text-xs font-semibold text-slate-500">{text.email.colStatus}</p>
                                    <div className="mt-1">
                                        <EmailStatusBadge status={detailModal.data.status} emailText={text.email} />
                                    </div>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3.5 sm:col-span-2">
                                    <p className="text-xs font-semibold text-slate-500">{text.email.subjectLabel}</p>
                                    <p className="mt-1 font-medium text-slate-800">
                                        {detailModal.data.subject || text.notAvailable}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3.5">
                                    <p className="text-xs font-semibold text-slate-500">{text.email.mailableLabel}</p>
                                    <p className="mt-1 font-mono text-xs text-slate-700">
                                        {detailModal.data.mailable_class || text.notAvailable}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3.5">
                                    <p className="text-xs font-semibold text-slate-500">{text.email.queueJobLabel}</p>
                                    <p className="mt-1 font-mono text-xs text-slate-700">
                                        {detailModal.data.queue_job_id || text.notAvailable} ({text.email.colAttempts}:{' '}
                                        {detailModal.data.attempts ?? 0})
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3.5">
                                    <p className="text-xs font-semibold text-slate-500">{text.email.queuedAtLabel}</p>
                                    <p className="mt-1 text-xs text-slate-700">{formatDateTime(detailModal.data.queued_at)}</p>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3.5">
                                    <p className="text-xs font-semibold text-slate-500">{text.email.sentAtLabel}</p>
                                    <p className="mt-1 text-xs text-slate-700">{formatDateTime(detailModal.data.sent_at)}</p>
                                </div>
                                {detailModal.data.failed_at && (
                                    <div className="rounded-xl bg-rose-50 p-3.5 sm:col-span-2">
                                        <p className="text-xs font-semibold text-rose-700">{text.email.failedAtLabel}</p>
                                        <p className="mt-1 text-xs text-rose-800">
                                            {formatDateTime(detailModal.data.failed_at)}
                                        </p>
                                    </div>
                                )}
                                {detailModal.data.failure_reason && (
                                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 sm:col-span-2">
                                        <p className="text-xs font-semibold text-rose-700">
                                            {text.email.failureReasonLabel}
                                        </p>
                                        <p className="mt-1 text-xs leading-6 text-rose-900">
                                            {detailModal.data.failure_reason}
                                        </p>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="mt-5 space-y-5 text-sm">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div className="rounded-xl bg-slate-50 p-3.5">
                                        <p className="text-xs font-semibold text-slate-500">{text.audit.colActor}</p>
                                        <p className="mt-1 font-semibold text-slate-800">
                                            {detailModal.data.actor_name || 'System'} ({detailModal.data.actor_email || '—'})
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 p-3.5">
                                        <p className="text-xs font-semibold text-slate-500">{text.audit.subjectLabel}</p>
                                        <p className="mt-1 font-semibold text-slate-800">
                                            {humanizeToken(detailModal.data.module)} · {detailModal.data.subject_type} #
                                            {detailModal.data.subject_id ?? '—'}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 p-3.5 sm:col-span-2">
                                        <p className="text-xs font-semibold text-slate-500">
                                            {text.audit.descriptionLabel}
                                        </p>
                                        <p className="mt-1 text-slate-800">
                                            {detailModal.data.description || text.notAvailable}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 p-3.5">
                                        <p className="text-xs font-semibold text-slate-500">{text.audit.ipLabel}</p>
                                        <p className="mt-1 font-mono text-xs text-slate-700" dir="ltr">
                                            {detailModal.data.ip_address || text.notAvailable}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 p-3.5">
                                        <p className="text-xs font-semibold text-slate-500">{text.audit.userAgentLabel}</p>
                                        <p className="mt-1 break-all text-xs text-slate-600">
                                            {detailModal.data.user_agent || text.notAvailable}
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <h3 className="mb-2 text-sm font-bold text-slate-800">{text.audit.changesTitle}</h3>
                                    {auditDiffKeys.length === 0 ? (
                                        <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                                            {text.audit.noFieldChanges}
                                        </p>
                                    ) : (
                                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                                            <table className="min-w-full divide-y divide-slate-200 text-start text-xs">
                                                <thead className="bg-slate-50 font-bold text-slate-600">
                                                    <tr>
                                                        <th className="px-3.5 py-2.5 text-start">{text.audit.fieldCol}</th>
                                                        <th className="px-3.5 py-2.5 text-start">{text.audit.oldCol}</th>
                                                        <th className="px-3.5 py-2.5 text-start">{text.audit.newCol}</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {auditDiffKeys.map((field) => (
                                                        <tr key={field}>
                                                            <td className="whitespace-nowrap px-3.5 py-2.5 font-mono font-semibold text-slate-700">
                                                                {field}
                                                            </td>
                                                            <td className="max-w-xs whitespace-pre-wrap break-words bg-rose-50/40 px-3.5 py-2.5 font-mono text-rose-800">
                                                                {formatReadableValue(detailModal.data.old_values?.[field])}
                                                            </td>
                                                            <td className="max-w-xs whitespace-pre-wrap break-words bg-emerald-50/40 px-3.5 py-2.5 font-mono text-emerald-800">
                                                                {formatReadableValue(detailModal.data.new_values?.[field])}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
                            <button
                                type="button"
                                onClick={() => setDetailModal({ type: null, data: null, loading: false })}
                                className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
                            >
                                {text.close}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}
