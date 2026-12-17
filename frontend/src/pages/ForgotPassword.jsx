import { ArrowLeft, ArrowRight, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import CaptchaField from '../components/CaptchaField';
import { Field } from '../components/FormFields';
import { AUTH_COPY, translateAuthMessage, validateAuthForm } from '../content/authTranslations';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useCaptcha } from '../hooks/useCaptcha';
import api from '../servicess/api';
import { extractApiErrors } from '../utils/locationHelpers';

export default function ForgotPassword() {
    const { language } = useLanguage();
    const BackIcon = language === 'ur' ? ArrowRight : ArrowLeft;
    const copy = AUTH_COPY[language];
    const text = copy.forgot;
    const { toast } = useToast();
    const [email, setEmail] = useState('');
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const {
        captchaImg,
        captchaKey,
        captchaValue,
        setCaptchaValue,
        captchaLoading,
        refreshCaptcha,
    } = useCaptcha();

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
            const response = await api.post('/api/forgot-password', {
                email,
                captcha: captchaValue,
                captcha_key: captchaKey,
            });
            setMessage(response.data.message);
            toast.success('If an account matches that email, reset instructions are on the way.');
        } catch (error) {
            const parsed = extractApiErrors(error, AUTH_COPY.en.forgot.failure);
            setErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                toast.error({
                    en: parsed.bannerMessage,
                    ur: translateAuthMessage(parsed.bannerMessage, 'ur', '', true),
                });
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
                <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm leading-6 text-emerald-900">
                    <MailCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                    <div>
                        <p className="m-0 font-medium">{translateAuthMessage(message, language, '', true)}</p>
                    </div>
                </div>
            )}

            <form className="space-y-6" noValidate onSubmit={handleSubmit}>
                <Field
                    label={text.email}
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        setErrors({});
                    }}
                    errors={errors}
                    required
                    autoComplete="email"
                    placeholder={text.emailPlaceholder}
                    language={language}
                    variant="solar"
                />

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
                    <span>{text.returnToLogin}</span>
                </Link>
            </div>
        </AuthShell>
    );
}
