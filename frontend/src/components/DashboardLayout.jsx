import {
    ClipboardCheck,
    ChevronDown,
    Layers,
    LayoutDashboard,
    LogOut,
    Menu,
    FileText,
    Megaphone,
    MessageSquare,
    ScrollText,
    Settings,
    MapPinned, Zap,
    Shield,
    ShieldCheck,
    SunMedium,
    UserCheck,
    UserRound,
    Users,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fallbackSettings, localizedSettingValue } from '../content/solarCmsFallback';
import { ADMIN_EXTENDED_COPY, DASHBOARD_COPY } from '../content/dashboardTranslations';
import { TWO_FACTOR_COPY } from '../content/twoFactorTranslations';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import LanguageSwitcher from './LanguageSwitcher';

export default function DashboardLayout({ title, subtitle, children }) {
    const { user, isAdmin, logout, hasPermission } = useAuth();
    const { toast } = useToast();
    const { language } = useLanguage();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [expandedGroups, setExpandedGroups] = useState({});
    const copy = DASHBOARD_COPY[language];
    const common = copy.common;
    const extended = ADMIN_EXTENDED_COPY[language].nav;
    const siteName = localizedSettingValue(fallbackSettings, 'site_name', language);
    const governmentLabel = localizedSettingValue(fallbackSettings, 'government_label', language);

    useEffect(() => {
        document.title = `${title} | ${siteName}`;
    }, [siteName, title]);

    const handleLogout = async () => {
        await logout();
        toast.info(common.signedOut);
        navigate('/login');
    };

    const navItems = isAdmin
        ? [
            ...(hasPermission('admin:dashboard') ? [{
                label: common.adminDashboard,
                to: '/admin',
                icon: LayoutDashboard,
                end: true,
            }] : []),
            ...(hasPermission('users:read') ? [{
                label: common.userManagement,
                to: '/admin/users',
                icon: Users,
            }] : []),
            ...(hasPermission('roles:manage') ? [{ label: extended.rolesPermissions, to: '/super-admin/roles-permissions', icon: Shield }] : []),
            ...(hasPermission('phases:manage') ? [{
                label: common.schemePhases,
                to: '/admin/phases',
                icon: Layers,
            }] : []),
            ...(hasPermission('applications:read') ? [{
                label: common.solarApplications,
                to: '/admin/applications',
                icon: ClipboardCheck,
            }] : []),
            ...(hasPermission('locations:read') ? [{
                label: extended.geographicalLocations,
                to: '/admin/locations',
                icon: MapPinned,
                children: [
                    { label: extended.provinces, to: '/admin/locations/provinces' },
                    { label: extended.divisions, to: '/admin/locations/divisions' },
                    { label: extended.districts, to: '/admin/locations/districts' },
                    { label: extended.tehsils, to: '/admin/locations/tehsils' },
                ],
            }] : []),
            ...(hasPermission('wapda:read') ? [{
                label: extended.wapdaDistribution,
                to: '/admin/wapda',
                icon: Zap,
                children: [
                    { label: extended.wapdaDivisions, to: '/admin/wapda/divisions' },
                    { label: extended.subDivisions, to: '/admin/wapda/sub-divisions' },
                    { label: extended.feeders, to: '/admin/wapda/feeders' },
                ],
            }] : []),
            ...((hasPermission('consumers:read') || hasPermission('consumers:manage')) ? [{ label: extended.electricityConsumers, to: '/admin/electricity-consumers', icon: Zap }] : []),
            ...((hasPermission('feeder-verification:read') || hasPermission('feeder-verification:review')) ? [{ label: extended.feederVerifications, to: '/admin/feeder-verifications', icon: ShieldCheck }] : []),
            ...((hasPermission('ballot:read') || hasPermission('ballot:manage')) ? [{ label: extended.ballotManagement, to: '/admin/ballots', icon: ClipboardCheck }] : []),
            ...((hasPermission('installation:read') || hasPermission('installation:manage')) ? [{ label: 'Solar Installations', to: '/admin/installations', icon: SunMedium }] : []),
            ...(hasPermission('reports:read') ? [{ label: extended.reportsAnalytics, to: '/admin/reports', icon: ScrollText }] : []),
            ...(hasPermission('security:manage') ? [{ label: extended.securitySettings, to: '/admin/security-settings', icon: ShieldCheck }] : []),
            ...((hasPermission('cms:read') || hasPermission('cms:pages')) ? [
                {
                    label: common.cmsPages,
                    to: '/admin/cms/pages',
                    icon: FileText,
                },
                {
                    label: common.faqs,
                    to: '/admin/cms/faqs',
                    icon: MessageSquare,
                },
                {
                    label: common.announcements,
                    to: '/admin/cms/announcements',
                    icon: Megaphone,
                },
            ] : []),
            ...((hasPermission('cms:read') || hasPermission('cms:settings-manage') || hasPermission('cms:pages')) ? [{
                label: common.websiteSettings,
                to: '/admin/cms/settings',
                icon: Settings,
            }] : []),
            ...((hasPermission('logs.view') || hasPermission('email-logs.view') || hasPermission('system-logs.view') || hasPermission('audit-logs:read')) ? [{
                label: common.systemLogs,
                to: '/admin/logs',
                icon: ScrollText,
            }] : []),
            ...(hasPermission('two_factor:manage') ? [{
                label: TWO_FACTOR_COPY[language].admin.navLabel,
                to: '/admin/two-factor',
                icon: ShieldCheck,
            }] : []),
            {
                label: common.profile,
                to: '/profile',
                icon: UserRound,
            },
        ]
        : [
            {
                label: common.userDashboard,
                to: '/dashboard',
                icon: LayoutDashboard,
                end: true,
            },
            {
                label: common.applySolar,
                to: '/apply',
                icon: SunMedium,
            },
            {
                label: common.profile,
                to: '/profile',
                icon: UserRound,
            },
        ];

    const navContent = (
        <div className="flex h-full min-h-0 flex-col">
            <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 px-5">
                    <Link
                        to={isAdmin ? '/admin' : '/dashboard'}
                        className="inline-flex min-w-0 items-center gap-3 text-base font-bold tracking-tight text-slate-800 no-underline"
                    >
                        <img src={fallbackSettings.logo_url} alt="" className="size-10 shrink-0 object-contain" />
                        <span className="min-w-0">
                            <span className="block truncate text-xs leading-tight sm:text-sm">{siteName}</span>
                            <span className="mt-1 block truncate text-[10px] font-medium text-slate-500">{governmentLabel}</span>
                        </span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
                        aria-label={common.closeMenu}
                    >
                        <X className="size-5" />
                    </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-5">
                    <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400">
                        {common.navigation}
                    </p>
                    <nav className="space-y-1">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            if (item.children) {
                                const active = pathname.startsWith(`${item.to}/`);
                                const expanded = expandedGroups[item.to] ?? active;

                                return (
                                    <div key={item.to}>
                                        <button
                                            type="button"
                                            aria-expanded={expanded}
                                            onClick={() => setExpandedGroups(previous => ({ ...previous, [item.to]: !expanded }))}
                                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-semibold hover:bg-violet-50 ${active ? 'bg-violet-50 text-[#5046E5]' : 'text-slate-600'}`}
                                        >
                                            <Icon className="size-4 shrink-0" />
                                            <span className="flex-1">{item.label}</span>
                                            <ChevronDown className={`size-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                                        </button>
                                        {expanded && (
                                            <ul className="ms-5 mt-1 space-y-1 border-s border-violet-200 ps-2">
                                                {item.children.map(child => (
                                                    <li key={child.to}>
                                                        <NavLink
                                                            to={child.to}
                                                            onClick={() => {
                                                                setExpandedGroups({});
                                                                setSidebarOpen(false);
                                                            }}
                                                            className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-[#5046E5] text-white' : 'text-slate-600 hover:bg-violet-50 hover:text-[#5046E5]'}`}
                                                        >
                                                            {child.label}
                                                        </NavLink>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                );
                            }
                            return (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.end}
                                    onClick={() => setSidebarOpen(false)}
                                    className={({ isActive }) =>
                                        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                                            isActive
                                                    ? 'bg-[#5046E5] text-white shadow-sm shadow-[#5046E5]/20'
                                                    : 'text-slate-600 hover:bg-violet-50 hover:text-[#5046E5]'
                                        }`
                                    }
                                >
                                    <Icon className="size-4 shrink-0" />
                                    <span>{item.label}</span>
                                </NavLink>
                            );
                        })}
                    </nav>
                </div>
            </div>

            <div className="shrink-0 border-t border-slate-200/80 p-4">
                <div className="mb-3 rounded-xl border border-slate-200/80 bg-[#F7F8FC] p-3">
                    <div className="flex items-center gap-2.5">
                        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-xs font-bold text-[#5046E5]">
                            {(user?.name || 'U').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">{user?.name}</p>
                            <p className="truncate text-xs text-slate-500">{user?.email}</p>
                        </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1">
                        {(user?.roles || []).map((role) => (
                            <span
                                key={role.id}
                                className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-[#5046E5] ring-1 ring-violet-200/80"
                            >
                                <UserCheck className="size-3" />
                                {ADMIN_EXTENDED_COPY[language].roles[role.name] || role.display_name}
                            </span>
                        ))}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                    <LogOut className="size-4" />
                    <span>{common.signOut}</span>
                </button>
            </div>
        </div>
    );

    return (
        <div dir={language === 'ur' ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F7F8FC] text-[#222934]">
            {sidebarOpen && (
                <div className="fixed inset-0 z-40 flex lg:hidden">
                    <div
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
                        onClick={() => setSidebarOpen(false)}
                    />
                    <aside className="relative z-50 w-72 bg-white shadow-2xl">{navContent}</aside>
                </div>
            )}

            <div className="mx-auto flex min-h-screen max-w-[1440px]">
                <aside className="hidden w-72 shrink-0 border-e border-slate-200/80 bg-white lg:block">
                    <div className="sticky top-0 h-screen">{navContent}</div>
                </aside>

                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-slate-100 bg-white/90 px-4 backdrop-blur-md sm:px-8">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setSidebarOpen(true)}
                                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                                aria-label={common.openMenu}
                            >
                                <Menu className="size-5" />
                            </button>
                            <div>
                                <h1 className="text-lg font-bold tracking-tight text-slate-800 sm:text-xl">
                                    {title}
                                </h1>
                                {subtitle && <p className="text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
                            </div>
                        </div>
                        <LanguageSwitcher />
                    </header>

                    <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
                </div>
            </div>
        </div>
    );
}
