import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { GuestRoute, PermissionRoute, ProtectedRoute } from './components/ProtectedRoute';
import ToastContainer from './components/ToastContainer';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ForgotPassword from './pages/ForgotPassword';
import Login from './pages/Login';
import Profile from './pages/Profile';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import UserDashboard from './pages/UserDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import RoleManagement from './pages/admin/RoleManagement';
import UserManagement from './pages/admin/UserManagement';

function RootRedirect() {
    const { isAuthenticated, isAdmin, loading } = useAuth();
    if (loading) return null;
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
}

function App() {
    return (
        <BrowserRouter>
            <ToastProvider>
                <AuthProvider>
                    <ToastContainer />
                    <Routes>
                        <Route path="/" element={<RootRedirect />} />

                        <Route
                            path="/login"
                            element={
                                <GuestRoute>
                                    <Login />
                                </GuestRoute>
                            }
                        />
                        <Route
                            path="/register"
                            element={
                                <GuestRoute>
                                    <Register />
                                </GuestRoute>
                            }
                        />
                        <Route
                            path="/forgot-password"
                            element={
                                <GuestRoute>
                                    <ForgotPassword />
                                </GuestRoute>
                            }
                        />
                        <Route path="/reset-password" element={<ResetPassword />} />

                        <Route
                            path="/dashboard"
                            element={
                                <ProtectedRoute>
                                    <UserDashboard />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/profile"
                            element={
                                <ProtectedRoute>
                                    <Profile />
                                </ProtectedRoute>
                            }
                        />

                        <Route
                            path="/admin"
                            element={
                                <PermissionRoute permission="admin:dashboard">
                                    <AdminDashboard />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/users"
                            element={
                                <PermissionRoute permission="users:read">
                                    <UserManagement />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/roles"
                            element={
                                <PermissionRoute permission="roles:manage">
                                    <RoleManagement />
                                </PermissionRoute>
                            }
                        />
                        <Route path="*" element={<RootRedirect />} />
                    </Routes>
                </AuthProvider>
            </ToastProvider>
        </BrowserRouter>
    );
}

export default App;