import { ArrowUpRight, CircleUserRound, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { DASHBOARD_COPY, dashboardText } from '../content/dashboardTranslations';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function UserDashboard() {
    const { user } = useAuth();
    const { language } = useLanguage();
    const text = DASHBOARD_COPY[language].user;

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
