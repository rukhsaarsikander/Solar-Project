import {
    CheckCircle2,
    Circle,
    Clock,
    Lock,
    MapPin,
    Shield,
    ShieldCheck,
    User as UserIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { Field, TextareaField } from '../components/FormFields';
import LocationFields from '../components/LocationFields';
import SecuritySettings from '../components/SecuritySettings';
import { TWO_FACTOR_COPY } from '../content/twoFactorTranslations';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import api from '../servicess/api';
import { applyLocationFieldChange, extractApiErrors } from '../utils/locationHelpers';

function buildProfileForm(user) {
    return {
        name: user?.name || '',
        phone: user?.phone || '',
        country: user?.country || '',
        province_id: user?.province_id ? String(user.province_id) : '',
        division_id: user?.division_id ? String(user.division_id) : '',
        district_id: user?.district_id ? String(user.district_id) : '',
        tehsil_id: user?.tehsil_id ? String(user.tehsil_id) : '',
        current_address: user?.current_address || '',
        permanent_address: user?.permanent_address || '',
    };
}

export default function Profile() {
    const { user, setUser, hasPermission } = useAuth();
    const { language } = useLanguage();
    const { toast } = useToast();

    const [overview, setOverview] = useState(null);
    const [loadingOverview, setLoadingOverview] = useState(true);
    const [activeTab, setActiveTab] = useState('profile');

    const [profileForm, setProfileForm] = useState(() => buildProfileForm(user));
    const [profileErrors, setProfileErrors] = useState({});
    const [savingProfile, setSavingProfile] = useState(false);

    const [passwordForm, setPasswordForm] = useState({
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const [passwordErrors, setPasswordErrors] = useState({});
    const [savingPassword, setSavingPassword] = useState(false);

    const canUpdateProfile = hasPermission('profile:update');

    const loadOverview = async () => {
        try {
            const response = await api.get('/api/dashboard/overview');
            setOverview(response.data);
            if (response.data.user) {
                setProfileForm(buildProfileForm(response.data.user));
            }
        } catch (error) {
            console.error('Failed to load overview:', error);
        } finally {
            setLoadingOverview(false);
        }
    };

    useEffect(() => {
        let active = true;
        api.get('/api/dashboard/overview')
            .then((response) => {
                if (!active) return;
                setOverview(response.data);
                if (response.data.user) {
                    setProfileForm(buildProfileForm(response.data.user));
                }
            })
            .catch((error) => console.error('Failed to load overview:', error))
            .finally(() => {
                if (active) setLoadingOverview(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handleProfileChange = (e) => {
        const { name, value } = e.target;
        setProfileForm((prev) => applyLocationFieldChange(prev, name, value));
        setProfileErrors((prev) => ({ ...prev, [name]: [] }));
    };

    const handleProfileSubmit = async (e) => {
        e.preventDefault();
        setProfileErrors({});
        setSavingProfile(true);

        try {
            const response = await api.put('/api/profile', profileForm);
            setUser(response.data.user);
            toast.success('Profile updated successfully.');
            loadOverview();
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to update profile.');
            setProfileErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                toast.error(parsed.bannerMessage);
            }
        } finally {
            setSavingProfile(false);
        }
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        setPasswordErrors({});
        setSavingPassword(true);

        try {
            const response = await api.put('/api/profile/password', passwordForm);
            toast.success(response.data.message || 'Password updated successfully.');
            setPasswordForm({
                current_password: '',
                password: '',
                password_confirmation: '',
            });
            loadOverview();
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to update password.');
            setPasswordErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                toast.error(parsed.bannerMessage);
            }
        } finally {
            setSavingPassword(false);
        }
    };

    const completion = overview?.profile_completion;
    const loc = user?.location_names || {};
    const countryLabel = user?.country === 'Pakistan' && language === 'ur' ? 'پاکستان' : user?.country;
    const locationSummary =
        user?.country === 'Pakistan'
            ? [
                language === 'ur' ? (loc.tehsil_ur || loc.tehsil) : loc.tehsil,
                language === 'ur' ? (loc.district_ur || loc.district) : loc.district,
                language === 'ur' ? (loc.division_ur || loc.division) : loc.division,
                language === 'ur' ? (loc.province_ur || loc.province) : loc.province,
                countryLabel,
            ]
                  .filter(Boolean)
                  .join(language === 'ur' ? '، ' : ', ')
            : user?.country || 'Not specified';

    return (
        <DashboardLayout
            title="My Profile"
            subtitle="Update your personal details, location, and account security"
        >
            <div className="space-y-6">
                {/* Summary Cards */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                                Profile Readiness
                            </span>
                            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700">
                                {completion ? `${completion.percentage}%` : '--'}
                            </span>
                        </div>
                        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full bg-teal-700 transition-all duration-300"
                                style={{ width: `${completion?.percentage ?? 0}%` }}
                            />
                        </div>
                        <p className="mt-2.5 text-xs text-slate-500">
                            {completion
                                ? `${completion.completed} of ${completion.total} profile sections completed`
                                : 'Loading profile metrics...'}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700">
                            <MapPin className="size-4" />
                            <span>Primary Location</span>
                        </div>
                        <p className="mt-3 text-sm font-semibold text-slate-800">{locationSummary}</p>
                        <p className="mt-1 truncate text-xs text-slate-500">
                            {user?.current_address || 'Add your current street address below'}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700">
                            <Shield className="size-4" />
                            <span>Account Status & Roles</span>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                {user?.is_active ? 'Active' : 'Disabled'}
                            </span>
                            {(user?.roles || []).map((role) => (
                                <span
                                    key={role.id}
                                    className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
                                >
                                    {role.display_name}
                                </span>
                            ))}
                        </div>
                        <p className="mt-2 text-xs text-slate-500">
                            Member since{' '}
                            {user?.created_at
                                ? new Date(user.created_at).toLocaleDateString()
                                : 'Recently'}
                        </p>
                    </div>
                </div>

                {/* Main Workspace Grid */}
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,0.85fr)]">
                    {/* Profile & Security Editor */}
                    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
                        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('profile')}
                                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                                        activeTab === 'profile'
                                            ? 'bg-teal-700 text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                                    }`}
                                >
                                    <UserIcon className="size-4" />
                                    <span>Profile Details</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('password')}
                                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                                        activeTab === 'password'
                                            ? 'bg-teal-700 text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                                    }`}
                                >
                                    <Lock className="size-4" />
                                    <span>Change Password</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('security')}
                                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                                        activeTab === 'security'
                                            ? 'bg-teal-700 text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                                    }`}
                                >
                                    <ShieldCheck className="size-4" />
                                    <span>{TWO_FACTOR_COPY[language].profile.tabLabel}</span>
                                </button>
                            </div>

                            {!canUpdateProfile && (
                                <span className="rounded-lg bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                                    Read-only: profile:update permission not assigned
                                </span>
                            )}
                        </div>

                        {activeTab === 'security' ? (
                            <SecuritySettings onStatusUpdated={loadOverview} />
                        ) : activeTab === 'profile' ? (
                            <form className="space-y-6" onSubmit={handleProfileSubmit}>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <Field
                                        label="Full name"
                                        name="name"
                                        value={profileForm.name}
                                        onChange={handleProfileChange}
                                        errors={profileErrors}
                                        required
                                        disabled={!canUpdateProfile}
                                    />
                                    <Field
                                        label="Email address"
                                        name="email"
                                        type="email"
                                        value={user?.email || ''}
                                        onChange={() => {}}
                                        disabled
                                    />
                                    <Field
                                        label="Phone number"
                                        name="phone"
                                        type="tel"
                                        value={profileForm.phone}
                                        onChange={handleProfileChange}
                                        errors={profileErrors}
                                        required
                                        disabled={!canUpdateProfile}
                                    />
                                </div>

                                <div>
                                    <h3 className="mb-3 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                                        Location
                                    </h3>
                                    <LocationFields
                                        form={profileForm}
                                        onChange={handleProfileChange}
                                        errors={profileErrors}
                                    />
                                </div>

                                <div>
                                    <h3 className="mb-3 flex items-center gap-3 text-sm font-bold text-slate-700 after:h-px after:flex-1 after:bg-slate-100">
                                        Address Details
                                    </h3>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <TextareaField
                                            label="Current address"
                                            name="current_address"
                                            value={profileForm.current_address}
                                            onChange={handleProfileChange}
                                            errors={profileErrors}
                                        />
                                        <TextareaField
                                            label="Permanent address"
                                            name="permanent_address"
                                            value={profileForm.permanent_address}
                                            onChange={handleProfileChange}
                                            errors={profileErrors}
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={savingProfile || !canUpdateProfile}
                                        className="rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {savingProfile ? 'Saving changes...' : 'Save profile changes'}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <form className="max-w-lg space-y-5" onSubmit={handlePasswordSubmit}>
                                <Field
                                    label="Current password"
                                    name="current_password"
                                    type="password"
                                    value={passwordForm.current_password}
                                    onChange={(e) => {
                                        setPasswordForm((prev) => ({
                                            ...prev,
                                            current_password: e.target.value,
                                        }));
                                        setPasswordErrors((prev) => ({ ...prev, current_password: [] }));
                                    }}
                                    errors={passwordErrors}
                                    required
                                    disabled={!canUpdateProfile}
                                />
                                <Field
                                    label="New password"
                                    name="password"
                                    type="password"
                                    value={passwordForm.password}
                                    onChange={(e) => {
                                        setPasswordForm((prev) => ({ ...prev, password: e.target.value }));
                                        setPasswordErrors((prev) => ({ ...prev, password: [] }));
                                    }}
                                    errors={passwordErrors}
                                    required
                                    disabled={!canUpdateProfile}
                                />
                                <Field
                                    label="Confirm new password"
                                    name="password_confirmation"
                                    type="password"
                                    value={passwordForm.password_confirmation}
                                    onChange={(e) => {
                                        setPasswordForm((prev) => ({
                                            ...prev,
                                            password_confirmation: e.target.value,
                                        }));
                                        setPasswordErrors((prev) => ({
                                            ...prev,
                                            password_confirmation: [],
                                        }));
                                    }}
                                    errors={passwordErrors}
                                    required
                                    disabled={!canUpdateProfile}
                                />

                                <button
                                    type="submit"
                                    disabled={savingPassword || !canUpdateProfile}
                                    className="rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {savingPassword ? 'Updating password...' : 'Update password'}
                                </button>
                            </form>
                        )}
                    </section>

                    {/* Checklist & Activity Sidebar */}
                    <aside className="space-y-6">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <h2 className="text-sm font-bold text-slate-800">Profile Checklist</h2>
                            <p className="mt-1 text-xs text-slate-500">
                                Keep your profile complete for better opportunity matching.
                            </p>
                            <ul className="mt-4 space-y-3">
                                {(completion?.checks || []).map((check) => (
                                    <li key={check.key} className="flex items-center gap-2.5 text-sm">
                                        {check.completed ? (
                                            <CheckCircle2 className="size-4 shrink-0 text-teal-700" />
                                        ) : (
                                            <Circle className="size-4 shrink-0 text-slate-300" />
                                        )}
                                        <span
                                            className={
                                                check.completed
                                                    ? 'font-medium text-slate-700'
                                                    : 'text-slate-400'
                                            }
                                        >
                                            {check.label}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <div className="flex items-center gap-2">
                                <Clock className="size-4 text-teal-700" />
                                <h2 className="text-sm font-bold text-slate-800">Recent Account Activity</h2>
                            </div>
                            {loadingOverview ? (
                                <p className="mt-3 text-xs text-slate-400">Loading activity...</p>
                            ) : overview?.recent_activity?.length > 0 ? (
                                <ul className="mt-4 space-y-3">
                                    {overview.recent_activity.map((item) => (
                                        <li
                                            key={item.id}
                                            className="border-l-2 border-teal-200 pl-3 text-xs leading-5"
                                        >
                                            <p className="font-medium text-slate-700">{item.description}</p>
                                            <span className="text-[11px] text-slate-400">
                                                {new Date(item.created_at).toLocaleString()}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="mt-3 text-xs text-slate-400">No recent activity recorded.</p>
                            )}
                        </div>
                    </aside>
                </div>
            </div>
        </DashboardLayout>
    );
}
