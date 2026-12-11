import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Field } from '../components/FormFields';
import { AUTH_COPY, translateAuthMessage, validateAuthForm } from '../content/authTranslations';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import api from '../servicess/api';
import { extractApiErrors } from '../utils/locationHelpers';

export default function ResetPassword() {
    const { language } = useLanguage();
    const BackIcon = language === 'ur' ? ArrowRight : ArrowLeft;
    const copy = AUTH_COPY[language];
    const text = copy.reset;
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
        const clientErrors = validateAuthForm(e.currentTarget);
        if (Object.keys(clientErrors).length > 0) {
            setErrors(clientErrors);
            return;
        }
        setLoading(true);

        try {
            const response = await api.post('/api/reset-password', form);
            toast.success(response.data.message || 'Password reset successfully!');
            navigate('/login', { replace: true });
        } catch (error) {
            const parsed = extractApiErrors(error, AUTH_COPY.en.reset.failure);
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
            eyebrow={text.eyebrow}
            heading={text.heading}
            description={text.description}
            topAction={
                <Link
                    to="/login"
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

            {message && (
                <div
                    className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
                    role="alert"
                >
                    {translateAuthMessage(message, language, '', true)}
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
                    language={language}
                    variant="solar"
                />

                <Field
                    label={text.token}
                    name="token"
                    value={form.token}
                    onChange={handleChange}
                    errors={errors}
                    required
                    placeholder={text.tokenPlaceholder}
                    language={language}
                    variant="solar"
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                        label={text.password}
                        name="password"
                        type="password"
                        value={form.password}
                        onChange={handleChange}
                        errors={errors}
                        required
                        autoComplete="new-password"
                        minLength={8}
                        language={language}
                        variant="solar"
                    />
                    <Field
                        label={text.passwordConfirmation}
                        name="password_confirmation"
                        type="password"
                        value={form.password_confirmation}
                        onChange={handleChange}
                        errors={errors}
                        required
                        autoComplete="new-password"
                        minLength={8}
                        language={language}
                        variant="solar"
                    />
                </div>

                <button
                    className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#5046E5] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#4338CA] disabled:cursor-wait disabled:opacity-70"
                    type="submit"
                    disabled={loading}
                >
                    {loading ? text.submitting : text.submit}
                </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5">
                <Link
                    to="/login"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 transition hover:text-[#5046E5]"
                >
                    <BackIcon className="size-3.5" />
                    <span>{text.backToLogin}</span>
                </Link>
            </div>
        </AuthShell>
    );
}
