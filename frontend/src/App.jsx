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
import SecuritySettings from './pages/admin/SecuritySettings';
import UserManagement from './pages/admin/UserManagement';
import CmsPages from './pages/admin/CmsPages';
import CmsPageSections from './pages/admin/CmsPageSections';
import CmsEntries from './pages/admin/CmsEntries';
import CmsSettings from './pages/admin/CmsSettings';
import SystemLogs from './pages/admin/DetailedLogs';
import ReferenceManagement from './pages/admin/ReferenceManagement';
import ElectricityConsumerManagement from './pages/admin/ElectricityConsumerManagement';
import FeederVerificationManagement from './pages/admin/FeederVerificationManagement';
import BallotManagement from './pages/admin/BallotManagement';
import ReportsAnalytics from './pages/admin/ReportsAnalytics';
import AuthAccessGate from './components/AuthAccessGate';
import InstallationManagement from './pages/admin/InstallationManagement';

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
                                    <AuthAccessGate mode="login">
                                        <Login />
                                    </AuthAccessGate>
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
                                    <AuthAccessGate mode="register">
                                        <Register />
                                    </AuthAccessGate>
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
                                <PermissionRoute anyPermissions={['applications:create-own', 'applications:submit-own']}>
                                    <SolarApplication />
                                </PermissionRoute>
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
                            path="/admin/locations/provinces" element={<PermissionRoute permission="locations:read"><ReferenceManagement scope="locations" type="provinces" title="Province Management" /></PermissionRoute>} />
                        <Route path="/admin/locations/divisions" element={<PermissionRoute permission="locations:read"><ReferenceManagement scope="locations" type="divisions" title="Division Management" parentType="provinces" parentKey="province_id" /></PermissionRoute>} />
                        <Route path="/admin/locations/districts" element={<PermissionRoute permission="locations:read"><ReferenceManagement scope="locations" type="districts" title="District Management" parentType="divisions" parentKey="division_id" /></PermissionRoute>} />
                        <Route path="/admin/locations/tehsils" element={<PermissionRoute permission="locations:read"><ReferenceManagement scope="locations" type="tehsils" title="Tehsil Management" parentType="districts" parentKey="district_id" /></PermissionRoute>} />
                        <Route path="/admin/wapda/divisions" element={<PermissionRoute permission="wapda:read"><ReferenceManagement scope="wapda" type="divisions" title="WAPDA Division Management" /></PermissionRoute>} />
                        <Route path="/admin/wapda/sub-divisions" element={<PermissionRoute permission="wapda:read"><ReferenceManagement scope="wapda" type="sub-divisions" title="Sub Division Management" parentType="divisions" parentKey="wapda_division_id" /></PermissionRoute>} />
                        <Route path="/admin/wapda/feeders" element={<PermissionRoute permission="wapda:read"><ReferenceManagement scope="wapda" type="feeders" title="Feeder Management" parentType="sub-divisions" parentKey="wapda_sub_division_id" /></PermissionRoute>} />
                        <Route path="/admin/electricity-consumers" element={<PermissionRoute anyPermissions={['consumers:read','consumers:manage']}><ElectricityConsumerManagement /></PermissionRoute>} />
                        <Route path="/admin/feeder-verifications" element={<PermissionRoute anyPermissions={['feeder-verification:read','feeder-verification:review']}><FeederVerificationManagement /></PermissionRoute>} />
                        <Route path="/admin/ballots" element={<PermissionRoute anyPermissions={['ballot:read','ballot:manage']}><BallotManagement /></PermissionRoute>} />
                        <Route path="/admin/reports" element={<PermissionRoute permission="reports:read"><ReportsAnalytics /></PermissionRoute>} />
                        <Route path="/admin/installations" element={<PermissionRoute anyPermissions={['installation:read','installation:manage']}><InstallationManagement /></PermissionRoute>} />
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
                            path="/super-admin/roles-permissions"
                            element={
                                <PermissionRoute permission="roles:manage">
                                    <RoleManagement />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/cms/pages"
                            element={
                                <PermissionRoute anyPermissions={['cms:read', 'cms:pages']}>
                                    <CmsPages />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/cms/pages/:pageId/sections"
                            element={
                                <PermissionRoute anyPermissions={['cms:read', 'cms:pages']}>
                                    <CmsPageSections />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/cms/faqs"
                            element={
                                <PermissionRoute anyPermissions={['cms:read', 'cms:pages']}>
                                    <CmsEntries type="faqs" />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/cms/announcements"
                            element={
                                <PermissionRoute anyPermissions={['cms:read', 'cms:pages']}>
                                    <CmsEntries type="announcements" />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/cms/settings"
                            element={
                                <PermissionRoute anyPermissions={['cms:read', 'cms:settings-manage', 'cms:pages']}>
                                    <CmsSettings />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/logs"
                            element={
                                <PermissionRoute anyPermissions={['logs.view', 'email-logs.view', 'system-logs.view', 'audit-logs:read']}>
                                    <Navigate to="/admin/logs/activity" replace />
                                </PermissionRoute>
                            }
                        />
                        <Route
                            path="/admin/logs/:tab"
                            element={
                                <PermissionRoute anyPermissions={['logs.view', 'email-logs.view', 'system-logs.view', 'audit-logs:read']}>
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
                        <Route path="/admin/security-settings" element={<PermissionRoute permission="security:manage" adminOnly><SecuritySettings /></PermissionRoute>} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </AuthProvider>
                </ToastProvider>
            </LanguageProvider>
        </BrowserRouter>
    );
}

export default App;
