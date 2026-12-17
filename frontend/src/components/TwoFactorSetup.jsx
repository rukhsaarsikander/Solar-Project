import { Check, Copy, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { TWO_FACTOR_COPY } from '../content/twoFactorTranslations';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import api from '../servicess/api';
import { extractApiErrors } from '../utils/locationHelpers';
import RecoveryCodesCard from './RecoveryCodesCard';

export default function TwoFactorSetup({
    challengeToken = null,
    onConfirmed,
    onCancel,
    doneLabel,
}) {
    const { language } = useLanguage();
    const { toast } = useToast();
    const t = TWO_FACTOR_COPY[language].setup;

    const [loadingSetup, setLoadingSetup] = useState(true);
    const [setupError, setSetupError] = useState('');
    const [qrCodeSvg, setQrCodeSvg] = useState('');
    const [secret, setSecret] = useState('');
    const [copiedSecret, setCopiedSecret] = useState(false);

    const [code, setCode] = useState('');
    const [fieldError, setFieldError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [recoveryCodes, setRecoveryCodes] = useState(null);
    const [confirmedPayload, setConfirmedPayload] = useState(null);

    const loadSetup = useCallback(async () => {
        setLoadingSetup(true);
        setSetupError('');
        try {
            const response = challengeToken
                ? await api.post('/api/2fa/challenge/setup', { challenge_token: challengeToken })
                : await api.post('/api/2fa/setup');

            setQrCodeSvg(response.data.qr_code_svg || '');
            setSecret(response.data.secret || '');
        } catch (error) {
            const parsed = extractApiErrors(error, 'Failed to initialize two-factor setup.');
            setSetupError(parsed.bannerMessage || 'Failed to initialize two-factor setup.');
        } finally {
            setLoadingSetup(false);
        }
    }, [challengeToken]);

    useEffect(() => {
        let active = true;
        const req = challengeToken
            ? api.post('/api/2fa/challenge/setup', { challenge_token: challengeToken })
            : api.post('/api/2fa/setup');

        req.then((response) => {
            if (!active) return;
            setQrCodeSvg(response.data.qr_code_svg || '');
            setSecret(response.data.secret || '');
        })
            .catch((error) => {
                if (!active) return;
                const parsed = extractApiErrors(error, 'Failed to initialize two-factor setup.');
                setSetupError(parsed.bannerMessage || 'Failed to initialize two-factor setup.');
            })
            .finally(() => {
                if (active) setLoadingSetup(false);
            });

        return () => {
            active = false;
        };
    }, [challengeToken]);

    const handleCopySecret = async () => {
        if (!secret) return;
        try {
            await navigator.clipboard.writeText(secret);
            setCopiedSecret(true);
            setTimeout(() => setCopiedSecret(false), 2000);
        } catch {
            // Clipboard API may be unavailable
        }
    };

    const handleConfirm = async (e) => {
        e.preventDefault();
        setFieldError('');
        setSubmitting(true);

        try {
            const response = challengeToken
                ? await api.post('/api/2fa/challenge/confirm-setup', {
                      challenge_token: challengeToken,
                      code,
                  })
                : await api.post('/api/2fa/confirm', { code });

            toast.success(t.enabledSuccess);
            setRecoveryCodes(response.data.recovery_codes || []);
            setConfirmedPayload(response.data);
        } catch (error) {
            const parsed = extractApiErrors(error, 'Invalid verification code.');
            const codeErr = parsed.fieldErrors?.code?.[0] || parsed.bannerMessage;
            setFieldError(codeErr || 'Invalid verification code.');
        } finally {
            setSubmitting(false);
        }
    };

    if (recoveryCodes) {
        return (
            <RecoveryCodesCard
                codes={recoveryCodes}
                doneLabel={doneLabel}
                onDone={() => {
                    if (onConfirmed) {
                        onConfirmed(confirmedPayload);
                    }
                }}
            />
        );
    }

    if (loadingSetup) {
        return (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-8 text-center">
                <div className="size-8 animate-spin rounded-full border-4 border-indigo-200 border-t-[#5046E5]" />
                <p className="mt-3 text-sm font-medium text-slate-600">{t.loadingQr}</p>
            </div>
        );
    }

    if (setupError) {
        return (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                <p className="m-0 font-medium">{setupError}</p>
                <div className="mt-3 flex gap-2">
                    <button
                        type="button"
                        onClick={loadSetup}
                        className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
                    >
                        <RefreshCw className="size-3.5" />
                        <span>{t.retryQr}</span>
                    </button>
                    {onCancel && (
                        <button
                            type="button"
                            onClick={onCancel}
                            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            {t.cancelButton}
                        </button>
                    )}
                </div>
            </div>
        );
    }

    const qrSrc = qrCodeSvg
        ? `data:image/svg+xml;utf8,${encodeURIComponent(qrCodeSvg)}`
        : '';

    return (
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6">
            <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
                <div className="flex justify-center">
                    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
                        {qrSrc && (
                            <img
                                src={qrSrc}
                                alt="Two-Factor Authentication QR Code"
                                className="size-44 object-contain sm:size-48"
                            />
                        )}
                    </div>
                </div>

                <div className="space-y-3">
                    <div>
                        <h4 className="text-sm font-bold text-slate-800">{t.stepOneTitle}</h4>
                        <p className="mt-1 text-xs leading-5 text-slate-600">{t.stepOneDesc}</p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                        <p className="text-[11px] font-semibold text-slate-500">{t.manualKeyLabel}</p>
                        <div className="mt-1.5 flex items-center justify-between gap-2" dir="ltr">
                            <code className="break-all font-mono text-xs font-bold tracking-wider text-slate-800">
                                {secret}
                            </code>
                            <button
                                type="button"
                                onClick={handleCopySecret}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                                {copiedSecret ? (
                                    <Check className="size-3.5 text-emerald-600" />
                                ) : (
                                    <Copy className="size-3.5" />
                                )}
                                <span>{copiedSecret ? t.copiedKey : t.copyKey}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <form onSubmit={handleConfirm} className="space-y-4 border-t border-slate-200/80 pt-5">
                <div>
                    <h4 className="text-sm font-bold text-slate-800">{t.stepTwoTitle}</h4>
                    <p className="mt-1 text-xs text-slate-600">{t.stepTwoDesc}</p>
                </div>

                <div className="max-w-xs">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        {t.codeLabel}
                    </label>
                    <div className="relative" dir="ltr">
                        <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={code}
                            onChange={(e) => {
                                setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                                setFieldError('');
                            }}
                            placeholder={t.codePlaceholder}
                            required
                            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 font-mono text-base font-bold tracking-[0.28em] text-slate-800 outline-none transition focus:border-[#5046E5] focus:ring-2 focus:ring-[#5046E5]/15"
                        />
                    </div>
                    {fieldError && (
                        <p className="mt-1.5 text-xs font-medium text-rose-600">{fieldError}</p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="submit"
                        disabled={submitting || code.length !== 6}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#5046E5] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <ShieldCheck className="size-4" />
                        <span>{submitting ? t.confirming : t.confirmButton}</span>
                    </button>

                    {onCancel && (
                        <button
                            type="button"
                            onClick={onCancel}
                            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            {t.cancelButton}
                        </button>
                    )}
                </div>
            </form>
        </div>
    );
}
