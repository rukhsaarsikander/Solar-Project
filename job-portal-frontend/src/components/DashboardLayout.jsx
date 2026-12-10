import {
    LayoutDashboard,
    LogOut,
    Menu,
    UserCheck,
    UserRound,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function DashboardLayout({ title, subtitle, children }) {
    const { user, isAdmin, logout } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const handleLogout = async () => {
        await logout();
        toast.info('You have been signed out.');
        navigate('/login');
    };

    const navItems = isAdmin
        ? [
            {
                label: 'User Management',
                to: '/admin/users',
                icon: Users,
            },
        ]
        : [
            {
                label: 'User Dashboard',
                to: '/dashboard',
                icon: LayoutDashboard,
                end: true,
            },
            {
                label: 'Profile',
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
                        className="inline-flex items-center gap-3 text-base font-bold tracking-tight text-slate-800 no-underline"
                    >
                        <span className="grid size-9 place-items-center rounded-xl bg-teal-700 text-base font-bold text-white">
                            J
                        </span>
                        <span>Job Portal</span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
                        aria-label="Close menu"
                    >
                        <X className="size-5" />
                    </button>
                </div>

                <div className="px-3 py-5">
                    <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400">
                        Navigation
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
                                                ? 'bg-teal-700 text-white shadow-sm shadow-teal-700/20'
                                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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
                <div className="mb-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
                    <div className="flex items-center gap-2.5">
                        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-teal-100 text-xs font-bold text-teal-800">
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
                                className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200/80"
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
                    <span>Sign out</span>
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-teal-50/60 via-slate-50 to-white text-slate-800">
            {/* Mobile Sidebar Overlay */}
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
                {/* Desktop Sidebar */}
                <aside className="hidden w-72 shrink-0 border-r border-slate-200/80 bg-white/90 lg:block">
                    <div className="sticky top-0 h-screen">{navContent}</div>
                </aside>

                {/* Main Content */}
                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-8">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setSidebarOpen(true)}
                                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                                aria-label="Open navigation menu"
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

                    </header>

                    <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
                </div>
            </div>
        </div>
    );
}
