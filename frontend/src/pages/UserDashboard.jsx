import { ArrowUpRight, CircleUserRound, Mail, Plus, SunMedium } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { DASHBOARD_COPY, dashboardText } from '../content/dashboardTranslations';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../servicess/api';

function ApplicationStatusBadge({ status, copy }) {
    if (status === 'Approved') {
        return (
            <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                {copy.statusApproved}
            </span>
        );
    }
    if (status === 'Rejected') {
        return (
            <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                {copy.statusRejected}
            </span>
        );
    }
    return (
        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
            {copy.statusInProcess}
        </span>
    );
}

export default function UserDashboard() {
    const { user } = useAuth();
    const { language } = useLanguage();
    const text = DASHBOARD_COPY[language].user;
    const appsText = DASHBOARD_COPY[language].userApplications;
    const statusText = DASHBOARD_COPY[language].adminApplications;

    const [applications, setApplications] = useState([]);
    const [loadingApps, setLoadingApps] = useState(true);
    const [installations, setInstallations] = useState([]);

    useEffect(() => {
        let active = true;
        api.get('/api/applications')
            .then((response) => {
                if (active) setApplications(response.data.data || []);
            })
            .catch(() => {
                if (active) setApplications([]);
            })
            .finally(() => {
                if (active) setLoadingApps(false);
            });
        api.get('/api/installations/mine').then((response) => {
            if (active) setInstallations(response.data.data || []);
        }).catch(() => { if (active) setInstallations([]); });
        return () => {
            active = false;
        };
    }, []);

    const formatPhaseName = (phase) => {
        if (!phase) return '—';
        return language === 'ur' && phase.name_ur ? phase.name_ur : phase.name;
    };

    return (
        <DashboardLayout title={text.title}>
            <div className="mx-auto max-w-6xl space-y-6">
                <section className="relative isolate overflow-hidden rounded-[24px] bg-[#5046E5] px-6 py-8 text-white shadow-[0_18px_50px_rgba(80,70,229,0.18)] sm:px-9 sm:py-10">
                    <div className="absolute -end-16 -top-20 -z-10 size-64 rounded-full border-[18px] border-white/10" />
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">{text.eyebrow}</p>
                    <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                        {dashboardText(text.heading, { name: user?.name || '' })}
                    </h2>
                    <p className="mt-3 max-w-2xl text-sm leading-7 text-white/85 sm:text-base">{text.description}</p>
                    <div className="mt-6">
                        <Link
                            to="/apply"
                            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#5046E5] no-underline shadow-sm transition hover:bg-violet-50"
                        >
                            <SunMedium className="size-4" />
                            <span>{appsText.applyNew}</span>
                            <ArrowUpRight className="size-4" />
                        </Link>
                    </div>
                </section>

                {installations.length > 0 && <section className="rounded-[20px] border border-slate-100 bg-white p-6 shadow-[0_14px_44px_rgba(15,23,42,0.06)]">
                    <h3 className="text-lg font-bold text-slate-800">Solar assignment and installation</h3>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">{installations.map((item) => <article key={item.id} className="rounded-xl border border-violet-100 bg-violet-50/40 p-4">
                        <div className="flex items-center justify-between gap-3"><b className="font-mono text-sm">{item.system_reference}</b><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#5046E5]">{item.status}</span></div>
                        <p className="mt-2 text-sm text-slate-600">Application: {item.application?.application_reference}</p>
                        <p className="text-sm text-slate-600">District: {item.district?.district_name}</p>
                        {item.scheduled_date && <p className="text-sm text-slate-600">Scheduled: {new Date(item.scheduled_date).toLocaleDateString()}</p>}
                        {item.remarks && <p className="mt-2 text-xs text-slate-500">{item.remarks}</p>}
                        {item.completion_details && <p className="mt-2 text-xs font-semibold text-emerald-700">Completion: {item.completion_details}</p>}
                    </article>)}</div>
                </section>}

                <section className="overflow-hidden rounded-[20px] border border-slate-100 bg-white shadow-[0_14px_44px_rgba(15,23,42,0.06)]">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
                        <div>
                            <h3 className="text-lg font-bold text-slate-800">{appsText.sectionTitle}</h3>
                            <p className="mt-0.5 text-sm text-slate-500">{appsText.sectionDescription}</p>
                        </div>
                        <Link
                            to="/apply"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5046E5] px-4 py-2 text-xs font-semibold text-white no-underline transition hover:bg-[#4338CA] sm:text-sm"
                        >
                            <Plus className="size-4" />
                            <span>{appsText.applyNew}</span>
                        </Link>
                    </div>

                    {loadingApps ? (
                        <div className="p-8 text-center text-sm text-slate-500">{appsText.loading}</div>
                    ) : applications.length === 0 ? (
                        <div className="p-8 text-center">
                            <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-violet-50 text-[#5046E5]">
                                <SunMedium className="size-6" />
                            </div>
                            <h4 className="text-base font-bold text-slate-800">{appsText.emptyTitle}</h4>
                            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{appsText.emptyDescription}</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-start text-sm">
                                <thead>
                                    <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        <th className="px-6 py-3.5 text-start">{appsText.colId}</th>
                                        <th className="px-6 py-3.5 text-start">{appsText.colBillRef}</th>
                                        <th className="px-6 py-3.5 text-start">{appsText.colPhase}</th>
                                        <th className="px-6 py-3.5 text-start">Feeder verification</th>
                                        <th className="px-6 py-3.5 text-start">Ballot result</th>
                                        <th className="px-6 py-3.5 text-start">{appsText.colSubmitted}</th>
                                        <th className="px-6 py-3.5 text-start">{appsText.colStatus}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {applications.map((app) => (
                                        <tr key={app.id} className="hover:bg-slate-50/60">
                                            <td className="px-6 py-4 font-bold text-slate-800">#{app.id}</td>
                                            <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-700" dir="ltr">
                                                {app.bill_reference_number}
                                            </td>
                                            <td className="px-6 py-4 text-slate-700">{formatPhaseName(app.phase)}</td>
                                            <td className="px-6 py-4 text-xs text-slate-600">
                                                <p className="font-semibold">{app.selected_feeder?.sub_division?.division?.name || '—'} / {app.selected_feeder?.sub_division?.name || '—'}</p>
                                                <p>{app.selected_feeder?.name || 'Pending feeder selection'}</p>
                                                <span className="mt-1 inline-block rounded-full bg-violet-50 px-2 py-0.5 font-bold text-[#5046E5]">{app.feeder_verification_status}</span>
                                                {app.feeder_verification_remarks && <p className="mt-1 text-slate-500">{app.feeder_verification_remarks}</p>}
                                            </td>
                                            <td className="px-6 py-4 text-sm">
                                                <p className="font-mono text-xs font-semibold text-slate-500">{app.application_reference}</p>
                                                <p className={`mt-1 font-semibold ${app.ballot_result==='Selected'?'text-emerald-700':app.ballot_result==='Rejected'?'text-rose-700':app.ballot_result==='Waiting'?'text-amber-700':'text-slate-600'}`}>
                                                    {app.ballot_result==='Selected'?'Congratulations! You have been selected in the Solar Scheme ballot.':app.ballot_result==='Waiting'?'Your application is currently on the waiting list.':app.ballot_result==='Rejected'?'Unfortunately, your application was not selected in the ballot.':'Ballot result has not yet been announced.'}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-xs text-slate-500">
                                                {app.submitted_at
                                                    ? new Date(app.submitted_at).toLocaleDateString()
                                                    : '—'}
                                            </td>
                                            <td className="px-6 py-4">
                                                <ApplicationStatusBadge status={app.status} copy={statusText} />
                                                {app.admin_remarks && (
                                                    <p className="mt-1.5 text-xs text-slate-500">
                                                        <strong>{appsText.remarksPrefix}:</strong> {app.admin_remarks}
                                                    </p>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <div className="grid gap-5 lg:grid-cols-2">
                    <section className="rounded-[20px] border border-slate-100 bg-white p-6 shadow-[0_14px_44px_rgba(15,23,42,0.06)] sm:p-7">
                        <div className="flex size-11 items-center justify-center rounded-xl bg-violet-50 text-[#5046E5]">
                            <CircleUserRound className="size-5" />
                        </div>
                        <h3 className="mt-5 text-lg font-bold text-slate-800">{text.profileTitle}</h3>
                        <p className="mt-2 text-sm leading-6 text-slate-500">{text.profileDescription}</p>
                        <Link
                            to="/profile"
                            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#5046E5] px-4 py-2.5 text-sm font-semibold text-white no-underline transition hover:bg-[#4338CA]"
                        >
                            {text.profileAction}
                            <ArrowUpRight className="size-4" />
                        </Link>
                    </section>

                    <section className="rounded-[20px] border border-slate-100 bg-white p-6 shadow-[0_14px_44px_rgba(15,23,42,0.06)] sm:p-7">
                        <div className="flex size-11 items-center justify-center rounded-xl bg-violet-50 text-[#5046E5]">
                            <Mail className="size-5" />
                        </div>
                        <h3 className="mt-5 text-lg font-bold text-slate-800">{text.accountTitle}</h3>
                        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">{text.emailLabel}</p>
                        <p className="mt-1 break-all text-sm font-medium text-slate-700">{user?.email || '—'}</p>
                        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">{text.rolesLabel}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {(user?.roles || []).length > 0 ? user.roles.map((role) => (
                                <span key={role.id} className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-[#5046E5]">
                                    {role.display_name}
                                </span>
                            )) : (
                                <span className="text-sm text-slate-600">{text.noRoles}</span>
                            )}
                        </div>
                    </section>
                </div>
            </div>
        </DashboardLayout>
    );
}
