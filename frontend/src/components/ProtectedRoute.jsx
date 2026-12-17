import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AUTH_COPY } from '../content/authTranslations';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

function FullPageLoader() {
    const { language } = useLanguage();

    return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#F4F3FE] via-slate-50 to-white">
            <div className="flex flex-col items-center gap-3">
                <div className="size-9 animate-spin rounded-full border-4 border-indigo-200 border-t-[#5046E5]" />
                <p className="text-sm font-medium text-slate-500">{AUTH_COPY[language].common.verifying}</p>
            </div>
        </div>
    );
}

export function ProtectedRoute({ children }) {
    const { isAuthenticated, loading } = useAuth();
    const location = useLocation();

    if (loading) return <FullPageLoader />;

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return children;
}

export function GuestRoute({ children }) {
    const { isAuthenticated, isAdmin, loading } = useAuth();

    if (loading) return <FullPageLoader />;

    if (isAuthenticated) {
        return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
    }

    return children;
}

export function PermissionRoute({ permission, anyPermissions, adminOnly = false, children }) {
    const { isAuthenticated, isAdmin, loading, hasPermission, hasRole } = useAuth();
    const location = useLocation();

    if (loading) return <FullPageLoader />;

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    const permissionAllowed = permission
        ? hasPermission(permission)
        : Array.isArray(anyPermissions)
          ? anyPermissions.some((perm) => hasPermission(perm))
          : true;

    const allowed = permissionAllowed && (!adminOnly || hasRole('admin') || isAdmin);

    if (!allowed) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-teal-50 via-slate-50 to-white p-6">
                <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-900/5">
                    <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
                        <ShieldAlert className="size-7" />
                    </div>
                    <span className="text-[11px] font-bold tracking-[0.17em] text-rose-600">403 FORBIDDEN</span>
                    <h1 className="mt-2 text-2xl font-bold text-slate-800">Access Restricted</h1>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Your current role does not have permission to view this page. Contact an administrator if you need access.
                    </p>
                    <Link
                        to="/dashboard"
                        className="mt-6 inline-flex items-center justify-center rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
                    >
                        Return to Dashboard
                    </Link>
                </div>
            </main>
        );
    }

    return children;
}
