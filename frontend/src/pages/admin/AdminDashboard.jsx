import { ArrowUpRight, ClipboardCheck, FileText, Layers, Megaphone, MessageSquare, ScrollText, Settings, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import { DASHBOARD_COPY, dashboardText } from '../../content/dashboardTranslations';
import { TWO_FACTOR_COPY } from '../../content/twoFactorTranslations';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function AdminDashboard() {
    const { user } = useAuth();
    const { language } = useLanguage();
    const text = DASHBOARD_COPY[language].admin;
    const sections = [
        { title: DASHBOARD_COPY[language].common.userManagement, description: text.userManagementDescription, to: '/admin/users', icon: Users },
        { title: DASHBOARD_COPY[language].common.schemePhases, description: text.schemePhasesDescription, to: '/admin/phases', icon: Layers },
        { title: DASHBOARD_COPY[language].common.solarApplications, description: text.solarApplicationsDescription, to: '/admin/applications', icon: ClipboardCheck },
        { title: DASHBOARD_COPY[language].common.cmsPages, description: text.cmsPagesDescription, to: '/admin/cms/pages', icon: FileText },
        { title: DASHBOARD_COPY[language].common.faqs, description: text.faqsDescription, to: '/admin/cms/faqs', icon: MessageSquare },
        { title: DASHBOARD_COPY[language].common.announcements, description: text.announcementsDescription, to: '/admin/cms/announcements', icon: Megaphone },
        { title: DASHBOARD_COPY[language].common.websiteSettings, description: text.websiteSettingsDescription, to: '/admin/cms/settings', icon: Settings },
        { title: DASHBOARD_COPY[language].common.systemLogs, description: text.systemLogsDescription, to: '/admin/logs', icon: ScrollText },
        { title: TWO_FACTOR_COPY[language].admin.navLabel, description: TWO_FACTOR_COPY[language].admin.navDescription, to: '/admin/two-factor', icon: ShieldCheck },
    ];

    return (
        <DashboardLayout title={text.title}>
            <div className="mx-auto max-w-6xl space-y-8">
                <section className="relative isolate overflow-hidden rounded-[24px] bg-[#5046E5] px-6 py-8 text-white shadow-[0_18px_50px_rgba(80,70,229,0.18)] sm:px-9 sm:py-10">
                    <div className="absolute -end-16 -top-20 -z-10 size-64 rounded-full border-[18px] border-white/10" />
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">{text.eyebrow}</p>
                    <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                        {dashboardText(text.heading, { name: user?.name || '' })}
                    </h2>
                    <p className="mt-3 max-w-2xl text-sm leading-7 text-white/85 sm:text-base">{text.description}</p>
                </section>

                <section>
                    <div className="mb-5">
                        <h3 className="text-xl font-bold tracking-tight text-slate-800">{text.sectionTitle}</h3>
                        <p className="mt-1 text-sm text-slate-500">{text.sectionDescription}</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {sections.map(({ title, description, to, icon: Icon }) => (
                            <Link
                                key={to}
                                to={to}
                                className="group rounded-[20px] border border-slate-100 bg-white p-5 text-start no-underline shadow-[0_14px_44px_rgba(15,23,42,0.05)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_16px_40px_rgba(80,70,229,0.12)] sm:p-6"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="flex size-11 items-center justify-center rounded-xl bg-violet-50 text-[#5046E5]">
                                        <Icon className="size-5" />
                                    </span>
                                    <ArrowUpRight className="size-4 text-slate-400 transition group-hover:text-[#5046E5]" />
                                </div>
                                <h4 className="mt-5 text-base font-bold text-slate-800">{title}</h4>
                                <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
                            </Link>
                        ))}
                    </div>
                </section>
            </div>
        </DashboardLayout>
    );
}
