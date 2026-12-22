import { useEffect, useRef, useState } from 'react';
import { Save } from 'lucide-react';
import api from '../../servicess/api';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { fallbackSettings } from '../../content/solarCmsFallback';

const fields = [
    { name: 'site_name_en', label: 'Website name (English)', required: true },
    { name: 'site_name_ur', label: 'Website name (Urdu)', rtl: true },
    { name: 'government_label_en', label: 'Government label (English)', required: true },
    { name: 'government_label_ur', label: 'Government label (Urdu)', rtl: true },
    { name: 'nav_user_guide_en', label: 'User guide link (English)', required: true },
    { name: 'nav_user_guide_ur', label: 'User guide link (Urdu)', rtl: true },
    { name: 'nav_application_result_en', label: 'Application result link (English)', required: true },
    { name: 'nav_application_result_ur', label: 'Application result link (Urdu)', rtl: true },
    { name: 'nav_login_en', label: 'Login link (English)', required: true },
    { name: 'nav_login_ur', label: 'Login link (Urdu)', rtl: true },
    { name: 'contact_label_en', label: 'Contact heading (English)', required: true },
    { name: 'contact_label_ur', label: 'Contact heading (Urdu)', rtl: true },
    { name: 'contact_email', label: 'Contact email', type: 'email' },
    { name: 'contact_phone', label: 'Contact phone' },
    { name: 'contact_address_en', label: 'Contact address (English)', multiline: true },
    { name: 'contact_address_ur', label: 'Contact address (Urdu)', multiline: true, rtl: true },
    { name: 'footer_description_en', label: 'Footer description (English)', multiline: true },
    { name: 'footer_description_ur', label: 'Footer description (Urdu)', multiline: true, rtl: true },
];

const blankSettings = Object.fromEntries(fields.map(({ name }) => [name, '']));

export default function CmsSettings() {
    const { hasPermission } = useAuth();
    const canManageSettings = hasPermission('cms:settings-manage') || hasPermission('cms:pages');
    const [settings, setSettings] = useState(null);
    const [form, setForm] = useState(blankSettings);
    const [registrationLoginEnabled, setRegistrationLoginEnabled] = useState(true);
    const [files, setFiles] = useState({ logo: null, logo_white: null });
    const [previews, setPreviews] = useState({});
    const previewUrlsRef = useRef({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        let isCurrent = true;

        async function loadSettings() {
            try {
                const response = await api.get('/api/admin/cms/settings');
                if (isCurrent) {
                    const loaded = response.data.data || {};
                    setSettings(loaded);
                    setForm(Object.fromEntries(fields.map(({ name }) => [name, loaded[name] || ''])));
                    setRegistrationLoginEnabled(loaded.registration_login_enabled !== false);
                }
            } catch (requestError) {
                if (isCurrent) {
                    setError(requestError.response?.data?.message || 'Unable to load website settings.');
                }
            } finally {
                if (isCurrent) setLoading(false);
            }
        }

        loadSettings();
        return () => {
            isCurrent = false;
        };
    }, []);

    useEffect(() => () => {
        Object.values(previewUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
    }, []);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    };

    const handleFile = (event) => {
        const { name, files: selectedFiles } = event.target;
        const oldUrl = previewUrlsRef.current[name];
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        const file = selectedFiles[0] || null;
        const previewUrl = file ? URL.createObjectURL(file) : null;
        previewUrlsRef.current[name] = previewUrl;
        setFiles((current) => ({ ...current, [name]: file }));
        setPreviews((current) => ({ ...current, [name]: previewUrl }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        try {
            setSaving(true);
            setError('');
            setSuccess('');
            const payload = new FormData();
            Object.entries(form).forEach(([name, value]) => payload.append(name, value));
            payload.append('registration_login_enabled', registrationLoginEnabled ? '1' : '0');
            Object.entries(files).forEach(([name, file]) => {
                if (file) payload.append(name, file);
            });
            const response = await api.post('/api/admin/cms/settings', payload);
            setSettings(response.data.data);
            Object.values(previewUrlsRef.current).forEach((url) => {
                if (url) URL.revokeObjectURL(url);
            });
            previewUrlsRef.current = {};
            setPreviews({});
            setFiles({ logo: null, logo_white: null });
            setSuccess('Website settings saved successfully.');
        } catch (requestError) {
            const firstError = Object.values(requestError.response?.data?.errors || {})[0]?.[0];
            setError(firstError || requestError.response?.data?.message || 'Unable to save website settings.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <DashboardLayout title="Website Settings" subtitle="Manage public website identity and contact information.">
            <div className="space-y-6">
                {success && <p role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{success}</p>}
                {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
                {!canManageSettings && (
                    <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                        You have view-only access to Website Settings.
                    </p>
                )}
                {loading ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading website settings…</div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-800">Registration &amp; Login Control</h2>
                                    <p className="mt-1 text-sm text-slate-500">Controls applicant registration, login, and active API sessions. Administrator access always remains available.</p>
                                </div>
                                <label className="inline-flex cursor-pointer items-center gap-3 font-semibold text-slate-700">
                                    <span>{registrationLoginEnabled ? 'ON' : 'OFF'}</span>
                                    <input
                                        type="checkbox"
                                        checked={registrationLoginEnabled}
                                        onChange={(event) => setRegistrationLoginEnabled(event.target.checked)}
                                        className="peer sr-only"
                                        aria-label="Enable applicant registration and login"
                                    />
                                    <span className="relative h-7 w-12 rounded-full bg-slate-300 transition peer-checked:bg-teal-700 after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
                                </label>
                            </div>
                        </section>
                        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                            <h2 className="text-lg font-bold text-slate-800">Branding and navigation</h2>
                            <div className="mt-5 grid gap-5 md:grid-cols-2">
                                {fields.slice(0, 12).map((field) => {
                                    const Input = field.multiline ? 'textarea' : 'input';
                                    return (
                                        <label key={field.name} className="block text-sm font-semibold text-slate-700">
                                            <span className="mb-1.5 block">{field.label}{field.required ? ' *' : ''}</span>
                                            <Input
                                                name={field.name}
                                                type={field.type || 'text'}
                                                value={form[field.name]}
                                                onChange={handleChange}
                                                required={field.required}
                                                dir={field.rtl ? 'rtl' : 'ltr'}
                                                rows={field.multiline ? 3 : undefined}
                                                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-normal outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                            />
                                        </label>
                                    );
                                })}
                            </div>
                            <div className="mt-6 grid gap-5 sm:grid-cols-2">
                                {[
                                    { name: 'logo', path: 'logo_url', label: 'Primary logo' },
                                    { name: 'logo_white', path: 'logo_white_url', label: 'Footer logo' },
                                ].map((logo) => (
                                    <label key={logo.name} className="block text-sm font-semibold text-slate-700">
                                        <span className="mb-1.5 block">{logo.label} (image, max 5 MB)</span>
                                        <input type="file" name={logo.name} accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleFile} className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-normal" />
                                        {(previews[logo.name] || settings?.[logo.path] || fallbackSettings[logo.path]) && (
                                            <img src={previews[logo.name] || settings?.[logo.path] || fallbackSettings[logo.path]} alt={`${logo.label} preview`} className="mt-3 h-16 max-w-48 object-contain" />
                                        )}
                                    </label>
                                ))}
                            </div>
                        </section>

                        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                            <h2 className="text-lg font-bold text-slate-800">Contact and footer</h2>
                            <div className="mt-5 grid gap-5 md:grid-cols-2">
                                {fields.slice(12).map((field) => {
                                    const Input = field.multiline ? 'textarea' : 'input';
                                    return (
                                        <label key={field.name} className="block text-sm font-semibold text-slate-700">
                                            <span className="mb-1.5 block">{field.label}</span>
                                            <Input
                                                name={field.name}
                                                type={field.type || 'text'}
                                                value={form[field.name]}
                                                onChange={handleChange}
                                                dir={field.rtl ? 'rtl' : 'ltr'}
                                                rows={field.multiline ? 3 : undefined}
                                                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-normal outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                                            />
                                        </label>
                                    );
                                })}
                            </div>
                        </section>

                        {canManageSettings && (
                            <div className="flex justify-end">
                                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">
                                    <Save className="size-4" /> {saving ? 'Saving…' : 'Save settings'}
                                </button>
                            </div>
                        )}
                    </form>
                )}
            </div>
        </DashboardLayout>
    );
}
