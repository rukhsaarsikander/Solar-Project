import { Calendar, Edit2, Eye, Layers, Plus, Power, Search, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import { Field, TextareaField } from '../../components/FormFields';
import Pagination from '../../components/Pagination';
import { DASHBOARD_COPY, dashboardText } from '../../content/dashboardTranslations';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import api from '../../servicess/api';
import { extractApiErrors } from '../../utils/locationHelpers';

const emptyPhaseForm = {
    name: '',
    name_ur: '',
    year: String(new Date().getFullYear()),
    description: '',
    description_ur: '',
    start_date: '',
    end_date: '',
    is_active: true,
};

export default function PhaseManagement() {
    const { hasPermission } = useAuth();
    const { language } = useLanguage();
    const { toast } = useToast();
    const text = DASHBOARD_COPY[language].phases;
    const canManage = hasPermission('phases:manage');

    const [phases, setPhases] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [editingPhase, setEditingPhase] = useState(null);
    const [form, setForm] = useState(emptyPhaseForm);
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    const [appsPhase, setAppsPhase] = useState(null);
    const [phaseApps, setPhaseApps] = useState([]);
    const [phaseAppsMeta, setPhaseAppsMeta] = useState(null);
    const [phaseAppsPage, setPhaseAppsPage] = useState(1);
    const [loadingPhaseApps, setLoadingPhaseApps] = useState(false);

    const loadPhases = useCallback(async () => {
        setLoading(true);
        try {
            const response = await api.get('/api/admin/phases', {
                params: {
                    search: search || undefined,
                    status: statusFilter || undefined,
                },
            });
            setPhases(response.data.data || []);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load scheme phases.');
        } finally {
            setLoading(false);
        }
    }, [search, statusFilter, toast]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadPhases();
        }, 150);
        return () => clearTimeout(timer);
    }, [loadPhases]);

    const loadPhaseApplications = useCallback(async (phase, page = 1) => {
        if (!phase) return;
        setLoadingPhaseApps(true);
        try {
            const response = await api.get(`/api/admin/phases/${phase.id}/applications`, {
                params: { page, per_page: 8 },
            });
            setPhaseApps(response.data.data || []);
            setPhaseAppsMeta(response.data.meta || null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load phase applications.');
        } finally {
            setLoadingPhaseApps(false);
        }
    }, [toast]);

    const openCreateModal = () => {
        setEditingPhase(null);
        setForm(emptyPhaseForm);
        setFormErrors({});
        setModalOpen(true);
    };

    const openEditModal = (phase) => {
        setEditingPhase(phase);
        setForm({
            name: phase.name || '',
            name_ur: phase.name_ur || '',
            year: phase.year ? String(phase.year) : '',
            description: phase.description || '',
            description_ur: phase.description_ur || '',
            start_date: phase.start_date || '',
            end_date: phase.end_date || '',
            is_active: Boolean(phase.is_active),
        });
        setFormErrors({});
        setModalOpen(true);
    };

    const handleFormChange = (e) => {
        const { name, value, type, checked } = e.target;
        setForm((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));
        setFormErrors((prev) => ({ ...prev, [name]: [] }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormErrors({});
        setSubmitting(true);

        const payload = {
            ...form,
            year: Number(form.year),
            start_date: form.start_date || null,
            end_date: form.end_date || null,
        };

        try {
            if (editingPhase) {
                const res = await api.put(`/api/admin/phases/${editingPhase.id}`, payload);
                toast.success(res.data.message || 'Scheme phase updated.');
            } else {
                const res = await api.post('/api/admin/phases', payload);
                toast.success(res.data.message || 'Scheme phase created.');
            }
            setModalOpen(false);
            loadPhases();
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to save scheme phase.');
            setFormErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                toast.error(parsed.bannerMessage);
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleStatus = async (phase) => {
        try {
            const response = await api.patch(`/api/admin/phases/${phase.id}/toggle-status`);
            toast.success(response.data.message || 'Phase status updated.');
            loadPhases();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Unable to update phase status.');
        }
    };

    const openPhaseApplications = (phase) => {
        setAppsPhase(phase);
        setPhaseAppsPage(1);
        loadPhaseApplications(phase, 1);
    };

    const formatPhaseName = (phase) =>
        language === 'ur' && phase.name_ur ? phase.name_ur : phase.name;

    return (
        <DashboardLayout title={text.title} subtitle={text.subtitle}>
            <div className="mx-auto max-w-6xl space-y-6">
                <section className="flex flex-col gap-4 rounded-[20px] border border-slate-100 bg-white p-5 shadow-[0_14px_44px_rgba(15,23,42,0.05)] sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-1 flex-wrap items-center gap-3">
                        <div className="relative min-w-[220px] flex-1">
                            <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={text.searchPlaceholder}
                                className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-10 pe-4 text-sm text-slate-800 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                            />
                        </div>
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                        >
                            <option value="">{text.allStatuses}</option>
                            <option value="active">{text.activeOnly}</option>
                            <option value="inactive">{text.inactiveOnly}</option>
                        </select>
                    </div>

                    {canManage && (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5046E5] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4338CA]"
                        >
                            <Plus className="size-4" />
                            <span>{text.addPhase}</span>
                        </button>
                    )}
                </section>

                <section className="overflow-hidden rounded-[20px] border border-slate-100 bg-white shadow-[0_14px_44px_rgba(15,23,42,0.05)]">
                    {loading ? (
                        <div className="p-10 text-center text-sm text-slate-500">{text.loading}</div>
                    ) : phases.length === 0 ? (
                        <div className="p-10 text-center text-sm text-slate-500">{text.empty}</div>
                    ) : (
                        <div className="grid gap-4 p-5 md:grid-cols-2">
                            {phases.map((phase) => (
                                <article
                                    key={phase.id}
                                    className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F7F8FC]/60 p-5 transition hover:border-violet-200"
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-[#5046E5]">
                                                    <Layers className="size-5" />
                                                </div>
                                                <div>
                                                    <h3 className="text-base font-bold text-slate-800">
                                                        {formatPhaseName(phase)}
                                                    </h3>
                                                    <p className="text-xs font-medium text-slate-500">
                                                        {text.yearLabel}: {phase.year}
                                                    </p>
                                                </div>
                                            </div>
                                            <span
                                                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                                                    phase.is_active
                                                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                        : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                                                }`}
                                            >
                                                {phase.is_active ? text.statusActive : text.statusInactive}
                                            </span>
                                        </div>

                                        {(phase.description || phase.description_ur) && (
                                            <p className="mt-3 text-sm leading-6 text-slate-600">
                                                {language === 'ur' && phase.description_ur
                                                    ? phase.description_ur
                                                    : phase.description}
                                            </p>
                                        )}

                                        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                                            {(phase.start_date || phase.end_date) && (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Calendar className="size-3.5 text-slate-400" />
                                                    <span dir="ltr">
                                                        {phase.start_date || '—'} → {phase.end_date || '—'}
                                                    </span>
                                                </span>
                                            )}
                                            <span className="rounded-lg bg-white px-2.5 py-1 font-semibold text-slate-700 ring-1 ring-slate-200/80">
                                                {text.applicationsCount}: {phase.applications_count ?? 0}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-4">
                                        <button
                                            type="button"
                                            onClick={() => openPhaseApplications(phase)}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-violet-200 hover:text-[#5046E5]"
                                        >
                                            <Eye className="size-3.5" />
                                            <span>{text.viewApplications}</span>
                                        </button>
                                        {canManage && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(phase)}
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-violet-200 hover:text-[#5046E5]"
                                                >
                                                    <Edit2 className="size-3.5" />
                                                    <span>{text.edit}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleStatus(phase)}
                                                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                                                        phase.is_active
                                                            ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                                            : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                    }`}
                                                >
                                                    <Power className="size-3.5" />
                                                    <span>{phase.is_active ? text.deactivate : text.activate}</span>
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            {modalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                >
                    <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
                            <h2 className="text-lg font-bold text-slate-800">
                                {editingPhase ? text.editPhase : text.addPhase}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            >
                                <X className="size-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field
                                    label={text.nameLabel}
                                    name="name"
                                    value={form.name}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    required
                                    language={language}
                                    variant="solar"
                                />
                                <Field
                                    label={text.nameUrLabel}
                                    name="name_ur"
                                    value={form.name_ur}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    language={language}
                                    variant="solar"
                                />
                                <Field
                                    label={text.yearLabel}
                                    name="year"
                                    type="number"
                                    value={form.year}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    required
                                    language={language}
                                    variant="solar"
                                />
                                <div className="flex items-end pb-2">
                                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                                        <input
                                            type="checkbox"
                                            name="is_active"
                                            checked={form.is_active}
                                            onChange={handleFormChange}
                                            className="size-4 accent-[#5046E5]"
                                        />
                                        <span>{text.activeCheckbox}</span>
                                    </label>
                                </div>
                                <Field
                                    label={text.startDateLabel}
                                    name="start_date"
                                    type="date"
                                    value={form.start_date}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    language={language}
                                    variant="solar"
                                />
                                <Field
                                    label={text.endDateLabel}
                                    name="end_date"
                                    type="date"
                                    value={form.end_date}
                                    onChange={handleFormChange}
                                    errors={formErrors}
                                    language={language}
                                    variant="solar"
                                />
                            </div>

                            <TextareaField
                                label={text.descriptionLabel}
                                name="description"
                                value={form.description}
                                onChange={handleFormChange}
                                errors={formErrors}
                                language={language}
                                variant="solar"
                            />

                            <TextareaField
                                label={text.descriptionUrLabel}
                                name="description_ur"
                                value={form.description_ur}
                                onChange={handleFormChange}
                                errors={formErrors}
                                language={language}
                                variant="solar"
                            />

                            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    {text.cancel}
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="rounded-xl bg-[#5046E5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4338CA] disabled:opacity-60"
                                >
                                    {submitting
                                        ? text.saving
                                        : editingPhase
                                          ? text.saveChanges
                                          : text.createButton}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {appsPhase && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                >
                    <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-800">
                                    {dashboardText(text.phaseApplicationsTitle, {
                                        name: formatPhaseName(appsPhase),
                                    })}
                                </h2>
                            </div>
                            <div className="flex items-center gap-2">
                                <Link
                                    to={`/admin/applications?phase_id=${appsPhase.id}`}
                                    className="rounded-xl bg-violet-50 px-3 py-2 text-xs font-semibold text-[#5046E5] no-underline hover:bg-violet-100"
                                >
                                    {text.openInManager}
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setAppsPhase(null)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                                >
                                    <X className="size-5" />
                                </button>
                            </div>
                        </div>

                        {loadingPhaseApps ? (
                            <div className="p-8 text-center text-sm text-slate-500">{text.loading}</div>
                        ) : phaseApps.length === 0 ? (
                            <div className="p-8 text-center text-sm text-slate-500">{text.noPhaseApplications}</div>
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-start text-sm">
                                        <thead>
                                            <tr className="border-b border-slate-100 text-xs font-semibold uppercase text-slate-400">
                                                <th className="px-3 py-3 text-start">{text.applicationId}</th>
                                                <th className="px-3 py-3 text-start">{text.billReference}</th>
                                                <th className="px-3 py-3 text-start">{text.applicant}</th>
                                                <th className="px-3 py-3 text-start">{text.status}</th>
                                                <th className="px-3 py-3 text-start">{text.submittedAt}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {phaseApps.map((app) => (
                                                <tr key={app.id}>
                                                    <td className="px-3 py-3 font-semibold text-slate-800">#{app.id}</td>
                                                    <td className="px-3 py-3 font-mono text-xs text-slate-700" dir="ltr">
                                                        {app.bill_reference_number}
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-700">
                                                        {app.user?.name || '—'}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                                                            {app.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-3 text-xs text-slate-500">
                                                        {app.submitted_at
                                                            ? new Date(app.submitted_at).toLocaleDateString()
                                                            : '—'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <Pagination
                                    meta={phaseAppsMeta}
                                    onPageChange={(newPage) => {
                                        setPhaseAppsPage(newPage);
                                        loadPhaseApplications(appsPhase, newPage);
                                    }}
                                />
                            </>
                        )}

                        <div className="mt-4 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setAppsPhase(null)}
                                data-page={phaseAppsPage}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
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
