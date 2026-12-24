import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { registerUnauthorizedHandler, setAuthToken } from '../servicess/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const refreshUser = useCallback(async () => {
        try {
            const response = await api.get('/api/user');
            setUser(response.data.user);
            return response.data.user;
        } catch {
            setUser(null);
            return null;
        }
    }, []);

    useEffect(() => {
        let mounted = true;

        registerUnauthorizedHandler(() => {
            if (mounted) {
                setUser(null);
            }
        });

        (async () => {
            await refreshUser();
            if (mounted) {
                setLoading(false);
            }
        })();

        return () => {
            mounted = false;
            registerUnauthorizedHandler(null);
        };
    }, [refreshUser]);

    const login = useCallback(async (credentials) => {
        await api.get('/sanctum/csrf-cookie');
        const response = await api.post('/api/login', credentials);
        if (!response.data.requires_two_factor) {
            if (response.data.token) {
                setAuthToken(response.data.token);
            }
            setUser(response.data.user);
        }
        return response.data;
    }, []);

    const completeTwoFactorLogin = useCallback((data) => {
        if (data?.token) {
            setAuthToken(data.token);
        }
        if (data?.user) {
            setUser(data.user);
        }
    }, []);

    const register = useCallback(async (payload) => {
        await api.get('/sanctum/csrf-cookie');
        const response = await api.post('/api/register', payload);
        if (response.data.token && !response.data.requires_verification) {
            setAuthToken(response.data.token);
            setUser(response.data.user);
        }
        return response.data;
    }, []);

    const logout = useCallback(async () => {
        try {
            await api.post('/api/logout');
        } catch {
            // Even if network/token already invalidated, clear local auth state
        } finally {
            setAuthToken(null);
            setUser(null);
        }
    }, []);

    const hasRole = useCallback(
        (roleName) => Boolean(user?.role_names?.includes(roleName)),
        [user]
    );

    const hasPermission = useCallback(
        (permissionName) => {
            if (!permissionName) return true;
            return Boolean(user?.permissions?.includes(permissionName));
        },
        [user]
    );

    const isAdmin = Boolean(
        user?.is_admin ||
            user?.role_names?.includes('admin') ||
            user?.permissions?.includes('admin:dashboard') ||
            user?.role_names?.includes('district-manager')
    );

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                isAuthenticated: Boolean(user),
                isAdmin,
                hasRole,
                hasPermission,
                login,
                completeTwoFactorLogin,
                register,
                logout,
                refreshUser,
                setUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return ctx;
}
