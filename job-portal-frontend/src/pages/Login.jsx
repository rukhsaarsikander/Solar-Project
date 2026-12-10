import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import CaptchaField from '../components/CaptchaField';
import { Field } from '../components/FormFields';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCaptcha } from '../hooks/useCaptcha';
import { extractApiErrors } from '../utils/locationHelpers';

export default function Login() {
    const { login } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const location = useLocation();
    const {
        captchaImg,
        captchaKey,
        captchaValue,
        setCaptchaValue,
        captchaLoading,
        refreshCaptcha,
    } = useCaptcha();

    const [form, setForm] = useState({ email: '', password: '' });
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
            const data = await login({
                ...form,
                captcha: captchaValue,
                captcha_key: captchaKey,
            });

            toast.success(`Welcome back, ${data.user.name}!`);

            const destination = location.state?.from?.pathname;
            if (destination) {
                navigate(destination, { replace: true });
            } else {
                const isAdmin =
                    data.user.is_admin ||
                    data.user.role_names?.includes('admin') ||
                    data.user.permissions?.includes('admin:dashboard');
                navigate(isAdmin ? '/admin' : '/dashboard', { replace: true });
            }
        } catch (error) {
            const parsed = extractApiErrors(error, 'Sign in failed. Please check your credentials.');
            setErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                setMessage(parsed.bannerMessage);
            }
            refreshCaptcha();
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell
            eyebrow="WELCOME BACK"
            heading="Sign in to continue your journey."
            description="Access your Job Portal profile, manage your account settings, or open the administration console."
            highlights={[
                {
                    title: 'Protected account access',
                    subtitle: 'Session security with CAPTCHA verification and role-aware permissions.',
                },
                {
                    title: 'Role-tailored workspace',
                    subtitle: 'Automatically opens your personal dashboard or administrative command center.',
                },
            ]}
            topAction={
                <Link
                    to="/register"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-700/40 hover:text-teal-700 sm:text-sm"
                >
                    Create account
                </Link>
            }
        >
            <div className="mb-7">
                <span className="text-[11px] font-bold tracking-[0.17em] text-teal-700">ACCOUNT SIGN IN</span>
                <h2 className="mb-1 mt-2 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                    Sign in to Job Portal
                </h2>
                <p className="m-0 text-sm leading-6 text-slate-500">
                    Enter your email, password, and security verification code.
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
                    label="Email address"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    errors={errors}
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                />

                <div>
                    <Field
                        label="Password"
                        name="password"
                        type="password"
                        value={form.password}
                        onChange={handleChange}
                        errors={errors}
                        required
                        autoComplete="current-password"
                        placeholder="Enter your password"
                    />
                    <div className="mt-2 flex justify-end">
                        <Link
                            to="/forgot-password"
                            className="text-xs font-semibold text-teal-700 transition hover:text-teal-800 hover:underline"
                        >
                            Forgot password?
                        </Link>
                    </div>
                </div>

                <CaptchaField
                    captchaImg={captchaImg}
                    captchaValue={captchaValue}
                    onChange={(e) => {
                        setCaptchaValue(e.target.value);
                        setErrors((prev) => ({ ...prev, captcha: [] }));
                    }}
                    onRefresh={refreshCaptcha}
                    loading={captchaLoading}
                    errors={errors}
                />

                <div>
                    <button
                        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? 'Signing in...' : 'Sign in'}
                        {!loading && (
                            <span aria-hidden="true" className="text-lg font-normal">
                                →
                            </span>
                        )}
                    </button>
                    <p className="mb-0 mt-4 text-center text-xs leading-5 text-slate-500">
                        New to Job Portal?{' '}
                        <Link to="/register" className="font-semibold text-teal-700 hover:underline">
                            Create an account
                        </Link>
                    </p>
                </div>
            </form>
        </AuthShell>
    );
}
