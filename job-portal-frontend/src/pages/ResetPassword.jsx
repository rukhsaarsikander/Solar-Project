import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Field } from '../components/FormFields';
import { useToast } from '../context/ToastContext';
import api from '../servicess/api';
import { extractApiErrors } from '../utils/locationHelpers';

export default function ResetPassword() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { toast } = useToast();

    const [form, setForm] = useState({
        email: searchParams.get('email') || '',
        token: searchParams.get('token') || '',
        password: '',
        password_confirmation: '',
    });
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: [] }));
        setMessage('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors({});
        setMessage('');
        setLoading(true);

        try {
            const response = await api.post('/api/reset-password', form);
            toast.success(response.data.message || 'Password reset successfully!');
            navigate('/login', { replace: true });
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to reset password.');
            setErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                setMessage(parsed.bannerMessage);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell
            eyebrow="SECURITY UPDATE"
            heading="Choose a strong new password."
            description="Complete your password reset below. Once updated, all previous sessions will require your new credentials."
            topAction={
                <Link
                    to="/login"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-700/40 hover:text-teal-700 sm:text-sm"
                >
                    Sign in
                </Link>
            }
        >
            <div className="mb-7">
                <span className="text-[11px] font-bold tracking-[0.17em] text-teal-700">RESET PASSWORD</span>
                <h2 className="mb-1 mt-2 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                    Set a new password
                </h2>
                <p className="m-0 text-sm leading-6 text-slate-500">
                    Enter your new password and confirm it to regain access.
                </p>
            </div>

            {message && (
                <div
                    className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
                    role="alert"
                >
                    {message}
                </div>
            )}

            <form className="space-y-5" onSubmit={handleSubmit}>
                <Field
                    label="Account email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    errors={errors}
                    required
                    autoComplete="email"
                />

                <Field
                    label="Reset token"
                    name="token"
                    value={form.token}
                    onChange={handleChange}
                    errors={errors}
                    required
                    placeholder="Paste your reset token"
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                        label="New password"
                        name="password"
                        type="password"
                        value={form.password}
                        onChange={handleChange}
                        errors={errors}
                        required
                        autoComplete="new-password"
                    />
                    <Field
                        label="Confirm new password"
                        name="password_confirmation"
                        type="password"
                        value={form.password_confirmation}
                        onChange={handleChange}
                        errors={errors}
                        required
                        autoComplete="new-password"
                    />
                </div>

                <button
                    className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-wait disabled:opacity-70"
                    type="submit"
                    disabled={loading}
                >
                    {loading ? 'Resetting password...' : 'Reset password'}
                </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5">
                <Link
                    to="/login"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 transition hover:text-teal-700"
                >
                    <ArrowLeft className="size-3.5" />
                    <span>Back to Sign in</span>
                </Link>
            </div>
        </AuthShell>
    );
}
