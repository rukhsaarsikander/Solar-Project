import { ArrowUpRight, ClipboardCheck, FileText, Layers, Megaphone, MessageSquare, ScrollText, Settings, Shield, ShieldCheck, Sun, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import { ADMIN_EXTENDED_COPY, DASHBOARD_COPY, dashboardText } from '../../content/dashboardTranslations';
import { TWO_FACTOR_COPY } from '../../content/twoFactorTranslations';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import PunjabDistrictUserMap from '../../components/admin/PunjabDistrictUserMap';
import DistrictUsersChart from '../../components/admin/DistrictUsersChart';
import DistrictSeatAllocationChart from '../../components/admin/DistrictSeatAllocationChart';

export default function AdminDashboard() {
    const { user, hasPermission } = useAuth();
    const { language } = useLanguage();
    const text = DASHBOARD_COPY[language].admin;
    const extended = ADMIN_EXTENDED_COPY[language];
    const sections = [
        { title: DASHBOARD_COPY[language].common.userManagement, description: text.userManagementDescription, to: '/admin/users', icon: Users, show: hasPermission('users:read') },
        { title: extended.nav.rolesPermissions, description: extended.rolesDescription, to: '/admin/roles', icon: Shield, show: hasPermission('roles:manage') },
        { title: DASHBOARD_COPY[language].common.schemePhases, description: text.schemePhasesDescription, to: '/admin/phases', icon: Layers, show: hasPermission('phases:manage') },
        { title: DASHBOARD_COPY[language].common.solarApplications, description: text.solarApplicationsDescription, to: '/admin/applications', icon: ClipboardCheck, show: hasPermission('applications:read') },
        { title: 'Solar Installations', description: 'District seat allocation, system assignment and installation progress.', to: '/admin/installations', icon: Sun, show: hasPermission('installation:read') || hasPermission('installation:manage') },
        { title: DASHBOARD_COPY[language].common.cmsPages, description: text.cmsPagesDescription, to: '/admin/cms/pages', icon: FileText, show: hasPermission('cms:read') || hasPermission('cms:pages') },
        { title: DASHBOARD_COPY[language].common.faqs, description: text.faqsDescription, to: '/admin/cms/faqs', icon: MessageSquare, show: hasPermission('cms:read') || hasPermission('cms:pages') },
        { title: DASHBOARD_COPY[language].common.announcements, description: text.announcementsDescription, to: '/admin/cms/announcements', icon: Megaphone, show: hasPermission('cms:read') || hasPermission('cms:pages') },
        { title: DASHBOARD_COPY[language].common.websiteSettings, description: text.websiteSettingsDescription, to: '/admin/cms/settings', icon: Settings, show: hasPermission('cms:read') || hasPermission('cms:settings-manage') || hasPermission('cms:pages') },
        { title: DASHBOARD_COPY[language].common.systemLogs, description: text.systemLogsDescription, to: '/admin/logs', icon: ScrollText, show: hasPermission('audit-logs:read') },
        { title: TWO_FACTOR_COPY[language].admin.navLabel, description: TWO_FACTOR_COPY[language].admin.navDescription, to: '/admin/two-factor', icon: ShieldCheck, show: hasPermission('two_factor:manage') },
    ].filter((section) => section.show);

    return (
        <DashboardLayout title={text.title}>
            <div className="mx-auto max-w-7xl space-y-6">
                <section className="relative isolate overflow-hidden rounded-2xl bg-[#5046E5] px-6 py-5 text-white shadow-[0_14px_40px_rgba(80,70,229,0.18)] sm:px-8 sm:py-6">
                    <div className="absolute -end-12 -top-16 -z-10 size-52 rounded-full border-[14px] border-white/10" />
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/75">{text.eyebrow}</p>
                    <h2 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">
                        {dashboardText(text.heading, { name: user?.name || '' })}
                    </h2>
                    <p className="mt-1.5 max-w-2xl text-xs leading-6 text-white/85 sm:text-sm">{text.description}</p>
                </section>

                <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                    <div className="xl:col-span-7">
                        <PunjabDistrictUserMap />
                    </div>
                    <div className="xl:col-span-5">
                        <DistrictUsersChart />
                    </div>
                </div>

                {(hasPermission('installation:read') || hasPermission('installation:manage')) && <DistrictSeatAllocationChart />}

                <section>
                    <div className="mb-4">
                        <h3 className="text-lg font-bold tracking-tight text-slate-800">{text.sectionTitle}</h3>
                        <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{text.sectionDescription}</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {sections.map(({ title, description, to, icon: Icon }) => (
                            <Link
                                key={to}
                                to={to}
                                className="group rounded-2xl border border-slate-200/80 bg-white p-4 text-start no-underline shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_14px_32px_rgba(80,70,229,0.1)] sm:p-5"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-[#5046E5]">
                                        <Icon className="size-4.5" />
                                    </span>
                                    <ArrowUpRight className="size-4 text-slate-400 transition group-hover:text-[#5046E5]" />
                                </div>
                                <h4 className="mt-3.5 text-sm font-bold text-slate-800 sm:text-base">{title}</h4>
                                <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">{description}</p>
                            </Link>
                        ))}
                    </div>
                </section>
            </div>
        </DashboardLayout>
    );
}
