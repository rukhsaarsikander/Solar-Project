import { CheckCircle2, MailCheck, MailWarning } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Field } from '../components/FormFields';
import { AUTH_COPY, translateAuthMessage, validateAuthForm } from '../content/authTranslations';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import api from '../servicess/api';
import { extractApiErrors } from '../utils/locationHelpers';

export default function VerifyEmail() {
    const { language } = useLanguage();
    const copy = AUTH_COPY[language];
    const text = copy.verifyEmail;
    const { toast } = useToast();
    const location = useLocation();
    const navigate = useNavigate();
    const { id, hash } = useParams();
    const [searchParams] = useSearchParams();

    const initialEmail = location.state?.email || searchParams.get('email') || '';
    const queueFailedOnRegister = location.state?.verificationEmailQueued === false;
    const isInvalidRedirect = searchParams.get('status') === 'invalid';
    const hasLinkParams = Boolean(id && hash);

    const [email, setEmail] = useState(initialEmail);
    const [errors, setErrors] = useState({});
    const [banner, setBanner] = useState(() =>
        queueFailedOnRegister
            ? {
                  type: 'error',
                  message: text.queueFailedNotice,
              }
            : { type: '', message: '' }
    );
    const [resending, setResending] = useState(false);

    const [verificationState, setVerificationState] = useState(() => {
        if (hasLinkParams) return 'verifying';
        if (isInvalidRedirect) return 'invalid';
        return 'notice';
    });

    useEffect(() => {
        if (!hasLinkParams) return;

        let active = true;
        let redirectTimer;

        (async () => {
            try {
                const queryString = searchParams.toString();
                const url = `/api/email/verify/${encodeURIComponent(id)}/${encodeURIComponent(hash)}${
                    queryString ? `?${queryString}` : ''
                }`;
                const response = await api.get(url);
                if (!active) return;

                setVerificationState('verified');
                const successMessage =
                    language === 'ur'
                        ? translateAuthMessage(response.data?.message, language)
                        : response.data?.message || text.verifiedTitle;
                toast.success(successMessage);

                redirectTimer = setTimeout(() => {
                    navigate('/login?verified=1', { replace: true });
                }, 1400);
            } catch (error) {
                if (!active) return;
                setVerificationState('invalid');
                const parsed = extractApiErrors(error, text.invalidDescription);
                setBanner({
                    type: 'error',
                    message: parsed.bannerMessage || text.invalidDescription,
                });
            }
        })();

        return () => {
            active = false;
            if (redirectTimer) clearTimeout(redirectTimer);
        };
    }, [hasLinkParams, id, hash, searchParams, navigate, toast, language, text.verifiedTitle, text.invalidDescription]);

    const handleResend = async (e) => {
        e.preventDefault();
        setErrors({});
        setBanner({ type: '', message: '' });

        const clientErrors = validateAuthForm(e.currentTarget);
        if (Object.keys(clientErrors).length > 0) {
            setErrors(clientErrors);
            return;
        }

        setResending(true);
        try {
            const response = await api.post('/api/email/verification-notification', { email });
            const msg = response.data?.message || text.resendSuccess;
            setBanner({
                type: 'success',
                message: msg,
            });
            toast.success(language === 'ur' ? translateAuthMessage(msg, language) : msg);
        } catch (error) {
            const parsed = extractApiErrors(error, text.resendFailure);
            setErrors(parsed.fieldErrors);
            if (parsed.bannerMessage && Object.keys(parsed.fieldErrors).length === 0) {
                setBanner({
                    type: 'error',
                    message: parsed.bannerMessage,
                });
            }
        } finally {
            setResending(false);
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

            {verificationState === 'verifying' && (
                <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-6 text-center">
                    <div className="mx-auto mb-3 size-9 animate-spin rounded-full border-4 border-indigo-200 border-t-[#5046E5]" />
                    <h3 className="text-base font-bold text-slate-800">{text.verifyingTitle}</h3>
                    <p className="mt-1 text-sm text-slate-600">{text.verifyingDescription}</p>
                </div>
            )}

            {verificationState === 'verified' && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                    <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                        <CheckCircle2 className="size-6" />
                    </div>
                    <h3 className="text-base font-bold text-emerald-900">{text.verifiedTitle}</h3>
                    <p className="mt-1 text-sm text-emerald-800">{text.verifiedDescription}</p>
                    <Link
                        to="/login?verified=1"
                        className="mt-4 inline-flex items-center justify-center rounded-xl bg-[#5046E5] px-5 py-2.5 text-sm font-semibold text-white no-underline transition hover:bg-[#4338CA]"
                    >
                        {text.backToLogin}
                    </Link>
                </div>
            )}

            {verificationState !== 'verifying' && verificationState !== 'verified' && (
                <div className="space-y-6">
                    {verificationState === 'invalid' ? (
                        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                            <MailWarning className="mt-0.5 size-5 shrink-0 text-rose-600" />
                            <div>
                                <p className="font-bold text-rose-900">{text.invalidTitle}</p>
                                <p className="mt-1 leading-6">
                                    {banner.type === 'error'
                                        ? translateAuthMessage(banner.message, language, '', true)
                                        : text.invalidDescription}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 p-4 text-sm text-slate-700">
                            <MailCheck className="mt-0.5 size-5 shrink-0 text-[#5046E5]" />
                            <div>
                                {initialEmail && (
                                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        {text.sentToLabel}:{' '}
                                        <span className="font-bold text-slate-800" dir="ltr">
                                            {initialEmail}
                                        </span>
                                    </p>
                                )}
                                <p className="leading-6">{text.instructions}</p>
                            </div>
                        </div>
                    )}

                    {banner.type === 'success' && (
                        <div
                            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800"
                            role="status"
                        >
                            {translateAuthMessage(banner.message, language, '', true)}
                        </div>
                    )}

                    {banner.type === 'error' && verificationState !== 'invalid' && (
                        <div
                            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
                            role="alert"
                        >
                            {translateAuthMessage(banner.message, language, '', true)}
                        </div>
                    )}

                    <form className="space-y-4" noValidate onSubmit={handleResend}>
                        <Field
                            label={text.email}
                            name="email"
                            type="email"
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value);
                                setErrors((prev) => ({ ...prev, email: [] }));
                                setBanner({ type: '', message: '' });
                            }}
                            errors={errors}
                            required
                            autoComplete="email"
                            placeholder={text.emailPlaceholder}
                            language={language}
                            variant="solar"
                        />

                        <button
                            type="submit"
                            disabled={resending}
                            className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#5046E5] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5046E5] disabled:cursor-wait disabled:opacity-70"
                        >
                            {resending ? text.resending : text.resendButton}
                        </button>
                    </form>

                    <p className="mb-0 text-center text-xs leading-5 text-slate-500">
                        <Link to="/login" className="font-semibold text-[#5046E5] hover:underline">
                            {text.backToLogin}
                        </Link>
                    </p>
                </div>
            )}
        </AuthShell>
    );
}
