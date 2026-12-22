import { useEffect, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import api from '../../servicess/api';

const endpoint = '/api/admin/security-settings';
const fields = [
    ['max_login_attempts', 'Max login attempts', 'number', 1, 100],
    ['lock_minutes', 'Lock duration (minutes)', 'number', 1, 1440],
    ['password_min_length', 'Password minimum length', 'number', 8, 64],
    ['registration_closing_date', 'Registration closing date', 'date'],
    ['session_timeout_minutes', 'Session idle timeout (minutes)', 'number', 1, 1440],
    ['password_history_count', 'Previous passwords to reject', 'number', 0, 10],
    ['log_retention_days', 'Log retention in days (blank disables pruning)', 'number', 30, 3650],
    ['trusted_device_expiry_days', 'Trusted device expiry (days)', 'number', 1, 365],
];

const toggles = [
    ['password_complexity', 'Require password complexity'],
    ['single_session', 'Single session login'],
    ['audit_logging', 'Enable audit logging'],
    ['email_logging', 'Enable email logging'],
    ['api_logging', 'Enable API request logging'],
    ['password_generator', 'Enable password generator on admin user forms'],
    ['trusted_devices_enabled', 'Enable trusted devices after 2FA'],
];

export default function SecuritySettings() {
    const [policy, setPolicy] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        api.get(endpoint, { signal: controller.signal })
            .then(({ data }) => setPolicy(data.data))
            .catch(err => {
                if (!controller.signal.aborted) setError(err.response?.data?.message || 'Could not load settings.');
            });
        return () => controller.abort();
    }, []);

    async function save(event) {
        event.preventDefault();
        setSaving(true);
        setSaved(false);
        setError('');
        try {
            const { data } = await api.put(endpoint, policy);
            setPolicy(data.data);
            setSaved(true);
        } catch (err) {
            setError(Object.values(err.response?.data?.errors || {}).flat().join(' ')
                || err.response?.data?.message || 'Could not save settings.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <DashboardLayout title="Security Settings">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <details className="mb-5 rounded-xl border border-slate-200 p-4 text-sm">
                    <summary className="cursor-pointer font-semibold">User Guide</summary>
                    <p className="mt-2">Leave the idle timeout blank to use the existing session behavior. Single session login signs out older sessions when a user signs in again.</p>
                    <p className="mt-2">Password history applies to password changes and resets. A value of zero disables reuse checks. Audit and email logging switches control new log entries.</p>
                    <p className="mt-2">Log retention needs Laravel’s scheduler. It removes expired login, audit, API, and completed email logs. Leave the retention period blank to keep logs indefinitely.</p>
                </details>
                {error && <p role="alert" className="mb-4 text-rose-700">{error}</p>}
                {saved && <p role="status" className="mb-4 text-emerald-700">Security settings saved.</p>}
                {!policy && !error && <p role="status">Loading security settings…</p>}
                {policy && (
                    <form onSubmit={save} className="space-y-5">
                        <fieldset disabled={saving} className="space-y-5">
                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                                {fields.map(([key, label, type, min, max]) => (
                                    <label key={key} className="block text-sm font-medium">
                                        {label}
                                        <input type={type} min={min} max={max} value={policy[key] ?? ''}
                                            required={['lock_minutes', 'password_min_length', 'password_history_count'].includes(key)}
                                            onChange={event => setPolicy({ ...policy, [key]: event.target.value === '' ? null
                                                : type === 'number' ? Number(event.target.value) : event.target.value })}
                                            className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                                        {key === 'max_login_attempts' && <small className="text-slate-600">Leave blank to disable account lockout.</small>}
                                    </label>
                                ))}
                            </div>
                            <label className="block max-w-xs text-sm font-medium">
                                CAPTCHA type
                                <select value={policy.captcha_type}
                                    onChange={event => setPolicy({ ...policy, captcha_type: event.target.value })}
                                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3">
                                    <option value="default">Default</option>
                                    <option value="flat">Flat</option>
                                    <option value="mini">Mini</option>
                                    <option value="inverse">Inverse</option>
                                </select>
                            </label>
                            <div className="grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
                                {toggles.map(([key, label]) => (
                                    <label key={key} className="flex items-center gap-2">
                                        <input type="checkbox" checked={policy[key]}
                                            onChange={event => setPolicy({ ...policy, [key]: event.target.checked })} />
                                        {label}
                                    </label>
                                ))}
                            </div>
                            <button className="rounded-xl bg-indigo-700 px-4 py-2 font-semibold text-white" type="submit">
                                {saving ? 'Saving…' : 'Save Settings'}
                            </button>
                        </fieldset>
                    </form>
                )}
            </section>
        </DashboardLayout>
    );
}
