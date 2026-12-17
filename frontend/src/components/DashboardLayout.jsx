import {
    ClipboardCheck,
    Layers,
    LayoutDashboard,
    LogOut,
    Menu,
    FileText,
    Megaphone,
    MessageSquare,
    ScrollText,
    Settings,
    ShieldCheck,
    SunMedium,
    UserCheck,
    UserRound,
    Users,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fallbackSettings, localizedSettingValue } from '../content/solarCmsFallback';
import { DASHBOARD_COPY } from '../content/dashboardTranslations';
import { TWO_FACTOR_COPY } from '../content/twoFactorTranslations';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import LanguageSwitcher from './LanguageSwitcher';

export default function DashboardLayout({ title, subtitle, children }) {
    const { user, isAdmin, logout } = useAuth();
    const { toast } = useToast();
    const { language } = useLanguage();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const copy = DASHBOARD_COPY[language];
    const common = copy.common;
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
            {
                label: common.adminDashboard,
                to: '/admin',
                icon: LayoutDashboard,
                end: true,
            },
            {
                label: common.userManagement,
                to: '/admin/users',
                icon: Users,
            },
            {
                label: common.schemePhases,
                to: '/admin/phases',
                icon: Layers,
            },
            {
                label: common.solarApplications,
                to: '/admin/applications',
                icon: ClipboardCheck,
            },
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
            {
                label: common.websiteSettings,
                to: '/admin/cms/settings',
                icon: Settings,
            },
            {
                label: common.systemLogs,
                to: '/admin/logs',
                icon: ScrollText,
            },
            {
                label: TWO_FACTOR_COPY[language].admin.navLabel,
                to: '/admin/two-factor',
                icon: ShieldCheck,
            },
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
        <div className="flex h-full flex-col justify-between">
            <div>
                <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-5">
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

                <div className="px-3 py-5">
                    <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400">
                        {common.navigation}
                    </p>
                    <nav className="space-y-1">
                        {navItems.map((item) => {
                            const Icon = item.icon;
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

            <div className="border-t border-slate-200/80 p-4">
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
                                {role.display_name}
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
