import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { GuestRoute, PermissionRoute, ProtectedRoute } from './components/ProtectedRoute';
import ToastContainer from './components/ToastContainer';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider } from './context/ToastContext';
import ForgotPassword from './pages/ForgotPassword';
import Home from './pages/Home';
import Login from './pages/Login';
import Profile from './pages/Profile';
import PublicCmsPage from './pages/PublicCmsPage';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import SolarApplication from './pages/SolarApplication';
import TwoFactorVerify from './pages/TwoFactorVerify';
import UserDashboard from './pages/UserDashboard';
import VerifyEmail from './pages/VerifyEmail';
import AdminDashboard from './pages/admin/AdminDashboard';
import ApplicationManagement from './pages/admin/ApplicationManagement';
import PhaseManagement from './pages/admin/PhaseManagement';
import RoleManagement from './pages/admin/RoleManagement';
import TwoFactorSettings from './pages/admin/TwoFactorSettings';
import UserManagement from './pages/admin/UserManagement';
import CmsPages from './pages/admin/CmsPages';
import CmsPageSections from './pages/admin/CmsPageSections';
import CmsEntries from './pages/admin/CmsEntries';
import CmsSettings from './pages/admin/CmsSettings';
import SystemLogs from './pages/admin/SystemLogs';

function App() {
    return (
        <BrowserRouter>
            <LanguageProvider>
                <ToastProvider>
                    <AuthProvider>
                        <ToastContainer />
                        <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/pages/:slug" element={<PublicCmsPage />} />

                        <Route
                            path="/login"
                            element={
                                <GuestRoute>
                                    <Login />
                                </GuestRoute>
                            }
                        />
                        <Route
                            path="/2fa/verify"
                            element={
                                <GuestRoute>
                                    <TwoFactorVerify />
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
                        <Route path="/verify-email" element={<VerifyEmail />} />
                        <Route path="/verify-email/:id/:hash" element={<VerifyEmail />} />

                        <Route
                            path="/dashboard"
                            element={
                                <ProtectedRoute>
                                    <UserDashboard />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/apply"
                            element={
                                <ProtectedRoute>
                                    <SolarApplication />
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
                            path="/admin/phases"
                            element={
                                <PermissionRoute permission="phases:manage">
                                    <PhaseManagement />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/applications"
                            element={
                                <PermissionRoute permission="applications:read">
                                    <ApplicationManagement />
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
                        <Route
                            path="/admin/cms/pages"
                            element={
                                <PermissionRoute permission="cms:pages">
                                    <CmsPages />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/cms/pages/:pageId/sections"
                            element={
                                <PermissionRoute permission="cms:pages">
                                    <CmsPageSections />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/cms/faqs"
                            element={
                                <PermissionRoute permission="cms:pages">
                                    <CmsEntries type="faqs" />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/cms/announcements"
                            element={
                                <PermissionRoute permission="cms:pages">
                                    <CmsEntries type="announcements" />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/cms/settings"
                            element={
                                <PermissionRoute permission="cms:pages">
                                    <CmsSettings />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/logs"
                            element={
                                <PermissionRoute permission="admin:dashboard" adminOnly>
                                    <Navigate to="/admin/logs/email" replace />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/logs/:tab"
                            element={
                                <PermissionRoute permission="admin:dashboard" adminOnly>
                                    <SystemLogs />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/two-factor"
                            element={
                                <PermissionRoute permission="two_factor:manage">
                                    <TwoFactorSettings />
                                </PermissionRoute>
                            }
                        />
                        <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </AuthProvider>
                </ToastProvider>
            </LanguageProvider>
        </BrowserRouter>
    );
}

export default App;