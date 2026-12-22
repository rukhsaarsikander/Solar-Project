import {
    AlertTriangle,
    ArrowUpRight,
    CheckCircle2,
    Info,
    RotateCcw,
    Search,
    SunMedium,
    XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { DASHBOARD_COPY, dashboardText } from '../content/dashboardTranslations';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import api from '../servicess/api';
import { extractApiErrors } from '../utils/locationHelpers';

export default function SolarApplication() {
    const { language } = useLanguage();
    const { toast } = useToast();
    const text = DASHBOARD_COPY[language].apply;

    const [phases, setPhases] = useState([]);
    const [loadingPhases, setLoadingPhases] = useState(true);
    const [selectedPhaseId, setSelectedPhaseId] = useState('');

    const [billReference, setBillReference] = useState('');
    const [lookupLoading, setLookupLoading] = useState(false);
    const [lookupError, setLookupError] = useState('');
    const [lookupResult, setLookupResult] = useState(null);
    const [distribution, setDistribution] = useState({ divisions: [], subDivisions: [], feeders: [] });
    const [selection, setSelection] = useState({ divisionId: '', subDivisionId: '', feederId: '' });
    const [feederVerification, setFeederVerification] = useState(null);
    const [distributionLoading, setDistributionLoading] = useState({ divisions: true, subDivisions: false, feeders: false });
    const [distributionError, setDistributionError] = useState('');

    const [undertakingAccepted, setUndertakingAccepted] = useState(false);
    const [submitErrors, setSubmitErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [submittedApplication, setSubmittedApplication] = useState(null);

    useEffect(() => {
        let active = true;
        api.get('/api/scheme-phases/active')
            .then((response) => {
                if (!active) return;
                const list = response.data.data || [];
                setPhases(list);
                if (list.length > 0) {
                    setSelectedPhaseId(String(list[0].id));
                }
            })
            .catch((error) => {
                if (!active) return;
                toast.error(error.response?.data?.message || 'Failed to load active scheme phases.');
            })
            .finally(() => {
                if (active) setLoadingPhases(false);
            });

        return () => {
            active = false;
        };
    }, [toast]);

    useEffect(() => {
        let active = true;
        api.get('/api/wapda/divisions').then(r => { if (active) setDistribution(d => ({ ...d, divisions: r.data.data || [] })); })
            .catch(e => { if (active) setDistributionError(e.response?.data?.message || 'Unable to load WAPDA divisions.'); })
            .finally(() => { if (active) setDistributionLoading(l => ({ ...l, divisions: false })); });
        return () => { active = false; };
    }, []);
    const selectDivision = async (id) => {
        setSelection({ divisionId:id, subDivisionId:'', feederId:'' }); setFeederVerification(null); setDistributionError('');
        setDistribution(d=>({...d,subDivisions:[],feeders:[]})); if (!id) return;
        setDistributionLoading(l=>({...l,subDivisions:true}));
        try { const r=await api.get('/api/wapda/sub-divisions',{params:{wapda_division_id:id}}); setDistribution(d=>({...d,subDivisions:r.data.data||[],feeders:[]})); }
        catch(e){setDistributionError(e.response?.data?.message||'Unable to load subdivisions.');}
        finally{setDistributionLoading(l=>({...l,subDivisions:false}));}
    };
    const selectSubDivision = async (id) => {
        setSelection(s=>({...s,subDivisionId:id,feederId:''})); setFeederVerification(null); setDistributionError('');
        setDistribution(d=>({...d,feeders:[]})); if (!id) return;
        setDistributionLoading(l=>({...l,feeders:true}));
        try { const r=await api.get('/api/wapda/feeders',{params:{wapda_sub_division_id:id}}); setDistribution(d=>({...d,feeders:r.data.data||[]})); }
        catch(e){setDistributionError(e.response?.data?.message||'Unable to load feeders.');}
        finally{setDistributionLoading(l=>({...l,feeders:false}));}
    };
    const verifyFeeder = async (id) => { const next={...selection,feederId:id};setSelection(next);setFeederVerification(null);if(!id)return;try{const r=await api.post('/api/electricity-consumers/verify-feeder',{bill_reference_number:lookupResult.consumer.bill_reference_number,wapda_division_id:Number(next.divisionId),wapda_sub_division_id:Number(next.subDivisionId),feeder_id:Number(id)});setFeederVerification(r.data);}catch(e){setFeederVerification(e.response?.data||{status:'Rejected',message:'Unable to verify feeder.'});} };

    const handleReset = () => {
        setBillReference('');
        setLookupError('');
        setLookupResult(null);
        setUndertakingAccepted(false);
        setSubmitErrors({});
        setSubmittedApplication(null);
        setSelection({ divisionId:'', subDivisionId:'', feederId:'' }); setFeederVerification(null);
    };

    const handleLookup = async (e) => {
        e.preventDefault();
        setLookupError('');
        setLookupResult(null);
        setSubmitErrors({});
        setUndertakingAccepted(false);
        setSubmittedApplication(null);

        const cleanedRef = billReference.replace(/\s+/g, '').trim();
        if (!cleanedRef) {
            setLookupError(
                language === 'ur'
                    ? 'براہ کرم بجلی کے بل کا ریفرنس نمبر درج کریں۔'
                    : 'Please enter your electricity bill reference number.'
            );
            return;
        }

        setLookupLoading(true);
        try {
            const response = await api.post('/api/electricity-consumers/lookup', {
                bill_reference_number: cleanedRef,
            });
            setLookupResult(response.data);
            setBillReference(response.data.consumer?.bill_reference_number || cleanedRef);
        } catch (error) {
            const parsed = extractApiErrors(
                error,
                'No consumer record was found for the entered electricity bill reference number.'
            );
            const firstFieldError = Object.values(parsed.fieldErrors)[0]?.[0];
            setLookupError(firstFieldError || parsed.bannerMessage);
        } finally {
            setLookupLoading(false);
        }
    };

    const handleSubmitApplication = async (e) => {
        e.preventDefault();
        setSubmitErrors({});

        if (!selectedPhaseId) {
            setSubmitErrors({ phase_id: [text.noActivePhases] });
            return;
        }
        if (!undertakingAccepted) {
            setSubmitErrors({ undertaking_accepted: [text.undertakingRequiredError] });
            return;
        }
        if (!selection.feederId || !feederVerification?.can_submit) { setSubmitErrors({ feeder_id: [feederVerification?.message || 'Select and verify your feeder.'] }); return; }

        setSubmitting(true);
        try {
            const response = await api.post('/api/applications', {
                phase_id: Number(selectedPhaseId),
                bill_reference_number: lookupResult?.consumer?.bill_reference_number || billReference,
                undertaking_accepted: true,
                wapda_division_id:Number(selection.divisionId), wapda_sub_division_id:Number(selection.subDivisionId), feeder_id:Number(selection.feederId),
            });
            setSubmittedApplication(response.data.data);
            toast.success(response.data.message || text.successTitle);
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to submit application.');
            setSubmitErrors(parsed.fieldErrors);
            if (parsed.bannerMessage) {
                toast.error(parsed.bannerMessage);
            }
        } finally {
            setSubmitting(false);
        }
    };

    const formatPhaseLabel = (phase) => {
        if (!phase) return '—';
        return language === 'ur' && phase.name_ur ? phase.name_ur : phase.name;
    };

    const consumer = lookupResult?.consumer;
    const eligibility = lookupResult?.eligibility;
    const existingApp = lookupResult?.existing_application;
    const canSubmit = Boolean(
        consumer &&
            eligibility?.is_eligible &&
            !existingApp &&
            selectedPhaseId &&
            !submittedApplication
    );

    return (
        <DashboardLayout title={text.title} subtitle={text.subtitle}>
            <div className="mx-auto max-w-5xl space-y-6">
                <div className="flex items-start gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-4 text-sm text-indigo-950">
                    <Info className="mt-0.5 size-5 shrink-0 text-[#5046E5]" />
                    <div>
                        <p className="font-bold">{text.mockNoticeTitle}</p>
                        <p className="mt-1 text-xs leading-5 text-indigo-900/80 sm:text-sm">{text.mockNoticeText}</p>
                    </div>
                </div>

                {submittedApplication ? (
                    <section className="rounded-[24px] border border-emerald-200 bg-white p-7 shadow-[0_14px_44px_rgba(15,23,42,0.06)]">
                        <div className="flex items-start gap-4">
                            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                                <CheckCircle2 className="size-7" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <h2 className="text-xl font-bold text-slate-800">{text.successTitle}</h2>
                                <p className="mt-1 text-sm text-slate-600">{text.successDescription}</p>
                            </div>
                        </div>

                        <div className="mt-6 grid gap-4 rounded-2xl border border-slate-100 bg-[#F7F8FC] p-5 sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                    {text.applicationIdLabel}
                                </p>
                                <p className="mt-1 text-base font-bold text-slate-800">#{submittedApplication.id}</p>
                            </div>
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                    {text.billReference}
                                </p>
                                <p className="mt-1 font-mono text-sm font-bold text-slate-800" dir="ltr">
                                    {submittedApplication.bill_reference_number}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                    {text.phaseSelectedLabel}
                                </p>
                                <p className="mt-1 text-sm font-semibold text-slate-800">
                                    {formatPhaseLabel(submittedApplication.phase)}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                    {text.statusLabel}
                                </p>
                                <span className="mt-1 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                                    {submittedApplication.status}
                                </span>
                            </div>
                        </div>

                        <div className="mt-6 flex flex-wrap items-center gap-3">
                            <Link
                                to="/dashboard"
                                className="inline-flex items-center gap-2 rounded-xl bg-[#5046E5] px-5 py-2.5 text-sm font-semibold text-white no-underline transition hover:bg-[#4338CA]"
                            >
                                <span>{text.goToDashboard}</span>
                                <ArrowUpRight className="size-4" />
                            </Link>
                            <button
                                type="button"
                                onClick={handleReset}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                <RotateCcw className="size-4" />
                                <span>{text.resetButton}</span>
                            </button>
                        </div>
                    </section>
                ) : (
                    <>
                        <section className="rounded-[24px] border border-slate-100 bg-white p-6 shadow-[0_14px_44px_rgba(15,23,42,0.06)] sm:p-7">
                            <form onSubmit={handleLookup} className="space-y-5">
                                <div className="grid gap-5 md:grid-cols-2">
                                    <div>
                                        <label
                                            htmlFor="phase_id"
                                            className="mb-2 block text-xs font-semibold text-slate-700"
                                        >
                                            {text.phaseLabel} <span className="text-rose-500">*</span>
                                        </label>
                                        {loadingPhases ? (
                                            <div className="flex h-12 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-500">
                                                {text.loadingPhases}
                                            </div>
                                        ) : phases.length === 0 ? (
                                            <div className="flex h-12 items-center rounded-xl border border-amber-200 bg-amber-50 px-3.5 text-xs font-medium text-amber-800">
                                                {text.noActivePhases}
                                            </div>
                                        ) : (
                                            <select
                                                id="phase_id"
                                                value={selectedPhaseId}
                                                onChange={(e) => {
                                                    setSelectedPhaseId(e.target.value);
                                                    setSubmitErrors((prev) => ({ ...prev, phase_id: [] }));
                                                }}
                                                className="block h-12 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-800 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                                            >
                                                {phases.map((phase) => (
                                                    <option key={phase.id} value={phase.id}>
                                                        {formatPhaseLabel(phase)}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                        {submitErrors.phase_id?.[0] && (
                                            <p className="mt-1.5 text-xs text-rose-700">{submitErrors.phase_id[0]}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="bill_reference_number"
                                            className="mb-2 block text-xs font-semibold text-slate-700"
                                        >
                                            {text.referenceLabel} <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="flex flex-col gap-2 sm:flex-row">
                                            <input
                                                id="bill_reference_number"
                                                type="text"
                                                dir="ltr"
                                                value={billReference}
                                                onChange={(e) => {
                                                    setBillReference(e.target.value);
                                                    setLookupError('');
                                                }}
                                                placeholder={text.referencePlaceholder}
                                                className="h-12 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm text-slate-800 outline-none transition focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10"
                                            />
                                            <button
                                                type="submit"
                                                disabled={lookupLoading || phases.length === 0}
                                                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#5046E5] px-5 text-sm font-bold text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
                                            >
                                                <Search className="size-4" />
                                                <span>{lookupLoading ? text.checking : text.checkButton}</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {lookupError && (
                                    <div
                                        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                                        role="alert"
                                    >
                                        {lookupError}
                                    </div>
                                )}

                                {(lookupResult || billReference) && (
                                    <div className="flex justify-end">
                                        <button
                                            type="button"
                                            onClick={handleReset}
                                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                        >
                                            <RotateCcw className="size-3.5" />
                                            <span>{text.resetButton}</span>
                                        </button>
                                    </div>
                                )}
                            </form>
                        </section>

                        {consumer && (
                            <section className="space-y-6 rounded-[24px] border border-slate-100 bg-white p-6 shadow-[0_14px_44px_rgba(15,23,42,0.06)] sm:p-7">
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="grid size-10 place-items-center rounded-xl bg-violet-50 text-[#5046E5]">
                                            <SunMedium className="size-5" />
                                        </div>
                                        <h2 className="text-lg font-bold text-slate-800">
                                            {text.consumerDetailsTitle}
                                        </h2>
                                    </div>
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                                            eligibility?.is_eligible
                                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                                        }`}
                                    >
                                        {eligibility?.is_eligible ? (
                                            <CheckCircle2 className="size-4" />
                                        ) : (
                                            <XCircle className="size-4" />
                                        )}
                                        <span>
                                            {eligibility?.is_eligible ? text.eligibleBadge : text.ineligibleBadge}
                                        </span>
                                    </span>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                    <DetailItem label={text.consumerName} value={consumer.consumer_name} />
                                    <DetailItem
                                        label={text.billReference}
                                        value={consumer.bill_reference_number}
                                        mono
                                    />
                                    <DetailItem label={text.mobileNumber} value={consumer.mobile_number} mono />
                                    <DetailItem label={text.disco} value={consumer.disco} />
                                    <DetailItem label={text.district} value={consumer.district} />
                                    <DetailItem
                                        label={text.sanctionedLoad}
                                        value={`${consumer.sanctioned_load} ${text.kwUnit}`}
                                    />
                                    <DetailItem
                                        label={text.monthlyUnits}
                                        value={`${consumer.monthly_units} ${text.unitsUnit}`}
                                    />
                                    <DetailItem label={text.address} value={consumer.address} className="sm:col-span-2 lg:col-span-1" />
                                </div>

                                <div
                                    className={`rounded-2xl border p-5 ${
                                        eligibility?.is_eligible
                                            ? 'border-emerald-200 bg-emerald-50/60'
                                            : 'border-rose-200 bg-rose-50/70'
                                    }`}
                                >
                                    <h3 className="text-sm font-bold text-slate-800">{text.eligibilityTitle}</h3>
                                    <p className="mt-1 text-sm text-slate-700">
                                        {eligibility?.is_eligible ? text.eligibleMessage : text.ineligibleMessage}
                                    </p>

                                    {!eligibility?.is_eligible && eligibility?.reasons?.length > 0 && (
                                        <ul className="mt-3 list-disc space-y-1 ps-5 text-sm font-medium text-rose-800">
                                            {eligibility.reasons.map((reason) => (
                                                <li key={reason.code}>
                                                    {text.reasonLabels?.[reason.code] || reason.message}
                                                </li>
                                            ))}
                                        </ul>
                                    )}

                                    <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                        {(eligibility?.checks || []).map((check) => (
                                            <div
                                                key={check.key}
                                                className="flex items-center gap-2 rounded-xl bg-white/90 px-3 py-2 text-xs font-semibold ring-1 ring-slate-200/70"
                                            >
                                                {check.passed ? (
                                                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                                                ) : (
                                                    <XCircle className="size-4 shrink-0 text-rose-600" />
                                                )}
                                                <span className="text-slate-700">
                                                    {text.checkLabels?.[check.key] || check.key}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {existingApp && (
                                    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                                        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
                                        <p className="m-0">
                                            {dashboardText(text.alreadyAppliedNotice, {
                                                id: existingApp.id,
                                                status: existingApp.status,
                                            })}
                                        </p>
                                    </div>
                                )}

                                {canSubmit && (
                                    <form
                                        onSubmit={handleSubmitApplication}
                                        className="space-y-4 border-t border-slate-100 pt-5"
                                    >
                                        <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                            <p className="mb-3 text-sm font-bold text-slate-800">Electricity distribution verification</p>
                                            {consumer?.feeder && <p className="mb-3 text-xs text-slate-600">Registered: {consumer.feeder.sub_division?.division?.name} / {consumer.feeder.sub_division?.name} / {consumer.feeder.name}</p>}
                                            <div className="grid gap-3 md:grid-cols-3">
                                                <select value={selection.divisionId} disabled={distributionLoading.divisions} onChange={e=>selectDivision(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm disabled:bg-slate-100"><option value="">{distributionLoading.divisions?'Loading divisions…':distribution.divisions.length?'WAPDA Division':'No active divisions available'}</option>{distribution.divisions.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
                                                <select value={selection.subDivisionId} disabled={!selection.divisionId||distributionLoading.subDivisions} onChange={e=>selectSubDivision(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm disabled:bg-slate-100"><option value="">{distributionLoading.subDivisions?'Loading subdivisions…':selection.divisionId&&!distribution.subDivisions.length?'No active subdivisions available':'Sub Division'}</option>{distribution.subDivisions.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
                                                <select value={selection.feederId} disabled={!selection.subDivisionId||distributionLoading.feeders} onChange={e=>verifyFeeder(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm disabled:bg-slate-100"><option value="">{distributionLoading.feeders?'Loading feeders…':selection.subDivisionId&&!distribution.feeders.length?'No active feeders available':'Feeder'}</option>{distribution.feeders.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
                                            </div>
                                            {distributionError && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">{distributionError}</p>}
                                            {feederVerification && <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-semibold ${feederVerification.status==='Verified'?'bg-emerald-50 text-emerald-800':feederVerification.status==='Pending'?'bg-amber-50 text-amber-800':'bg-rose-50 text-rose-800'}`}>{feederVerification.status}: {feederVerification.message}</p>}
                                            {submitErrors.feeder_id?.[0] && <p className="mt-2 text-xs text-rose-700">{submitErrors.feeder_id[0]}</p>}
                                        </div>
                                        <div className="rounded-2xl border border-slate-200 bg-[#F7F8FC] p-4">
                                            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                                                {text.undertakingTitle}
                                            </p>
                                            <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-700">
                                                <input
                                                    type="checkbox"
                                                    checked={undertakingAccepted}
                                                    onChange={(e) => {
                                                        setUndertakingAccepted(e.target.checked);
                                                        setSubmitErrors((prev) => ({
                                                            ...prev,
                                                            undertaking_accepted: [],
                                                        }));
                                                    }}
                                                    className="mt-1 size-4 shrink-0 accent-[#5046E5]"
                                                />
                                                <span>{text.undertakingLabel}</span>
                                            </label>
                                            {submitErrors.undertaking_accepted?.[0] && (
                                                <p className="mt-2 text-xs font-medium text-rose-700">
                                                    {submitErrors.undertaking_accepted[0]}
                                                </p>
                                            )}
                                        </div>

                                        {(submitErrors.bill_reference_number?.[0] || submitErrors.phase_id?.[0]) && (
                                            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                                                {submitErrors.bill_reference_number?.[0] || submitErrors.phase_id?.[0]}
                                            </div>
                                        )}

                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <button
                                                type="button"
                                                onClick={handleReset}
                                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                                            >
                                                <RotateCcw className="size-4" />
                                                <span>{text.resetButton}</span>
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={submitting || !undertakingAccepted || !feederVerification?.can_submit}
                                                className="inline-flex items-center justify-center rounded-xl bg-[#5046E5] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
                                            >
                                                {submitting ? text.submitting : text.submitButton}
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </section>
                        )}
                    </>
                )}
            </div>
        </DashboardLayout>
    );
}

function DetailItem({ label, value, mono = false, className = '' }) {
    return (
        <div className={`rounded-xl border border-slate-100 bg-[#F7F8FC] p-3.5 ${className}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
            <p
                className={`mt-1 break-words text-sm font-semibold text-slate-800 ${mono ? 'font-mono' : ''}`}
                dir={mono ? 'ltr' : undefined}
            >
                {value ?? '—'}
            </p>
        </div>
    );
}
