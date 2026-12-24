import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import CaptchaField from '../components/CaptchaField';
import { Field } from '../components/FormFields';
import { AUTH_COPY, translateAuthMessage, validateAuthForm } from '../content/authTranslations';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useCaptcha } from '../hooks/useCaptcha';
import { extractApiErrors } from '../utils/locationHelpers';

export default function Login() {
    const { language } = useLanguage();
    const copy = AUTH_COPY[language];
    const text = copy.login;
    const { login } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const isVerifiedRedirect = searchParams.get('verified') === '1';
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
    const [unverifiedEmail, setUnverifiedEmail] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: [] }));
        setMessage('');
        setUnverifiedEmail('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors({});
        setMessage('');
        setUnverifiedEmail('');
        const clientErrors = validateAuthForm(e.currentTarget);
        if (Object.keys(clientErrors).length > 0) {
            setErrors(clientErrors);
            return;
        }
        setLoading(true);

        try {
            const data = await login({
                ...form,
                captcha: captchaValue,
                captcha_key: captchaKey,
            });

            if (data.requires_two_factor) {
                navigate('/2fa/verify', {
                    replace: true,
                    state: {
                        challengeToken: data.challenge_token,
                        setupRequired: Boolean(data.two_factor_setup_required),
                        from: location.state?.from,
                    },
                });
                return;
            }

            toast.success(`Welcome back, ${data.user.name}!`);

            const destination = location.state?.from?.pathname;
            if (destination) {
                navigate(destination, { replace: true });
            } else {
                const isAdmin =
                    data.user.is_admin ||
                    data.user.role_names?.includes('admin') ||
                    data.user.permissions?.includes('admin:dashboard');
                const isDistrictManager = data.user.role_names?.includes('district-manager');
                navigate(isDistrictManager ? '/admin/installations' : isAdmin ? '/admin' : '/dashboard', { replace: true });
            }
        } catch (error) {
            const code = error.response?.data?.code;
            if (code === 'EMAIL_NOT_VERIFIED') {
                setUnverifiedEmail(error.response?.data?.email || form.email);
            }
            const parsed = extractApiErrors(error, AUTH_COPY.en.login.failure);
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
            eyebrow={text.eyebrow}
            heading={text.heading}
            description={text.description}
            highlights={[
                {
                    title: text.highlightOne,
                    subtitle: text.highlightOneText,
                },
                {
                    title: text.highlightTwo,
                    subtitle: text.highlightTwoText,
                },
            ]}
            topAction={
                <Link
                    to="/register"
                    className="rounded-full bg-[#5046E5] px-4 py-2 text-xs font-semibold text-white no-underline transition hover:bg-[#4338CA] sm:text-sm"
                >
                    {text.topAction}
                </Link>
            }
        >
            <div className="mb-7">
                <span className="text-[11px] font-bold tracking-[0.17em] text-[#5046E5]">{text.cardEyebrow}</span>
                <h2 className="mb-1 mt-2 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                    {text.cardTitle}
                </h2>
                <p className="m-0 text-sm leading-6 text-slate-500">
                    {text.cardDescription}
                </p>
            </div>

            {isVerifiedRedirect && !message && (
                <div
                    className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800"
                    role="status"
                >
                    {text.verifiedBanner}
                </div>
            )}

            {message && (
                <div
                    className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
                    role="alert"
                >
                    <p className="m-0">{translateAuthMessage(message, language, '', true)}</p>
                    {unverifiedEmail && (
                        <div className="mt-2">
                            <Link
                                to={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}
                                state={{ email: unverifiedEmail }}
                                className="inline-flex items-center font-semibold text-[#5046E5] underline"
                            >
                                {text.verifyAccountAction}
                            </Link>
                        </div>
                    )}
                </div>
            )}

            <form className="space-y-5" noValidate onSubmit={handleSubmit}>
                <Field
                    label={text.email}
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    errors={errors}
                    required
                    autoComplete="email"
                    placeholder={text.emailPlaceholder}
                    language={language}
                    variant="solar"
                />

                <div>
                    <Field
                        label={text.password}
                        name="password"
                        type="password"
                        value={form.password}
                        onChange={handleChange}
                        errors={errors}
                        required
                        autoComplete="current-password"
                        placeholder={text.passwordPlaceholder}
                        minLength={8}
                        language={language}
                        variant="solar"
                    />
                    <div className="mt-2 flex justify-end">
                        <Link
                            to="/forgot-password"
                            className="text-xs font-semibold text-[#5046E5] transition hover:text-[#4338CA] hover:underline"
                        >
                            {text.forgotPassword}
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
                        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#5046E5] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5046E5] disabled:cursor-wait disabled:opacity-70"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? text.submitting : text.submit}
                        {!loading && (
                            <span aria-hidden="true" className="text-lg font-normal">
                                {language === 'ur' ? '←' : '→'}
                            </span>
                        )}
                    </button>
                    <p className="mb-0 mt-4 text-center text-xs leading-5 text-slate-500">
                        {text.newAccount}{' '}
                        <Link to="/register" className="font-semibold text-[#5046E5] hover:underline">
                            {text.createAccount}
                        </Link>
                    </p>
                </div>
            </form>
        </AuthShell>
    );
}
