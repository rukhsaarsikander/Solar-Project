import { KeyRound, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import TwoFactorSetup from '../components/TwoFactorSetup';
import { TWO_FACTOR_COPY } from '../content/twoFactorTranslations';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import api from '../servicess/api';
import { extractApiErrors } from '../utils/locationHelpers';

const STORAGE_KEY = 'pssp_2fa_challenge';
const TRUST_DEVICE_COPY = { en: 'Trust this device for future sign-ins', ur: 'اس ڈیوائس کو آئندہ لاگ اِن کے لیے قابلِ اعتماد بنائیں' };

export default function TwoFactorVerify() {
    const { language } = useLanguage();
    const t = TWO_FACTOR_COPY[language].verify;
    const { completeTwoFactorLogin } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const location = useLocation();

    const [challengeState] = useState(() => {
        const state = location.state;
        if (state?.challengeToken) {
            sessionStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    challengeToken: state.challengeToken,
                    setupRequired: Boolean(state.setupRequired),
                    fromPath: state.from?.pathname || null,
                })
            );
            return {
                challengeToken: state.challengeToken,
                setupRequired: Boolean(state.setupRequired),
                fromPath: state.from?.pathname || null,
            };
        }

        try {
            const saved = sessionStorage.getItem(STORAGE_KEY);
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });

    const [useRecoveryCode, setUseRecoveryCode] = useState(false);
    const [code, setCode] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [trustDevice, setTrustDevice] = useState(false);

    useEffect(() => {
        if (!challengeState?.challengeToken) {
            navigate('/login', { replace: true });
        }
    }, [challengeState, navigate]);

    const finishLogin = (data) => {
        sessionStorage.removeItem(STORAGE_KEY);
        completeTwoFactorLogin(data);
        toast.success(`Welcome back, ${data.user.name}!`);

        if (challengeState?.fromPath) {
            navigate(challengeState.fromPath, { replace: true });
            return;
        }

        const isAdmin =
            data.user.is_admin ||
            data.user.role_names?.includes('admin') ||
            data.user.permissions?.includes('admin:dashboard');
        navigate(isAdmin ? '/admin' : '/dashboard', { replace: true });
    };

    const handleVerifySubmit = async (e) => {
        e.preventDefault();
        setErrorMessage('');
        setSubmitting(true);

        try {
            const response = await api.post('/api/2fa/verify', {
                challenge_token: challengeState.challengeToken,
                code: code.trim(),
                use_recovery_code: useRecoveryCode,
                trust_device: trustDevice,
            });
            finishLogin(response.data);
        } catch (error) {
            const parsed = extractApiErrors(error, 'Verification failed.');
            setErrorMessage(
                parsed.fieldErrors?.code?.[0] || parsed.bannerMessage || 'Verification failed.'
            );
        } finally {
            setSubmitting(false);
        }
    };

    if (!challengeState?.challengeToken) {
        return null;
    }

    const isSetupRequired = Boolean(challengeState.setupRequired);

    return (
        <AuthShell
            eyebrow={isSetupRequired ? t.setupEyebrow : t.eyebrow}
            heading={isSetupRequired ? t.setupHeading : t.heading}
            description={isSetupRequired ? t.setupDescription : t.description}
            highlights={[
                { title: t.highlightOne, subtitle: t.highlightOneText },
                { title: t.highlightTwo, subtitle: t.highlightTwoText },
            ]}
            topAction={
                <Link
                    to="/login"
                    onClick={() => sessionStorage.removeItem(STORAGE_KEY)}
                    className="rounded-full bg-[#5046E5] px-4 py-2 text-xs font-semibold text-white no-underline transition hover:bg-[#4338CA] sm:text-sm"
                >
                    {t.topAction}
                </Link>
            }
        >
            <div className="mb-6">
                <span className="text-[11px] font-bold tracking-[0.17em] text-[#5046E5]">
                    {t.cardEyebrow}
                </span>
                <h2 className="mb-1 mt-2 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                    {isSetupRequired ? t.setupCardTitle : t.cardTitle}
                </h2>
                <p className="m-0 text-sm leading-6 text-slate-500">
                    {isSetupRequired
                        ? t.setupCardDescription
                        : useRecoveryCode
                          ? t.recoveryDescription
                          : t.cardDescription}
                </p>
            </div>

            {isSetupRequired ? (
                <TwoFactorSetup
                    challengeToken={challengeState.challengeToken}
                    doneLabel={t.continueToPortal}
                    onConfirmed={(payload) => finishLogin(payload)}
                />
            ) : (
                <form className="space-y-5" onSubmit={handleVerifySubmit}>
                    {errorMessage && (
                        <div
                            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                            role="alert"
                        >
                            {errorMessage}
                        </div>
                    )}

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            {useRecoveryCode ? t.recoveryLabel : t.codeLabel}
                        </label>
                        <div className="relative" dir="ltr">
                            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                inputMode={useRecoveryCode ? 'text' : 'numeric'}
                                autoComplete="one-time-code"
                                maxLength={useRecoveryCode ? 12 : 12}
                                value={code}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    if (useRecoveryCode || /[A-Za-z-]/.test(raw)) {
                                        if (!useRecoveryCode) {
                                            setUseRecoveryCode(true);
                                        }
                                        setCode(
                                            raw
                                                .toUpperCase()
                                                .replace(/[^A-Z0-9-]/g, '')
                                                .slice(0, 12)
                                        );
                                    } else {
                                        setCode(raw.replace(/\D/g, '').slice(0, 6));
                                    }
                                    setErrorMessage('');
                                }}
                                placeholder={useRecoveryCode ? t.recoveryPlaceholder : t.codePlaceholder}
                                required
                                autoFocus
                                className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 font-mono text-lg font-bold tracking-[0.25em] text-slate-800 outline-none transition focus:border-[#5046E5] focus:ring-2 focus:ring-[#5046E5]/15"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={
                            submitting ||
                            (useRecoveryCode
                                ? !/^[A-Z0-9]{4}-?[A-Z0-9]{4}$/.test(code.trim())
                                : !/^\d{6}$/.test(code.trim()))
                        }
                        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#5046E5] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <ShieldCheck className="size-4" />
                        <span>{submitting ? t.submitting : t.submit}</span>
                    </button>

                    <label className="flex items-start gap-2 text-sm text-slate-700">
                        <input type="checkbox" checked={trustDevice} onChange={(e) => setTrustDevice(e.target.checked)} className="mt-1" />
                        <span>{TRUST_DEVICE_COPY[language]}</span>
                    </label>

                    <div className="flex items-center justify-between pt-1 text-xs">
                        <button
                            type="button"
                            onClick={() => {
                                setUseRecoveryCode((prev) => !prev);
                                setCode('');
                                setErrorMessage('');
                            }}
                            className="font-semibold text-[#5046E5] hover:underline"
                        >
                            {useRecoveryCode ? t.useAuthenticator : t.useRecovery}
                        </button>

                        <Link
                            to="/login"
                            onClick={() => sessionStorage.removeItem(STORAGE_KEY)}
                            className="font-medium text-slate-500 hover:text-slate-700 hover:underline"
                        >
                            {t.topAction}
                        </Link>
                    </div>
                </form>
            )}
        </AuthShell>
    );
}
