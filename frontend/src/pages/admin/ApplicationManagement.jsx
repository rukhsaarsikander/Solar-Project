import { CheckCircle2, ClipboardCheck, Eye, Search, X, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import Pagination from '../../components/Pagination';
import { DASHBOARD_COPY, dashboardText } from '../../content/dashboardTranslations';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import api from '../../servicess/api';

function StatusBadge({ status, text }) {
    if (status === 'Approved') {
        return (
            <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                {text.statusApproved}
            </span>
        );
    }
    if (status === 'Rejected') {
        return (
            <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                {text.statusRejected}
            </span>
        );
    }
    return (
        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
            {text.statusInProcess}
        </span>
    );
}

export default function ApplicationManagement() {
    const { hasPermission } = useAuth();
    const { language } = useLanguage();
    const { toast } = useToast();
    const [searchParams] = useSearchParams();
    const text = DASHBOARD_COPY[language].adminApplications;
    const applyText = DASHBOARD_COPY[language].apply;
    const canReview = hasPermission('applications:review');

    const [applications, setApplications] = useState([]);
    const [meta, setMeta] = useState(null);
    const [phases, setPhases] = useState([]);
    const [loading, setLoading] = useState(true);

    const [search, setSearch] = useState('');
    const [phaseFilter, setPhaseFilter] = useState(searchParams.get('phase_id') || '');
    const [statusFilter, setStatusFilter] = useState('');
    const [ballotFilter, setBallotFilter] = useState('');
    const [page, setPage] = useState(1);

    const [selectedApp, setSelectedApp] = useState(null);
    const [selectedEligibility, setSelectedEligibility] = useState(null);
    const [remarks, setRemarks] = useState('');
    const [updating, setUpdating] = useState(false);

    useEffect(() => {
        let active = true;
        api.get('/api/admin/phases')
            .then((response) => {
                if (active) setPhases(response.data.data || []);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, []);

    const loadApplications = useCallback(async () => {
        setLoading(true);
        try {
            const response = await api.get('/api/admin/applications', {
                params: {
                    search: search || undefined,
                    phase_id: phaseFilter || undefined,
                    status: statusFilter || undefined,
                    ballot_result: ballotFilter || undefined,
                    page,
                    per_page: 10,
                },
            });
            setApplications(response.data.data || []);
            setMeta(response.data.meta || null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load applications.');
        } finally {
            setLoading(false);
        }
    }, [search, phaseFilter, statusFilter, ballotFilter, page, toast]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadApplications();
        }, 180);
        return () => clearTimeout(timer);
    }, [loadApplications]);

    const openReviewModal = async (app) => {
        setSelectedApp(app);
        setSelectedEligibility(app.eligibility_summary || null);
        setRemarks(app.admin_remarks || '');
        try {
            const response = await api.get(`/api/admin/applications/${app.id}`);
            setSelectedApp(response.data.data);
            setSelectedEligibility(response.data.eligibility || response.data.data?.eligibility_summary || null);
        } catch {
            // Keep list record visible if detail refresh fails
        }
    };

    const handleStatusUpdate = async (newStatus) => {
        if (!selectedApp) return;
        setUpdating(true);
        try {
            const response = await api.patch(`/api/admin/applications/${selectedApp.id}/status`, {
                status: newStatus,
                admin_remarks: remarks,
            });
            toast.success(response.data.message || 'Application status updated.');
            setSelectedApp(response.data.data);
            loadApplications();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update application status.');
        } finally {
            setUpdating(false);
        }
    };

    const formatPhaseName = (phase) => {
        if (!phase) return '—';
        return language === 'ur' && phase.name_ur ? phase.name_ur : phase.name;
    };

    return (
        <DashboardLayout title={text.title} subtitle={text.subtitle}>
            <div className="mx-auto max-w-7xl space-y-6">
                <section className="flex flex-col gap-3 rounded-[20px] border border-slate-100 bg-white p-5 shadow-[0_14px_44px_rgba(15,23,42,0.05)] md:flex-row md:items-center">
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder={language === 'ur' ? 'درخواست نمبر، بل ریفرنس، نام یا شناختی کارڈ تلاش کریں' : 'Search application no., bill reference, applicant or CNIC'}
                            className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-10 pe-4 text-sm text-slate-800 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                        />
                    </div>
                    <select
                        value={phaseFilter}
                        onChange={(e) => {
                            setPhaseFilter(e.target.value);
                            setPage(1);
                        }}
                        className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                    >
                        <option value="">{text.allPhases}</option>
                        {phases.map((phase) => (
                            <option key={phase.id} value={phase.id}>
                                {formatPhaseName(phase)}
                            </option>
                        ))}
                    </select>
                    <select value={ballotFilter} onChange={(e)=>{setBallotFilter(e.target.value);setPage(1);}} className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none focus:border-[#5046E5]">
                        <option value="">All ballot results</option><option>Selected</option><option>Waiting</option><option>Rejected</option><option>Pending</option>
                    </select>
                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                        }}
                        className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                    >
                        <option value="">{text.allStatuses}</option>
                        <option value="In Process">{text.statusInProcess}</option>
                        <option value="Approved">{text.statusApproved}</option>
                        <option value="Rejected">{text.statusRejected}</option>
                    </select>
                </section>

                <section className="overflow-hidden rounded-[20px] border border-slate-100 bg-white shadow-[0_14px_44px_rgba(15,23,42,0.05)]">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                        <div><h2 className="font-bold text-slate-800">{language === 'ur' ? 'سولر درخواستیں' : 'Solar applications'}</h2><p className="mt-0.5 text-xs text-slate-500">{language === 'ur' ? 'درخواست نمبر، اہلیت اور بیلٹ کی صورتحال کا جائزہ لیں' : 'Review application numbers, eligibility and ballot status'}</p></div>
                        <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-[#5046E5]">{meta?.total ?? applications.length} {language === 'ur' ? 'درخواستیں' : 'applications'}</span>
                    </div>
                    {loading ? (
                        <div className="p-10 text-center text-sm text-slate-500">{text.loading}</div>
                    ) : applications.length === 0 ? (
                        <div className="p-10 text-center text-sm text-slate-500">{text.empty}</div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="min-w-[1180px] w-full text-start text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            <th className="px-5 py-3.5 text-start">{language === 'ur' ? 'درخواست نمبر' : 'Application No.'}</th>
                                            <th className="px-5 py-3.5 text-start">{text.colBillRef}</th>
                                            <th className="px-5 py-3.5 text-start">{text.colApplicant}</th>
                                            <th className="px-5 py-3.5 text-start">{text.colConsumer}</th>
                                            <th className="px-5 py-3.5 text-start">Feeder verification</th>
                                            <th className="px-5 py-3.5 text-start">Ballot result</th>
                                            <th className="px-5 py-3.5 text-start">{text.colPhase}</th>
                                            <th className="px-5 py-3.5 text-start">{text.colSubmitted}</th>
                                            <th className="px-5 py-3.5 text-start">{text.colStatus}</th>
                                            <th className="px-5 py-3.5 text-end">{text.colActions}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {applications.map((app) => (
                                            <tr key={app.id} className="transition hover:bg-violet-50/30">
                                                <td className="px-5 py-3.5"><span className="inline-flex whitespace-nowrap rounded-lg bg-violet-50 px-2.5 py-1.5 font-mono text-xs font-bold text-[#5046E5] ring-1 ring-violet-100">{app.application_reference || 'Pending reference'}</span></td>
                                                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-700" dir="ltr">
                                                    {app.bill_reference_number}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <p className="font-semibold text-slate-800">{app.user?.name || '—'}</p>
                                                    <p className="text-xs text-slate-500">{app.user?.email || ''}</p>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <p className="font-medium text-slate-700">
                                                        {app.electricity_consumer?.consumer_name || '—'}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {app.electricity_consumer?.disco} · {app.electricity_consumer?.district}
                                                    </p>
                                                </td>
                                                <td className="px-5 py-3.5 text-xs">
                                                    <p className="font-semibold text-slate-700">{app.selected_feeder?.sub_division?.division?.name || '—'} / {app.selected_feeder?.sub_division?.name || '—'}</p>
                                                    <p className="text-slate-500">{app.selected_feeder?.name || 'No feeder selected'}</p>
                                                    <span className="mt-1 inline-block rounded-full bg-violet-50 px-2 py-0.5 font-bold text-[#5046E5]">{app.feeder_verification_status}</span>
                                                </td>
                                                <td className="px-5 py-3.5"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{app.ballot_result || 'Pending'}</span></td>
                                                <td className="px-5 py-3.5 text-slate-700">
                                                    {formatPhaseName(app.phase)}
                                                </td>
                                                <td className="px-5 py-3.5 text-xs text-slate-500">
                                                    {app.submitted_at
                                                        ? new Date(app.submitted_at).toLocaleDateString()
                                                        : '—'}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <StatusBadge status={app.status} text={text} />
                                                </td>
                                                <td className="px-5 py-3.5 text-end">
                                                    <button
                                                        type="button"
                                                        onClick={() => openReviewModal(app)}
                                                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-violet-200 hover:text-[#5046E5]"
                                                    >
                                                        <Eye className="size-3.5" />
                                                        <span>{text.reviewButton}</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <Pagination meta={meta} onPageChange={(newPage) => setPage(newPage)} />
                        </>
                    )}
                </section>
            </div>

            {selectedApp && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                >
                    <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div className="flex items-center gap-3">
                                <div className="grid size-10 place-items-center rounded-xl bg-violet-50 text-[#5046E5]">
                                    <ClipboardCheck className="size-5" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-800">
                                        {language === 'ur' ? `درخواست ${selectedApp.application_reference || ''}` : `Application ${selectedApp.application_reference || ''}`}
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        {formatPhaseName(selectedApp.phase)} ·{' '}
                                        <span className="font-mono" dir="ltr">
                                            {selectedApp.bill_reference_number}
                                        </span>
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <StatusBadge status={selectedApp.status} text={text} />
                                <button
                                    type="button"
                                    onClick={() => setSelectedApp(null)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                                >
                                    <X className="size-5" />
                                </button>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div>
                                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                                    {text.applicantSection}
                                </h3>
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    <InfoBox label={text.name} value={selectedApp.user?.name} />
                                    <InfoBox label={text.email} value={selectedApp.user?.email} />
                                    <InfoBox label={text.phone} value={selectedApp.user?.phone} mono />
                                    <InfoBox label={text.address} value={selectedApp.user?.current_address} />
                                </div>
                            </div>

                            {selectedApp.electricity_consumer && (
                                <div>
                                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                                        {text.consumerSection}
                                    </h3>
                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                        <InfoBox
                                            label={text.name}
                                            value={selectedApp.electricity_consumer.consumer_name}
                                        />
                                        <InfoBox
                                            label={text.colBillRef}
                                            value={selectedApp.electricity_consumer.bill_reference_number}
                                            mono
                                        />
                                        <InfoBox label={text.cnic} value={selectedApp.electricity_consumer.cnic} mono />
                                        <InfoBox
                                            label={text.phone}
                                            value={selectedApp.electricity_consumer.mobile_number}
                                            mono
                                        />
                                        <InfoBox label={text.disco} value={selectedApp.electricity_consumer.disco} />
                                        <InfoBox label={text.district} value={selectedApp.electricity_consumer.district} />
                                        <InfoBox
                                            label={text.sanctionedLoad}
                                            value={`${selectedApp.electricity_consumer.sanctioned_load} kW`}
                                        />
                                        <InfoBox
                                            label={text.monthlyUnits}
                                            value={`${selectedApp.electricity_consumer.monthly_units}`}
                                        />
                                        <InfoBox
                                            label={text.defectiveMeter}
                                            value={selectedApp.electricity_consumer.has_defective_meter ? text.yes : text.no}
                                        />
                                        <InfoBox
                                            label={text.latePayments}
                                            value={String(selectedApp.electricity_consumer.late_payment_count)}
                                        />
                                        <InfoBox
                                            label={text.theftRecord}
                                            value={selectedApp.electricity_consumer.has_electricity_theft ? text.yes : text.no}
                                        />
                                        <InfoBox
                                            label={text.multipleMeters}
                                            value={selectedApp.electricity_consumer.has_multiple_meters ? text.yes : text.no}
                                        />
                                        <InfoBox
                                            label={text.address}
                                            value={selectedApp.electricity_consumer.address}
                                            className="sm:col-span-2 lg:col-span-4"
                                        />
                                    </div>
                                </div>
                            )}

                            <div>
                                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">Electricity distribution</h3>
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    <InfoBox label="WAPDA division" value={selectedApp.selected_feeder?.sub_division?.division?.name} />
                                    <InfoBox label="Sub-division" value={selectedApp.selected_feeder?.sub_division?.name} />
                                    <InfoBox label="Feeder" value={selectedApp.selected_feeder?.name} />
                                    <InfoBox label="Verification status" value={selectedApp.feeder_verification_status} />
                                    {selectedApp.feeder_verification_remarks && <InfoBox label="Verification remarks" value={selectedApp.feeder_verification_remarks} className="sm:col-span-2 lg:col-span-4" />}
                                </div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-[#F7F8FC] p-4"><h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Ballot result</h3><p className="mt-2 text-lg font-bold text-slate-800">{selectedApp.ballot_result || 'Pending'}</p><p className="mt-1 font-mono text-xs text-slate-500">{selectedApp.application_reference}</p></div>

                            {selectedEligibility && (
                                <div className="rounded-2xl border border-slate-200 bg-[#F7F8FC] p-4">
                                    <div className="mb-3 flex items-center justify-between">
                                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                            {text.eligibilitySection}
                                        </h3>
                                        <span
                                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                                selectedEligibility.is_eligible
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : 'bg-rose-100 text-rose-800'
                                            }`}
                                        >
                                            {selectedEligibility.is_eligible ? text.eligible : text.notEligible}
                                        </span>
                                    </div>
                                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                        {(selectedEligibility.checks || []).map((check) => (
                                            <div
                                                key={check.key}
                                                className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold ring-1 ring-slate-200/80"
                                            >
                                                {check.passed ? (
                                                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                                                ) : (
                                                    <XCircle className="size-4 shrink-0 text-rose-600" />
                                                )}
                                                <span className="text-slate-700">
                                                    {applyText.checkLabels?.[check.key] || check.key}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="border-t border-slate-100 pt-4">
                                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                                    {text.decisionSection}
                                </h3>
                                {selectedApp.reviewer && (
                                    <p className="mb-2 text-xs text-slate-500">
                                        {dashboardText(text.reviewedBy, { name: selectedApp.reviewer.name })}
                                    </p>
                                )}
                                <label
                                    htmlFor="admin_remarks"
                                    className="mb-2 block text-xs font-semibold text-slate-700"
                                >
                                    {text.remarksLabel}
                                </label>
                                <textarea
                                    id="admin_remarks"
                                    rows={3}
                                    value={remarks}
                                    onChange={(e) => setRemarks(e.target.value)}
                                    disabled={!canReview || updating}
                                    placeholder={text.remarksPlaceholder}
                                    className="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10 disabled:bg-slate-50"
                                />

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedApp(null)}
                                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                    >
                                        {text.close}
                                    </button>
                                    {canReview && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={updating}
                                                onClick={() => handleStatusUpdate('In Process')}
                                                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
                                            >
                                                {text.markInProcessButton}
                                            </button>
                                            <button
                                                type="button"
                                                disabled={updating}
                                                onClick={() => handleStatusUpdate('Rejected')}
                                                className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                                            >
                                                {updating ? text.updating : text.rejectButton}
                                            </button>
                                            <button
                                                type="button"
                                                disabled={updating}
                                                onClick={() => handleStatusUpdate('Approved')}
                                                className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                                            >
                                                {updating ? text.updating : text.approveButton}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}

function InfoBox({ label, value, mono = false, className = '' }) {
    return (
        <div className={`rounded-xl border border-slate-100 bg-[#F7F8FC] p-3 ${className}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
            <p
                className={`mt-1 break-words text-xs font-semibold text-slate-800 sm:text-sm ${mono ? 'font-mono' : ''}`}
                dir={mono ? 'ltr' : undefined}
            >
                {value ?? '—'}
            </p>
        </div>
    );
}
